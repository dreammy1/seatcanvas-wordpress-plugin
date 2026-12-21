> **2026-12-21 product-scope amendment — supersedes earlier integration sequencing:** SeatCanvas must be completed as a fully standalone WordPress plugin before any booking-platform integration. LatePoint is postponed to the final phase and is not a dependency, blocker, activation requirement or acceptance criterion for Phases 1–6. The editor and buyer experience feature requirements are specified in [Editor Designer Panel](editor-designer-panel-plan.md) and [Frontend Buyer 2D/3D Experience](frontend-3d-buyer-ux-plan.md); the complete phase order and acceptance gates are in [Standalone-first roadmap amendment](standalone-roadmap-amendment.md). Build the full editor and buyer experience as standalone SeatCanvas functionality. Keep provider-specific code isolated in optional adapters added only in the final integration phase.

---

# SeatCanvas: WordPress Seat Chart Builder প্লাগইন—Development Plan

**SeatCanvas** হবে WordPress-এর জন্য standalone seat-chart builder plugin। এটি নিজস্ব chart editor, template library, SeatLayer-export JSON import, frontend 2D/3D seat picker এবং প্রথম connector হিসেবে LatePoint Events-এ seat selection যোগ করবে। LatePoint-এর booking, order, customer ও payment-ই authoritative থাকবে; SeatCanvas chart, seat inventory, temporary hold এবং LatePoint-এর সঙ্গে seat-reference সংযোগ পরিচালনা করবে। SeatLayer-এর বর্তমান সাইটে editable JSON chart download এবং Designer-এ JSON venue-file import—দুই ধরনের সুবিধার তথ্য আছে; কিন্তু প্রকাশিত account-chart export ও Venue Spec import একই schema—এমন নিশ্চয়তা নেই। তাই SeatLayer JSON compatibility এই প্রকল্পের প্রথম technical gate হবে। [1] [2] [3]

## ব্র্যান্ড নাম

| প্রস্তাব | নামের ধারণা | মূল্যায়ন |
|---|---|---|
| **SeatCanvas** | আসন-মানচিত্র আঁকা ও সম্পাদনার canvas | **প্রস্তাবিত:** কাজটি সরাসরি বোঝায় এবং plugin-এর editor ও picker—দুটির সঙ্গেই মানায়। |
| SeatFoundry | আসন-চার্ট তৈরির workshop | Builder-কেন্দ্রিক ও আলাদা শোনায়। |
| VenueWeave | Venue-এর section, row ও seat মিলিয়ে তৈরি | ভবিষ্যৎ venue tooling-এর জন্য বিস্তৃত নাম। |
| RowCraft | Row ও seat layout তৈরির টুল | সরল; তবে 3D venue picker-এর পরিসর পুরোটা বোঝায় না। |
| SeatScene | 2D/3D seating view | Frontend visual picker-কে গুরুত্ব দেয়। |

এগুলো working-name; plugin slug, domain, trademark এবং WordPress.org নামের সংঘর্ষ পরীক্ষা করা হয়নি। নাম স্থির করার আগে সেই পরীক্ষা করতে হবে।

## পণ্যের সীমা ও মালিকানা

প্লাগইনটি শুধু seat chart তৈরির ও ব্যবহারের উপযোগী seating layer হবে। এটি event-management system, booking engine, payment gateway বা ticketing platform তৈরি করবে না। LatePoint বা ভবিষ্যৎ booking/form plugin নিজস্ব event, checkout, order, customer এবং payment চালাবে। SeatCanvas seat availability, hold এবং নির্বাচিত seat reference সংরক্ষণ করবে; সফল booking-এর পর সংশ্লিষ্ট third-party record ID-র সঙ্গে সংযোগ রাখবে।

