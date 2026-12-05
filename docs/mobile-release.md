# HouseWorthIt mobile release

The project supports direct website installation and native distribution through the App Store and Google Play.

## iOS submission

Confirm an active organization membership in the [Apple Developer account](https://developer.apple.com/account/) before creating an app record.

The native app is **HouseWorthIt 1.0.0** for iPhone and iPad. The configured bundle
ID is `com.houseworthit.app`. Confirm the identifier in the organization's Apple
account. Register it there if available, then choose it in App Store Connect. A
signed and processed iOS build is still needed for review.

| App Store Connect field | Value |
| --- | --- |
| Support URL | https://www.houseworthit.com/mobile-support |
| Privacy Policy URL | https://www.houseworthit.com/mobile-privacy |
| Support email | Set the public support mailbox in the release configuration |

Both URLs returned HTTP 200 without signing in on November 30, 2026. The iOS 1.0.0 JavaScript bundle exported successfully.
The production build profile uses Expo SDK 57, Node 24.19.0 and pnpm 12.5.1.
The mobile release archive rules include the app, its icons, shared calculations
and translations.

For screenshots, capture the native Home, Investors and Taxes
screens with example figures on iPhone and iPad. Accepted portrait sizes include
1320 × 2868 for iPhone and 2064 × 2752 for iPad. [Apple screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)

### App Review notes

The native calculators work offline and need no sign-in. In **Home**, change the
purchase price or down payment, review the estimated monthly cost, then tap
**Save this scenario**. Open **Saved** to reload or remove it. Use **Share estimate**
from Home to open the system share menu. **Investors** shows rental cash flow and
investment ratios. **Taxes** has separate estimates for personal and rental homes.
In **Settings**, switch between English and Spanish, open the privacy policy, or
contact support. The optional **Profile & documents** button opens the website
in the device browser.

The website reads `SUPPORT_EMAIL` at runtime. Set `EXPO_PUBLIC_SUPPORT_EMAIL` when building the native app to enable direct email. The native app also links to the public support page.

## Previously verified delivery routes

| Version | Delivery | Current status |
| --- | --- | --- |
| Installable website | https://www.houseworthit.com/install | Live on Cloud Run; shared homepage, Back/Edit controls, Florida assumptions and closing taxes, calculator routes and resources verified by HTTP |
| Native Android | `apps/mobile` | Native source, generated Android project and Hermes bundle verified; APK/AAB signing and device test pending |
| Native iOS | `apps/mobile` | Native source, iOS configuration and Hermes bundle verified; Xcode/cloud compilation, signing and device test pending |

The web app uses the existing website, login and account features and requires
internet. The native app supplies offline calculators, tax estimates, saved home
scenarios, sharing and preferences. Its account/profile/documents button opens the
website in the system browser. Native account login and synchronization are not
implemented; native and website saved scenarios are separate.

Updated November 15, 2026: the rental-tax panel now estimates building basis from
the investor purchase price and a user-supplied land allocation in percent or
dollars, with a direct-entry alternative. Missing or excessive land allocation
does not produce a guessed basis. The shared engine passed all 47 regression
tests, web/native TypeScript passed, and both updated iOS/Android production
Hermes bundles exported successfully. Browser visual checks were blocked by
automatic approval review because the selected browser window was an unrelated
signed-in page; phone testing and signed installers remain pending.

The November 15 chart update adds selectable land/building and annual-deduction
graphics, with amount/percentage legends in both languages and matching light/dark
colors. Web/native TypeScript and both updated platform Hermes exports passed.
Web chart render checks covered an 85/15 purchase split, a 25/50/25 deduction
breakdown, missing land, zero/full land, zero deductions and Spanish. Browser
preview reported that its access host was unavailable, so visual interaction and
phone verification are not marked passed.

## Owner setup before store publication

1. Confirm Apple Developer organization membership before submitting an iOS build.
2. Register the intended publisher in [Google Play Console](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en).
   Complete its account-type, identity and payment requirements. New personal
   accounts also have testing and device-verification requirements.
3. For the configured cloud build route, create an owner-controlled Expo account,
   initialize the EAS project, verify the proposed application identifiers and
   authorize the appropriate signing workflow. A local Mac/Xcode and Android
   toolchain is an alternative to the cloud build route.
4. Enter the public support and privacy URLs above. Review data disclosures
   against the signed production binary and its linked account flow.
5. Produce signed test builds, test on iPhone and Android, capture real device
   screenshots, complete store metadata/privacy/age-rating forms and submit for
   review. Source and bundle checks do not guarantee store approval.

## App Store listing drafts

| Field | English (U.S.) | Spanish |
| --- | --- | --- |
| Name | HouseWorthIt | HouseWorthIt |
| Subtitle | Home & rental calculators | Calcula tu vivienda y alquiler |
| Keywords | mortgage,budget,affordability,down payment,cash flow,investment,property tax | hipoteca,presupuesto,cuota inicial,flujo de caja,inversión,alquiler,impuestos |

### English description

See how a purchase price changes your monthly housing cost and how much cash you
might need at closing. Enter your income, debt and savings to estimate a home
budget. Save up to three home scenarios on your device and share an estimate.

Considering a rental property? Adjust the rent, financing and expenses to see
monthly cash flow and 11 investment ratios. Explore estimated U.S. federal
deductions for a personal home or residential rental using 2026 assumptions.

The calculators work offline in English and Spanish. Review the estimates with
your lender or tax adviser when making a purchase or filing a return.

### Spanish description

Descubre cómo cambia tu costo mensual según el precio de compra y cuánto efectivo
podrías necesitar para el cierre. Introduce tus ingresos, deudas y ahorros para
estimar un presupuesto de compra. Guarda hasta tres escenarios en tu dispositivo
y comparte una estimación.

¿Estás pensando en comprar para alquilar? Ajusta la renta, el financiamiento y
los gastos para ver el flujo de caja mensual y 11 indicadores de inversión.
Explora posibles deducciones de impuestos federales de Estados Unidos para tu
vivienda o una propiedad de alquiler con los supuestos de 2026.

Las calculadoras funcionan sin conexión en español e inglés. Consulta las
estimaciones con tu prestamista o asesor fiscal al comprar una vivienda o
preparar tu declaración.

## Validation recorded

- Web and native TypeScript passed.
- All 43 shared calculation, account, Google sign-in, market and photo regression
  tests passed after installing the native workspace dependencies.
- Expo compatibility check passed; pnpm reports no peer dependency issues.
- Android native prebuild passed with system appearance support.
- Android and iOS production Hermes exports passed.
- Physical-device installation, native screen behavior, signed APK/AAB/IPA
  generation and store submission remain unverified.

## Phone verification before release

Check first launch and offline restart; home/investor/tax calculations and input
units; required rental building basis; loss-limit notes; saved scenarios after
restart; English/Spanish; theme changes; large accessibility text and keyboard
handling; safe areas and rotation; share cancellation; and opening/returning from
the external account browser. For the web app, test Safari and Chrome home-screen
installation, standalone navigation, login, photo upload and documents on real
devices. Existing browser visual automation was unavailable during this work.
