# SSTT client creation and sign-in · 18 December 2026

The previous summary generated unrelated examples after saving. Reproduced login rejection with the displayed password and success with the entered password. The [updated form](screens/phase11-client-create-390.png) now generates credentials before submission on request. The summary reveals only unchanged generated values. Typed values remain masked. Reload clears the in-memory password and PIN, with practice sign-in available through the profile list. See the [updated walkthrough](add-on-requirements.md).

- [Policy and service tests](../src/domain/credentials.test.ts) cover the eight-character minimum, exact matches, spaces, leading zeroes, rejected duplicates, resets and first login. [Browser tests](../tests/credentials.spec.ts) cover confirmation edits, clipboard paste, simulated silent autofill, long passwords, regeneration safeguards, repeated submission, sign-out and recovery. A separate simulated storage failure produced no success or client record. Retry saved one account.
- Chromium exercised the complete generated-credential workflow at 320, 360, 375, 390, 412, 430, 768, 1024 and 1440 px using locally served HTTP and HTTPS test origins. An additional Edge check covered silent autofill, first login and recovery. No physical phone, native password manager or deployed service was tested.
- Final run passed TypeScript, ESLint, 29 Vitest tests, 52 Playwright tests and the production build. Vite completed in 5.38 seconds. All credentials and workflows are demonstration-only.

---

# Earlier SSTT Phase 1.1 pre-release audit · 18 December 2026

**Scope** · Review against `82a9669` and the Phase 1.1 master prompt. The Downloads copy of the prompt matched the pasted version. The exact corrected PDF was unavailable. The available 17 December two-page specification and the master prompt both contain the AED wording used by the app, allowing for line wrapping. Comparison against the corrected PDF is still pending. See the [requirement map and walkthrough](add-on-requirements.md).

## Findings and corrections

1. **Availability and support.** At the 19:00 cutoff the same system notice appeared twice. Switching on Go Live Now left a closed-hours reply looking current. [Before](screens/phase11-support-before.png) and [after](screens/phase11-support-after.png) show the same conversation at 320 px. The current message appears once while closed. Older replies remain accessible by keyboard under a disclosure. The platform pause now has a distinct header and confirmation even with an override selected. Pausing blocks requests.
2. **Token controls.** At 320 px four filters spread across three rows. Expanded records lacked field labels, and moving the selected record could lose focus. The [mobile controls and details](screens/phase11-token-details.png) now use two equal-width columns for filters and a responsive definition list. The edit action stays with its record. After a successful save focus returns to the selected filter. See [Saved](screens/phase11-saved-390.png), [editor](screens/phase11-token-edit-1440.png) and [Used](screens/phase11-used-1440.png).
3. **PIN feedback.** A generic browser pattern message gave insufficient guidance. The shared field now associates [four-digit validation](screens/phase11-pin-error.png) with its input. Wrong attempts clear and refocus the input. An intermediate run exposed an old warning alongside a fresh validation error. Shared forms clear stale submission feedback on edit or invalid submission. The retry test enters each incorrect PIN again and checks that an empty submission leaves the attempt count unchanged.
4. **Attendance.** Closed tabs could leave active rows indefinitely. New session records carry their actual deadlines. An admin timer or later login reconciles elapsed deadlines without generating a sign-out. Pre-existing rows without known deadlines retain their recorded facts. [Attendance](screens/phase11-attendance-390.png) is specification item 13, rendered as link 12 of 15 in SSTT's grouped menu. The earlier walkthrough misstated this position. Existing navigation order is unchanged.
5. **Rate integrity.** Re-entering the same number with different decimal formatting increased the product revision, unnecessarily invalidating pending reviews. Unchanged product data preserves its revision and timestamp. The editor clears its unsaved state, and substantive changes still invalidate stale quotes. [Admin](screens/phase11-rates-admin-1440.png) and [client](screens/phase11-rates-client-390.png) show the same two updates with role-specific visibility.
6. **Short-screen motion.** Skipping the intro at 320 × 568 briefly produced a 570 px document. The credit now moves within its padding. The intro, original logo, ELVRIX TechSolutions™ credit, navigation structure and design tokens were retained. [Mobile login](screens/login-390.png) and [desktop login](screens/login-1440.png) show the final layout.