SeatLayer-এর কাজের feature coverage-কে লক্ষ্য করা হবে, কিন্তু SeatLayer-এর logo, icon, artwork, exact screen arrangement, wording বা template artwork কপি করা হবে না। SeatCanvas-এর নিজস্ব visual identity, original starter templates এবং original interaction design থাকবে। Plugin-এর runtime-এ SeatLayer SDK বা SeatLayer-এর hosted inventory ব্যবহার হবে না; import হবে ব্যবহারকারী-নির্বাচিত chart JSON ফাইল থেকে। SeatLayer SDK মূলত তাদের map/picker/management interface ও service-এর client integration-এর জন্য, তাই স্বাধীন WordPress plugin-এর chart parser তার ওপর নির্ভরশীল হওয়ার দরকার নেই. [4]

## Editor ও settings feature coverage

প্রথম release-এ feature parity লক্ষ্য হলেও সব controls একসঙ্গে ship করা উচিত নয়। MVP-তে chart authoring-এর core, published revision, template/import pipeline, LatePoint binding এবং 2D selection থাকবে। Full scope-এ 3D seat picking, advanced wayfinding, high-volume chart rendering ও detailed inspector settings যোগ হবে।

| Feature group | SeatCanvas editor-এ অন্তর্ভুক্ত ক্ষমতা ও settings |
|---|---|
| **Editor shell ও canvas** | Chart/floor selector; save/autosave indicator; undo/redo; validation; preview/publish; select, multi-select/lasso, pan, zoom, fit-to-view, minimap, grid/ruler, snap-to-grid/object, lock/unlock, duplicate/delete, group, align/distribute, keyboard controls ও mobile property drawer। Canvas-এ drag, touch ও keyboard—তিন পথেই কাজ হবে। |
| **Section ও floor** | একাধিক floor/zone; rectangle, polygon, curved/fan boundary; imported plan-এর ওপর trace; rename, duplicate, lock, delete, rotate, scale, category default, boundary edit, buyer label, label position/angle/size, colour, floor/zone, facing/focal point, entrance note এবং 3D level/height/slope/rake। |
| **Row ও seat generation** | Straight, segmented, curved ও fan row; row-block insertion; row/seat count; row spacing; curve/rotation; aisle শুরু/শেষ/দুই পাশে; seat numbering, prefix, first/last number, serpentine numbering; split/merge/repeat/mirror; generated seats-এর stable ID। Seat-count পরিবর্তনের আগে before/after preview দেখাতে হবে; বিক্রি হওয়া seat ID নীরবে বদলানো যাবে না। |
| **Tables, booths ও general admission** | Round/square/long table; table-প্রতি chair/seat; booth/box; standing/GA area; unit হিসেবে বিক্রি না seat হিসেবে বিক্রি—এই mode; capacity ও category; numbering; aisle; accessibility; buyer label। GA quantity inventory-ও server-side হবে। |
| **Ready-made blocks ও template library** | Curved rows with aisles, balcony, standard rows, standing pen, tables, booths, terrace, accessible platform এবং floor-plan placeholder-এর original starter blocks। Block canvas-এ preview/rotate/place করা যাবে; place করার পর ordinary objects হিসেবে সম্পাদনা করা যাবে। Template library-তে search, filter, preview, duplicate, category/tag, venue type এবং personal templates থাকবে। |
| **Venue objects ও wayfinding** | Stage—flat, thrust, runway ও in-the-round; screen, sound/control desk, bar/concession, coat-check, wall/rail, pillar, text, line/path, polygon/ellipse/rectangle; entrance/gate, exit/emergency exit, stairs, lift, step-free ও wheelchair route, parking, toilet, first aid, info ও merch। Buyer visibility ও accessible description প্রতিটি marker-এ থাকবে। |
| **Seat type ও accessibility** | Wheelchair place/space, companion, limited mobility, aisle transfer, step-free, hearing/CART/sign-language, low-vision/sensory, premium, obstructed/restricted-view tags; buyer-facing note ও filter। Venue policy organizer নির্ধারণ করবে; plugin কোনো regulatory-compliance certification দেবে না। |
| **Context-sensitive inspector** | Section, row, seat, table, booth, GA, category, floor ও chart—প্রতিটি নির্বাচনে আলাদা property panel। Section-এ seat count, geometry, category, scale/rotation, buyer note/photo, label, focal direction ও 3D elevation; Row-তে spacing, curve, aisle, number range ও bulk category/type; Seat-এ stable ID, buyer label, type, access tags, status, tier mapping ও audit; Table/GA-তে capacity/sellable-unit mode। |
| **Chart appearance** | Light/dark/custom palette, font, label colour/size, seat glyph/shape/size, selection colour, background, optional venue image, buyer map background, measurement unit/scale, click-to-drilldown policy, legend, category order এবং buyer note। Contrast warning ও non-colour state label থাকবে। |
| **Chart lifecycle** | Draft, autosave, validation, immutable published revisions, version history, rollback-as-new-revision, preview, duplicate, export, template save এবং event binding। কোনো event-এর live/sold inventory থাকা অবস্থায় chart update করলে migration preview ও conflict list আবশ্যক। |

