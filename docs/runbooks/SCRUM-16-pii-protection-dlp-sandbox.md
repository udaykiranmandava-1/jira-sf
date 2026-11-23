# Runbook: evaluate "PII Protection and DLP for Jira" on the Sandbox (SCRUM-16)

**Context:** SCRUM-16 asks us to research products that detect and track PII/OPII data and to
install **PII Protection and DLP for Jira** (vendor: Polymetis GmbH) from the Atlassian Marketplace
on the **Jira Cloud Sandbox** for a **30-day trial evaluation**. The required capabilities are
**detecting and masking PII in issue text and comments**. The evaluation is restricted to
**Jira admins plus 2 named testers** and the **SCRUM project only**. **No production install.**

## Why this is not a change file

Installing, configuring and uninstalling a Marketplace app is Jira admin configuration, not a Jira
REST call this repository is allowed to make. Per the ticket comments, the Jira admin team will
authorize and perform the install **outside this workflow**. This runbook is the deliverable: it
tells the admins what to do, what must be approved first, how to test, and how to roll back.

## Scope and roles

| Item | Value |
|---|---|
| App | [PII Protection and DLP for Jira (Marketplace listing)](https://marketplace.atlassian.com/apps/1225698/pii-protection-and-dlp-for-jira), vendor Polymetis GmbH |
| Environment | **Jira Cloud Sandbox only.** Never install on production during this evaluation. |
| Duration | 30-day trial. Set a calendar reminder for **day 23** to review results and decide: cancel, or request a follow-up ticket for next steps. |
| Project scope | **SCRUM project only.** No other project may be scanned or have rules applied. |
| People scope | Jira admins performing the work, plus **2 named testers** (record their names below). No wider announcement. |
| Required capability under test | Detect **and** mask (redact) PII in Jira issue text and comments. |
| Who executes | Jira admin team (org admin for Sandbox app management; site/Jira admin for app configuration). |
| Who approves | Security/privacy reviewer (3PA review, step 2) — install is **blocked** until approved. |

### Evidence record

Keep a single evidence document (Confluence page or ticket attachment) for the whole evaluation and
link it from SCRUM-16. Record there: names of the 2 testers, approval references, consent screenshot
(step 4), configuration screenshots, test results table (step 6), residual-data findings (step 7),
rollback verification (step 8), and dates for each.

## Preconditions (all must hold before step 1)

- [ ] A Jira Cloud **Sandbox** exists for the site and you can administer apps in it. Sandbox app
      management has its own flow — see
      [Manage apps for sandboxes](https://support.atlassian.com/organization-administration/docs/manage-apps-for-sandboxes/).
      **If no Sandbox exists or the app cannot be installed into it, stop and escalate on SCRUM-16;
      do not substitute production.**
- [ ] The SCRUM project exists in the Sandbox with representative (non-production or already-sanitized)
      content, or you can create synthetic issues in it.
- [ ] The 2 testers are named and recorded in the evidence record, and have Sandbox access to SCRUM.
- [ ] Nobody has placed real PII in the Sandbox SCRUM project for this test (step 6 uses synthetic
      values only).

## Step 1 — Research record (why this app)

The candidate app was selected for the required capability. From the vendor's documentation
(verify these claims during the evaluation; do not treat them as established until step 6 passes):

- Scans Jira issue descriptions, comments and custom fields for configurable sensitive-data types,
  grouped into "Check Groups" that are applied per project
  ([Getting Started](https://docs.polymetis-apps.com/pii-protection/getting_started)).
- Remediation actions include **redaction** of detected data in issues/comments, notifications,
  issue deletion, and triggering Automation for Jira webhooks
  ([Actions](https://docs.polymetis-apps.com/pii-protection/features/actions)).
- A **Site Scan** can be limited to selected projects
  ([Site Scans](https://docs.polymetis-apps.com/pii-protection/features/site-scan)).
- Built on Forge; vendor states scanning happens inside Atlassian infrastructure with egress limited
  to `automation.atlassian.com` and `api-private.atlassian.com` for Automation webhooks
  ([Data Egress](https://docs.polymetis-apps.com/pii-protection/trust/egress)).

If during the evaluation any required capability turns out to be missing, record it in the evidence
record and raise it on SCRUM-16 — comparing alternatives is then a new ticket, not an extension of
this one.

## Step 2 — Third-party app (3PA) / security / privacy review — **blocking gate**

Do **not** install until the security/privacy reviewer has signed off in writing (link the approval
in the evidence record). The review must cover at least:

1. **Scopes/permissions.** The vendor documents these Jira scopes
   ([Permissions (Jira)](https://docs.polymetis-apps.com/pii-protection/trust/permissions)):
   `read:jira-work`, `write:jira-work`, `manage:jira-project`, `storage:app`,
   `manage:jira-configuration`, `read:jira-user`, `send:notification:jira`,
   `read:jira-expressions:jira`. Note that `manage:jira-configuration` and `write:jira-work` are
   broad: the app can technically read and modify issues **site-wide**, regardless of our
   SCRUM-only configuration. The reviewer must accept this explicitly.
2. **Data egress.** Vendor states egress only to Atlassian Automation endpoints (see step 1).
   Confirm this is acceptable and that we will not configure Automation webhooks that forward
   issue content outside Atlassian during the trial.
3. **Privacy/DPA.** Review the vendor's privacy policy and data processing terms (linked from the
   [Marketplace listing](https://marketplace.atlassian.com/apps/1225698/pii-protection-and-dlp-for-jira)):
   where findings/configuration are stored, data residency, retention, and deletion on uninstall.
   If the vendor does not document deletion-on-uninstall, record that as an open risk.
4. **Incident contacts.** Record the vendor's security/support contact and our internal contact for
   the trial in the evidence record.
5. **Licensing/cost.** Confirm the 30-day trial is free for the Sandbox, what happens at expiry
   (auto-conversion to paid vs. deactivation), and that no purchase is authorized by this ticket.
6. **Automation surface.** The app can trigger Automation for Jira webhooks; agree that none will
   be created during the trial except as needed by the test plan (step 6), and only within the site.

**If the review is not approved, stop.** Comment the outcome on SCRUM-16 and close the evaluation.

## Step 3 — Install into the Sandbox (Jira admins only, after step 2 approval)

1. Follow Atlassian's Sandbox app-management flow:
   [Manage apps for sandboxes](https://support.atlassian.com/organization-administration/docs/manage-apps-for-sandboxes/)
   and [Integrate apps](https://support.atlassian.com/jira-cloud-administration/docs/integrate-apps/).
   Install **into the Sandbox**, not production — double-check the site URL in the browser before
   confirming anything.
2. In the Sandbox: **Apps → Find new apps**, search for **PII Protection**, open the listing for
   PII Protection and DLP for Jira, and choose **Try it free**
   ([vendor install steps](https://docs.polymetis-apps.com/pii-protection/getting_started)).
3. **Consent-scope capture (required):** on the authorization screen, screenshot the exact scopes
   requested **before** accepting, and compare them with the vendor-documented list in step 2.1.
   **If the requested scopes differ from the documented list, stop, do not accept, and send the
   screenshot back to the security reviewer for re-approval.**
4. Record install date and trial expiry date in the evidence record; set the day-23 reminder (scope
   table above).

## Step 4 — Configure, restricted to SCRUM

In the Sandbox, **Apps → PII Protection** (Jira administration):

1. Create one Check Group (e.g. `SCRUM-16 evaluation`) with checks for the PII types in the test
   plan (step 6): email addresses, phone numbers, and at least one custom pattern
   ([Check Groups](https://docs.polymetis-apps.com/pii-protection/features/checkgroups)).
2. Set remediation to **redact detected data** in issues/comments, plus notification to the Jira
   admins ([Actions](https://docs.polymetis-apps.com/pii-protection/features/actions)). Do **not**
   enable issue deletion or webhooks unless the test plan requires it.
3. Apply the Check Group to the **SCRUM project only**. Verify no other project is selected.
4. If you run a Site Scan, select **only** the SCRUM project in the scan wizard
   ([Site Scans](https://docs.polymetis-apps.com/pii-protection/features/site-scan)) — never
   "All projects".

## Step 5 — Verify live enforcement exists — **gate**

Before the testers start, a Jira admin creates one throwaway SCRUM issue containing a synthetic
email address (e.g. `jane.doe.test@example.com`) and confirms the app detects it and the configured
redaction/notification actually fires on create/update (not only in a manual scan). **If the app
cannot enforce on live edits in our Sandbox — whatever the docs say — record it, escalate on
SCRUM-16, and pause the evaluation** until the security reviewer decides whether detect-only is
acceptable.

## Step 6 — Test plan (2 named testers, synthetic data only)

**Synthetic values only.** Never use real names, emails, phone numbers, or any real person's data —
not even your own. Suggested values: `jane.doe.test@example.com`, `+1-202-555-0142` (reserved
fictional range), `4111 1111 1111 1111` (test card number). Include one **non-PII control** issue
(plain text, no sensitive patterns) that must produce **no** finding and **no** redaction.

Each tester executes and records results (pass/fail + screenshot) in the evidence record:

| # | Action | Expected |
|---|---|---|
| 1 | Create SCRUM issue with synthetic email in **description** | Detected; redacted per config; notification sent |
| 2 | Add **comment** with synthetic phone number to a SCRUM issue | Detected; redacted; notification sent |
| 3 | **Edit** an existing SCRUM issue to add the test card number | Detected; redacted |
| 4 | Create the **non-PII control** issue in SCRUM | No finding, no redaction, no notification |
| 5 | Create an issue with synthetic PII in a project **outside SCRUM** (e.g. PT), then delete it | **No** detection/redaction (confirms SCRUM-only scoping) |
| 6 | Run a Site Scan limited to SCRUM with the Check Group | Findings listed for the seeded issues only |

Any failure of rows 1–4, or any action observed outside SCRUM (row 5), is reported on SCRUM-16
immediately.

## Step 7 — Residual-data assessment

Automatic redaction edits the field, but the vendor notes the **original text can remain visible in
the issue history** ([Actions](https://docs.polymetis-apps.com/pii-protection/features/actions)).
After step 6, check and record for one redacted issue:

- [ ] Issue **history/activity**: is the pre-redaction text still visible?
- [ ] **Comments**: is the original comment text retained anywhere (edited-comment history)?
- [ ] **Attachments**: not claimed to be scanned for Jira by the vendor docs — confirm and record
      as a known gap if so.
- [ ] **Search/index**: does searching for the synthetic value still return the issue? Immediately
      after redaction and again the next day.
- [ ] **Notifications/emails**: did any notification email include the detected value in clear text?
- [ ] **Exports**: does a CSV export of the issue include the original or redacted text?
- [ ] **Automation/webhooks**: if any webhook fired, what payload left the app (should be none
      beyond Atlassian Automation — see egress doc in step 1)?
- [ ] **Audit logs / app findings list**: do stored findings include the matched value itself?
- [ ] **Backups / vendor data**: note that Atlassian backups and any vendor-stored findings are
      outside our control; record what the vendor documents about deletion.

These results are the core input for the day-23 go/no-go review.

## Step 8 — Rollback / uninstall (end of trial or on failure)

Order matters — cancel/deactivate **before** uninstalling:

1. **Cancel the trial subscription** for the app in the Sandbox billing/app management so it cannot
   convert to a paid subscription.
2. In the app configuration, **remove the Check Group from the SCRUM project**, delete the Check
   Group, and disable any notifications.
3. **Disable and delete any Automation for Jira rules/webhooks** created for the trial (step 4/6).
4. **Uninstall the app** (Sandbox → Apps → Manage apps → PII Protection → Uninstall), following the
   Sandbox flow in
   [Manage apps for sandboxes](https://support.atlassian.com/organization-administration/docs/manage-apps-for-sandboxes/).
5. **Verify no residue:**
   - [ ] App no longer appears in Manage apps; no PII Protection admin pages remain.
   - [ ] No Automation rules reference the app or its webhooks.
   - [ ] Trial subscription shows as cancelled (no pending charge).
   - [ ] Delete the synthetic test issues in SCRUM (and the throwaway issue from step 5).
   - [ ] If the vendor documents a data-deletion process for stored findings, trigger it and record
         the confirmation; otherwise record this as an open item.
6. **Retain the evidence record** — do not delete it; it is the output of SCRUM-16.
7. If any rollback step fails (app will not uninstall, subscription will not cancel, residue
   remains), **escalate on SCRUM-16 and to the security reviewer** with the evidence; do not force
   or improvise.

## Close-out

Comment on SCRUM-16 with: install/uninstall dates, link to the evidence record, test plan results
summary, residual-data findings, and a recommendation (adopt / reject / needs further evaluation).
Any production rollout is a **new ticket** with its own security review — this runbook authorizes
the Sandbox trial only.

## Sources

- Marketplace listing: <https://marketplace.atlassian.com/apps/1225698/pii-protection-and-dlp-for-jira>
- Atlassian — Manage apps for sandboxes: <https://support.atlassian.com/organization-administration/docs/manage-apps-for-sandboxes/>
- Atlassian — Integrate apps: <https://support.atlassian.com/jira-cloud-administration/docs/integrate-apps/>
- Vendor — Getting Started: <https://docs.polymetis-apps.com/pii-protection/getting_started>
- Vendor — Permissions (Jira): <https://docs.polymetis-apps.com/pii-protection/trust/permissions>
- Vendor — Remediation Actions: <https://docs.polymetis-apps.com/pii-protection/features/actions>
- Vendor — Site Scans: <https://docs.polymetis-apps.com/pii-protection/features/site-scan>
- Vendor — Data Egress: <https://docs.polymetis-apps.com/pii-protection/trust/egress>
