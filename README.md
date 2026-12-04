# jira-sf

> **Agents and contributors: read [AGENTS.md](AGENTS.md) first.** Field IDs are in [docs/jira-fields.md](docs/jira-fields.md).

Jira changes as code. A pull request adds one JSON file per Jira REST call under `changes/`.
When the PR is merged, a GitHub Action sends **only the files that merge added** to Jira.

```
PR adds changes/SCRUM-retry-alerts.json  →  validate.yml (tests + validation, no secrets)
merge to main                          →  apply.yml (environment "jira") → Jira REST API
```

## Change file format

```json
{
  "description": "What this change does and why (required)",
  "method": "POST",
  "path": "/rest/api/3/issue",
  "body": { "fields": { "project": { "key": "SCRUM" }, "issuetype": { "name": "Task" }, "summary": "..." } }
}
```

- `path` is a plain API path. **Never put a host, credentials or query string in a change file**; the runner adds the host and auth.
- Allowed calls: create issue, edit issue, add comment, transition issue, create component — only on projects listed in `jira-sf.config.json`.
- One file = one call. Files are applied in name order, so prefix them if order matters (`01-…`, `02-…`).
- Files are applied once, when the PR that adds them merges. Editing or re-merging an old file does nothing; add a new file instead.
- Request tickets are closed with a comment and the label `factory-applied`, both applied on merge, so the label means the change is live.
- Examples: `docs/examples/` (never applied).

## Confluence pages

Pages that may be changed are mirrored in `confluence/pages/` (`<pageId>.xhtml` body in storage format,
`<pageId>.json` title, space and mirrored version). Only spaces in `allowedConfluenceSpaces`
(`jira-sf.config.json`) can be mirrored or changed.

```
Actions → "Sync Confluence page" → Run workflow (page ID)   →  mirror committed to main [skip ci]
PR edits confluence/pages/<pageId>.xhtml                     →  validate.yml
merge to main                                                →  apply.yml uploads the next page version,
                                                                 refusing if the live page changed since the mirror
```

After a successful apply the mirror is refreshed automatically.

## Commands

```
npm test                                   # unit tests + every example/change file is valid
node scripts/confluence.mjs validate       # validate mirrored Confluence pages
node scripts/jira-apply.mjs --validate     # validate all changes/*.json
```

## Setup (repo settings)

Settings → Environments → New environment `jira`, then add:

| Kind | Name | Value |
|---|---|---|
| Variable | `JIRA_BASE_URL` | `https://<site>.atlassian.net` |
| Secret | `JIRA_EMAIL` | the Atlassian account the token belongs to |
| Secret | `JIRA_API_TOKEN` | token from id.atlassian.com → Security → API tokens |
