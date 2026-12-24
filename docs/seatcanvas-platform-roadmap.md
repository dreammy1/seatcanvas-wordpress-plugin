# SeatCanvas platform and SDK development roadmap

## Product goal

Build SeatCanvas into a seating platform that ticketing and booking businesses can embed in their own products. Customers should be able to design venues, show interactive seat maps, hold and book inventory, and receive reliable lifecycle notifications under their own brand. WordPress remains a first class distribution channel. LatePoint is the first adapter, followed by independently maintained adapters for Booknetic, Amelia, CredoQ and other partners.

The SDK offering can have a zero monthly platform fee with usage based charges. The example of 100 free sold seats per month and prices ranging from 10 cents to 5 cents per seat is a proposed commercial model. Prices, currency, volume thresholds, refunds and contracts require a product decision before launch. No enterprise capacity or service level is promised until measured and contracted.

## Current starting point

The current WordPress branch contains chart authoring, published revisions, buyer 2D and 3D views, import conversion, a provider independent reservation and pricing layer, and LatePoint administration setup. The latest work adds seat blocks and suggestions. LatePoint links remain drafts and the mandatory booking and checkout lifecycle is unfinished. Database concurrency, full WordPress integration and live provider flows still need verification. Existing CLI results do not establish a hosted service or a 200,000 seat capacity claim.

The current WordPress work should continue under its own acceptance criteria. The platform work below is a proposed future program and does not change the current implementation task or make hosted services mandatory for standalone WordPress use.

## Product surfaces

| Surface | Intended experience | Ownership |
|---|---|---|
| WordPress plugin | Standalone designer, buyer picker, templates, import and optional booking adapters | SeatCanvas plugin |
| Web picker | Embed a responsive 2D and 3D picker in a customer website | Shared client SDK |
| Designer | Embed a permission controlled chart designer in a customer admin product | Shared designer SDK |
| Mobile | Native integration paths for iOS and Android, plus React Native and Flutter packages | Platform SDK teams |
| Inventory API | Authoritative availability, holds, booking, cancellation and audit | Hosted inventory service or explicitly supported self hosted mode |
| Server SDKs | Typed clients for Node.js, Python, PHP, Java, Go, Ruby and .NET | Generated clients with maintained examples |
| Customer console | Projects, API keys, usage, invoices, webhook delivery, branding and support | SeatCanvas platform |
| Booking adapters | Connect a booking provider to shared inventory and pricing | One adapter per provider |

Define the host platform as the owner of the customer relationship, payment collection and tickets unless a separate contract explicitly assigns those duties to SeatCanvas. Avoid collecting buyer personal data in the inventory API when an opaque external reference is sufficient.

## Architecture and ownership

1. **Shared domain** owns versioned venue schemas, stable seat IDs, immutable published revisions, category pricing, occurrence scopes, inventory state transitions and audit records. Define language independent contracts and shared test fixtures.
2. **Rendering and editing** own 2D geometry, 3D scene construction, selection, accessibility and editor commands. Extract reusable modules only after mapping WordPress dependencies. Provide a list based accessible alternative and graceful recovery when 3D is unavailable.
3. **Hosted platform** owns tenant accounts, projects, credentials, API authorization, inventory storage, jobs, webhooks, usage metering and billing. Begin with a modular service and a transactional database. Split services only when operational measurements justify it.
4. **Provider adapters** translate provider IDs, date and time rules, quantity, price and lifecycle events into shared contracts. Keep provider-specific hooks out of the domain. Each adapter declares supported versions and capabilities.
5. **Distribution** owns package releases, API versioning, documentation, sample applications, compatibility tests and upgrade guidance. Publish stable SDK contracts with deprecation windows.

Choose one authoritative inventory writer per project. In standalone mode that is the WordPress installation. In hosted mode it is the hosted service. A WordPress connector must explicitly select a mode and must never sell against two independent ledgers. Define migration, reconciliation and failure behavior before offering synchronization.

### Inventory contract

