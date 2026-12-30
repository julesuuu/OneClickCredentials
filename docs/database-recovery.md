# Database upgrade and recovery drill

**Current demo policy · 31 December 2026:** Daily backups retain the encrypted
PostgreSQL dump for seven days. The dump includes photo references only.
Students can upload a new photo if a restored reference is stale. File archives
mentioned in earlier drills are historical.

**27 December 2026 · `c164feb` · A7 local results**

Both backups restored exactly. **Keep a verified pre-upgrade backup** if the
previous release needs to remain available. The final migration removes the
link from an upload to a payment. Deploying older code alone cannot restore it.

## What was tested

Two disposable PostgreSQL 17.12 clusters on one development machine served as
source and recovery target. PostgreSQL 18.3 client tools created and restored
custom-format archives. Prisma 7.10.1 used direct connections. No shared
database, student data, live payments or external file contents were involved.

| Scenario | Tables | Rows including migration history | Archive | Dump | Restore | Restore through comparison and first ORM read |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before upgrade (`77f2def`, 29 migrations) | 18 | 4,590 | 88,375 bytes | 63 ms | 68 ms | 289 ms |
| After upgrade (`c164feb`, 31 migrations) | 19 | 5,642 | 103,569 bytes | 60 ms | 75 ms | 392 ms |

These are single runs with pre-created target databases and local storage.
They exclude provisioning, archive transfer, application startup, reconciliation
and traffic cutover. They cannot establish production recovery time.

### Migration and data integrity

- Used `77f2def`, the parent of the checkout-attempt migration, as a historical
  fixture. Its deployment status is unknown. Verified 29 applied migrations
  before seeding. A separate empty database took all 31 migrations.
- Seeded 100 students, 1,000 requests with one item and one payment each,
  1,050 payment events, 200 appointments, 100 notifications and one linked
  synthetic upload. Five payment statuses had 200 records each.
- Applied `20261222000100_checkout_attempts` and
  `20261223000000_remove_payment_uploads`. All existing application row IDs
  and retained fields matched the original snapshot. The upload row remained;
  its retired `paymentId` was present only in the old schema and its restore.
- Verified 1,050 attempts: 200 completed, 750 inactive (including 50 historical
  sessions) and 100 unknown. Every current attempt matched its payment and
  provider session. Cash selection matched the seeded channels.
- Payment amounts summed to PHP 100,000 across all statuses. The paid subset
  totaled PHP 20,000. Every request joined to its user, item and payment with
  matching amounts. No unvalidated foreign keys were found.
- Compared every public table as ordered JSON rows against its own pre-dump
  snapshot, including migration history. Both restores matched. Prisma reported
  no schema drift on the clean install, upgrade or either restore.
- Ran each revision's student transaction query against its matching restored
  schema using the corresponding generated Prisma client and a local adapter.
  Each returned 10 correctly assigned requests per student, including two paid
  requests. This did not exercise the complete deployed builds or Accelerate.

### Recovery boundary and failure test

The latest restored notification was created at 02:24:21.923 UTC. A marker
written after the new backup at 02:25:28.518 UTC existed only on the source
(101 notifications versus 100 restored). The marker demonstrates the snapshot
boundary. The interval between writes does not measure the backup schedule.
Any later payments must be reconciled before reopening checkout.

Restoring only the first 80% of the archive into another empty database failed
with an end-of-file error and exit code 1. Single-transaction restore left zero
public tables. The original archives were untouched during this failure test.
Temporary databases, test scripts and archives were removed after verification.

## Shared testing database rehearsal · 28 December 2026

At 07:59 UTC, a read-only dump of the synthetic testing database (PostgreSQL
17.2) restored into a disposable PostgreSQL 17.12 container with networking
disabled. The demo was untouched. The source comparison used a separate
read-only snapshot; all ordered JSON rows matched the restored copy.

- All 19 public tables and 67 rows matched, including 31 migrations, three
  test users and zero sessions. The completed request joined to its completed
  pickup and paid payment, with both amounts equal to ₱150.
- The 49,103-byte custom archive took 7.073 seconds to create. Provisioning
  took 1.244 seconds, restore took 134 ms and the total from provisioning
  through SQL verification was 1.645 seconds. This excludes application
  startup, traffic changes, payment reconciliation and file recovery.
- The first restore encountered a schema conflict. `pg_restore --list`
  showed a `SCHEMA - public` entry. On a **new disposable target only**,
  verify the schema is empty and remove that empty schema with `RESTRICT`
  before restoring an archive that creates it. Never clear a shared target.