## Coverage and visual review

- **Group 1** · The fixture moved from 11 Saved and 5 Used to 10 and 6 after manual use. Verified confirmation cancellation, search, reload, routing pools, duplicate and stale edits, reservations, consumption, synthetic references and eligible returns. [AED terms](screens/phase11-aed-390.png) remain beneath the original workspace using the shared note style. GBP and THB details remain available. Checked role isolation, one row per full login, exact IST formatting, search, filters, empty results, concurrent sessions, revocation and targeted logout. Exercised Monday–Saturday schedule boundaries at 11:29, 11:30, 18:59 and 19:00 IST, Sunday and holidays, [Go Live Now](screens/phase11-override-1440.png), reload, cross-tab synchronization, support, pause, locks and product restrictions.
- **Group 2** · Verified client Buy base as the provisional selling side, one snapshot per changed batch, carry-forward, newest first with ties, numeric precision, rejection, no-op, opposite-side and slab changes, historical names, suspended products and pre-publication gaps. Both roles can filter by date. A focusable table contains horizontal scrolling, with sticky dates and right-aligned rates. Tested ArrowRight at 320 px and checked that the page stayed still.
- **Group 3** · Checked [client creation](screens/phase11-client-create-390.png), zero-prefixed PINs, invalid lengths and characters, inert credentials preview, [first login](screens/phase11-onboarding-390.png), mandatory password change, optional PIN replacement, confirmation mismatch, rejection of the previous PIN, [unlock](screens/phase11-unlock-390.png), reload, new tab, background lock, expiry, retry limit, logout, legacy profiles and credential storage checks.
- **Regression** · Inspected rendered pages from both menus and detail routes. [Client](screens/client-home-1440.png) and [admin](screens/admin-overview-1440.png) dashboards retain the original visual hierarchy. Verified guarded routes, product management, slabs, buy/sell simulations, domestic calendar and filters, wallet and account statements, [client actions](screens/admin-clients-390.png), ledger-matched watermarked PDFs, groups, commissions, notices, help, settings, modals, drawers, loading, offline and recovery states. No live operation or delivery was added.
- **Responsive** · Chromium covered 36 routes × 11 sizes and 11 add-on states × 11 sizes. Widths and heights were 320 × 568, 360 × 640, 375 × 667, 390 × 844, 412 × 915, 430 × 932, 768 × 1024, 1024 × 768, 1280 × 800 (720 for add-ons), 1440 × 940 and 1920 × 1080. Inspected desktop and mobile captures plus [tablet](screens/admin-tablet.png) and [laptop](screens/client-laptop.png) layouts. Scrolling remains available on long forms. Mobile emulation included safe-area overrides, a 390 × 681 viewport and a reduced 320 × 252 PIN viewport.
- **Motion and access** · Tested fresh visits, hard reload, repeated refresh, centering, cleanup, skip, reduced motion, disabled CSS animation and missing image. A separate normal-motion check measured login bounds and centered intro across the 11 widths, with an observer during internal PIN lock, unlock and onboarding at 390 px. Automated axe scans covered login, both menus, mobile dialogs and drawers, and the 11 add-on states. Checks included keyboard focus, form errors, touch targets and contrast. These checks do not certify WCAG compliance.

## Final execution

