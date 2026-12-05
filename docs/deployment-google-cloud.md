# HouseWorthIt on Google Cloud

Deployed October 26, 2026. The service runs in `us-central1`.

### Update November 15, 2026

The buyer flow now has
clickable completed steps and prominent Back/Edit controls, preserves entered
finances and loan/property costs, and recalculates when revisiting results.
Forward navigation validates required answers, including annual county-tax input.
The website explicitly identifies Florida property planning and links official
state sources. Ordinary Florida purchase-mortgage documentary stamps and
nonrecurring intangible tax are added once to other closing costs, home buying
power and investor initial cash/returns. County property taxes, insurance,
homestead eligibility, 2027 changes, lender requirements and federal deduction
rules are distinguished. See [Florida assumptions](florida-property-planning.md).
All 59 regression tests, web/API/native TypeScript, bilingual renders and buyer
navigation handler checks passed. Five live pages, Florida fee totals, active
menus, editing controls/bundle, 21 JS/CSS assets, account/install links and the
manifest passed HTTP verification. Browser visual interaction remains unverified
because of the existing browser access limitation. This release applies to the
website and installable web app; native compatibility types were updated without
producing new store installers.

### Shared-homepage release November 15, 2026

The root URL is now one
shared introduction with the 3D diamond. The Homebuyers and Investors menu keeps
its green active underline and opens `/homebuyers` and `/investors` respectively.
The buyer calculator moved without changing its inputs, results or saved-scenario
storage. Old root calculator fragments redirect to the corresponding buyer
section; account links, tax cross-links and the web-app shortcut use the new path.
Web TypeScript, English/Spanish component renders, legacy-link checks and the
production build passed. Five live pages, both menu destinations, 21 JS/CSS assets,
account/install links and the installation manifest passed HTTP verification.
Browser visual interaction remains unverified because of the existing browser
access limitation. This release applies to the website and installable web app.

### Diamond/alignment release November 15, 2026

Income-period controls now
sit above the three financial inputs. Shared label/input/helper subgrid rows align
the fields across different text lengths, with a fallback and stacked phone layout.
The hero uses an original, simple emerald diamond constructed from 72 true CSS 3D
facets, replacing the photograph in the page. Rotation respects the shared pause,
reduced-motion and tab-visibility settings. TypeScript, component rendering,
nondegenerate geometry and perspective checks passed. The live form structure,
responsive styles, 3D markup/CSS and investor route were verified. Browser visual
verification was not completed because native window metadata and the returned
URL could not be reconciled; no unrelated browser page was captured or controlled.

### Client-experience release November 15, 2026

The website/PWA now starts
with buyer and investor paths and visible English/Spanish controls. Buyers enter
three financial amounts, review loan assumptions, then see a budget estimate,
monthly-cost graphic and next steps. Detailed property calculations remain
available below. The estimate is explicitly separate from lender qualification.
Investors start with price/rent, review expandable financing/costs, and see monthly
cash-flow graphics plus adjustable rent/vacancy/expense sensitivity. All 11 ratios,
annual figures and tax estimates remain available in progressive details. Both
paths offer printable plans and CSV downloads. The hero now uses an optimized,
AI-generated real-estate photograph (292,240 bytes); its generation prompt is
saved beside the local asset and excluded from the production upload.
All 51 regression tests, web/native TypeScript and client render checks passed.
Live pages, assets, shared JS/CSS, Spanish bundle, image SHA-256, account/install
routes and manifest were verified. Browser interaction and print-dialog checks
remain unverified because the browser access host is unavailable. Native-store
installers remain pending account/signing setup; this UX release applies to the
website and installable web app.

### Rental-chart release November 15, 2026

The rental-tax results
include a building/land doughnut and a stacked annual-deduction chart. Selectable
legends show amounts and percentages in English/Spanish and both appearances.
Charts follow calculator inputs without changing any financial results. Missing
land shows an empty ring; direct-entry basis omits the cost split. Corresponding
stacked graphics are in the native source. Web/native TypeScript, chart render
checks for populated/empty/zero/Spanish states, and both native Hermes exports
passed. Live investor chart markup, styles and client bundle were verified.
Browser visual verification was unavailable because the browser access host
reported unavailable; no visual interaction or phone check is marked passed.