Chart category হবে map styling ও ticket-tier mapping-এর পরিচয়। SeatCanvas chart-এ স্থায়ী price authority রাখবে না। LatePoint-এর Event Ticket Types ব্যবহার করলে তাদের price ও capacity-ই checkout-এর মূল্য নির্ধারণ করবে; LatePoint-এ ticket types চালু থাকলে top-level event price/capacity-এর বদলে ticket-type price/capacity প্রযোজ্য। [6]

## WordPress plugin architecture

| স্তর | প্রস্তাবিত বাস্তবায়ন |
|---|---|
| **Plugin package** | PHP bootstrap, activation/deactivation/uninstall handlers, versioned migrations, React/TypeScript admin assets, CSS, translations, public picker renderer ও connector modules—সব installable plugin ZIP-এর ভেতর থাকবে। এটি WordPress-এ install হবে; core runtime-এর জন্য Vercel প্রয়োজন হবে না। |
| **Admin editor** | React/TypeScript application; WordPress admin authentication/capability model-এর মধ্যে চলবে। 2D canvas renderer ও accessible DOM controls একই chart document ব্যবহার করবে। |
| **3D engine** | Three.js-ভিত্তিক geometry renderer। 2D ও 3D আলাদা data source হবে না; একই immutable chart revision ও stable seat ID থেকে scene তৈরি হবে। |
| **Database** | সাইটের WordPress database-এ `$wpdb` ব্যবহার করে plugin-owned custom tables। Chart document versioned JSON হবে; live inventory, holds, bindings ও booking links query-friendly relational table-এ থাকবে। Table তৈরি/upgrade-এ `dbDelta`, site prefix, charset/collation এবং schema-version migration ব্যবহার করতে হবে। [11] |
| **API** | `seatcanvas/v1` REST namespace-এ admin save/publish/import, public published-chart read, seat availability এবং hold/release endpoints। Route-এ permission callback, parameter validation ও sanitization থাকবে। Admin route capability-নির্ভর; public route কেবল buyer-safe data দেবে। [10] [12] |
| **Frontend** | Gutenberg block এবং shortcode উভয়ই থাকবে। LatePoint adapter native event booking flow-তে picker ধাপ যোগ করবে; standalone shortcode হবে integration setting-এ bind করা chart প্রদর্শনের অতিরিক্ত উপায়। |
| **Connector boundary** | Core plugin third-party class বা table-কে নিজস্ব schema-তে ঢোকাবে না। প্রতিটি provider-এর জন্য আলাদা adapter থাকবে; provider-specific mapping ও lifecycle core inventory service-এ স্বাভাবিকীকরণ করা হবে। |

WordPress-এর `$wpdb->prefix` মেনে আলাদা table রাখলে plugin update-এ chart, holds ও integration state এক schema version থেকে অন্য schema version-এ নিয়ন্ত্রিতভাবে migrate করা যায়। REST callback-এ capability authorization, validation ও escaped response দরকার; WordPress-এর নিরাপত্তা নির্দেশনা untrusted data validate/sanitize করে output-এ escape করার পরামর্শ দেয়। [10] [11] [12]

### প্রধান plugin-owned data

