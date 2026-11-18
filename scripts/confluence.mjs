#!/usr/bin/env node
// Confluence pages as code.
//
// Each mirrored page lives in confluence/pages/ as two files:
//   <pageId>.xhtml  the page body in Confluence storage format (what reviewers diff and agents edit)
//   <pageId>.json   { id, title, spaceKey, version }: the page version the mirror was taken from
//
// Usage:
//   node scripts/confluence.mjs sync <pageId>       download a page into the mirror (needs credentials)
//   node scripts/confluence.mjs validate             check every mirrored page (no credentials needed)
//   node scripts/confluence.mjs apply <pageId...>    upload mirrored bodies, refusing if the page changed
//                                                    since it was mirrored (needs credentials)
//
// Credentials come from the environment: JIRA_BASE_URL (https://<site>.atlassian.net), JIRA_EMAIL,
// JIRA_API_TOKEN. The same Atlassian API token works for Jira and Confluence on one site.

import { appendFile, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkBaseUrl, loadConfig } from "./jira-apply.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGES_DIR = path.join(ROOT, "confluence", "pages");
const PAGE_ID = /^\d+$/;

/** Returns a list of problems with one mirrored page; empty means valid. */
export function validateMirror(meta, body, config) {
  const errors = [];
  if (meta === null || typeof meta !== "object") return ["metadata must be a JSON object"];
  if (typeof meta.id !== "string" || !PAGE_ID.test(meta.id)) errors.push(`"id" must be a numeric string`);
  if (typeof meta.title !== "string" || meta.title.trim() === "") errors.push(`"title" is required`);
  if (!Number.isInteger(meta.version) || meta.version < 1) errors.push(`"version" must be a positive integer`);
  const spaces = config.allowedConfluenceSpaces ?? [];
  if (!spaces.includes(meta.spaceKey)) {
    errors.push(`space "${meta.spaceKey}" is not allowed (allowed: ${spaces.join(", ") || "none"})`);
  }
  if (typeof body !== "string" || body.trim() === "") errors.push("page body (.xhtml) is empty");
  return errors;
}

