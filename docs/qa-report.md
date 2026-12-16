# SSTT demo QA · 17 December 2026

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