### Building-basis release November 15, 2026

The rental-tax panel now
offers a building-basis estimate from the investor purchase price and an explicit
land allocation in percentage or dollars, plus direct entry for adjusted basis.
An active estimate follows price changes; missing or excessive land does not
produce a guessed result. The same calculation and controls are in the native
app source, with English/Spanish translations. All 47 regression tests and
web/native TypeScript checks passed, and both updated native Hermes bundles
exported. Live investor controls, CSS, homepage and installation manifest were
verified by HTTP. Browser visual verification was blocked by automatic approval
review because the selected browser window was an unrelated signed-in page.

### Installable-app release November 14, 2026

The website now includes
a standalone web-app manifest, 192/512px icons and a maskable icon, Apple mobile
metadata, English/Spanish installation instructions at `/install`, an account-menu
install entry, and safe-area-aware bottom navigation in installed mode. Chromium's
install prompt is used when available; Safari and other browsers have manual steps.
The web version requires internet and does not introduce service-worker caches.
All 43 regression tests and web/native TypeScript checks passed. Hosted manifest
fields, PNG dimensions/content types, and the install/home/investor/account pages
were verified. The current Next.js release emits `mobile-web-app-capable` plus
Apple title/status-bar metadata. Physical iPhone/Android installation and browser
visual checks remain unverified.

A separate Expo/React Native project is in `apps/mobile`. Both platform Hermes
bundles and Android native prebuild passed. Native projects were excluded from
the Cloud Run upload. Signed APK/AAB/IPA generation, phone testing and store
publication remain pending account/signing setup; see [mobile release](mobile-release.md).

### Tax deduction release November 14, 2026

The background house
outlines now float on distinct 12- and 15-second paths with gentle rotation,
negative delays and clearer contrast. Pause and reduced-motion behavior remain.
Personal-home and residential-rental tax sections estimate 2026 federal deductions
in English and Spanish, with IRS sources and explicit assumptions. Personal
results account for acquisition-debt limits, SALT phaseout and the incremental
deduction beyond the standard/itemized baseline. Rental results use an explicit
building basis, 27.5-year depreciation with first-service mid-month treatment,
editable annual interest/expenses, and loss-limit notices. No tax refund is
predicted. See [tax assumptions](property-tax-estimates.md).
All 43 regression tests, calculation/web TypeScript checks, and the production
build passed. Live homepage, investor and account pages returned HTTP 200;
personal deduction figures matched the tested math, rental setup and IRS links
were present, and the new motion/pause/reduced-motion CSS was served. Browser
visual verification was not completed; the previously observed native browser
capture/input failure remains the verification limit.

### Initial background release November 14, 2026

A fixed CSS/SVG background
adapts IterateView's glows, waves and orbit motion with HouseWorthIt's green palette
and floating house outlines. Account pages use a quieter scene. The user menu
includes a persistent pause control in English and Spanish; reduced-motion settings
and hidden tabs pause animation automatically. Decorative layers do not intercept
input, and forms/results retain opaque surfaces. Web TypeScript and the production
build passed. Hosted homepage, investor, sign-in and profile pages returned HTTP 200
with the correct background scene; deployed CSS includes animation, pause and
reduced-motion rules. Browser visual verification was not completed: the native
browser tool could read HouseWorthIt's page tree but reported unavailable input
geometry and returned a screenshot inconsistent with the selected window.

### Profile photo release November 14, 2026

