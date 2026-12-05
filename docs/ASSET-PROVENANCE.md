# Presentation asset provenance

- dist/icons.js: 66 semantic icon mappings now use the Custom icon family v4 supplied by the user in custom-icon-family.zip. The 202 current source SVGs are retained under assets/custom-icons. scripts/build-custom-icons.mjs validates and compiles them. Four directional chevrons retain the previous official Iconoir artwork and MIT license in dist/assets/ICONOIR-LICENSE.txt. No Linear icon sprite is shipped.
- dist/assets/InterVariable.woff2: Inter Variable, previously downloaded through Browser pageAssets from Linear's font CDN. Inter is by Rasmus Andersson and distributed under the SIL Open Font License; its local license is retained.
- dist/voice-bundle.js: official @twilio/voice-sdk 2.18.5, built locally with esbuild. License: dist/assets/TWILIO-VOICE-LICENSE.txt and the bundle's linked notices. No carrier credentials are bundled.
- dist/assets/beam.svg: original Beam mark.
- Initial avatars use local initials. Adding a website captures its favicon source through Google's favicon service. Adding a LinkedIn profile attempts a public photo preview through Microlink; manual photo URLs/uploads are supported. These user-owned browser records and QA photos are not included in the published seed data. See docs/MEDIA.md.

Lightfield supplied observed interface measurements and patterns. Raw reference study files stay in the parent reference directory. Active styling is independently authored in dist/lightfield.css and dist/calls.css.

## 2026-10-25 interface revision

- Added the Madebeam symbol supplied at `C:/Users/Lenovo/Downloads/madebeam-site-updated/site/assets/madebeam-symbol.svg` as `dist/assets/madebeam-symbol.svg`.
- Added provider favicon assets for Twilio, Google Calendar, Microsoft Outlook and Apollo. Download source: Google's public favicon endpoint (`https://www.google.com/s2/favicons?domain=<domain>&sz=64`) for twilio.com, calendar.google.com, outlook.live.com, and apollo.io. Used solely to identify those providers in Settings.
- Read-only Apollo browser inspection informed navigation, page hierarchy, control order, grid spacing, name pills, and the Calls history entry point. No Apollo page code, icons, logos or contact records were copied into this application. The existing user-supplied SVG icon family remains in use.


## Madebeam production icons v1.1.0
80 canonical icons: 45 exact extracted Linear references, 8 derived compositions, and 27 custom constructions. Exact reference IDs and SHA-256 geometry fingerprints are recorded in assets/icon-set. Build with npm run build:icons. The previous custom-icon assets remain intact. Review /icon-atlas.html or the CRM Design system page.

Sidebar v1.1.1: the canonical sidebar is a horizontally mirrored derivative of reference 0c11cbb761e5; its source geometry is preserved inside an explicit SVG transform. 80 icons remain: 44 exact, 9 derived, 27 custom.

Approved dropdown pairings v1.2.0: nine additional exact Linear references are recorded separately in assets/icon-set/control-icon-registry.json and control-source-references.json. The canonical core remains 80. Stable field IDs/names select the approved icons; unrelated dropdowns no longer receive a Grid fallback. No custom drawings were introduced.