- Scope every request by tenant, project, chart revision and occurrence. Use half open UTC intervals for services and an explicit event occurrence identifier for events. Store the display time zone separately.
- Create holds atomically for all requested seats or return a conflict. Use server time, bounded TTL, idempotency keys and ownership checks. Expiration must be enforced during reads and writes even if cleanup jobs are delayed.
- Model held, confirmed, released, expired and cancelled transitions explicitly. Retrying a successful request returns the same outcome. Reject mismatched payloads for a reused idempotency key.
- Snapshot currency and integer minor unit prices at hold time. Define price changes, taxes, discounts and fees with the host. Support GA capacity and table units through separate inventory rules with atomic capacity checks.
- Correlate bookings using opaque external references. Define a recoverable pending state for payment in progress, reconciliation for late payment and an explicit refund policy. Do not infer payment from a booking creation event.
- Reassignment and rescheduling must acquire replacement inventory and release old inventory atomically when possible. Define compensation and manual reconciliation across external systems.
- Keep a durable change log and publish events through a transactional outbox. Test duplicate delivery, retries, out of order events and recovery after a crash.

### API and SDK contract

Start with a versioned HTTP API and an OpenAPI description. Proposed resources cover projects, charts, revisions, occurrences, availability, holds, bookings, blocks, usage and webhook endpoints. Use cursor pagination, bounded response sizes, request IDs and machine readable errors following RFC 9457. Define idempotency, rate limits, retry guidance and optimistic concurrency for chart edits.

Separate server credentials from browser tokens. Issue short lived, narrowly scoped browser tokens from the host backend. Enforce tenant and object authorization on every resource. Rotate and revoke keys, restrict allowed origins where appropriate, and keep secrets out of client bundles and logs.

Signed webhooks should include an event ID, timestamp and signature over the exact request body. Document verification, replay windows, secret rotation, retries, deduplication and delivery status. Provide a test endpoint and manual replay. Restrict webhook destinations and outbound requests to prevent server side request forgery.

Ship a TypeScript web SDK and PHP server SDK first. Generate server clients from the contract where practical, then add hand maintained examples and compatibility tests for Node.js, Python, Java, Go, Ruby and .NET. Publish packages through their normal registries with versioned documentation. Use a shared engine where it fits mobile, and validate native rendering, accessibility and lifecycle behavior on each platform. Publish iOS, Android, React Native and Flutter packages after platform pilots pass.

### Embedded designer and white label

Provide an embeddable designer with project scoped permissions, draft autosave, undo and redo, validation, publication and revision history. Preserve stable seat IDs across edits and prevent destructive changes to sold inventory. Include import previews with explicit loss reports.

Support partner logos, colors, typography, localization and approved custom domains. Make white label available across plans according to the commercial offer. Define attribution and legal notices separately from visual branding. Test tenant isolation, content security policy, iframe messaging origins and embedding in customer applications.

## Commercial model and licensing

Treat software entitlement and usage billing as separate concerns. A license grants the right to use a product or deployment mode. The metering ledger records billable usage. A zero base fee plan can still require an account and a payment method after the free allowance, subject to the chosen policy.

| Proposed plan | Commercial behavior | Decisions before launch |
|---|---|---|
| SDK | Zero base fee, 100 sold seats free per billing month, then usage charges | Confirm currency, tier thresholds, rounding, overage consent and billing period |
| Enterprise | Negotiated volume commitments, support and deployment terms | Define capacity, service levels, data residency, minimums and contract terms |
| WordPress | Standalone installation with optional hosted connection | Decide license terms, update entitlement, offline grace and local feature availability |

Recommend graduated tiers as a starting proposal. Each tier applies only to units inside its range. For illustration, if the first 100 seats are free and the next 200 are priced at $0.10, 300 sold seats cost $20. A later tier at $0.05 needs an explicit threshold. This example does not establish a final price schedule. Volume pricing across all units produces different totals and needs a deliberate decision.

Define a sold seat as a confirmed billable unit with a unique booking reference. Specify whether free tickets, complimentary seats, GA units, test projects, refunds, cancellations and rebookings count. Record immutable usage events and compensating adjustments with deduplication keys. Reconcile the usage ledger with bookings and invoice lines before billing. Show current usage, projected charges, alerts and downloadable statements.

Use a billing provider only after evaluating usage ingestion, tax, invoice and regional requirements. SeatCanvas usage records remain the source of truth. Verify signed billing webhooks, deduplicate events and reconcile provider status. Plan payment failures, grace periods, cancellation and recovery. Never silently discard existing bookings when a subscription lapses.

For WordPress licenses, define signed entitlements with expiry and bounded offline grace, site activation and deactivation, domain changes, staging allowances and revocation. Store no billing secrets in distributed code. Keep license checks away from the critical path of already confirmed bookings. Document export and recovery when a license expires.

## Delivery phases and exit gates

Estimates are planning ranges for a small experienced team working in parallel. Reestimate after the architecture and load test spikes. Dates depend on staffing, existing code quality and partner access.

