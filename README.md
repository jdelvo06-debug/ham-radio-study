# Ham Radio Study Buddy

An independent study site for the US Technician amateur radio exam. Work
through 35 lessons, experiment in four radio labs, review the released pool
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
