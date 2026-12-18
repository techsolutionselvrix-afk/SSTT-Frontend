# SSTT scope and verification map

Routes use /client and /admin prefixes. Evidence and test scope are recorded in [the QA report](qa-report.md).

| Requirement | Source | Route | Component | Status | Verification |
|---|---|---|---|---|---|
| Issued access, first change, retries | PDF 1, renderFirstLoginModal, verifyMobilePin | /login /first-login /unlock security | Auth | Demo | onboarding and lock |
| Responsive portal, favourites | renderClientPortalContent, toggleStarProduct | home products | Home, Board | Demo | viewport sweep, pin |
| Pricing, robot, publish | PDF 1, state.products, getSlabEffectiveRate | rates products | Rates, Editor | Demo | overlap, offset, publish |
| Buy, sell and evidence | PDF 1, proceedClientBuyOrder, clientVerifyAndSubmitScanner, adminCompleteSaleDelivery | products/:id transactions sales purchases | Request, Orders, Detail | Fixture only | lifecycle, permissions |
| City and agreement | renderClientAedTwoWayTokenCard, submitDomesticTransferRequest, adminReplyDomesticTransfer | transfers transactions | Request, Detail | Review only | quote, revision, agreement, sample delivery |
| Groups, client fields, D W C L G E | PDF 1–2, adminClientQuickAction | clients/new clients clients/:id | Customers | Demo | ledger and lock |
| Ordered pools and cancellation | PDF 2, adminUploadNewToken, adminCancelSaleOrder | tokens | Tokens | Demo | reserve, return, reroute and edit |
| Statements, parties and company account | PDF 1–2, renderClientPortalContent | accounts wallet statement | Ledger | Synthetic | balance, PDF parsing |
| Group statement and rate | PDF 1–2 | commissions clients | Commissions | Formula deferred | fixtures only |
| Targeted flyers | PDF 2, adminPublishNoticeFlyer | notices, client sections | Notices | Demo | channel matching |
| Override and closures | PDF 3, isPlatformEffectivelyLive, policies | settings policies | Settings | Demo | boundary tests |
| FAQ, inbox and escalation | PDF 3, scheduleWorkingHoursChatEscalation | support | Support | Local only | clock, reply, preview and closure |

## Phase 1.2 · Availability and recovery

The Phase 1.2 client brief supplies the numbered sections and scenarios below. All data and actions are fictional. See the [domain and store tests](../src/domain/trash.test.ts), [browser workflows](../tests/inventory.spec.ts), [integration boundaries](frontend-architecture.md) and [QA record](qa-report.md).

| Brief | Route and implementation | Acceptance criteria | Scenarios |
|---|---|---|---|
| 1, 4 | Admin Products, Client Home and Products · StockControl, StockIndicator, block | A missing stock value defaults to In stock. Client Buy requires stock. Sell keeps its existing rules. Recheck at submission and quote acceptance. | 1–5, 32–33, 35 |
| 2–4 | Products, Update rates and Live products · Rate, Slabs, Request, reviewBlock | Both sides and enabled fixed and computed slabs retain values. Suspension blocks both sides. Resume respects stock, hours, locks and review. Status changes create no history rows. | 6–13 |
| 5–6 | Admin Products · DeleteItem and moveToTrash | Two cancellable confirmations, named product, version check, removal from active lists, no cascade to ledger or order history. | 14–20, 35–36 |
| 7–8 | /admin/trash and /admin/products · TrashBin, Restore, approveProduct | Admin-only search and four filters. Preserve identity, original settings and actor. Check conflicts before restoring. Explicit approval clears the hold. | 19–23, 32, 34 |
| 9–10 | /admin/tokens and /admin/trash · Tokens, getToken and restoreItem | Protect pending assignments. Hide deleted records. Preserve used and manual-use status. Block serial and identity collisions and reuse of returned references. | 24–31, 36 |
| 11–17 | Shared store, CSS, navigation, migration, regression suites | Browser-local storage, current and legacy records, cross-tab changes, HTTP fallback, HTTPS test origin, mobile and desktop layouts and prior workflows. | 32–38 |

### Demonstration walkthrough

1. Open an Admin tab and a Client tab on the same origin. Change a Buy base in **Update rates** to establish a history row. On the client, open the corresponding product and review a valid quantity.
2. In **Products**, select **Out of stock**. Check the open review, then suspend the rates. Both sides and all enabled tiers show their last prices with a stamp. Resume while out of stock and check that Buy stays blocked.
3. Cancel each delete step separately. Then complete both, verify history, and open **Trash Bin**. Confirm restore, return to **Products**, review the settings and approve. Bring the item back in stock if appropriate.
4. Expand a Saved Token and a completed Used Token in **Upload new token**. Move each to the bin, search by reference and restore each separately. Check the original order in Used Token. Pending references have no delete action.