Profile photos can be
previewed, uploaded, replaced and removed, and appear in the user menu. JPEG,
PNG and WebP inputs are limited to 5 MB and 25 megapixels, decoded, stripped of
metadata and normalized to 512×512 JPEG. Encrypted bytes are stored in the
`profile_photos` database table; a private session is required to retrieve them.
Atomic updates keep the photo and its version consistent, and account deletion
cascades to its photo. All 31 tests and web/API TypeScript checks passed. Hosted
upload, replacement, removal, normalization, persistence, account isolation and
origin checks passed. Both synthetic accounts and their photos were removed.
Browser visual verification was not completed; the prior Computer Use URL
verification restriction remains the last available browser-check result.

### Profile release November 14, 2026

This adds an editable
personal profile, optional phone/address fields during signup, and a dated market
fallback. All 30 tests and hosted profile persistence, email-change confirmation,
uniqueness, isolation and financial-profile preservation checks passed. The live
market endpoint returned both November 12 observations with `cached: false`.
Both synthetic accounts were removed. The browser visual check stopped because
Computer Use could not verify the current URL; it is not marked passed.

### Checkbox-removal release

Google sign-in now
shows a plain storage notice with no checkbox or separate acknowledgement gate.
Both English and Spanish notices are updated. Web/API TypeScript and the Google
and account regression tests passed, including first-time Google account creation
without a consent field. The live browser check confirmed no checkbox and an
immediately available Google button. No real Google login was performed.

### Previous button-style release

The cloud build and web TypeScript check
passed. This release removes the Google sign-in iframe's white surround in dark
mode, follows appearance changes with Google's supported button themes, and sizes
the button to the card up to Google's 400px limit. Live checks verified the
deployed CSS, unchanged public Google client ID, desktop light/dark appearance,
and the dark account card at a 393px mobile viewport (304px button). No Google
account login was performed during this visual check.

### Previous review release

All 26 tests passed.
This follow-up preserves dollar down payments across saved scenarios, buying-power
and CSV calculations, preserves tax units when loading scenarios, improves
near-zero-rate math, and refreshes account-menu state without stale-response races.
Live checks verified all three pages, unit controls, unchanged Google configuration,
and dollar down-payment/tax calculations at two prices. Desktop browser checks
covered Spanish, light/dark appearance, account-menu contents and all-cash investor
results. Original English/dark preferences were restored. Mobile emulation showed
clipping that could not be conclusively diagnosed; mobile visual verification is
not marked passed.

### Initial feature release

This release adds Google
sign-in, the investor calculator, account/preferences menu, English/Spanish selection,
and percentage/dollar input modes. All 22 local tests passed. Live checks on
`https://www.houseworthit.com` verified the exact Google client ID, rejection of
invalid Google tokens and foreign origins, investor page, password login/logout,
secure sessions, profiles and private document isolation. Both synthetic accounts
and their documents were removed. Real Google account selection remains a manual
browser check; no Google login on behalf of the user was performed.

The public website is https://www.houseworthit.com.

One Cloud Run service, `houseworthit`, serves Next.js publicly. Its NestJS account API binds only to loopback inside the same container and is reached through the Next.js `/api/*` proxy. The runtime uses one CPU, 1 GiB memory, request-based billing, zero minimum instances, at most one service instance, and concurrency eight. It can cold-start after idle periods.

