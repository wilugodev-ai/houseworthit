# Private property shortlists

HouseWorthIt now includes an account-only `/shortlists` workspace and a separate `/s/[token]` recipient view. The public homepage and Homebuyers/Investors navigation remain the entry to the existing calculators. The account menu links to private shortlists.

## Current scope

One form accepts buy/rent, a Florida city or residential ZIP, radius, price limits, property type, minimum beds/baths, monthly HOA ceiling, and required/preferred parking, balcony, and pet permission. Searches are deliberately small samples: one ordinary public search page and up to three linked detail pages per source, at most 30 records per source. This is not exhaustive inventory or an MLS feed. Source search URLs and public markup can change; post-filters validate whatever facts are available, and missing fields remain visible verification flags.

Radius is straight-line distance from the US Census Bureau's 2025 Gazetteer place/ZCTA internal point, not driving distance, a user-selected street address, or a USPS ZIP boundary. The bundled Florida place and ZIP data avoids a paid geocoding provider. Listings without coordinates need distance verification. Source: [US Census Gazetteer files](https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2025.html). Redfin city searches use the closest ZIP-area center as a starting sample and may omit homes elsewhere in the requested radius.

Facts include price, street/unit, city/state/ZIP, beds, baths, known monthly HOA, known features, source/originating MLS identifiers when supplied, original URL, attribution and checked date. Unspecified HOA periods and rental price periods are never silently converted to monthly amounts. Photos and original description text are neither stored nor displayed. Public JSON-LD/embedded JSON and scoped HTML listing cards are parsed with Cheerio, without executing source JavaScript or using private APIs.

Agents review unknowns and mismatches, select up to ten homes, arrange them, and add their own notes. Duplicate grouping uses originating MLS system plus listing number or a normalized full address and known unit. Unknown-unit apartments/condos remain separate. Conflicting source prices/status/fees stay flagged.

## Access and sending

Searches, saved lists, notes, and client contacts are scoped to the signed-in account. A recipient link uses 32 random bytes, with only its SHA-256 hash stored. The recipient must provide a fresh, verified Google identity whose email exactly matches the invited email; a forwarded link or an unverified password account alone cannot open it. Recipients need a Google account associated with that email but do not need a HouseWorthIt account. This initial verification method does not support recipients without Google; an email OTP provider is a future option, not a working feature.

Links can be revoked or regenerated. Each data request checks link status, expiry, recipient and share-session scope. Regeneration invalidates the previous token and its recipient sessions. Client pages poll while visible and recheck on focus; revocation prevents subsequent access but cannot erase information a recipient already saw, printed, or copied. HTTP responses use no-store, noindex and no-referrer controls. The recipient session is a separate HttpOnly cookie and does not grant account/profile/document access.

Copy link copies the URL. Email and Text message first display an editable preview, then open the user's mail/SMS composer. The operator sends from their own app; HouseWorthIt does not automatically send, claim delivery, or connect a paid mail/SMS API. Print / Save PDF uses the device print dialog. A recipient email is still required when the invitation is delivered by text.

Example client invitation:

> I selected these homes for you: Your Miami home shortlist
>
> https://www.houseworthit.com/s/[random-token]
>
> Open this private link and sign in with Google using [invited-client-email].
> Available until [expiry date].

Inside the link, the client sees the ordered homes, the agent's own introduction and reasons for each choice, basic facts, verification flags, original source links, and dates checked. No listings appear in a public catalog.

## Requests and source register — November 27, 2026

The source register records pending requests. Written permission and applicable rights require review before recording an approval. The prototype stores basic facts and links. Proposed uses include private sharing, email, text and PDF.

