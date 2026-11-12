import { test } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { applyRequest, checkBaseUrl, loadConfig, validateRequest } from "../scripts/jira-apply.mjs";

const config = { allowedProjects: ["PAY"], allowedHostSuffix: ".atlassian.net" };

const createIssue = {
  description: "Create a task",
  method: "POST",
  path: "/rest/api/3/issue",
  body: { fields: { project: { key: "PAY" }, summary: "Hello", issuetype: { name: "Task" } } },
};

test("accepts a create-issue request on an allowed project", () => {
  assert.deepEqual(validateRequest(createIssue, config), []);
});

test("rejects a project that is not allowed", () => {
  const req = structuredClone(createIssue);
  req.body.fields.project.key = "HR";
  assert.match(validateRequest(req, config).join(), /targets project "HR"/);
});

test("rejects issue keys in other projects", () => {
  const req = { description: "c", method: "POST", path: "/rest/api/3/issue/HR-1/comment", body: {} };
  assert.match(validateRequest(req, config).join(), /targets project "HR"/);
});

test("rejects endpoints that are not on the allow list", () => {
  const req = { description: "d", method: "DELETE", path: "/rest/api/3/issue/PAY-1" };
  assert.match(validateRequest(req, config).join(), /not an allowed endpoint/);
});

test("rejects hosts, queries and path tricks", () => {
  for (const p of ["https://evil.example/rest/api/3/issue", "/rest/api/3/issue?x=1", "/rest/api/3/../issue"]) {
    const errors = validateRequest({ ...createIssue, path: p }, config);
    assert.ok(errors.length > 0, p);
  }
});

test("requires a description and rejects unknown fields", () => {
  const { description, ...noDesc } = createIssue;
  assert.match(validateRequest(noDesc, config).join(), /description/);
  assert.match(validateRequest({ ...createIssue, url: "x" }, config).join(), /unknown field "url"/);
});

test("base URL must be https on the allowed host suffix", () => {
  assert.equal(checkBaseUrl("https://me.atlassian.net/", config), "https://me.atlassian.net");
  assert.throws(() => checkBaseUrl("http://me.atlassian.net", config));
  assert.throws(() => checkBaseUrl("https://evil.example", config));
  assert.throws(() => checkBaseUrl(undefined, config));
});

test("applyRequest adds host and basic auth itself", async () => {
  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url, init };
    return new Response(JSON.stringify({ key: "PAY-7" }), { status: 201 });
  };
  const result = await applyRequest(createIssue, {
    origin: "https://me.atlassian.net",
    email: "a@b.c",
    token: "t0k",
    fetchImpl,
  });
  assert.equal(seen.url, "https://me.atlassian.net/rest/api/3/issue");
  assert.equal(seen.init.headers.Authorization, `Basic ${Buffer.from("a@b.c:t0k").toString("base64")}`);
  assert.deepEqual(result, { ok: true, status: 201, summary: "created/updated PAY-7" });
});

test("every file in changes/ and docs/examples/ is valid", async () => {
  const repoConfig = await loadConfig();
  for (const dir of ["changes", "docs/examples"]) {
    for (const name of (await readdir(dir)).filter((n) => n.endsWith(".json"))) {
      const req = JSON.parse(await readFile(`${dir}/${name}`, "utf8"));
      assert.deepEqual(validateRequest(req, repoConfig), [], `${dir}/${name}`);
    }
  }
});
