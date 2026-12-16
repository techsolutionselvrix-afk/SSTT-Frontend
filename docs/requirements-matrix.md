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
