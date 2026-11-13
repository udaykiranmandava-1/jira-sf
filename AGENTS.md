# Instructions for coding agents (and humans)

This repository is **Jira changes as code**. It contains no application code. Every Jira change is a
JSON file under `changes/` describing exactly one Jira REST call. When a pull request merges into
`main`, `.github/workflows/apply.yml` sends **only the change files that merge added** to Jira.

## Your job when handed a Jira ticket

Turn the request into **new** change files. Do nothing else.

1. Read the ticket. Identify every concrete Jira change it asks for (issue keys, fields, values).
2. For each change, add one file `changes/NN-<ISSUE-KEY>-<short-slug>.json`, where `NN` continues the
   numbering after the highest existing file in `changes/` (e.g. after `03-…`, use `04-…`, `05-…`).
   Files are applied in name order. Add a file for each requested change even if an older file in
   `changes/` already made it (see Hard rules: old files never run again).
3. If the request names a request ticket (the ticket you were handed), finish with one comment file on
   that ticket summarizing what the PR changes, e.g. `changes/06-SCRUM-7-comment.json`.
4. If part of the request **cannot** be done with the allowed calls below (for example global Jira
   configuration, workflows, permissions, field settings), do not try. Write
   `docs/runbooks/<ISSUE-KEY>-<short-slug>.md` explaining what a Jira admin must do, and say so in the PR.
5. Verify: `npm test` and `node scripts/jira-apply.mjs --validate` must both pass.

## Hard rules

- **Existing change files are history, not Jira's current state.** Each file is applied exactly once,
  when the PR that adds it merges, and never again. Jira may have changed since (for example, someone
  set a value back). For every change a ticket asks for, **always add a new change file**, even if an
  older file in `changes/` made the same change. Never skip a change because an older file exists, and
  never write in a comment or PR that a value "is already set" — you cannot see Jira from here.
- **Only add** files in `changes/`, and add or edit files in `docs/`. Never modify or delete existing
  change files, and never touch `scripts/`, `.github/`, `test/`, `jira-sf.config.json`, `package.json`
  or this file. CI fails factory pull requests that do.
- Never put a host, URL, email, token or query string in a change file. The runner adds host and auth.
- You cannot read Jira from here. Use only what the ticket states and the IDs in `docs/jira-fields.md`.
  If a needed ID or value is missing or ambiguous, ask on the ticket instead of guessing.
- Only projects listed in `jira-sf.config.json` (`allowedProjects`) may be changed.

## Change file format

```json
{
  "description": "What this change does and why (required, one or two sentences)",
  "method": "PUT",
  "path": "/rest/api/3/issue/SCRUM-5",
  "body": { "fields": { "customfield_10016": 3 } }
}
```

Allowed calls:

| Call | method | path | body |
|---|---|---|---|
| Create issue | `POST` | `/rest/api/3/issue` | `{ "fields": { "project": { "key": "SCRUM" }, "issuetype": { "name": "Task" }, "summary": "…" } }` |
| Edit issue fields | `PUT` | `/rest/api/3/issue/<KEY>` | `{ "fields": { "<field id>": <value> } }` |
| Add comment | `POST` | `/rest/api/3/issue/<KEY>/comment` | `{ "body": <ADF document> }` |
| Transition issue | `POST` | `/rest/api/3/issue/<KEY>/transitions` | `{ "transition": { "id": "<id>" } }` |
| Create component | `POST` | `/rest/api/3/component` | `{ "project": "SCRUM", "name": "…" }` |

Comment bodies and rich-text fields use Atlassian Document Format (ADF):

```json
{ "type": "doc", "version": 1, "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "…" } ] } ] }
```

Working examples: `changes/02-SCRUM-5-story-points.json`, `changes/03-SCRUM-5-comment.json`, `docs/examples/`.

## Pull request

- Title: `[<REQUEST-KEY>] <what changes>`, e.g. `[SCRUM-7] Set positive story points on SCRUM-6`.
- Body: the request ticket key, a list of the change files with the Jira call each makes, and any
  runbook for parts that need a Jira admin.
