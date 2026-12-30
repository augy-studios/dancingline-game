# Open accounts and edit links (job "accounts")

Code is in S/wt/accounts (S = /tmp/claude-0/s/758853651028/scratchpad), not committed. It can be lost with S.

## Done
- Server: register works at once and signs in; block/unblock; sharing, songs and sending need a session; owner_id with takeover of old device-key rows; edit link, send, look, accept, decline (api/_lib/{owner,checked,edits,diff}.js, api/levels.js, api/auth, api/admin/users.js). No new function files.
- Page: sign-in in the share window, "My shared levels", edit link section, changes window, look without saving, opening an edit link (js/editor/{sheet,online,changes}.js, main.js, edit.js two guards, cloud.js, session.js, account.js, admin.js, editor.html, editor.css, sw.js).
- migrations/007 (untracked file, NOT run): needs one addition, see below.
- Tests: accounts, made-levels, taps pass; new tests/edits.test.mjs passes.

## Left
- Browser check S/acc-e2e (serve.mjs on port 8152, e2e.cjs): first half passed, rerunning after a stand-in fix. Look at the pictures.
- 007: add `update public.dancingline_users set is_approved = true where not is_approved and last_login_at is null;` (accounts that were waiting would otherwise count as blocked; safe to run again as registering now sets last_login_at).
- README.md (set up steps 4) and main-site/README.md (rows for the 3 new js files and api/_lib, shared levels section, API table).
- Run all tests once.

## Choices
- Register limits: 20 tries an hour, 8 new accounts a day per address. Usernames checked with word-filter.
- Blocking also declines that account's waiting changes. Admins can't accept others' changes.
- A sent note has rude words starred, not refused. At most 30 waiting changes a level.
- Accept keeps the old version on the device as "<name> (before the change)".