- The source contained zero uploads and zero avatars. A separate local drill
  restored synthetic upload metadata into another database and extracted a
  separately archived file into an empty directory. The restored key, size
  and bytes matched. This does not establish UploadThing recovery coverage.
  The disposable databases and temporary archives were removed.

Prisma reported zero retained daily backups and zero days of daily retention
for both Development and the testing database. Both offered point-in-time
recovery from approximately 19:57 UTC on 27 December to 07:47 UTC on
28 December. These were observed windows, not guaranteed recovery limits.
No managed restore was run. Before school use, verify the production resource,
test managed recovery and external storage, agree on downtime and data loss
limits, and record alert acknowledgment and registrar approval.

## Encrypted demo restore · 30 December 2026

After PR #182 (`d5a50a7`), a manual run of the private backup workflow
produced a matching encrypted database and file archive. The configured
backup endpoint matched the Neon `main` branch. Both downloaded ZIPs matched
GitHub's SHA-256 digests. Both archives decrypted with the exported recovery
key in a temporary GnuPG home.

The database restored in one transaction into an empty PostgreSQL 18.7
container with networking disabled. All 20 table counts (330 rows, including
migration history) matched a separate read-only source query during the run.
All 37 completed migration names and checksums matched the repository.
Payment totals, including paid and refunded amounts, matched. No requests
lacked owners, no payments or appointments lacked requests, and no public
schema constraints were unvalidated. Both recovered files (54,823 bytes
total) matched the manifest sizes, SHA-256 hashes and restored references.

The successful container run took 1.254 seconds. From download start through
verification took about 94 seconds, including a local verification script
retry to parse multiline JSON. Neither measurement includes production
cutover. Temporary archives, plaintext, keyring and container were removed.
The run ID and archive digests are in the private drill record.

This drill checked counts and selected integrity conditions. Full row equality,
managed point-in-time recovery, file re-upload, application cutover and the
next scheduled run remain unverified. Recheck the backup target and repeat
the drill when changing database providers.

## Staging recovery runbook

1. **Set the decision criteria.** Have operations and the registrar agree on
   maximum downtime and acceptable data loss. Record who can authorize cutover,
   the incident contact, the release SHA and the last verified restore point.
   Identify separate recovery sources for uploaded files, database roles,
   grants, secrets and platform configuration.
2. **Prepare the backup.** Use a direct connection and the approved backup
   service. Verify retention, encryption and point-in-time recovery coverage.
   Record the snapshot time, migration count, row counts and totals by payment
   status. For an exact comparison use a consistent snapshot or pause writes.
3. **Rehearse the upgrade.** Restore the previous snapshot into a disposable
   staging database. Check the active Prisma config and migration directory:
   changing `--schema` alone may still select the current migration directory.
   Verify migration history before running `prisma migrate deploy` on the copy.
   Stop for drift, unapproved data loss or mismatched payment totals.
4. **Restore separately.** Start timing before provisioning. Keep the source
   untouched. Use a new empty recovery target, disable outbound jobs and
   prevent checkout traffic. For a local drill with PostgreSQL service aliases
   and a protected archive directory, the equivalent commands are:

   ```sh
   pg_dump --format=custom --file="$ARCHIVE" --dbname="service=drill_source"
   pg_restore --list "$ARCHIVE"
   pg_restore --exit-on-error --single-transaction --no-owner --no-acl \
     --dbname="service=drill_empty_target" "$ARCHIVE"
   ```

   These flags assume a local test owner. Validate production roles and grants
   independently. A successful archive listing alone does not verify recovery.
5. **Validate before cutover.** Compare schema, migration history, row counts,
   relationships, current checkout attempts, paid and refunded amounts and the
   latest committed reference. Check the matching release's student transaction
   page and registrar queue. Confirm file availability independently.
6. **Reconcile payments.** Compare provider activity since the restore point
   with payment events. Keep uncertain attempts on hold. Follow the
   [payment recovery checks](payment-recovery-verification.md) for unmatched
   settlements. Never initiate a new charge to reconstruct a missing record.
7. **Decide and record.** Send a synthetic reconciliation alert through the
   staging channel. Record acknowledgment and escalation times. Reopen writes
   on one approved target only after validation. If reverting, pair the older
   release with its compatible snapshot and account for every later write.
   Retain incident evidence according to policy.

**Open A7 items:** No approved recovery objectives, on-call recipient or
staging alert destination were supplied for this drill. Managed backup recovery,
deployed build compatibility, alert acknowledgment and cutover timing remain
unverified. Keep the [release checklist](superpowers/plans/2026-12-27-system-readiness.md)
open until those results are recorded.
