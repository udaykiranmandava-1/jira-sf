#!/usr/bin/env node
// Validates and applies Jira change requests stored as JSON files under changes/.
//
// Each change file describes exactly one Jira REST call:
//   { "description": "...", "method": "POST", "path": "/rest/api/3/issue", "body": { ... } }
//
// The file never contains a host or credentials. This runner adds them from the
// environment, and only allows a fixed list of endpoints on allowed projects.
//
// Usage:
//   node scripts/jira-apply.mjs --validate [files...]   (no files = every changes/*.json; no credentials needed)
//   node scripts/jira-apply.mjs --apply <files...>      (needs JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN)

import { appendFile, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ISSUE_KEY = "([A-Z][A-Z0-9]+)-\\d+";

/** Endpoints a change file may call. `project` extracts the project key the call affects. */
export const ALLOWED_ENDPOINTS = [
  {
    name: "create issue",
    method: "POST",
    pattern: /^\/rest\/api\/3\/issue$/,
    project: (_m, body) => body?.fields?.project?.key,
  },
  {
    name: "edit issue",
    method: "PUT",
    pattern: new RegExp(`^/rest/api/3/issue/${ISSUE_KEY}$`),
    project: (m) => m[1],
  },
  {
    name: "add comment",
    method: "POST",
    pattern: new RegExp(`^/rest/api/3/issue/${ISSUE_KEY}/comment$`),
    project: (m) => m[1],
  },
  {
    name: "transition issue",
    method: "POST",
    pattern: new RegExp(`^/rest/api/3/issue/${ISSUE_KEY}/transitions$`),
    project: (m) => m[1],
  },
  {
    name: "create component",
    method: "POST",
    pattern: /^\/rest\/api\/3\/component$/,
    project: (_m, body) => body?.project,
  },
];

const ALLOWED_FIELDS = new Set(["description", "method", "path", "body"]);
const FILE_NAME = /^changes\/[A-Za-z0-9._-]+\.json$/;

export async function loadConfig(root = ROOT) {
  return JSON.parse(await readFile(path.join(root, "jira-sf.config.json"), "utf8"));
}

/** Returns a list of problems with one change request; empty means valid. */
export function validateRequest(req, config) {
  const errors = [];
  if (req === null || typeof req !== "object" || Array.isArray(req)) {
    return ["change file must contain a JSON object"];
  }
  for (const key of Object.keys(req)) {
    if (!ALLOWED_FIELDS.has(key)) errors.push(`unknown field "${key}"`);
  }
  if (typeof req.description !== "string" || req.description.trim() === "") {
    errors.push(`"description" is required: say what this change does and why`);
  }
  if (typeof req.method !== "string" || typeof req.path !== "string") {
    errors.push(`"method" and "path" are required strings`);
    return errors;
  }
  if (!req.path.startsWith("/") || req.path.includes("?") || req.path.includes("..")) {
    errors.push(`"path" must be a plain API path like /rest/api/3/issue (no host, query or "..")`);
    return errors;
  }
  const endpoint = ALLOWED_ENDPOINTS.find(
    (e) => e.method === req.method.toUpperCase() && e.pattern.test(req.path)
  );
  if (!endpoint) {
    const list = ALLOWED_ENDPOINTS.map((e) => `${e.method} ${e.pattern.source}`).join(", ");
    errors.push(`${req.method} ${req.path} is not an allowed endpoint (allowed: ${list})`);
    return errors;
  }
  if (req.body !== undefined && (req.body === null || typeof req.body !== "object")) {
    errors.push(`"body" must be a JSON object when present`);
  }
  const project = endpoint.project(req.path.match(endpoint.pattern), req.body);
  if (typeof project !== "string" || !config.allowedProjects.includes(project)) {
    errors.push(
      `this ${endpoint.name} targets project "${project ?? "(none)"}", allowed: ${config.allowedProjects.join(", ")}`
    );
  }
  return errors;
}

/** Checks the Jira base URL from the environment against the config. */
export function checkBaseUrl(baseUrl, config) {
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("JIRA_BASE_URL is missing or not a URL");
  }
  if (url.protocol !== "https:" || !url.hostname.endsWith(config.allowedHostSuffix)) {
    throw new Error(`JIRA_BASE_URL must be https://<site>${config.allowedHostSuffix}`);
  }
  return url.origin;
}

/** Sends one validated request to Jira. Returns { status, summary }. */
export async function applyRequest(req, { origin, email, token, fetchImpl = fetch }) {
  const res = await fetchImpl(origin + req.path, {
    method: req.method.toUpperCase(),
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`,
    },
    body: req.body === undefined ? undefined : JSON.stringify(req.body),
  });
  const text = await res.text();
  let summary = text.slice(0, 300);
  try {
    const data = JSON.parse(text);
    if (data.key) summary = `created/updated ${data.key}`;
    else if (data.id) summary = `id ${data.id}`;
  } catch {
    // Not JSON (e.g. 204 No Content); keep the raw snippet.
  }
  return { ok: res.ok, status: res.status, summary: summary || "(no content)" };
}

async function readChange(file) {
  const rel = path.relative(ROOT, path.resolve(ROOT, file)).split(path.sep).join("/");
  if (!FILE_NAME.test(rel)) throw new Error(`${file}: change files must be changes/<name>.json`);
  try {
    return { rel, req: JSON.parse(await readFile(path.join(ROOT, rel), "utf8")) };
  } catch (err) {
    throw new Error(`${rel}: not valid JSON (${err.message})`);
  }
}

async function allChangeFiles() {
  const names = await readdir(path.join(ROOT, "changes"));
  return names.filter((n) => n.endsWith(".json")).sort().map((n) => `changes/${n}`);
}

async function summary(line) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
}

async function main(argv) {
  const [mode, ...rest] = argv;
  if (mode !== "--validate" && mode !== "--apply") {
    console.error("usage: jira-apply.mjs --validate [files...] | --apply <files...>");
    return 2;
  }
  const config = await loadConfig();
  const files = rest.length > 0 ? [...rest].sort() : mode === "--validate" ? await allChangeFiles() : [];
  if (files.length === 0) {
    console.log("No change files to process.");
    return 0;
  }

  // Validate everything before sending anything.
  const changes = [];
  let bad = 0;
  for (const file of files) {
    try {
      const change = await readChange(file);
      const errors = validateRequest(change.req, config);
      if (errors.length > 0) {
        bad++;
        for (const e of errors) console.error(`✗ ${change.rel}: ${e}`);
      } else {
        console.log(`✓ ${change.rel}: ${change.req.method.toUpperCase()} ${change.req.path} — ${change.req.description}`);
        changes.push(change);
      }
    } catch (err) {
      bad++;
      console.error(`✗ ${err.message}`);
    }
  }
  if (bad > 0) {
    console.error(`${bad} invalid change file(s); nothing was sent to Jira.`);
    return 1;
  }
  if (mode === "--validate") return 0;

  const origin = checkBaseUrl(process.env.JIRA_BASE_URL, config);
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_API_TOKEN;
  if (!email || !token) throw new Error("JIRA_EMAIL and JIRA_API_TOKEN must be set");

  await summary("### Jira changes applied\n");
  for (const { rel, req } of changes) {
    const result = await applyRequest(req, { origin, email, token });
    await summary(`- ${result.ok ? "✅" : "❌"} \`${rel}\` → HTTP ${result.status}: ${result.summary}`);
    if (!result.ok) {
      await summary("\nStopped at the first failure; later files were not sent.");
      return 1;
    }
  }
  return 0;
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
