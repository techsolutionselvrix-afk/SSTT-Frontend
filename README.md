# SSTT

Local, client-reviewable frontend demonstration. No live service, authentication, financial execution or external messaging. Use fictional inputs only. Free text remains in this browser. Never enter real identity data, documents, contacts, credentials or payment information.

## Run

Use Node 24 and npm 11. From this directory in PowerShell run

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the local URL Vite prints. No environment variables, API keys or network integrations are required at runtime. For a production-style local review run `npm.cmd run build` and then `npm.cmd run preview`. Serve only `dist` with a history fallback to index.html for deep links. Do not serve the reference folder.

## Walkthrough

1. Choose **Client** on the sign-in screen for the populated sample. Try Live products → USDT → 500 units → Review request. Add a sample file. AED and domestic requests start with an administrator quote. GBP and THB are reference quotes. A new direct product needs an eligible open sample token before assignment.
2. Use **Sign out** in the navigation, then **Admin**. Alternatively use a separately opened tab on the same origin. The two tabs share fictional records, with a separate role in each. Review Sales, Purchases or Domestic transfers. Wallet refills appear below Accounts. Continue each checkpoint with the indicated role. A spare token from a cancellation returns with a star.
3. Try Update rates, or Products → New product → Preview → Save draft → Go live. For a fixed slab turn off Robot and supply the full rate. With Robot on enter a signed adjustment. Blank maximum means unbounded. Group and client creation sit under Add new client. Demo emails use example.invalid and mobiles use DEMO-123 format.
4. Select **First login & other profiles** → New Demo. Set an invented temporary password and sign in again with the displayed username. Configure a PIN under Security, then Lock session. Passwords and PINs exist only in the current page's memory. Reload clears them and makes demo profile access available. Sign out clears the session. Demo entry and route guards are illustrative.
5. Settings controls a fixed IST scenario clock, holidays, override and support time advance. Reset demo data restores the fixture set. FAQ and inbox are local. The 10 and 20 minute indicators are previews. No data is sent to a helpline.
6. Download a statement under Statement or in a client's admin detail. Entries and all totals are fictional. Commission examples are independent of the wallet. See [open questions](docs/open-questions.md).

## Verification

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run e2e
```

The browser suite includes axe accessibility checks, cross-tab reviews and responsive coverage. It starts a preview of the last build on loopback port 4187 and writes [screenshots](docs/screens). Rebuild after changes. The install step can be skipped when the locked Playwright Chromium version is present.

## Maintenance

- Original JPEG in `src/assets/sstt.jpeg`, tokens, responsive rules and page transitions in `src/style.css`.
- The Royal Awakening runs once per document in `src/app/BrandIntro.tsx`. Configure `durationMs` (up to 3000), `particles`, `trails` and `highlights` on `<BrandIntro />` in `src/main.tsx`. The four phases share a timeline in `src/app/brand-intro.css`. Reduced motion skips the intro.
- Menus in `src/app/nav.ts`, role shells and lazy route registration in `src/main.tsx`. Add a menu record and map its feature there.
- Sample products, hours, notices, clients and accounts in `src/domain/seed.ts`. Rules, steps, FAQ, city list, formatting and locale in `src/domain/model.ts`. Reset stored data after changing fixtures.
- UI modules in `src/features`, shared primitives in `src/app/ui.tsx`, mock services in `src/services/store.ts`, statement and PDF logic in `src/domain/statement.ts`.
- See [architecture and backend handoff](docs/frontend-architecture.md), [source matrix](docs/requirements-matrix.md) and [QA](docs/qa-report.md). No live adapters are configured.

