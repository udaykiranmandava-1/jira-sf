# Jira field reference (site udaykiranmandava.atlassian.net)

Use these IDs in change files. The API needs the ID, not the display name.

| Display name | Field ID | Type | Notes |
|---|---|---|---|
| Story point estimate (Story Points) | `customfield_10016` | number | Must be a positive number |
| Summary | `summary` | string | |
| Description | `description` | ADF document | |
| Labels | `labels` | array of strings | Setting it replaces all labels |
| Priority | `priority` | `{ "name": "High" }` | |
| Due date | `duedate` | `"YYYY-MM-DD"` | |
| Start date | `customfield_10015` | `"YYYY-MM-DD"` | |
| Sprint | `customfield_10020` | number (sprint id) | Sprint ids are not listed here; ask on the ticket |

Projects (both team-managed Scrum; the field IDs above are shared):

| Key | Name | Notes |
|---|---|---|
| `SCRUM` | SCRUM | Request tickets for the factory live here |
| `PT` | payments-test (Payments board) | An application team's board |

Issue types: Story, Task, Subtask, Epic.

To refresh this list, a human with Jira access can open `/rest/api/3/field` on the site.