| Table | ব্যবহার |
|---|---|
| `seatcanvas_charts` | Chart ID, title, current draft revision, published revision, owner/site metadata ও state। |
| `seatcanvas_revisions` | Immutable version, canonical chart JSON, checksum, author, validation result ও published timestamp। |
| `seatcanvas_templates` | Built-in/user template, tags, preview, source/provenance ও template revision। |
| `seatcanvas_imports` | Uploaded source filename/hash, detected format/version, import report, field mapping ও user confirmation। Original file private storage-এ রাখা হবে বা retention rule অনুযায়ী মুছে ফেলা হবে। |
| `seatcanvas_bindings` | `provider`, external object type/ID, optional occurrence scope, chart ID, pinned revision, status ও category-to-ticket-type mapping। |
| `seatcanvas_inventory` | Binding/event scope + stable seat/unit ID-তে `available/held/sold/blocked` status; unique key দিয়ে duplicate hold আটকানো। |
| `seatcanvas_holds` এবং `seatcanvas_hold_lines` | Opaque token hash, binding, expiry, idempotency key, selected units, expected ticket quantity ও state। |
| `seatcanvas_booking_links` | Provider registration/order/order-item ID, hold ID, seat IDs, mapping status ও cancellation/refund reconciliation। LatePoint customer/payment credentials কপি করবে না। |
| `seatcanvas_audit` | Admin chart publish, import, inventory block/release, mapping change ও reconciliation action-এর actor/time/reference। |

Chart document-এ coordinate unit/scale, floor, zone hierarchy, objects, seat rows, stable IDs, display style, categories, focal point, 3D attributes এবং buyer-safe metadata থাকবে। Published revision immutable থাকবে। Event mapping নির্দিষ্ট revision-এ pin হবে। Editor-এ পরে chart edit করলে পুরনো event seat IDs হারাবে না; organizer explicit migration চালালে sold/held/blocked seat conflict report তৈরি হবে।

## SeatLayer chart JSON import

SeatLayer-এর Venue Designer page chart download-এ JSON উল্লেখ করে। Free seating-chart maker JSON-কে editable source বলে এবং full chart document export করার কথা জানায়। Designer documentation-এ `New from → Import venue file (JSON)` দিয়ে JSON file import-এর ধাপ আছে। এই নথিগুলো JSON file-ভিত্তিক import/export-এর ভিত্তি দেয়; তবে প্রতিটি published SeatLayer chart export যে Venue Spec importer-এর সঙ্গে একই schema/version ব্যবহার করে, তা নথিতে বলা নেই। [1] [2] [3]

SeatCanvas-এ import flow হবে **SeatLayer থেকে JSON file export → SeatCanvas Templates → Import chart → validate → preview → import as local template → open in editor → save as local chart**। এটি SeatLayer account-এর published chart URL/ID থেকে server-side fetch করবে না। Import করা chart SeatCanvas-এর স্বাধীন copy হবে; SeatLayer account-এ edit/publish হবে না।

Importer-এ অন্তত দুটি versioned adapter থাকবে: (1) SeatLayer downloadable full chart JSON, sample published exports দিয়ে যাচাইকৃত; (2) documented Venue Spec JSON। প্রথম phase-এ ব্যবহারকারীর কাছ থেকে representative published-chart exports সংগ্রহ করে schema inventory ও acceptance fixtures তৈরি করতে হবে। Unsupported fields drop না করে preview-তে feature-loss report দেখাতে হবে। Imported chart খোলার পর সব supported local objects editor-এ সম্পাদনাযোগ্য হতে হবে।

Import pipeline-এ file-size/depth/object-count cap, strict JSON parse, supported schema/version detection, type/range validation, geometry bounds, unique-ID validation, known-object conversion, category/style mapping, seat label/count comparison এবং malicious markup/script reject থাকবে। Source ID-র বদলে নতুন local chart/object/seat IDs তৈরি হবে; মূল label ও layout relationship সংরক্ষিত থাকবে। Original file hash এবং source/version provenance audit-এ থাকবে।

