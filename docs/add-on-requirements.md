# SSTT Phase 1.1

The corrected file `SSTT_Add_On_Features_Specification_Corrected.pdf` was unavailable. Both pages of the supplied 17 December 2026 add-on PDF were read, along with all three original rules pages, the original master prompt and the Phase 1.1 instructions. The latter supply the branding correction and provisional decisions. No AGENTS.md was present. Source files stay outside Git.

| Source | Requirement and location | Provisional rule | Acceptance coverage |
|---|---|---|---|
| 1, p. 1 | /admin/tokens · Tokens | Saved means Open. Wallet and Direct remain separate. Used includes labelled reservations. | Manual move, order exclusion, reload, cancellation, history |
| 1, p. 1 | /client/products/AED · ProductView | Additional demonstration terms only | Exact text, existing notes and wrapping |
| 1, p. 1 | /admin/attendance · Attendance | Specification item 13 maps to navigation link 12. Full sign-ins for both roles. Only explicit logout populates logout time. | Filters, role guard, concurrent sessions, reload and revocation |
| 1, p. 1 | /admin/settings · Settings and Support | Go Live Now overrides schedule including holidays until switched off or reset | IST boundaries, cross-tab forms and help, restrictions |
| 2, p. 1 | /admin/rates and /client/products · RateHistory | Company sale is client Buy.base. Published registry, no invented baseline. | Normalization, batch, stale save, carry-forward, reversion, historical gaps |
| 3, p. 2 | /admin/clients/new · ClientForm | Four digits and a masked one-time summary | Validation, zero prefix, masking, storage checks |
| 3, p. 2 | /first-login, /unlock and /client/security | Required password change, optional PIN change. Practice PIN after memory loss. | Confirmation, retry limit, reload, logout and access guards |

## How to verify

Use a fresh browser context for a clean demonstration. Existing data is migrated without resetting fixtures. Open the Admin tab first and a separate Client tab on the same origin for the cross-role examples.

1. In **Upload new token**, expand a Saved Token, click **Edit token**, select **Directly used by Admin**, then save and confirm. Check both counts and search Used Token by ID. Compare the admin actor with reserved and consumed order references. Reload, then review the other routing tabs. In a fresh demo, cancel pending order SSTT-5018 with a reason to see the starred unused return. Phase 1.2 keeps this reference for reconciliation and prevents reassignment. See the [Phase 1.2 requirements](requirements-matrix.md).
2. In **Live products**, open **AED** and scroll past the slabs. The additional proposed terms are configured by ID. The original review note, GBP and THB notes remain in place.
3. In **Attendance**, search the other tab's demo user, filter the login day or role, and sign out in the other tab. Only that session receives a logout time. An admin lock or password reset records a separate end reason. The specification calls this item 13. SSTT groups the existing modules differently, so Attendance is the 12th of 16 admin links after adding Trash Bin, between Commission statement and Notice flyers. Existing token and client paths retain their original order regardless of PDF numbering.
4. In **Settings**, choose 19:00 IST and save. Check the client AED request and Help FAQ. Select **Go Live Now**, supply a reason, save and confirm. Check the same form and send a local support question. Earlier closed-hours replies stay available under a disclosure. Pausing the platform takes precedence. Switch off the override and save to restore the schedule. Normal hours are Monday through Saturday from 11:30 inclusive to 19:00 exclusive, excluding configured holidays.
5. In **Update rates**, open **Rate History** and choose **Edit selling rates**. Set USDT to 100.20 and AED to 27.50 together. Save, then change only the USDT Buy field to 100.00. Compare the last two rows with **Live products → Rate History**. Try an identical numeric value, a Sell edit and a slab-only edit. None should add a row. A numerically identical save also leaves the product revision unchanged. Try a date with no changes, then clear it. On narrow screens scroll inside the comparison table.
6. In **Add new client**, use invented details. Enter a temporary password with at least eight characters, an exact confirmation and a four-digit PIN. Spaces count. Alternatively, **Generate demo credentials** fills all three fields. Review the assigned ID after saving. Only unchanged generated values can be revealed in this one-time summary. Manual entries stay masked. There is no send or copy action. Close it, sign out and sign in **in that same tab without refreshing** with the new username or ID and temporary password. You can also select the profile to fill the ID. Change the password. Keep the issued PIN or enter and confirm a different one. Sign in again, unlock, then open **Security → Lock session**. Try the PIN and reopen with a refresh. The sample profile with no issued PIN can opt in from Security.
7. On a reload or new page the original PIN is unavailable. Choose **Show practice code** on the locked screen and enter that temporary value. A fresh tab can resume the most recently enrolled active demo session. A returning tab uses its own marker. Backgrounding a PIN-enabled page locks it. An internal route change keeps it unlocked. Sign out or exhaust five attempts, then use full sign-in. If the typed password is no longer in memory, open **First login & other profiles**, select the account and use its one-time practice sign-in details.

## Boundaries and backend handoff

- The stable storage key is unchanged. A schema 2 migration initializes absent lists and token event metadata without generating historical logins, edits or prices. Existing order links and usage flags determine status. Original order-stage dates supply fixture timing when available. History sorts by successful write order, including ties. New attendance, token and rate events use the injected clock in IST to seconds. Operating hours and ledger dates still use the editable scenario clock.
- A local resume marker identifies a fictional session only. A PIN-enabled client returns to the protected client path after unlock, with the home page as fallback. Tab close has no reliable termination callback. Active means no end recorded. New attendance rows include the session deadline. Admin timers and later sign-ins reconcile elapsed deadlines for closed tabs. Expiry is distinct from logout. Older rows without known deadlines are left intact. Legacy samples without PIN enrollment allow in-tab navigation and require fresh entry on reload. Tabs synchronize through browser storage events. Simultaneous cross-process writes can race. Local storage is editable and visible through browser tools.
- Future contracts require private single-use provisioning and reset, server-verified credentials and PINs, device binding, session rotation, expiry, revocation, retry limits and recovery. The server must own role access, audit event times and retention, inventory reservations, cancellation policy, rate versions, transactional snapshots, reconciliation and approvals. No real execution, credential delivery or external messaging is connected.
- Source policy lives in `src/domain/addons.ts`, session events in `src/domain/sessions.ts`, snapshots in `src/domain/rates.ts` and the in-memory rehearsal in `src/services/demoAuth.ts`. See [domain tests](../src/domain/addons.test.ts), [browser tests](../tests/addons.spec.ts), [pending decisions](open-questions.md) and [executed checks](qa-report.md).

## File inventory

| Area | Added | Updated |
|---|---|---|
| Domain | `src/domain/addons.ts`, `rates.ts`, `sessions.ts` | `src/domain/model.ts`, `seed.ts` |
| Services | `src/services/demoAuth.ts` | `src/services/store.ts` |
| Portal features | `src/features/Attendance.tsx`, `RateHistory.tsx` | `src/features/admin.tsx`, `auth.tsx`, `communications.tsx`, `people.tsx`, `trade.tsx` |
| Shell | — | `src/app/nav.ts`, `src/app/ui.tsx`, `src/main.tsx`, `src/style.css` |
| Tests | `src/domain/addons.test.ts`, `tests/addons.spec.ts` | `src/domain/portal.test.ts`, `tests/intro.spec.ts`, `tests/flows.spec.ts`, `tests/operations.spec.ts`, `tests/review.spec.ts` |
| Documentation | `docs/add-on-requirements.md`, 15 captures under `docs/screens/phase11-*.png` | `README.md`, `docs/frontend-architecture.md`, `docs/open-questions.md`, `docs/qa-report.md`, eight refreshed admin and product screenshots |
