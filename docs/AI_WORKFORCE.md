# SAVLINO AI Workforce — operating and release guide
Only the existing signed-in `admin` role can open **AI Workforce** at
`/admin/workforce`. Existing staff, public storefront, vendor, checkout,
DesignLab and contact intake permissions are unchanged. This is a private
work registry, **not** a new model, agent credential, public post scheduler or
claim of a running autonomous integration. The Graphic Designer responsibility
refers to the existing main/shared designer scoped to SAVLINO.

## Run real work and maintain evidence
1. Create a concise assignment draft for one of four fixed roles: Marketing
   Analyst, Graphic Designer, Website Inquiry Manager, Social Media Handler.
   State a concrete deliverable and optionally a due date. Only the authorized
   operator decides which task to queue. No draft executes automatically.
2. Queue it. When an actual authorized task begins, record **Work started**,
   select its true source, and enter the actual run/reference ID or source URL
   and concise genuine activity. During real work record progress or a blocker
   with evidence. Do not mark a scheduler wake, queued request, unanswered
   connector, simulated output, or planned action as performed.
3. For a completed work product, open the assignment's output library and
   upload actual owned/authorized PNG, JPG, WebP, MP4, PDF or CSV (max 20 MiB).
   A private file must exist before its artifact record is saved. No HTML,
   executable file, public bucket, signed public link or publication. Convert
   HTML plans to PDF; CSV is download-only and should be imported as text after
   reviewing formulas.
4. Submit for review with evidence; review private artifacts and mark the
   genuine result approved or rejected. A complete designer assignment
   requires at least one approved output and no pending artifact reviews.
   Request revision when needed. The owner can download approved output and
   copy the caption, then choose whether to post it manually on the official
   SAVLINO account. There is no post/send/payment action in this module.
5. Approve completion only after actual output/reconciliation. Archive a
   completed work item (no record destruction). Each status event appends a
   persisted, admin-authenticated receipt. Stale concurrent task edits are
   rejected. All role totals are exact database aggregates. Latest activity
   timestamps report stored receipts, not a live connection.

For scheduled Dot operations, use the existing authorized admin browser only;
never create another login, credential, public endpoint, or additional paid
integration. Dedupe via current assignments and exact run evidence before
creating another task. At a real check's start, select/queue a relevant existing
assignment; record work started only when verified work actually begins.
Record a blocker only if the access/error was genuinely observed. After the
run, record exact output or supported results in the same task and upload
actual approved source files. If the authorized browser/session is unavailable,
do not pretend a receipt was synced: retain the real run outcome privately
and reconcile once the real connection returns, clearly preserving the
original observation time in the note. UI receipt timestamps are the actual
database record time. Do not duplicate receipts for the same source work.

## Existing inquiry source
The existing website contact and product-feedback form inserts
`public.contact_messages`. The admin inbox lists source topic/status/time
first; opening one entry reads the private contact and original text. A linked
task saves its UUID, not a copy of personal details. Never copy customer
information into other role briefs, notes or marketing output. A unique linked
task is enforced by the DB. The original `handled` flag only changes when an
admin explicitly records a real resolution after a completed, reviewed
assignment; no customer message or review publication is sent. Product
feedback publication remains in existing review settings and partner
applications in Vendors & Brands. The optional phone field sends an empty
string consistent with the existing NOT NULL database schema.

## Release gate
Apply reviewed additive `supabase/migrations/015_ai_workforce.sql` only after
verifying the exact SAVLINO project and the existing counts, contact policies
and storage configuration. The three private tables and the `workforce-private`
bucket must not exist beforehand. Recheck the same counts/policies and all
three tables' RLS and ACLs after application. New tables and bucket objects
start empty: no seeded fake task, customer or agent activity. Existing data
must not be modified by migration. Database smoke script is disposable only;
never run fixture on production.

`scripts/workforce-db.test.sql` exercises genuine SQL role restrictions,
versioned state transitions, source dedup, storage constraints and legacy
media compatibility in a disposable DB. `scripts/workforce-ui.test.mjs`
uses a synthetic loopback-only backend and the actual signed-in UI; no
external delivery or production writes. Production verification should
use read-only login, exact admin-only role cards and empty/real counts first.
Do not insert fixture tasks or inquiries in production. Existing previous
Cloudflare version is the application rollback; preserve the additive private
storage/data and do not drop it if reverting the app.