| Check | Final result |
|---|---|
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run lint` | Passed |
| `npm.cmd test` | 22 passed in 2 files including domain and store integration |
| `npm.cmd run build` | Passed, Vite 5.30 s, initial JavaScript 135.99 kB gzip and CSS 8.71 kB gzip |
| `npm.cmd run e2e` | 38 passed in 1.6 minutes on Chromium, including the revised PIN retry test |
| Edge 159 smoke check | 11 intro and login sizes, internal lock, unlock and first login passed |
| Git | Reviewed status, tracked diff statistics, untracked paths and staged set. Whitespace check passed. |

No page-wide horizontal overflow, inaccessible action or unresolved overlap was found in the tested views. The additional 35-route control check at 320, 768, 1024 and 1440 px flagged only the decorative wave inside the wallet mask. The wallet controls remained in bounds. Console monitoring found no warnings or errors in the monitored sweeps. Local smoke samples measured LCP of 216 ms on login and 144 ms on the client dashboard. These are local observations.

## Release boundaries and files

- Reviewed the [file inventory](add-on-requirements.md#file-inventory), including the shared UI, sessions, store, product snapshots, portal components, focused regression tests and captures. The existing versioned demo store and migration preserve fixture relationships. No dependency, original logo or intro asset changes. All 24 ignore probes passed. The two credential-pattern matches were synthetic sample prefixes. No real secrets, source documents, environment files, dependency trees or build artifacts were found among candidate paths.
- Physical phones, actual software keyboards, installed PWA termination, Safari/WebKit, Firefox and assistive technology were not tested. Both tested browsers use Chromium. Visibility and keyboard-height changes were simulated. True empty attendance cannot be reached through normal admin sign-in because the sign-in itself creates a record. Empty filter results were tested.
- [Pending client decisions](open-questions.md) include token reversals, attendance policy, schedule override scope, the selling-side definition, history eligibility, PIN change and expiry rules. The demo uses 24 hours and five attempts. Custom passwords and PINs stay in memory. A temporary practice code is used after reload. Browser storage is editable and simultaneous cross-tab writes can race. Production authentication, external messages and financial transactions remain outside this demonstration.
- Ready for review of the demonstration build. The corrected PDF and open decisions still need confirmation for client sign-off. No staging, commit, push or deployment. Suggested commit message is `feat: add SSTT token management, attendance, rate history and mobile PIN demo flows`.

---

## Earlier Phase 1.1 QA · 18 December 2026

## Scope and baseline

Started on clean main at `82a9669`. The exact corrected PDF and AGENTS.md were missing. Both pages of the available add-on specification, the original rules PDF and the user's corrected instructions were compared against the [requirements and walkthrough](add-on-requirements.md). The original reference files were left untouched.

| Local command | Baseline | Phase 1.1 |
|---|---|---|
| npm.cmd run typecheck | Passed | Passed |
| npm.cmd run lint | Passed | Passed |
| npm.cmd test | 11 passed | 21 passed |
| npm.cmd run build | Passed, Vite 5.94 s | Passed, Vite 5.66 s, initial JS 135.45 kB gzip, CSS 8.60 kB gzip |
| npm.cmd run e2e | 31 passed | 37 passed |

No baseline failures. The intermediate session test assumed that reloading a client without a PIN would restore access. The test now distinguishes an existing tab navigating between pages from a reload requiring sign-in. The original refresh tests still verify introduction cleanup and balance visibility after re-entry. Enrolled clients have separate reopen and retry tests. Visual review led to keeping order IDs together, tightening the token editor and removing a stale creation toast on onboarding.

## Verification and captures

- [Inventory](screens/phase11-saved-390.png), [edit and confirm](screens/phase11-token-edit-1440.png), [used orders](screens/phase11-used-1440.png). Verified counts, keyboard selection, cancellation before save, manual provenance, reservation labels, eligibility, guarded edits, original routing, unused returns, consumed exclusions and reload.
- [AED note](screens/phase11-aed-390.png), [Attendance](screens/phase11-attendance-390.png), [Go Live Now](screens/phase11-override-1440.png). Verified role isolation, login and end events, targeted logout, expiry and revocation, role/date/search filters, paired client and admin tabs, operating boundaries, holidays, override changes and local help.
- [Admin rates](screens/phase11-rates-admin-1440.png), [client history](screens/phase11-rates-client-390.png). Verified batch and single saves, product editor, failed writes, equal timestamps, numeric normalization, opposite-side and slab edits, reversion, newly published columns, historical names and missing values. Actor names are omitted from the client table.
- [Client creation](screens/phase11-client-create-390.png), [onboarding](screens/phase11-onboarding-390.png), [unlock](screens/phase11-unlock-390.png). Tested leading zeros, invalid lengths and characters, masked summary, optional PIN replacement, password change, mismatch, old PIN rejection, background lock, new tab, direct routes, five attempts across reloads, logout, recovery and storage checks. Captures were taken with empty credential fields.
- [Login](screens/login-390.png), [client dashboard](screens/client-home-1440.png), [client list](screens/admin-clients-390.png). Regression coverage includes mobile credit and safe-area emulation, Royal Awakening, reduced motion, navigation, domestic date filtering, wallet, ledger and PDF checks, commissions, groups, notices, chat, order cancellation and product pricing.

Playwright Chromium exercised 36 routes and representative views at 11 sizes, including 1280 × 800. The [add-on tests](../tests/addons.spec.ts) also measured 11 feature states at 320 × 568, 360 × 640, 375 × 667, 390 × 844, 412 × 915, 430 × 932, 768 × 1024, 1024 × 768, 1440 × 940 and 1920 × 1080. No page-wide overflow or console errors were detected in these checks. The comparison table scrolls locally. Axe checks passed on tested views. Touch testing included a shortened 320 × 252 viewport and a native calendar opened from rate history. Local smoke samples measured login LCP at 216 ms and client dashboard LCP at 176 ms. These are local observations only.

## Limits and Git

Physical phones, real keyboards, installed PWA termination, other browser engines and assistive technology were not tested for this phase. Background behavior used a simulated visibility event. No production identity, financial operation, credential delivery, messaging, market feed or server audit is implemented. Passwords and custom PINs are memory-only. Demo markers are editable, and practice codes are intentionally available for rehearsal. [Policy decisions](open-questions.md) remain provisional.

All 24 exclusion probes passed. Two credential-pattern candidates were reviewed and both were inert sample prefixes. The scan found no actual credential, old branding variant or unexpected asset in the candidate files. No dependency, logo, intro or external integration changes were made. Nothing was staged, committed, pushed or deployed.

---

## Historical verification · 17 December 2026

The earlier report below describes the pre-add-on application. Its counts, Git state, session rules and support schedule are superseded by the Phase 1.1 report above.

**Ready for initial commit review.** The final production preview passed the checks below. Financial actions still use fictional records in the browser. No live integrations were added.

## Final release audit

1. **Domestic Transfers · fixed in both portals.** The original date input relied on the browser for the empty hint, icon and intrinsic width. Chromium showed a format hint, so the exact blank state and overlapping icon reported on another device were not reproduced. There was no second icon in the original component. The shared field now has a visible Request date label, a Select date hint and room for the full localized date. It keeps the native picker, shows one calendar icon and offers a separate 48 px Clear date button when populated. Keyboard clearing returns focus to the field.
2. **Calendar and filters · verified.** Opening the calendar, moving from 14 to 15 December and confirming changed the matching list to an empty state. Restoring the 14th showed SSTT-5016 again. Completed, Pending and Clear date applied correctly. Chromium covered both portals. Microsoft Edge also opened the admin calendar and changed the date at 360 and 1440 px. Product and date controls now stack before the year clips, including at the 494 px width that exposed the problem.
3. **Statements and PDFs · fixed and verified.** Clearing a week or month previously left the last report available. It now invalidates the range and removes the download until the dates are valid. Narrow ledger rows keep amounts and actions aligned. Checked client card layout at 21 widths, then compared downloaded PDF text with ledger exports at 320, 390, 768 and 1440 px using touch, pointer or keyboard. Also checked the watermark, custom range, account identity, locked client and empty statement.
4. **Mobile controls · fixed.** The All tab and checkbox labels have larger tap targets. Status badges stay intact on narrow headers. The schedule grid now accommodates the full year. Improved placeholder contrast, expanded long product notes into a multiline field, clarified filter headings, corrected singular notice text and replaced a stray separator in empty support conversations with an empty state.
5. **Navigation and workflows · verified in the tested paths.** Reached 46 distinct internal link destinations. Checked loading, validation, empty results and recovery, request and catalogue filters, notices, support, profile actions, simulated wallet submission, settings persistence and holiday validation. An oversized reversal showed the expected insufficient-balance error. A valid reversal appended the balancing entry. [Release tests](../tests/release.spec.ts) supplement the existing scenarios below.

### Date filter evidence

| [Before](screens/01-transfer-before.png) | [Empty](screens/02-transfer-empty.png) | [Selected](screens/03-transfer-selected.png) |
|---|---|---|
| ![Original native date field](screens/01-transfer-before.png) | ![Select date and calendar](screens/02-transfer-empty.png) | ![Full date and clear button](screens/03-transfer-selected.png) |

[No matching transfers](screens/04-transfer-no-match.png) · [Admin desktop](screens/05-admin-transfer.png) · [Admin mobile](screens/06-admin-mobile.png)

### Responsive results

The [route sweep](../tests/screens.spec.ts) exercised 35 views at 11 viewport sizes, covering login, 24 menu destinations and 10 detail views. All 385 combinations passed the checks for horizontal page overflow, header badge clipping, date field width, minimum button height, loading and unavailable states. No console warnings, errors, page exceptions or external requests appeared during the sweep.

| Layout | Viewports in CSS pixels | Outcome |
|---|---|---|
| Phone | 320 × 568, 360 × 640, 375 × 667, 390 × 844, 412 × 915, 430 × 932 | Passed. [Login and credit](../tests/mobile-login.spec.ts) fit with and without simulated safe areas. Both fields, validation and footer remained reachable by scrolling at 320 × 260. |
| Tablet | 768 × 1024, 1024 × 768 | Passed. Navigation, cards, filters and client actions fit. |
| Laptop and desktop | 1280 × 800, 1440 × 940, 1920 × 1080 | Passed. Both portals retained their shared layout and navigation. |

### Final checks

Windows, Node 24.14.1, local Vite production preview and Playwright Chromium. Edge was used for a separate calendar check.

| Command | Result |
|---|---|
| npm.cmd run typecheck | Passed |
| npm.cmd run lint | Passed |
| npm.cmd test | 11 of 11 Vitest tests passed |
| npm.cmd run build | Passed in 5.43 s for Vite. Initial JS 131.98 kB and CSS 8.09 kB gzip. PDF code remained separate at 180.07 kB gzip. |
| npm.cmd run e2e | 31 of 31 Playwright tests passed in 1.2 minutes, including axe, keyboard navigation, intro and reduced motion |

One local performance sample recorded login LCP of 212 ms and dashboard LCP of 172 ms. Short-window layout shift sums were 0.000022 and 0.00461. The intro runs separately from LCP. These timings are specific to this machine.

### Files and Git readiness

- Application changes cover `src/app/ui.tsx`, `src/style.css` and `src/features/{trade,finance,communications,admin}.tsx`. The logo, intro, authentication, routes, financial services and dependencies were unchanged.
- Extended `tests/screens.spec.ts`, added `tests/release.spec.ts`, updated this report and captured six date views in `docs/screens/`. The browser suite regenerated 24 existing portal captures.
- The initial main branch has 74 untracked candidates, no staged files and no configured remote. All 24 ignore checks passed, covering local references, documents, exports, credentials, environment files, dependencies and generated artifacts. The local file scan found no known credential patterns or unexpected assets. No commit or push was made.
- Suggested initial commit message is `feat: introduce SSTT demo portals with responsive transfers and statements`.

**Remaining verification.** The mobile checks used browser emulation and a shortened viewport for the keyboard. Physical phones, real software keyboards, Safari/WebKit, Firefox and screen readers remain unverified. Automated accessibility checks and the exercised workflows do not cover every input combination or establish WCAG conformance. A device check on the original reporting browser is recommended.

---

## Earlier implementation audit

The notes below describe the earlier implementation pass. The final run above supersedes its measurements and suite counts.

Windows, Node 24.14.1, npm 11.21.1, local Vite production preview and Playwright Chromium. No external application services used. The HTML reference was inspected as text. PDF text extraction covered pages 1–3. The supplied JPEG was viewed and copied unchanged.

| Command | Earlier execution |
|---|---|
| npm.cmd run typecheck | Passed with strict TypeScript |
| npm.cmd run lint | Passed across src, browser tests and TypeScript configuration |
| npm.cmd test | 11 of 11 Vitest tests passed |
| npm.cmd run build | Passed, Vite 5.05 s. Initial JS 131.53 kB gzip. PDF dependency in a separate 180.07 kB gzip chunk |
| npm.cmd run e2e | 22 of 22 Playwright tests passed in 57.3 s |
| npm.cmd audit | Initially one high and two moderate findings in test dependencies. Updated Vitest and the PDF reader. Final audit returned zero reported vulnerabilities. |
| npm.cmd ci --dry-run --ignore-scripts --no-audit --no-fund | Lockfile accepted. No packages needed for the dry run. |

### Audit findings and corrections

1. **Sign-in and access — passed.** The intro can be skipped, ends automatically and stays off during internal navigation. A locked session previously survived a reload without the memory-only PIN needed to unlock it. It now returns to sign-in. Password changes invalidate other active client sessions. Mobile PIN fields use numeric input hints.
2. **Client overview and rates — passed.** Preserved the original logo, navy shell, typography and gold accents. Fixed the second wallet balance remaining visible after hiding the first and saved the preference by demo client. Kept suspension text visible at small widths. Prevented cropped navigation and added clearance for focus above the fixed bottom bar. The profile link includes its visible initials.
3. **Requests and activity — passed.** Switching between INR and kg now clears the old quantity. An AED or domestic offer can be returned with a question and revised before agreement. History retains the earlier sample charge and note. Reviewer permissions no longer depend on English display strings. Stale quotes require new review. Local preview errors clear on successful retry.
4. **Admin operations — passed.** Suspension remains available during an unsaved rate edit with a discard warning. The editor accepts explicit positive offsets. The quick-action accessible names now follow the visible letter and label. A statement link targets the ledger directly. Fixed two cases where a nonexistent detail path displayed an unrelated list instead of the unavailable page.
5. **Amounts and accounting — passed.** Preserved minor units in large balances and PDF text, resized long table cells to fit and removed repeated reversal searches. The ledger can recover from removal of the selected account on a cross-tab reset. Client, account and commission filters use their linked records. No commission rule was invented.
6. **Hours and support — passed for simulation.** Rejects impossible holiday dates. The default hours notice and local hours answer track settings. The required standard after-hours sentence is unchanged. Follow-ups now schedule the next threshold instead of rerendering the inbox every second. The local escalation preview replaces a redundant disabled WhatsApp button. No external destination is enabled.

### Evidence

- [Domain and mock integration tests](../src/domain/portal.test.ts) cover 11:29, 11:30, 18:59 and 19:00 IST, Sunday, configured holiday, override precedence, product and account locks, manual and offset rates, 24,999 and 25,000 AED endpoints, overlapping ranges, precision, unsupported directions, stale and duplicate submissions, historical rates, evidence guards, ownership, sample match and mismatch, cancellation, sequential token reuse, domestic and AED review, commission invariance, 10/20 minute injected clock and reply, exact after-hours text, paired entries, statement opening and closing figures, reversal and 45-row PDF pagination.
- [Browser workflow tests](../tests/flows.spec.ts) cover first load and refresh, intro suppression, keyboard drawer and Escape focus restoration, unauthorized routes, first change, PIN lock and five failed attempts, sample secret storage checks, linked tabs, product creation and publish, pin and unpin, stale preview and suspension, sample receipt and cancellation, return indicator, commission filtering, active client lock, channel and section targeting, unpublish, support response and reset. A real browser download was parsed with PDF.js for watermark, JE-101, description and 1,25,350.00 closing balance.
- [Operations tests](../tests/operations.spec.ts) create a party, group and client, use list filters, run D/W/C/L/G/E and check the resulting balance. They also exercise week and month filters.
- [Route sweep](../tests/screens.spec.ts) opens login, all menu destinations and representative detail URLs at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels. No global overflow, visible button height under 44 CSS pixels, console errors or warnings, page exceptions or external requests were detected by the sweep. Reviewed screen captures and corrected the product star, ledger alignment, logo edges, PIN refresh and drawer focus. The local preview was also opened independently and reached the client dashboard.

- [Review tests](../tests/review.spec.ts) exercise two-tab reply cancellation, the 10 and 20 minute indicators, offline recovery, no-results recovery, motion timing, wallet visibility across reload, weight and city validation, a revised quote, invalid attachment and sample retry, final approval, token routing and editing, slab overlap, closure and override.
- [Accessibility tests](../tests/accessibility.spec.ts) use axe with WCAG A/AA tags through 2.2. Two types of accessible-name mismatch were detected and corrected. Final scans reported no violations on the login screen, 24 client and admin menu views, two drawers and two dialogs. Keyboard and focus tests supplement the automated checks.

### Git review

The directory was initially unversioned. Git now recognizes an empty main branch under the workspace owner. No remote is configured. No files were staged, committed or pushed. The ignore rules cover original references, local documents, secrets, environment files, dependencies, build output, test results and logs. The local review checked 19 exclusion cases. Intended tracked images comprise the supplied logo and synthetic portal captures. The file scan found no known credential patterns or old brand spelling in candidate text files or compiled JS, HTML and CSS. This does not guarantee that future user-entered text is safe to share.

### The Royal Awakening

The original JPEG and the production build's logo have identical SHA-256 hashes. [Mobile light trails at 1.01 s](screens/intro-390.png) and [desktop crown highlight at 1.91 s](screens/intro-1280.png) are frames captured by pausing the CSS timeline in Chromium.

[Intro tests](../tests/intro.spec.ts) checked centring, aspect ratio, viewport fit, stable username field placement and cleanup at 320 × 620, 768 × 1024 and 1440 × 900. Repeated reloads, a cache-bypassing dashboard reload, touch skip, keyboard dismissal, a live reduced-motion change, a missing image and disabled CSS animations passed. The route and review tests also covered pointer skip, initial reduced motion and internal navigation.

| Chromium viewport | Time to removal | Median frame interval | Longest interval | Animations remaining |
|---|---:|---:|---:|---:|
| 390 × 844 | 2947 ms | 16.7 ms | 83.3 ms | 0 |
| 768 × 1024 | 2943 ms | 16.7 ms | 83.3 ms | 0 |
| 1440 × 900 | 2940 ms | 16.7 ms | 66.6 ms | 0 |

One unthrottled login load per viewport. A DOM observer measured mounting through removal and animation frame callbacks sampled rendering intervals. Each run had one or two intervals over 51 ms. These local measurements do not establish sustained frame rates on physical mobile devices.

### Local performance sample

One unthrottled Chromium run per page at 1440 × 940, normal motion. PerformanceObserver samples collected after intro removal gave login LCP 240 ms and cumulative observed shifts 0.000085, dashboard LCP 188 ms and shifts 0.00461. These are below the requested 2.5 s and 0.1 reference points for this machine. LCP does not measure when the intro finishes. The shift sum is a short-window approximation. No field data, representative slow-device results or INP measurement was collected.

### Screens

| View | Desktop | Mobile |
|---|---|---|
| login | [1440](screens/login-1440.png) | [390](screens/login-390.png) |
| client-home | [1440](screens/client-home-1440.png) | [390](screens/client-home-390.png) |
| client-products | [1440](screens/client-products-1440.png) | [390](screens/client-products-390.png) |
| client-products-USDT | [1440](screens/client-products-USDT-1440.png) | [390](screens/client-products-USDT-390.png) |
| client-transactions | [1440](screens/client-transactions-1440.png) | [390](screens/client-transactions-390.png) |
| admin-overview | [1440](screens/admin-overview-1440.png) | [390](screens/admin-overview-390.png) |
| admin-rates | [1440](screens/admin-rates-1440.png) | [390](screens/admin-rates-390.png) |
| admin-products | [1440](screens/admin-products-1440.png) | [390](screens/admin-products-390.png) |
| admin-clients | [1440](screens/admin-clients-1440.png) | [390](screens/admin-clients-390.png) |
| admin-accounts | [1440](screens/admin-accounts-1440.png) | [390](screens/admin-accounts-390.png) |

#### Tablet and laptop

| Portal | 768 × 1024 | 1280 × 800 |
|---|---|---|
| Client | [Tablet](screens/client-tablet.png) | [Laptop](screens/client-laptop.png) |
| Admin | [Tablet](screens/admin-tablet.png) | [Laptop](screens/admin-laptop.png) |

### Limits

Testing used Chromium emulation. Native camera permissions, virtual keyboards, device safe areas, other browser engines, screen readers, full contrast and WCAG audit, and every possible input and dialog combination remain unverified. Local synthetic state is editable, time is simulated and cross-tab writes are best effort. No live execution, identity, network recovery, messaging, settlement or compliance validation is included. Remaining product decisions are listed in [open questions](open-questions.md).