**Import acceptance gate:** SeatLayer থেকে export করা published chart template library-তে দেখা যাবে; section, row, seat/table count ও visible labels report-এর সঙ্গে মিলবে; supported 2D geometry editor-এ সম্পাদনাযোগ্য হবে; chart save/publish করা যাবে; unsupported metadata স্পষ্টভাবে দেখাবে; invalid JSON বা অতিরিক্ত বড় file নিরাপদে প্রত্যাখ্যাত হবে। 3D slope/height, accessibility, pricing category, table/booth/GA এবং floor structure আলাদাভাবে test fixture-এ যাচাই করতে হবে।

## LatePoint-first integration design

### সংযুক্ত LatePoint archive পর্যালোচনা

আপলোড করা [LatePoint source archive](/home/ubuntu/upload/latepoint.zip)-এর plugin header ও readme **5.7.11** version দেখায়; readme-তে WordPress 6.5+ ও PHP 7.4+ লেখা আছে। Archive-টি ZIP text হিসেবে পরীক্ষা করা হয়েছে; PHP চালানো হয়নি। `latepoint/latepoint.php`-এ custom `pre_http_request` license interception, hard-coded development-license handling এবং কিছু license request অন্য external host-এ redirect করার code আছে। এটি clean vendor production package বলে ধরে নেওয়া যাবে না। Live site-এ install করবেন না; official licensed LatePoint package দিয়ে integration test করতে হবে।

এই archive-এ LatePoint Events-এর wizard নিজেই `latepoint_get_step_codes_with_rules`, `latepoint_load_step`, `latepoint_process_step`, step-label/settings filters এবং `latepoint_booking_form_params_presets_after` ব্যবহার করে custom event/ticket step নিবন্ধন করে। `OsCartModel` ও `OsOrderIntentModel`-এ meta access method আছে; order-intent conversion ও event-registration lifecycle hooks-ও আছে। এই source pattern SeatCanvas-এর custom seat-selection step-এর বাস্তব ভিত্তি দেয়, কিন্তু এটি প্রতিটি LatePoint version-এ স্থির public API—এমন ধরে নেওয়া যাবে না। Official hook catalog ও support matrix-এর সঙ্গে version-by-version test করতে হবে. [9]

### V1 mapping scope: LatePoint Events

LatePoint Event flow regular appointment flow থেকে আলাদা: Event → Tickets → Customer → Payment। Event shortcode-এ নির্দিষ্ট `event_id` দিয়ে registration button দেখানো যায়। SeatCanvas V1 chart binding-কে LatePoint Event ID-তে করবে; appointments/service/agent/time-slot flow V2 connector work হবে। [5] [8]

LatePoint admin event-এর সঙ্গে mapping SeatCanvas-এর own admin screen-এ হবে: event picker, chart, pinned published revision, ticket-type mapping, seat/GA mode, inventory scope এবং enable/disable control। LatePoint-এর table সরাসরি পরিবর্তন করা হবে না। Chart category → LatePoint ticket type ID map হবে; selected seat count ও category-wise seat count ticket quantity-র সঙ্গে মেলাতে হবে। Ticket type চালু না থাকলে flat event ticket price-এ seat selection হবে, যদি organizer সেই mode নির্বাচন করেন। [6]

### Booking flow ও hold correlation

