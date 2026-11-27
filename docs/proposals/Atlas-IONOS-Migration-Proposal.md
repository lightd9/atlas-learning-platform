# Atlas Learning Platform

## Hosting migration proposal

Prepared: 19 November 2026
Website: https://cbt.atlassupport.co.uk/
Proposed start: Saturday, 21 November 2026 at 00:00 GMT (UK time).
This means midnight on Friday night, as Saturday begins.

### Purpose and proposed setup

Move the Atlas application from Vercel and its PostgreSQL database from the current database provider to IONOS. Keep the existing website address, school records, users, courses, passwords, learning progress and analytics history. Video hosting remains with Mux.

- Application and database: IONOS VPS L+, with 4 CPU cores, 8 GB RAM and 240 GB storage, running Ubuntu 24.04 LTS. PostgreSQL access will be restricted to the application and authorised maintenance access.
- Email: use the existing IONOS Mail Basic service for invitations and password resets, replacing Resend. Create a dedicated Atlas sending mailbox; 4 of the existing 100 mailbox slots are currently in use.
- Backups: store encrypted database backups separately from the VPS.
- Website address: retain cbt.atlassupport.co.uk and change its hosting destination during the migration. Preserve the main website and existing email DNS records.

### Purchases and costs

- Purchase IONOS VPS L+. Budget GBP 22 per month plus a GBP 10 setup fee, excluding VAT, using the current advertised standard price. The advertised introductory offer is GBP 7 per month for the first three months; final charges are confirmed in the order summary.
- Add separate backup storage. Its cost is additional to the server package and depends on storage used.
- Use the existing Mail Basic allowance; no additional email package is planned. Mux continues under the existing arrangement.
- The one-off migration fee is separate from IONOS charges. Ongoing VPS maintenance must be budgeted separately and assigned before launch.

### Preparation before the outage

Allow 1-2 working days for server setup, a trial database transfer, email configuration and testing. Complete preparation before the proposed start. Check logins and role permissions, course editing, video playback and uploads, progress tracking, invitations, password resets, backups and HTTPS. Prepare DNS settings and the maintenance screen in advance.

Mail Basic allows 50 emails per hour during a new mailbox's first week and 500 per hour once it is older than 30 days. Configure email sending to respect the applicable limit and verify delivery before switching.

---PAGE---

# Migration window and user access

### Proposed timeline - UK time (GMT)

Saturday, 21 November 2026: 00:00-04:00 GMT.
Estimated service interruption: 2-4 hours. Reserve the full four-hour window; confirm the transfer estimate during the trial migration.

- 00:00-00:15: enable maintenance mode and stop normal application access and updates.
- 00:15-01:30: take the final database backup, transfer it to IONOS and verify the restored data.
- 01:30-02:15: switch the cbt subdomain to IONOS and verify HTTPS and routing.
- 02:15-03:00: check logins, permissions, courses, progress, video playback and email delivery using restricted technical access.
- 03:00-04:00: make the proceed/rollback decision, complete final checks and reopen the platform. Notify the client of completion.

### Maintenance screen and login restriction

At the start of the window, replace normal platform pages with a "Maintenance ongoing" screen. Block new logins and normal access for users who are already signed in. Enforce the restriction on the server and pause account, course and progress updates so the final database copy remains consistent.

Keep maintenance mode active on both the old and new deployments while the domain switches. Handle pending Mux notifications without losing them. Only the technical team will have restricted verification access. Re-enable user access after the database and application checks pass.

Suggested screen text:
"Maintenance ongoing. Atlas is being moved to new hosting. Sign-in and learning are temporarily unavailable. Expected return: 04:00 GMT on Saturday, 21 November 2026. Please check back then."

### Data protection and fallback

Retain the original database and Vercel deployment during the transition. Keep users in maintenance mode until the decision to proceed is made. If verification fails, restore the previous hosting destination and original database connection before reopening. Reopening and DNS routing will be verified before the window is closed.

### VPS maintenance responsibilities

IONOS maintains the physical infrastructure. The client must assign responsibility for maintaining the VPS, PostgreSQL and Atlas application. Ongoing maintenance is separate from the migration work. The assigned person or team must cover:

- Daily and continuous: check automated off-server database backups, uptime and backup alerts, server capacity, and application errors; respond to failures.
- Monthly: update Ubuntu, Node.js, PostgreSQL and application dependencies; review database health, logs, email delivery, disk space and HTTPS renewal.
- Quarterly: test restoring a database backup and review recovery procedures.
- As needed: apply urgent security fixes, manage application restarts and deployments, and handle outages or incidents.

Approval requested: the VPS and backup purchases and the proposed Saturday maintenance window. Confirm the assigned maintenance contact before handover. Scheduling and execution follow client approval and completion of preparation.