| Source | Official terms / routing contact | Written permission / approved fields | First live prototype result | What can happen now |
| --- | --- | --- | --- | --- |
| Zillow | [Terms](https://www.zillow.com/corporate/terms-of-use/); consumercare@zillow.com | Requested; no approved fields. Professional/manual-use provisions do not grant this automated workflow. Photos/descriptions excluded. | Robots rules disallowed the tested search path. | Original-link/manual review; automated path stopped. Written permission and a supported access method needed for reliable participation. |
| Redfin | [Terms](https://www.redfin.com/about/terms-of-use); legal@redfin.com | Requested; no approved fields. Automated access requires written permission; third-party MLS/media rights are separate. | Search returned HTTP 403. | Original-link/manual review; scraper stopped at the block. Await reply. |
| Realtor.com / Move | [Terms](https://www.realtor.com/terms-of-service/); Webmaster@move.com | Requested; no approved fields. Webmaster is a published linking/routing contact, not a confirmed licensing desk; request asks for routing to the rights team. | Search returned HTTP 429. | Original-link/manual review; scraper stopped. Await reply and access instructions. |
| Compass | [Terms](https://www.compass.com/legal/terms-of-service); info@compass.com | Requested; no approved fields. External automation and MLS/media rights need separate review. | Search returned HTTP 202, with no usable listing facts. | Original-link/manual review; no claim of a functioning live inventory adapter. Await reply. |
| The Keyes Company | [Published terms link](https://www.keyes.com/getagent/Pages.php?Page=Privacy); customerservice@keyes.com | Requested; no approved fields. Terms link was unavailable during research; request asks for current terms and authority over third-party IDX content. | Search redirected to human verification and returned HTTP 403. | Original-link/manual review; no challenge execution or bypass. Await reply. |
| ONE Sotheby's International Realty | [Published rights notice](https://www.onesothebysrealty.com/dmca-notice/); info@onesothebysrealty.com | Requested; no approved fields. Footer Terms link points to a rights/DMCA notice, so full applicable terms were requested. Franchise rights are not inferred from a parent site. | Public search returned no readable listing facts. | Specific public URLs can be checked within limits; manual review remains available. No guaranteed live search coverage. Await reply. |

The first complete live check returned **zero usable homes**. Fixture-based extraction tests are not evidence of live inventory coverage. Zillow/Keyes were rechecked only after fixing a false CAPTCHA match on ordinary robots/markup; the actual Redfin/Realtor blocks were not retried. Raw HTML was not retained.

No source currently has confirmed approval for this exact scraping-and-client-sharing use. Photos and full descriptions require their own explicit rights even if basic facts are approved. A source response allowing email/PDF but forbidding hosted facts must be implemented as that source's direct-delivery or link-only variant before relying on that response; it cannot be treated as blanket permission for hosted cards. Do not infer rights over other brokers' or MLS content from an individual broker's approval.

## Limits, storage and operations

PostgreSQL in production (the existing Neon database) and SQLite in development store owner-linked search/list records. Account deletion cascades to these records and recipient sessions. A durable, application-wide source budget limits each source to 50 HTTP requests/day, with at least 15 seconds between starts. A request timeout is 12 seconds; only one request is active per source within the budget window. The budget counts robots/redirect requests too. A 24-hour facts-only URL cache prevents repeated reads of the same page; robots rules are cached for 24 hours. Explicit blocks stop further source requests for 24 hours. Robots disallow, login, human-verification and CAPTCHA paths stop the attempt. There are no rotating proxies, stealth headers, cookies, CAPTCHA solvers or paid scraping services.

The fetcher restricts HTTPS origins/paths, validates every redirect, checks resolved addresses, pins the public destination address, limits response size and rejects local/private/metadata networks. Cross-host redirects stop for review. Source content is treated as data, never executable instructions or rendered HTML.

Search work advances one HTTP page at a time through authenticated POSTs. The browser can pause/resume; closing it pauses the work, and durable state survives process restarts. No always-running background worker or paid queue was added. Each source's access/error status is visible. The feature does not promise that all six sources will produce results.

Active search facts and recipient links expire no later than seven days from the original check; copying cached facts into a later search does not extend that deadline. Source pages themselves are not stored. Cleanup runs on startup, owner workspace access, mutations and every minute while the API is running. Expired records are immediately inaccessible. Because existing Cloud Run can scale to zero, physical deletion in an idle database occurs on the next service wake; provider backups have their own retention. A strict hard-deletion SLA would need a durable scheduled purge configured before accepting source terms that require one. No such new billable service was silently enabled.

The permission register is currently a read-only pending register in the source catalog. It does not auto-approve replies or expose an approval-editing interface. Before enabling a new written permission, an operator must record the actual approved fields, request cadence, expiry, retention, attribution and channel-specific restrictions in a reviewed source policy. The current limits are prototype safeguards, not claimed permission terms.

No paid property feed, geocoding API, mail/SMS subscription, or new cloud service was added.

## Validation

Meaningful tests cover extraction without original media/copy, HOA periods, missing required fields, unit-sensitive duplicates, SSRF targets, persistent budgets, concurrent job leases, facts caching, owner isolation, fresh verified-recipient identity, forwarded links, revocation, token rotation, expiry and deletion cascades. The existing mortgage, Florida fee, investor, tax, Google-login, profile and document tests remain part of the regression suite.

Browser control could not start in this environment (missing native helper/runtime). Render/type/build and real HTTP proxy checks are used; a visual browser/iPhone/Android walkthrough remains an explicit validation limitation.

## Deployed result

Live workspace: [HouseWorthIt private shortlists](https://www.houseworthit.com/shortlists), also available from Account → Private home shortlists.

Validation completed November 27, 2026: 67 regression tests passed, including eight new private-shortlist tests; final targeted checks passed after the durable budget change. Production web/API builds, English/Spanish render checks, existing homepage/buyer/investor render checks and local production HTTP checks passed. Hosted checks passed against Neon for account gating, six-source catalog, durable source budget, private selection, non-disclosure of recipient/listing data on the public link page, recipient gate, revocation, link rotation and account-deletion cascades. The hosted Zillow probe honored its robots disallow. The synthetic hosted account and its search/list/share data were removed. No real client was contacted.
