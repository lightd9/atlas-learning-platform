# IONOS hosting rehearsal

Prepared 25 November 2026. This is a test deployment before the migration planned for Friday, 27 November. The exact cutover time still needs confirmation. The older proposal's 21 November date is superseded.

## Scope

Run Atlas on the purchased IONOS VPS with an isolated PostgreSQL copy. Exercise the same application and database configuration intended for the migration, while the live application continues on Vercel and the live database continues on Neon. The final migration also replaces Resend with IONOS Mail Basic SMTP. Mux remains the video provider.

Do not switch `cbt.atlassupport.co.uk`, enable production maintenance mode, change the production database connection, redirect existing Mux webhooks, or retire Vercel during this rehearsal.

## Confirmed baseline

- Production URL: `https://cbt.atlassupport.co.uk/`.
- Vercel project: `atlas-learning-platform`.
- Production deployment: `dpl_B7g5sNbHaR51fQtiDuxoYTEqLoE6`, reported Ready; created 18 November 2026.
- Public page and `/api/health`: HTTP 200 on 25 November; health reported `ok`.
- Deployed Git revision: `b2fd21f6eed6a15d1b0d526c7210d6448320a870` on `main`, confirmed through Vercel's deployment API.
- Selected rehearsal Git revision: `1c40d31` (latest local version, explicitly requested). It is one commit newer than production, with changes across 30 files (learner screens, school screens, account flows, modal behavior, and video/progress handling). Build scripts, Prisma schema, and Next.js configuration are identical between these revisions. Record application behavior differences separately from hosting problems.
- Vercel project Node.js setting: `24.x`. Confirm the selected supported Node.js 24 release on the VPS.
- Local installed Next.js: 15.3.6. The package does not contain `node_modules/next/dist/docs/`; consult the official Next.js 15 self-hosting guide.
- Database: Neon PostgreSQL 17.12, `neondb`. Current Vercel production database endpoints were retrieved through Vercel's environment API and match the local configuration used for the read-only inventory. Runtime uses the pooled endpoint; migrations and exports use the unpooled endpoint.
- A read-only, repeatable-read inventory found 81 users, 14 schools, 12 courses, 16 modules, 18 lessons, 66 course-progress records, 115 lesson-progress records, 546 audit records, and 29 migration records. Optional course resources currently contain zero rows.
- Reported database size: 11,075,584 bytes. Measure the actual export and restore times; this size alone is not a cutover estimate.
- Active roles present: Atlas Admin, Instructor, Headteacher, Teacher, and Parent. The current schema also defines Atlas Employee.
- This PC has SSH and PostgreSQL 17 command-line tools. An SSH key exists; VPS access is not yet confirmed.

Prepared source archive: `build/atlas-ionos-rehearsal-1c40d31.tar.gz`, 41,714,834 bytes, from full revision `1c40d31adf05241aa5b8718d722818ce03267d22`. SHA-256: `98762ce4e5478c50c0ca7b9ed4e1d4668b655b71e4c87a5acdd0b8163fbfcb31`. Archive inspection found 443 entries, the package lockfile, and no environment files, Vercel configuration directory, or private key files. The archive is in Git-ignored `build/`.

## Hosting-specific findings

1. `npm run build` generates Prisma, applies migrations, then builds Next.js. Never run it against the live Neon configuration for the rehearsal. Stage only target settings, explicitly confirm both `DATABASE_URL` and `DATABASE_URL_UNPOOLED`, and keep local production env files out of the server source bundle. Generation must use normal `npx prisma generate`.
2. Email currently uses Resend. IONOS SMTP support and delivery testing are still required. Missing Resend credentials result in mocked email delivery, which is not evidence that SMTP works.
3. `AUTH_URL` is used for invitation/reset links and Mux upload origins. Give the rehearsal its own origin and authentication secret. Verify Auth.js host trust, redirects, cookies, and proxy headers behind the chosen reverse proxy.
4. Authentication updates activity and rate-limit records. Even sign-in testing must use the copied database.
5. Mux playback references can be preserved. Upload testing needs isolated test assets and a rehearsal webhook; production asset deletion and production webhook changes are outside this test.
6. There is no implemented migration maintenance mode in the current source. A server-enforced write freeze and a plan for incoming Mux notifications must be prepared and verified before cutover.

## Execution sequence

