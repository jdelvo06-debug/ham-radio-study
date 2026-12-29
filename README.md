# Ham Radio Study Buddy

An independent study site for the US Technician amateur radio exam. Work
through 35 lessons, experiment in eight radio labs, review the released pool
and take practice exams. Visit [Ham Radio Study Buddy](https://hamradiostudy.org). See [source credits](NOTICES.md) and [copyright](LICENSE).

## Run locally

Use Node 22, npm, Python 3 and a current Chrome installation. No account or
cloud credentials are needed for guest study.

```sh
npm ci
npm run build
npm start -- --port 3187
```

Open http://127.0.0.1:3187. Guest saves are origin-specific. Export in
Settings before switching browsers or ports. Stop the server before rebuilding.
For development use `npm run dev -- --port 3187`.

## Check a release

Run `npm run lint`, `npm run types`, `npm test` and `npm run build`. The audit
uses a hash-pinned, text-only NCVEC reference. When the February 19 DOCX is
present at `audit/pool.docx`, it also checks the original digest and every
paragraph against the release. With the production server running, set
`PLAYWRIGHT_BROWSERS_PATH=0`, install Playwright Firefox with
`npx playwright install firefox`, then run the browser scripts in
[checks](.github/workflows/checks.yml). PREVIEW can override the local URL.
The account suite uses isolated browser contexts and a simulated API.
It never uses live credentials. Run live access and delivery checks separately.

## Optional accounts

Use only a dedicated new Supabase project. Keep signups disabled until the
migration, private invitations and before-user-created hook are in place.
Register the check_invite hook and configure verified email, short-lived
eight-digit codes, custom SMTP, exact site and callback URLs, and optional
Google OAuth with PKCE. Do not use a service-role key in this site.

Server configuration uses STUDY_URL, STUDY_KEY (publishable), STUDY_ORIGIN
(exact origin), STUDY_HTTPS_HOST and STUDY_INVITE (the matching lowercase,
trimmed address digest). Only set STUDY_GOOGLE to enabled after configuring
a separate Google client. Keep all values out of source and CI. Hosted
deployments require platform-level access protection before uploading
anything to preview. Automatic Git deployments are disabled.

Production requires the production environment and exact canonical HTTPS
origin. Apply the public registration migration only after validating the
protected preview. It permits new email identities while retaining email
verification, session checks and owner-only access. Keep the invitation
digest scoped to the protected preview. Do not copy it to production.
Google remains opt-in per environment. Use separate host-only cookies and
exact callback paths. The same account can sync across origins, but guest
saves and unfinished exams remain with their original browser and origin.

Signed-in changes queue in a separate browser save. Revision checks and
three-way merges protect offline changes. Incompatible edits require a choice.
A running exam stays on its device. Guest data is imported only by request.
Keep version 1 backups private. Contact support through the Contact page for
account deletion or accessibility assistance.

## Download and review

In Settings choose **Download offline course**. To use the site as an app, install
it through your browser and download materials in that window. Modern browsers
need a secure origin or loopback, service workers, Web Locks and Cache Storage.
The generated package uses the same React lesson, quiz, lab, exam and save
components as the online site. Build it again after changing course content.
The package version covers the assets, route list and worker code. Settings
can check for an update, replace a download or remove just the public assets.

The worker downloads seven public assets without cookies. Each must match the
build digest, media type and public caching rules. A separate pointer selects
the complete version only after verification. Never put account, traffic,
HTML, Next router responses or user data in this list. A failed navigation
to a supported study route can open a minimal local shell. Queries, private
endpoints and unknown routes bypass the fallback. Once the download is ready,
study routes stay in the open tab even when the browser misses an outage. A
verified account queues changes there and retries sync on reconnect or during
the regular sync check. Figures come from the verified download until an explicit
update or removal. A cold offline launch uses the guest
store, leaving the account queue alone until online session verification.
There is no background sign-in. Reconnect and use **Return to online site**.
Always keep private backups as browsers can evict saved data.

Use `PREVIEW=http://127.0.0.1:3190 npm run phase14` for isolated Chrome
checks, and the same prefix with `npm run install-check` for temporary Chrome
and Firefox profiles with a stopped test origin. Both require loopback.
Set EVIDENCE to an existing directory for browser screenshots.

After reopening an installed course online, the current tab may still be
loading study pages when the account shows Saved. Keep it open. If loading
fails, reconnect and choose **Retry study pages** in the same tab to continue
the selected session. Exam timers continue. Use `npm run startup` with the
same loopback prefix to test delayed startup, dropped connections, a failed
script request, keyboard retry and account-only saves with an isolated fixture.

Run `npm run rollback` with the same loopback prefix and release `195da07`
available in local Git history. It reads the released and working models in
separate bundles and checks guest saves, account queues, synced progress and
exported backups after visiting all eight labs. The URL selects the four new
labs. Version 1 saves retain the most recent original lab selection, or the
transceiver by default, so earlier readers can still load the learner’s work.

### Study models

Today's plan favors questions missed most recently in each learner's record,
then due recalls and unseen questions. It uses the latest outcome per active
item and the largest group of unresolved misses. Flashcards contribute to
recall, never to practice exam scores. Readiness includes up to three recent
exams free of withdrawn items. Archived history stays available. Three passes
is a practice goal and carries no prediction of exam success.

The lab controls simulate signals locally. Short, optional audio previews use
noise and a sine tone. No transmitter, microphone or real station lookup is used.

- [ARRL repeater guide](https://www.arrl.org/files/file/On%20the%20Air%20Email/Unlock%20Repeaters.pdf) covers output, signed offset and CTCSS. The hill site is fictional.
- [Short dipole radiation pattern](https://tentzeris.ece.gatech.edu/antennas.pdf#page=19) gives the idealized sine-squared intensity. The lab ignores terrain and polarization.
- [UC Irvine RF formulas](https://hie.eng.uci.edu/rf-toolbox/formula-reference/) relate reflection coefficient, VSWR and reflected fraction. Use real positive impedances and zero cable loss here.
- [Oregon State wave interference](https://lipa.physics.oregonstate.edu/sec_phase_diff.html) explains phase from path difference. The lab assumes equal amplitudes and zero phase shift at the wall. It demonstrates fading, with no prediction of real coverage.

## Technician pool monitor

A future Orca task can run the following command in this checkout. It needs
Python 3 and curl. Scheduling and notifications are separate decisions.

```sh
python3 -B audit/monitor.py --dry-run
```

The public [NCVEC Technician release](https://www.ncvec.org/index.php/2026-2030-technician-question-pool)
and eight pinned release files are compared with
`audit/technician-baseline.json`. The corrected February 19, 2026 DOCX and all
three individual figure files match the archived course sources. Page checks
ignore navigation, markup, whitespace and contact edits. File changes use
byte digests so even a re-export can require review. For a changed corrected
DOCX the monitor also compares question IDs, keys, references, text and choices
with `audit/official.txt`. New download links are reported for human inspection
and never fetched automatically. The monitor only reads public URLs and prints JSON.

- `unchanged` means all checked sources matched.
- `human_review` means inspect the listed dates, links and affected IDs before
  changing any baseline or content. Verify corrections, withdrawals, figures
  and effective dates against NCVEC. Run the content audit and legacy,
  synthetic withdrawal and sync tests before proposing any release.
- Pass the last complete notice ID with `--previous ID` to mark an identical
  result `duplicate`. A future caller must retain that ID separately.
- `incomplete` exits 2. Check source availability or format and retry. Preserve
  prior notices and review any partial changes. Never infer no changes from a
  failure. The monitor has no authority to edit or publish the course.

`python3 -B tests/monitor_test.py` runs offline fixtures. They also run in
`npm test`. No monitor schedule, state writer or delivery destination is configured.