| Phase | Deliverables | Exit gate | Indicative effort |
|---|---|---|---|
| 0. Product and contracts | Scope, tenant model, inventory authority, usage definitions, threat model, API and schema proposals | Owner approves commercial rules and architecture decisions | 2 to 4 weeks |
| 1. Shared foundation | Extract domain contracts, finish WordPress standalone gates, stable IDs, lifecycle state machine and database concurrency tests | Standalone acceptance and repeatable inventory tests pass | 6 to 10 weeks |
| 2. Hosted pilot | Tenant and project service, key management, chart API, holds and bookings, audit, outbox and signed webhooks | Two isolated pilot tenants complete bookings and recover from retries | 8 to 12 weeks |
| 3. Web SDK and designer | Web picker, embedded designer, TypeScript and PHP clients, docs, sample integration and white label | Partner embeds both surfaces with keyboard and mobile access | 6 to 10 weeks |
| 4. Commercial launch | Usage ledger, free allowance and tiers, billing reconciliation, console, licenses, support and invoicing | Shadow invoices match ledger and lifecycle tests pass | 6 to 10 weeks |
| 5. SDK expansion | Remaining server clients, iOS, Android, React Native and Flutter, package publishing and compatibility matrix | Each package passes contract and platform acceptance tests | 8 to 16 weeks |
| 6. Scale and enterprise | 200,000 seat benchmark, capacity planning, recovery drills, enterprise terms, observability and support | Published benchmark conditions and agreed service objectives pass | 6 to 12 weeks |
| 7. Partner integrations | Finish LatePoint, then prioritize Booknetic, Amelia, CredoQ and other adapters by demand | Each adapter passes its own booking, pricing and cancellation matrix | 3 to 8 weeks per adapter |

LatePoint work already underway may continue alongside platform planning. The phases represent dependencies and can overlap after the relevant contracts are stable. Each partner integration remains optional.

## Performance and reliability acceptance

Benchmark 10,000, 50,000 and 200,000 seat charts with documented geometry, device, browser, network, server size and dataset. Measure load time, memory, frame time, selection latency, API latency, availability refresh and database lock contention. Use level of detail, instancing, spatial indexing, incremental updates and compressed payloads where measurements justify them.

Run concurrent attempts against the same seats and overlapping occurrences. Verify zero double confirmations, idempotent retries and recovery after worker or database failure. Test expiry during checkout and delayed payment callbacks. Set latency and availability objectives after baseline measurements, then publish the supported operating envelope.

Maintain a 2D list or map path when 3D is unavailable. Target WCAG 2.2 AA for applicable web flows, with manual keyboard and screen reader checks, touch tests, reduced motion, focus management and clear status announcements. Test real mobile devices before claiming mobile support.

## Security and operations

- Test cross tenant access for every endpoint and object type. Use least privilege, encryption in transit and at rest, key rotation, audit trails and redaction of sensitive logs.
- Define retention, deletion, export, backup and restore procedures. Keep personal data minimal and review applicable privacy and tax obligations with qualified advisers.
- Monitor booking conflicts, hold expiry, outbox lag, webhook failures, billing discrepancies and resource saturation. Provide incident runbooks and a reconciliation console.
- Use separate development, staging and production environments. Test migrations, rollback or forward recovery, disaster recovery and package provenance. Establish support ownership and escalation.

## First execution backlog

1. Record architecture decisions for inventory authority, tenant boundaries, pricing units and billable events.
2. Complete the current WordPress reservation and LatePoint flow with concurrency and lifecycle tests.
3. Define schema fixtures and the API contract, including an idempotent hold and confirm example.
4. Build a hosted pilot with two tenants and a minimal web picker backed by the authoritative ledger.
5. Add the embedded designer and PHP and TypeScript SDK examples.
6. Run usage billing in shadow mode, reconcile invoices and obtain commercial approval before charging customers.
7. Benchmark the large chart target and expand SDK coverage using measured adoption and partner commitments.

## Reference material

- [OpenAPI specification](https://spec.openapis.org/oas/latest.html)
- [HTTP problem details](https://www.rfc-editor.org/rfc/rfc9457)
- [OWASP object authorization testing](https://wstg.owasp.org/latest/16-API_Testing/02-Broken_Object_Level_Authorization/)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [WebGL performance guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)
- [Usage based billing options](https://docs.stripe.com/billing/subscriptions/usage-based)
- [Webhook verification guidance](https://docs.stripe.com/webhooks)
