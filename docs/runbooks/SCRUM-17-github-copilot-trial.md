# Runbook: SCRUM-17 — trial install of "Integration of GitHub Copilot" on DEV

**Context:** SCRUM-17 asks for a trial of the Marketplace app **Integration of GitHub Copilot**
(<https://marketplace.atlassian.com/apps/1238327/integration-of-github-copilot>, vendor: Smart Fusion)
on the **DEV Jira site only**, to test this workflow: a Jira user creates/opens a story, assigns it to
the GitHub Copilot Agent, and the integration opens a pull request in GitHub and performs the work,
reporting back to the Jira issue.

## Why this is not a change file

Installing, authorizing and uninstalling a Marketplace app is Jira **admin configuration** done in the
Atlassian admin UI, not an issue-level REST call this repository is allowed to make. Per the ticket
comments, **no `changes/*.json` files are created for SCRUM-17**; a Jira admin performs everything
below outside this workflow.

## Scope and roles

| Role | Who (fill in before starting) | Responsibility |
|---|---|---|
| Jira org/site admin (DEV) | _name_ | Installs/authorizes/uninstalls the app; captures consent screenshots |
| Security reviewer (3PA) | _name_ | Approves gates G1–G3 below |
| Privacy/data-protection reviewer | _name_ | Approves data-flow and vendor-handling gate G2 |
| GitHub org/repo admin | _name_ | Provides trial repository, Copilot access, credentials; performs revocation |
| Pilot user(s) | _names_ | Licensed Copilot users who run the end-to-end pilot |

Hard scope rules:

- **DEV site only.** Do not install on staging or production sites during the trial.
- **No secret material in this repository, ever** — no PATs, tokens, webhook secrets, API keys or
  screenshots containing them. Credentials live only in the approved secret store; evidence
  (screenshots, scope lists) goes to the security review page/ticket, **not** into source control.
- This runbook changes nothing by itself. Each **gate (G1–G4)** below is **blocking**: do not proceed
  past a gate without the named approval recorded on SCRUM-17 or the linked review page.

## Gate G1 — 3PA / security review of the app (blocking)

The requested scopes and prerequisites are **not yet approved**; this gate is the approval checklist.
Several facts are not fully published by the vendor, so they must be **captured live during review**
and recorded as evidence — treat every "confirm live" item as unknown until seen.

- [ ] Confirm live on the Marketplace listing: exact **publisher/vendor name**, current **app
      version**, hosting model (Connect/Forge, where it runs), **trial terms** (duration, auto-convert
      to paid, data handling after trial expiry). Public listing data is incomplete; record what the
      listing and the install consent screen actually say on the day of install.
- [ ] Capture the **full OAuth/consent scope list** shown at install time (screenshot to the review
      page). The scopes requested are unapproved until the security reviewer signs them off. If the
      consent screen requests broader scopes than expected (e.g. write access beyond the trial
      project, user management, global admin), **stop** and escalate before accepting.
- [ ] Check the vendor against Atlassian's Marketplace security programs (Marketplace security
      requirements, bug bounty / security self-assessment participation; see Sources).