1. Obtain the VPS IP, SSH username, configured key access, actual operating system, CPU/RAM/storage, and existing services. Inspect before installing or replacing anything.
2. Record the deployed Git revision and deployment settings. Export secrets directly into a private target configuration; never put them in this document or command output. Verify the rehearsal source includes the changes the client expects.
3. Prepare the VPS with a supported Node.js runtime, PostgreSQL 17, a reverse proxy, automatic process restart, private database access, and logs. Confirm the actual server capacity first.
4. Initially expose the rehearsal only through an SSH tunnel bound to loopback. Use a separate, restricted HTTPS test hostname for the complete browser/email/webhook checks. Preserve all production DNS and email records.
5. Export a consistent snapshot through Neon's direct connection using PostgreSQL 17 `pg_dump`, custom format, a short lock-wait timeout, and no owner/ACL requirements. Keep the export private and out of Git. Record its timestamp, size, checksum, and duration.
6. Restore into a newly created, explicitly named rehearsal database using `pg_restore --exit-on-error --single-transaction --no-owner --no-acl`. Check destination identity and emptiness before restoring. Preserve IDs, password hashes, course ownership, progress, audit history, constraints, and migration history. No database reset is part of this workflow.
7. Verify source-snapshot and target counts, migrations, constraints, and important data relationships before any test writes. Record snapshot-consistent comparisons; ongoing production writes mean later live counts can differ legitimately.
8. Configure the target app, build it, start it, and check database health. Verify the running process can access only the rehearsal database configuration.
9. Prepare controlled test accounts in the copied database. Route invitations and resets only to designated test recipients; copied user contacts must not receive rehearsal messages. Configure and test IONOS SMTP, including failure handling and applicable sending limits.
10. Complete the acceptance checks below, measure export/restore/build times, and record the actual result and unresolved issues.

## Acceptance record

All VPS checks below are **not yet run**.

Local checks on `1c40d31`:

- `npx tsc --noEmit`: passed.
- `npm run test`: 191 tests passed across 25 files, but six worker startup timeouts made the run fail. This is not a full test pass.
- Single-worker fork and thread retries did not produce results and were interrupted. The complete suite remains unverified on this PC; rerun `npm run test` on the Linux rehearsal environment before accepting the release.

Current execution status: context and production inspection complete; source archive prepared; no VPS deployment, database export/restore, production DNS/configuration change, or maintenance activation performed. VPS address and SSH access are the remaining setup dependency.

| Check | Required evidence |
| --- | --- |
| Source parity | Deployed Git revision and selected rehearsal revision recorded, differences explained |
| Restore integrity | Snapshot/target counts and preserved identities, ownership, progress, analytics, constraints, and migration history |
| Application startup | Successful Linux production build, health response, application logs |
| Login | Atlas Admin, Instructor, Headteacher, Teacher, and Parent; disabled-user denial using a test copy |
| Permissions | Instructor own-course edit/preview succeeds; another owner's course denied; unauthorized API access denied |
| Courses | Published visibility, school access, drafts, modules/lessons, empty notes and resources |
| Progress and analytics | Test progress persists after restart and appears correctly in school/personal views |
| Mux | Signed playback; isolated upload lifecycle and authenticated rehearsal webhook |
| Email | Controlled invitation/reset delivered through IONOS; links resolve to the test origin; failures are visible |
| HTTPS and navigation | Valid certificate, correct auth cookies/redirects/proxy headers, desktop/mobile smoke checks |
| Recovery | Automatic process restart, successful private backup and restore, logs and monitoring checks |
| Migration readiness | Maintenance blocks pages, new/existing sessions and write APIs; pending webhooks handled; cutover/rollback order verified |

## Cutover boundary

The rehearsal copy will become stale as users keep using production. It must not become the final production database. At Friday's separately confirmed window, freeze production writes, take a fresh final snapshot, restore and verify it, switch the `cbt` destination, verify HTTPS and routing, and reopen only after the proceed decision. Keep the old environment available for rollback. A rollback after reopening needs a data reconciliation plan; simply switching back would lose new IONOS writes.

Ongoing VPS maintenance remains a responsibility the client must assign; the earlier chat explicitly separates it from this migration work.

## References

- [Existing migration proposal](proposals/Atlas-IONOS-Migration-Proposal.md) (older schedule).
- [Next.js 15 self-hosting](https://nextjs.org/docs/15/app/guides/self-hosting).
- [Neon dump/restore guidance](https://neon.com/docs/import/migrate-from-postgres).
- [Operations runbook](OPERATIONS.md).
