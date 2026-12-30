# Open accounts and edit links (job "accounts")

FINISHED. Code is in S/wt/accounts (S = /tmp/claude-0/s/758853651028/scratchpad), NOT committed, so it can be lost with S.

## Done
- Server: register works at once and signs in; block/unblock; sharing, songs and sending need a session; owner_id with takeover of old device-key rows; edit link, send, look, accept, decline (api/_lib/{owner,checked,edits,diff}.js, api/levels.js, api/auth, api/admin/users.js). No new function files.
- Page: sign-in in the share window, "My shared levels", edit link section, changes window, look without saving, opening an edit link (js/editor/{sheet,online,changes}.js, main.js, edit.js two guards, cloud.js, session.js, account.js, admin.js, editor.html, editor.css, sw.js).
- Both READMEs.

## Checks run
- node --test tests/*.test.mjs: 237 of 237 pass (new tests/edits.test.mjs).
- Browser run S/acc-e2e/e2e.cjs (390x844 and 1280x720, light and dark, in-memory Supabase): whole flow passed, pictures looked at.

## Left
- Merge into main.
- Run migrations/007 (untracked file, NOT run; it now also lets in accounts that were still waiting) on Supabase BEFORE deploying: the new code needs its columns and table.
- Not checked: real Supabase/PostgREST, a real phone, sw.js offline, the admin page's Block buttons in a browser (tested at the API only).

## Choices
- Register limits: 20 tries an hour, 8 new accounts a day per address. Usernames checked with word-filter.
- Blocking also declines that account's waiting changes. Admins can't accept others' changes.
- A sent note has rude words starred, not refused. At most 30 waiting changes a level.
- Accept keeps the old version on the device as "<name> (before the change)".
- The waiting count on the editor's list updates when the list is drawn (page load, leaving a level), not live.
- The admin Accounts list still shows 200 at most (blocked first, then newest), with no search.