Cloud Run, builds, storage and network traffic use usage-based billing. The maximum instance count limits scaling. [Cloud Run pricing](https://cloud.google.com/run/pricing)

## Durable storage

- The application stores its tables in a dedicated PostgreSQL database named `houseworthit`.
- The restricted application role has explicit schema permissions. It cannot create roles or databases.
- Accounts, hashed passwords, hashed session tokens, financial profile data, document metadata, encryption nonces/tags, and authentication throttling counters persist in Neon PostgreSQL.
- Encrypted document bytes persist in private Google Cloud Storage bucket. Public access prevention and uniform bucket-level access are enabled. There are no public or signed download links; downloads require the owning account's session through the application.
- Documents retain the existing AES-256-GCM encryption with owner/document-bound authenticated data. The encryption key is injected from Google Secret Manager, separately from the bucket and database.
- Secrets: `houseworthit-database-url:1` and `houseworthit-document-key:1`. Keep the encryption key: losing it makes existing documents unreadable. Do not rotate it without a document re-encryption migration.
- The runtime identity `hwi-runtime` can access those two secrets and document objects in its own bucket. It has no Firestore permission; Firestore was not used or provisioned as a database.

Local SQLite records and local document keys remain independent. No existing application records, credentials, or local records were imported into the hosted site. Local development retains the SQLite implementation. Cloud Run startup refuses to use ephemeral SQLite storage.

## Verified behavior

The cloud container build and TypeScript checks passed. All nine local regression tests passed. The deployed HTTPS verification checked registration, secure cookies, profile persistence, account isolation, encrypted file round-trip, foreign-origin request rejection, sign-in, logout, and deletion. A second Cloud Run revision confirmed that the session, profile, document metadata, and uploaded file survived a process restart. Both published market observations were available. All synthetic verification accounts and their active document objects were removed. The document bucket reports public access prevention enforced and a seven-day soft-delete retention window.

Authentication still has no email verification, MFA, or email password-recovery delivery. Documents are checked for signatures, MIME, and size; no antivirus scanning or lender verification is claimed. Google Storage's soft-delete retention and any operator backups can retain encrypted deleted object versions for their configured retention window. Review the business's privacy/retention policy before inviting customers to upload financial documents.

## Redeploy

Set `CLOUD_PROJECT` to the dedicated Google Cloud project and `GOOGLE_CLIENT_ID` to the web OAuth client ID. The deployment script also accepts `-ProjectId` and `-GoogleClientId`. Set `SUPPORT_EMAIL` to the mailbox intended for public support and privacy requests.
Authorized JavaScript origins are `https://www.houseworthit.com` and
`https://houseworthit.com`; no redirect URI is used. Preview origins must be
authorized separately before testing Google sign-in locally.

The API verifies Google signatures, issuer, audience and expiry through
`google-auth-library`, requires a verified email, and stores Google's stable subject
in a unique nullable `google_sub` column. Existing accounts link Google only while
signed in with the matching email. Startup adds the column and unique index in
SQLite and Neon without changing existing account IDs or document ownership.

`GET /api/auth/google/config` returns only the public client ID. A real Google
account-selection flow must be tested in the browser on an authorized origin;
mocked unit tests and a healthy configuration endpoint do not establish that the
Google Console audience and branding configuration permit every intended user.

The scripts use the Google Cloud CLI on `PATH`. Set `GCLOUD_PATH` for a custom installation.

```powershell
pnpm test
.\deploy\cloud-run\deploy.ps1 -BuildOnly
```

The script validates an allowlist of source files, excludes `.data`, credentials, local databases, dependencies, and Git history, then submits a build asynchronously. Read `.data/cloud-run/build-result.json`, verify that build succeeded with `gcloud builds describe`, then deploy its recorded image:

```powershell
$build = Get-Content .data/cloud-run/build-result.json -Raw | ConvertFrom-Json
.\deploy\cloud-run\deploy.ps1 -ExistingImage $build.image
$deployment = Get-Content .data/cloud-run/deployment-result.json -Raw | ConvertFrom-Json
node deploy/cloud-run/verify-hosted.mjs $deployment.webUrl --restart
```

`verify-hosted.mjs` creates only synthetic accounts and files and removes them afterward. `--restart` creates a new service revision to verify persistence. It does not modify real users.

The operator-only `provision-neon.mjs` creates the isolated role, database and secrets once. It reads the administrative Neon connection from the file specified by `NEON_ADMIN_ENV_FILE` and the application role name from `HOUSEWORTHIT_DATABASE_ROLE`. Credentials stay in process memory and secret payloads reach Google through stdin. Normal deployments reuse pinned secret references.

## Hostinger domain

`houseworthit.com` remains registered and managed at Hostinger. Ownership verification and Cloud Run mappings are complete; the domain owner updated the website DNS. Trusted HTTPS on `www.houseworthit.com` returned HTTP 200. The apex certificate remains pending at the latest check. See [domain setup](domain-hostinger.md) for the exact records and status.