1. ক্রেতা LatePoint-এর Event registration শুরু করলে SeatCanvas mapping দেখে pinned chart ও availability load করবে। Unmapped event-এ LatePoint-এর native flow বদলাবে না।
2. LatePoint-এর ticket quantity/type ধাপের পর, customer/payment-এর আগে SeatCanvas “Choose seats” wizard step দেখাবে। ব্যবহারকারী selected seat বা GA quantity বেছে নেবে।
3. Browser seat IDs পাঠাবে; SeatCanvas server event binding, published revision, per-seat status, ticket-type mapping ও quantity মিলিয়ে check করবে। এক transaction-এ সব selected unit hold না পেলে basket reject হবে।
4. Hold তৈরি হলে browser কেবল opaque hold reference পাবে। Server-side cart metadata-তে reference থাকবে; checkout request-এর সময় chart, seats, category quantity, expiry ও event ID আবার validate হবে। Hidden field কখনো inventory authority হবে না।
5. SeatCanvas hold reference LatePoint cart/order-intent context-এর সঙ্গে sidecar mapping করবে। সংযুক্ত source archive-এ cart এবং order-intent meta methods ও order-intent conversion hook দেখা গেছে। Exact persistence/correlation path একটি prototype-এ নিশ্চিত করে তারপর supported version ঘোষণা করতে হবে।
6. Paid event registration তৈরি হলে `latepoint_event_registration_created`-এর registration ID, `event_id`, `order_id`, `order_item_id` ও quantity-এর সঙ্গে hold যুক্ত হবে; transaction-এ held units sold হবে। Cancel/order state change-এ registration/order lifecycle hooks ব্যবহার করে policy অনুযায়ী seat release বা manual reconciliation হবে। `latepoint_booking_created`-কে payment success হিসেবে ব্যবহার করা যাবে না।
7. LatePoint source-এ paid order-এর পর capacity recheck ব্যর্থ হলে `latepoint_event_registration_oversold` hook চলে; তখন ক্রেতা charge পেলেও registration নাও পেতে পারে। SeatCanvas-এর hold validation LatePoint checkout-এর আগেই বসবে; এই hook তবুও alert/refund/manual support queue-তে যাবে। [7] [9]

LatePoint Event একটিাধিক date/time range রাখতে পারে। সংযুক্ত build-এর Event Registration model-এ event ID, order/order-item ID, quantity, status/payment status আছে, কিন্তু আলাদা event-date/occurrence ID নেই। তাই V1-এ এক LatePoint event-এর জন্য এক seat-inventory pool থাকবে। আলাদা showtime-এ আলাদা seat inventory দরকার হলে organizer-কে প্রতিটি performance-এর জন্য আলাদা LatePoint Event ব্যবহার করতে হবে; shared event-এর occurrence-level inventory সমর্থন আলাদা adapter/API validation ছাড়া চালু করা যাবে না।

## Frontend 2D/3D picker ও customer flow

### 2D picker

Venue overview-তে section, price tier, available count ও legend থাকবে। Zoom level অনুযায়ী overview → section → row/seat detail দেখাবে। Buyer pan/zoom/fit/reset, section breadcrumb, seat search, category/accessibility filter, seat detail, price/ticket type, available/selected/held/sold/blocked state এবং basket summary ব্যবহার করতে পারবে। Status শুধু colour দিয়ে বোঝানো হবে না; icon/text/legend এবং screen-reader seat list থাকবে।

### 3D picker ও motion

3D view একই published revision থেকে section/floor/row/stage/seat geometry তৈরি করবে। Camera orbit, pan, zoom, whole-venue reset, focus section/row/seat ও optional seat-eye view থাকবে। 3D click ও 2D click একই stable seat ID নির্বাচন করবে। Short eased transition, hover/selected feedback ও camera focus ব্যবহার করা যাবে; autoplay spin বা forced camera motion থাকবে না। `prefers-reduced-motion`, mobile quality scaling, lazy-load, WebGL fallback এবং সম্পূর্ণ কাজ করা 2D alternative দিতে হবে। SeatLayer-এর venue designer-এ একই chart-এর 2D/3D preview উল্লেখ আছে; SeatCanvas-এ buyer 3D seat selection আলাদা acceptance item হবে। [1]

### Customer journey

**Event-এ প্রবেশ → ticket type/quantity → 2D বা 3D-তে seat নির্বাচন → server-authoritative hold → seat ও price summary → LatePoint customer/payment flow → paid registration হলে sold seat linkage → LatePoint confirmation।** Buyer chart দেখবে; কিন্তু price, availability, hold ownership বা payment success browser নির্ধারণ করবে না। LatePoint event tickets ও registration records native source of truth থাকবে। Event registration ও cancellation behavior LatePoint-এর নিজস্ব status-এ চালাতে হবে। [5] [7]

## Future connector roadmap

