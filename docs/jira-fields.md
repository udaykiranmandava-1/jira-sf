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

Project: `SCRUM` (team-managed Scrum). Issue types: Story, Task, Bug, Epic.

To refresh this list, a human with Jira access can open `/rest/api/3/field` on the site.