function authHeaders(email, token) {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`,
  };
}

async function request(fetchImpl, url, init) {
  const res = await fetchImpl(url, init);
  const text = await res.text();
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${new URL(url).pathname} → HTTP ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

/** Fetches a page with its storage body and space key. */
export async function fetchPage(pageId, { origin, email, token, fetchImpl = fetch }) {
  const headers = authHeaders(email, token);
  const page = await request(fetchImpl, `${origin}/wiki/api/v2/pages/${pageId}?body-format=storage`, { headers });
  const space = await request(fetchImpl, `${origin}/wiki/api/v2/spaces/${page.spaceId}`, { headers });
  return {
    meta: { id: String(page.id), title: page.title, spaceKey: space.key, version: page.version.number },
    body: page.body.storage.value,
  };
}

/**
 * Uploads a mirrored body as the next page version. Refuses when the live page is no longer at
 * the mirrored version, so a stale mirror can never overwrite someone else's edit.
 */
export async function applyPage(meta, body, message, { origin, email, token, fetchImpl = fetch }) {
  const live = await fetchPage(meta.id, { origin, email, token, fetchImpl });
  if (live.meta.version !== meta.version) {
    throw new Error(
      `page ${meta.id} is at version ${live.meta.version} but the mirror was taken at version ${meta.version}; re-sync before changing it`
    );
  }
  if (live.body === body) return { changed: false, version: live.meta.version };
  const updated = await request(fetchImpl, `${origin}/wiki/api/v2/pages/${meta.id}`, {
    method: "PUT",
    headers: authHeaders(email, token),
    body: JSON.stringify({
      id: meta.id,
      status: "current",
      title: meta.title,
      body: { representation: "storage", value: body },
      version: { number: meta.version + 1, message },
    }),
  });
  return { changed: true, version: updated.version?.number ?? meta.version + 1 };
}

async function readMirror(pageId) {
  const meta = JSON.parse(await readFile(path.join(PAGES_DIR, `${pageId}.json`), "utf8"));
  const body = await readFile(path.join(PAGES_DIR, `${pageId}.xhtml`), "utf8");
  return { meta, body };
}

async function writeMirror({ meta, body }) {
  await writeFile(path.join(PAGES_DIR, `${meta.id}.json`), `${JSON.stringify(meta, null, 2)}\n`);
  await writeFile(path.join(PAGES_DIR, `${meta.id}.xhtml`), body.endsWith("\n") ? body : `${body}\n`);
}

function credentials(config) {
  const origin = checkBaseUrl(process.env.JIRA_BASE_URL, config);
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_API_TOKEN;
  if (!email || !token) throw new Error("JIRA_EMAIL and JIRA_API_TOKEN must be set");
  return { origin, email, token };
}

async function summary(line) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
}

async function main([command, ...args]) {
  const config = await loadConfig();

  if (command === "validate") {
    const ids = (await readdir(PAGES_DIR)).filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5));
    let bad = 0;
    for (const id of ids.sort()) {
      let errors;
      try {
        const { meta, body } = await readMirror(id);
        errors = validateMirror(meta, body, config);
        if (meta.id !== id) errors.push(`file name ${id} does not match "id" ${meta.id}`);
      } catch (err) {
        errors = [err.message];
      }
      if (errors.length > 0) {
        bad++;
        for (const e of errors) console.error(`✗ confluence/pages/${id}: ${e}`);
      } else {
        console.log(`✓ confluence/pages/${id}`);
      }
    }
    if (ids.length === 0) console.log("No mirrored Confluence pages.");
    return bad > 0 ? 1 : 0;
  }

  if (command === "sync") {
    const [pageId] = args;
    if (!PAGE_ID.test(pageId ?? "")) throw new Error("usage: confluence.mjs sync <numeric pageId>");
    const page = await fetchPage(pageId, credentials(config));
    const errors = validateMirror(page.meta, page.body, config);
    if (errors.length > 0) throw new Error(errors.join("; "));
    await writeMirror(page);
    console.log(`✓ mirrored page ${page.meta.id} "${page.meta.title}" (space ${page.meta.spaceKey}, version ${page.meta.version})`);
    return 0;
  }

  if (command === "apply") {
    const ids = [...new Set(args)].sort();
    if (ids.length === 0) {
      console.log("No Confluence pages to apply.");
      return 0;
    }
    const creds = credentials(config);
    // Validate every page before sending any.
    const pages = [];
    for (const id of ids) {
      if (!PAGE_ID.test(id)) throw new Error(`invalid page id ${id}`);
      const mirror = await readMirror(id);
      const errors = validateMirror(mirror.meta, mirror.body, config);
      if (errors.length > 0) throw new Error(`confluence/pages/${id}: ${errors.join("; ")}`);
      pages.push(mirror);
    }
    await summary("### Confluence pages applied\n");
    const message = `jira-sf: ${process.env.GITHUB_SHA ? `commit ${process.env.GITHUB_SHA.slice(0, 7)}` : "manual apply"}`;
    for (const { meta, body } of pages) {
      try {
        const result = await applyPage(meta, body, message, creds);
        await summary(
          result.changed
            ? `- ✅ page ${meta.id} "${meta.title}" → version ${result.version}`
            : `- ➖ page ${meta.id} "${meta.title}" unchanged`
        );
        // Refresh the mirror so the next change starts from the live version.
        await writeMirror(await fetchPage(meta.id, creds));
      } catch (err) {
        await summary(`- ❌ page ${meta.id} "${meta.title}": ${err.message}`);
        await summary("\nStopped at the first failure; later pages were not sent.");
        return 1;
      }
    }
    return 0;
  }

  console.error("usage: confluence.mjs sync <pageId> | validate | apply <pageId...>");
  return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      console.error(`error: ${err.message}`);
      process.exitCode = 1;
    }
  );
}