- [ ] Review vendor privacy policy (<https://smart-fusion.tech/jira-copilot/privacy.html>) and
      documentation (<https://smart-fusion.tech/jira-copilot/documentation.html>): data categories
      processed, **subprocessors**, availability of a **DPA**, data **retention and deletion**
      (including on uninstall / trial end), **support and incident-response commitments**, runtime
      **egress endpoints and data residency**. Any item the vendor does not state is an open question
      to the vendor and blocks this gate until answered or risk-accepted in writing.
- [ ] Decide app access policy: install for DEV site only, restricted to the approved trial project if
      the app supports project-level restriction (see Atlassian "Installing and managing app access").

**Exit:** security reviewer records approval (with the captured scope list and vendor answers) on
SCRUM-17 or the linked 3PA review page.

## Gate G2 — data-flow and privacy review (blocking)

Expected data flow for the workflow under test:

1. **Jira → vendor → GitHub Copilot:** the trial story's **title and description** (and possibly
   comments/attachments — confirm live) are transferred to the vendor service and on to GitHub
   Copilot's coding agent to perform the work.
2. **GitHub → Jira:** the integration posts back to the Jira issue a **comment containing the pull
   request link and a summary** of the work.

- [ ] Privacy reviewer confirms the observed flow matches the above; any additional fields, issue
      types or projects read by the app is a deviation — **stop** and reassess.
- [ ] Only non-sensitive, disposable test content is used in the pilot story (no customer data, no
      credentials, no production incident details).
- [ ] Vendor handling questions from G1 (subprocessors, DPA, retention/deletion, residency) are
      answered and accepted.

**Exit:** privacy reviewer approval recorded.

## Gate G3 — GitHub and Copilot prerequisites (blocking)

These prerequisites are **unapproved** and must be reviewed, not assumed:

- [ ] GitHub org/repo admin designates **one approved trial repository** (disposable or
      low-sensitivity) and confirms it supports the **Copilot coding agent** (agent enabled for the
      repository/organization; see GitHub Copilot cloud agent docs in Sources).
- [ ] Pilot users hold **GitHub Copilot licenses** that include the coding agent.
- [ ] Authentication from the app to GitHub — the following are **candidates only, not an approved
      default**. The vendor docs mention several options; **confirm live** what the app actually asks
      for, and choose the **least-privileged** option the app supports, scoped by the GitHub admin to
      the single trial repository:
      - classic PAT with `repo` scope (broadest — avoid if an alternative works);
      - **fine-grained PAT** or a **vendor GitHub App** limited to the trial repository, with
        permissions in the order of: **Actions, Contents, Issues, Pull requests — read/write** plus
        **Models — read** (confirm the exact set the app requires at configuration time).
- [ ] The chosen credential is created by the GitHub admin, stored only in the approved secret store,
      given a trial-length expiry where supported, and **never committed to any repository**.

**Exit:** GitHub admin and security reviewer approve the repository, licenses and chosen credential.

## Gate G4 — install and authorize on DEV (Jira admin, blocking)

1. In the DEV site: **Admin settings → Apps → Find new apps** (or via the Marketplace listing),
   locate *Integration of GitHub Copilot* and choose **Try it free / Install**.
2. At the consent screen, **screenshot the full requested-scope list** before accepting; compare with
   the G1-approved list. If it differs, **stop** — do not accept — and return to G1.
3. Accept only the approved scopes; the Jira admin's acceptance here is the required **admin
   authorization on DEV**.
4. Configure the app: connect the approved GitHub credential from G3 and map the app's
   project/"space" setting to the **approved DEV trial project**. The app's exact configuration UI
   and terminology are **confirmed live in DEV** (vendor docs are the guide, not the contract);
   record the actual configuration (without secrets) on the review page.
5. If the app supports restricting which projects/users it applies to, restrict to the trial project
   and pilot users (see Atlassian third-party app management docs in Sources).

**Exit:** app installed and configured on DEV only; consent evidence captured outside source control.

## Pilot: observable end-to-end test

1. A **licensed pilot user** creates a **disposable story in the approved DEV project** with
   non-sensitive test content (e.g. "add a hello-world endpoint" against the trial repository).
2. The pilot user assigns the story to the **GitHub Copilot Agent** per the app's documented
   mechanism (assignee/label/button — as confirmed during G4 configuration).
3. Verify, and record evidence (screenshots/links) on SCRUM-17 or the review page — **not** in this
   repository:
   - [ ] A pull request is opened **in the approved trial repository only**.
   - [ ] The Jira story receives a **comment with the PR link and a work summary**.
   - [ ] No activity appears in any other repository or Jira project.
4. **Stop conditions** — pause the trial and escalate to the security reviewer immediately if:
   - the app touches an unexpected repository, project or data field;
   - the consent/scope set changes after install (e.g. an update requests new scopes);
   - any credential appears in a PR, comment, log or Jira field.

## Rollback / full deprovisioning (ordered)

Run in this order; "unsubscribe" alone is **not** sufficient — the app must be **uninstalled**.

1. **Jira:** Admin settings → Apps → Manage apps → *Integration of GitHub Copilot* → **Uninstall**
   (not just cancel the subscription), then cancel the trial subscription so it cannot auto-convert.
2. **Jira:** remove any app configuration remnants, revoke any **user-level authorizations** granted
   to the app (users: Profile → Connected apps / Atlassian account → Connected apps).
3. **GitHub:** revoke the credential used — delete the PAT (classic or fine-grained) or uninstall /
   revoke the **vendor GitHub App** from the organization and trial repository.
4. **GitHub:** check the trial repository for leftover **webhooks**, deploy keys, collaborators or
   Actions configuration added by the integration and remove them; review the audit log for
   post-revocation activity (there must be none).
5. **Jira:** confirm no further comments/activity from the app on any issue after uninstall.
6. **Vendor:** request written confirmation of **deletion of retained data** per their privacy
   policy/DPA (G1 answers say what they hold); record the confirmation on the review page.
7. Clean up pilot artifacts: close/delete the disposable story and the trial PR/branch as the GitHub
   admin prefers.

## Sources

- Marketplace listing: <https://marketplace.atlassian.com/apps/1238327/integration-of-github-copilot>
- Atlassian — Installing and managing app access:
  <https://support.atlassian.com/organization-administration/docs/installing-and-managing-app-access/>
- Atlassian — Integrate apps (Jira Cloud admin):
  <https://support.atlassian.com/jira-cloud-administration/docs/integrate-apps/>
- Atlassian — Manage your users' third-party apps:
  <https://support.atlassian.com/security-and-access-policies/docs/manage-your-users-third-party-apps/>
- Atlassian — Marketplace security requirements:
  <https://developer.atlassian.com/platform/marketplace/security-requirements/>
- Vendor documentation: <https://smart-fusion.tech/jira-copilot/documentation.html>
- Vendor privacy policy: <https://smart-fusion.tech/jira-copilot/privacy.html>
- GitHub — Copilot coding agent (cloud agent via API):
  <https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-via-the-api>

**Unknowns held as gates (not assumptions):** exact consent scopes, publisher/version/trial terms at
install time, vendor subprocessors/DPA/retention/residency, the app's exact configuration interface,
and the credential type/permissions the app actually requires — each is confirmed live at its gate
above and blocks progress until approved.
