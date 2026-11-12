# Runbook: prevent negative story points

**Context:** SCRUM-5 had a story point estimate of -1, which blocked metric ingestion into Redshift.
The data fix is in `changes/02-SCRUM-5-story-points.json`. This runbook covers the second half of the
request: "update global configuration so negative values are not possible."

## Why this is not a change file

Jira Cloud number fields (here `customfield_10016`, "Story point estimate") have no built-in minimum,
and the public REST API has no call for "make this field reject negatives". It is admin configuration.

## Options (needs a Jira admin)

| Option | Where | Prevents or detects | Notes |
|---|---|---|---|
| **Automation rule** (recommended) | Project settings → Automation | Corrects right after the edit | Trigger: *Field value changed* (Story point estimate). Condition: `{{issue.Story point estimate}} < 0`. Actions: set the field back to empty (or 0) and add a comment asking for a positive estimate. Works in team-managed and company-managed projects. |
| **Workflow validator** | Workflow → transition → Validators | Blocks the transition | Company-managed projects only; a "value ≥ 0" check usually needs an app (e.g. ScriptRunner, JMWE). Only checks on transitions, not on inline edits. |
| **JQL check** | Saved filter or scheduled job | Detects | `"Story point estimate" < 0` lists offenders; can feed a dashboard or alert. |

## Verify

After the rule is in place, set any SCRUM story to -1: within a few seconds it should be reset and get the comment.