Core-এ provider-neutral adapter contract রাখুন: `detect()`, `list_selectable_events()`, `render_selection_step()`, `persist_hold_context()`, `validate_before_checkout()`, `finalize_after_success()`, `release_on_cancel()` এবং `supported_versions()`. Connector-গুলো SeatCanvas inventory service-কে call করবে; chart schema বা seat state-এ provider-specific logic ঢুকবে না।

| ধাপ | Target | Integration model |
|---|---|---|
| **V1** | LatePoint Events | Native event ID binding, ticket-type/category mapping, wizard step, cart/order-intent correlation, paid-registration finalization ও cancellation reconciliation। |
| **V2** | Booknetic, Amelia | Booking/event record এবং তার lifecycle অনুযায়ী provider adapter; event ID/occurrence ID থেকে chart binding; provider-specific version matrix ও test suite। |
| **V3** | Jet Appointment | Appointment/service/session occurrence থেকে binding; booking submit, confirmed/cancelled lifecycle ও quantity semantics যাচাইয়ের পর connector। |
| **V4** | Gravity Forms, Elementor Pro Form | Form ID-তে chart assignment, validated hidden context বা picker block, server-side submission validation, hold-to-entry correlation এবং form/payment add-on callback। এগুলো form adapters—নিজে থেকে LatePoint-ধরনের event inventory বা booking lifecycle দেয় না। |

V2 থেকে প্রতিটি connector-এর আগে সর্বশেষ supported release, public hooks/API, payment state, cancellation/refund behavior, capacity semantics এবং multi-occurrence IDs যাচাই করতে হবে। Unsupported plugin version-এ seat step silently বাদ না দিয়ে admin notice দেখাতে হবে।

## Security, reliability ও accessibility

Admin chart-edit/publish/import request-এ capability ও nonce checks থাকবে। Frontend API-তে শুধু published buyer-safe chart ও event inventory প্রকাশ হবে। Hold/release route-এ idempotency, expiry, rate limiting এবং random opaque references থাকবে; seat ID নিজে authorization token হবে না। REST endpoint-এ `permission_callback`, schema validation ও sanitization বাধ্যতামূলক; database query `$wpdb->prepare`/safe APIs ব্যবহার করবে। WordPress security guide untrusted data validate/sanitize ও output-এ escape করতে বলে। [10] [12]

Inventory table-এ InnoDB transaction, unique index ও conditional state transition ব্যবহার করতে হবে। একই seat-এর concurrent hold-এ একজনই জিতবে; multi-seat hold all-or-none হবে। LatePoint payment data, card number বা CVC SeatCanvas-এ রাখা হবে না। Plugin কেবল hold IDs, seat IDs ও LatePoint order/registration references সংরক্ষণ করবে। Uninstall-এ data মুছবে কি না—admin opt-in দিতে হবে; default আচরণ data preserve করা।

Editor ও buyer picker keyboard-accessible হবে; focus management, visible focus, screen-reader labels, high contrast, reduced motion, touch targets ও non-WebGL fallback থাকবে। Import করা floor-plan/photo private থাকবে, যদি buyer display-এর জন্য explicit permission না দেওয়া হয়।

## Development phases ও estimate

নিচের সময়সীমা দুইজন অভিজ্ঞ WordPress/full-stack developer, shared QA/design support এবং serial delivery ধরে rough planning range। Phase 0-তে SeatLayer sample JSON ও LatePoint order correlation ব্যর্থ হলে পরের estimate পুনর্নির্ধারণ করতে হবে।

