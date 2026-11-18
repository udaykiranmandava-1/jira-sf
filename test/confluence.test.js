import { test } from "node:test";
import assert from "node:assert/strict";
import { applyPage, fetchPage, validateMirror } from "../scripts/confluence.mjs";

const config = { allowedConfluenceSpaces: ["DEMO"] };
const meta = { id: "123", title: "Team Dashboard", spaceKey: "DEMO", version: 4 };
const creds = { origin: "https://me.atlassian.net", email: "a@b.c", token: "t0k" };

/** A fake Confluence holding one page; records PUT requests. */
function fakeConfluence({ version = 4, body = "<p>old</p>" } = {}) {
  const puts = [];
  const fetchImpl = async (url, init = {}) => {
    const { pathname } = new URL(url);
    if (init.method === "PUT") {
      puts.push({ pathname, payload: JSON.parse(init.body), auth: init.headers.Authorization });
      return new Response(JSON.stringify({ version: { number: JSON.parse(init.body).version.number } }), { status: 200 });
    }
    if (pathname === "/wiki/api/v2/pages/123") {
      return new Response(JSON.stringify({ id: "123", title: "Team Dashboard", spaceId: "9", version: { number: version }, body: { storage: { value: body } } }), { status: 200 });
    }
    if (pathname === "/wiki/api/v2/spaces/9") return new Response(JSON.stringify({ key: "DEMO" }), { status: 200 });
    return new Response("not found", { status: 404 });
  };
  return { fetchImpl, puts };
}

test("accepts a valid mirror in an allowed space", () => {
  assert.deepEqual(validateMirror(meta, "<p>x</p>", config), []);
});

test("rejects other spaces, bad ids, versions and empty bodies", () => {
  assert.match(validateMirror({ ...meta, spaceKey: "HR" }, "<p>x</p>", config).join(), /space "HR" is not allowed/);
  assert.match(validateMirror({ ...meta, id: "../1" }, "<p>x</p>", config).join(), /numeric/);
  assert.match(validateMirror({ ...meta, version: 0 }, "<p>x</p>", config).join(), /version/);
  assert.match(validateMirror(meta, "  ", config).join(), /empty/);
});

test("fetchPage returns metadata including the space key", async () => {
  const { fetchImpl } = fakeConfluence();
  const page = await fetchPage("123", { ...creds, fetchImpl });
  assert.deepEqual(page, { meta, body: "<p>old</p>" });
});

test("applyPage sends the next version with basic auth", async () => {
  const { fetchImpl, puts } = fakeConfluence();
  const result = await applyPage(meta, "<p>new</p>", "jira-sf: test", { ...creds, fetchImpl });
  assert.deepEqual(result, { changed: true, version: 5 });
  assert.equal(puts.length, 1);
  assert.equal(puts[0].pathname, "/wiki/api/v2/pages/123");
  assert.equal(puts[0].payload.version.number, 5);
  assert.equal(puts[0].payload.body.representation, "storage");
  assert.equal(puts[0].payload.body.value, "<p>new</p>");
  assert.equal(puts[0].auth, `Basic ${Buffer.from("a@b.c:t0k").toString("base64")}`);
});

test("applyPage refuses when the live page moved past the mirrored version", async () => {
  const { fetchImpl, puts } = fakeConfluence({ version: 6 });
  await assert.rejects(applyPage(meta, "<p>new</p>", "m", { ...creds, fetchImpl }), /version 6 .* version 4; re-sync/);
  assert.equal(puts.length, 0);
});

test("applyPage does nothing when the body is unchanged", async () => {
  const { fetchImpl, puts } = fakeConfluence();
  assert.deepEqual(await applyPage(meta, "<p>old</p>", "m", { ...creds, fetchImpl }), { changed: false, version: 4 });
  assert.equal(puts.length, 0);
});
