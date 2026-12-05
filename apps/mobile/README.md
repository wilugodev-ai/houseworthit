# HouseWorthIt for iOS and Android

An Expo / React Native application in the existing pnpm workspace. Both platforms
use `@houseworthit/calculations`, the same tested calculation engine as the website.
Expo SDK 57 follows the SDK recommended for physical-device Expo Go testing at the
time this project was prepared. Dependencies are locked in the root lockfile.

## Implemented

- Home payment calculator, dollar/percentage down payment and property tax,
  ownership expenses, cash to close, and income-based purchasing budget.
- Rental-property analysis with all 11 ratios from the website.
- 2026 personal-home and residential-rental deduction estimates, including
  standard-deduction comparison, SALT limits and building depreciation.
- Building-basis estimates from purchase price and a supplied land percentage or
  dollar allocation, with direct entry for an adjusted basis.
- Selectable graphics for the land/building split and annual deduction breakdown,
  with dollar amounts and percentages that follow the rental inputs.
- Three locally saved home scenarios, load/remove controls and native sharing.
- English/Spanish and light/dark/system appearance.
- Native calculators work without a network connection. Account/profile/photo and
  document features open the existing HTTPS website in the device browser. Native
  scenarios do not synchronize with the website.

Only saved scenarios and preferences persist locally. Unsaved calculator inputs
reset on an app restart. No account credentials or documents are stored by this
native client. Sharing a summary is a user-initiated operating-system share action.

## Development

From the repository root:

```powershell
pnpm install --frozen-lockfile
pnpm --filter @houseworthit/calculations build
pnpm --filter @houseworthit/mobile start
```

Open the development URL/QR code using a compatible Expo Go version on a phone
that can reach the development server. Native UI has not yet been tested on a
physical phone in this environment. A successful bundle is not a device test.

Checks from the repository root:

```powershell
pnpm --filter @houseworthit/mobile typecheck
pnpm --filter @houseworthit/mobile exec expo install --check
pnpm --filter @houseworthit/mobile exec expo export --platform all --max-workers 2 --output-dir ../../.data/mobile/export
```

The export creates Android/iOS Hermes bundles, **not an APK, AAB or IPA installer**.
The current workstation has no Android SDK/Java toolchain or macOS/Xcode.
Android native project generation was checked successfully. Expo refuses iOS
project generation on Windows; use its Mac cloud build service or a supported
development host. The iOS JavaScript/Hermes bundle was compiled successfully.

## Signing and builds

`app.json` configures version 1.0.0 and proposed application identifiers
`com.houseworthit.app` on both platforms. These identifiers have not been reserved
in store accounts. `eas.json` provides preview APK, iOS simulator, and production
store profiles. No Expo project ID, signing keys, store listings or paid accounts
have been created.

After creating an owner-controlled Expo account, run these commands from
`apps/mobile` and complete authentication interactively:

```powershell
pnpm dlx eas-cli@27.10.0 login
pnpm dlx eas-cli@27.10.0 init
pnpm dlx eas-cli@27.10.0 build --platform android --profile preview
```

The preview APK can be installed directly on an Android test device; Google Play
publication is a separate step. For an iOS simulator build use the `simulator`
profile. A physical iPhone distribution build requires the appropriate Apple
signing setup.

After store enrollment, identifier checks, signing setup and device testing:

```powershell
pnpm dlx eas-cli@27.10.0 build --platform all --profile production
```

Run EAS commands inside `apps/mobile`. Root `.easignore` allowlists only native
source, shared calculations, translations and workspace files. Generated native
folders, environment files, runtime data and signing files are excluded; cloud
prebuild regenerates platform projects. Review `eas build:inspect --stage archive`
before the first upload. `eas-build-post-install` builds shared calculations.

Do not submit until the requirements in [the release guide](../../docs/mobile-release.md)
are complete. Do not paste passwords or signing secrets into chat or source files.

## References

- [Expo project setup and Expo Go SDK guidance](https://docs.expo.dev/get-started/create-a-project/)
- [Expo monorepo support](https://docs.expo.dev/guides/monorepos/)
- [Expo build setup](https://docs.expo.dev/build/setup/)
- [EAS upload exclusions](https://docs.expo.dev/build-reference/easignore/)