| Phase | Deliverable | Estimate |
|---|---|---:|
| **0. Product/compatibility spike** | Name/slug check, original wireframes, LatePoint custom-step prototype, cart→order-intent→paid-registration correlation, SeatLayer published JSON fixtures ও parser feasibility। | 1–2 সপ্তাহ |
| **1. Plugin foundation** | Plugin bootstrap, capability model, custom tables/migrations, REST namespace, chart/revision schema, audit, admin shell, template registry। | 2–3 সপ্তাহ |
| **2. 2D editor MVP** | Canvas, section/row/seat generation, properties, category, undo/redo, save/publish/revision, validation, keyboard support। | 4–6 সপ্তাহ |
| **3. Template ও import** | Starter templates/blocks, template library, SeatLayer JSON adapters, import preview, conversion report, edit imported chart, export/duplicate। | 3–5 সপ্তাহ |
| **4. LatePoint + 2D picker** | Event-ID binding, category/ticket-type mapping, seat step, cart/order intent hold correlation, inventory, paid registration/cancel/oversold handling, mobile picker। | 3–5 সপ্তাহ |
| **5. 3D buyer experience ও advanced inspector** | Same-ID seat picking, venue geometry, camera/motion, 3D performance, WebGL fallback, expanded accessibility/wayfinding controls। | 3–5 সপ্তাহ |
| **6. Release hardening** | Concurrent-hold tests, LatePoint version matrix, security review, import fuzz/size tests, restore/export checks, documentation ও beta rollout। | 2–4 সপ্তাহ |

সব phase serial হলে মোট planning range **18–30 সপ্তাহ**। MVP release-এ 2D editor, template/import path, LatePoint Event mapping, server-side holds এবং 2D picker থাকা উচিত; 3D seat picking Phase 5-এ না আসা পর্যন্ত 3D কেবল preview হিসেবে দেখানো যেতে পারে। Full-featured launch-এর আগে Phase 0-এর দুইটি compatibility gate পাস হওয়া বাধ্যতামূলক।

## Release acceptance gates

- SeatLayer থেকে export করা published JSON chart import করে template library-তে পাওয়া যায়, editor-এ খোলে, supported fields edit করা যায় এবং local published revision তৈরি হয়।
- 2D ও 3D একই seat ID, category, availability ও selected state দেখায়; unsupported WebGL-এ 2D-তে purchase শেষ করা যায়।
- LatePoint event flow-তে seat selection quantity ও ticket-type quantity মেলে; retry/back navigation duplicate hold বা duplicate cart item তৈরি করে না।
- একই seat-এ একযোগে 100 hold request পাঠালে ঠিক একটি hold সফল হয়; multi-seat request all-or-none হয়।
- Pay-now, pay-later/failed, duplicate callback, order cancellation, refund, event cancellation এবং LatePoint oversold hook—প্রতিটি state idempotent ভাবে reconcile হয়।
- LatePoint deactivated বা unsupported version হলে plugin fatal error ছাড়া disabled state দেখায় এবং non-mapped LatePoint flow অক্ষত থাকে।
- 5,000-seat chart-এ representative desktop/mobile profiling, keyboard selection, reduced-motion, screen-reader list ও import rejection পরীক্ষা পাস করে।

## References

[1]: https://seatlayer.io/venue-designer/ "SeatLayer venue designer"
[2]: https://seatlayer.io/seating-chart-maker/ "SeatLayer free seating chart maker"
[3]: https://docs.seatlayer.io/start/first-chart-with-ai/ "SeatLayer JSON venue-file import guide"
[4]: https://github.com/seatlayer/seatlayer-sdk "SeatLayer web SDK repository"
[5]: https://latepoint.com/docs/events-overview-getting-started/ "LatePoint events overview"
[6]: https://latepoint.com/docs/event-ticket-types/ "LatePoint event ticket types"
[7]: https://latepoint.com/docs/managing-event-registrations/ "LatePoint managing event registrations"
[8]: https://latepoint.com/docs/displaying-events-registration-buttons/ "LatePoint event registration buttons"
[9]: https://latepoint.com/docs/list-of-latepoint-hooks-actions-and-filters/ "LatePoint developer hooks"
[10]: https://developer.wordpress.org/rest-api/extending-the-rest-api/adding-custom-endpoints/ "Adding custom WordPress REST API endpoints"
[11]: https://developer.wordpress.org/plugins/creating-tables-with-plugins/ "Creating tables with WordPress plugins"
[12]: https://developer.wordpress.org/apis/security/ "WordPress security guidance"
