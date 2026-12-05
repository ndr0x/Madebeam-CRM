# CRM theme and component sizing

The application retains Apollo's navigation and record layouts. The latest approved SVG registry, exact viewBoxes, per-icon paint and path fingerprints are unchanged. Theme and surface tokens have one authority in `dist/apollo.css`; glyph presentation roles live in `dist/icon-system.css`.

## Surfaces and actions

Light uses #F8F8F9 for the workspace, #EFEFF0 for navigation and #FFFFFF for raised surfaces. Dark uses #121213, #09090A and #1C1C1E respectively. Borders, navigation, selections, tabs, avatars, ordinary metrics, dates and toggles remain neutral. Existing Lightfield-style small button shadows are retained.

Blue #3565DB, with white text, is reserved for a screen's main action and final Save/Confirm controls. The former global accent picker is replaced with a semantic legend. Legacy accent choices normalize to blue while preserving theme, density, reduced-motion and operational preferences.

## Semantic meaning

Gray identifies new/inactive/unqualified/canceled states and ordinary counts; green identifies qualified/won/booked and positive results; purple identifies proposals/meetings; amber identifies contacted/negotiation/follow-up/attention; teal identifies calls/connected outcomes; rose identifies focus events; red identifies overdue/failed/blocked/do-not-call states. The same role mapping is used across records, opportunities, analytics, calling and calendar.

Semantic labels use faint 8% light or 12% dark tints. All seven label colors meet 4.5:1 contrast against their corresponding tints in either theme; blue CTA text measures 5.20:1. Decorative KPI and section icons have no colored tiles. Provider and company logo colors remain intact.

Calendar color follows the event kind, including existing events with older custom color values. Those saved values are retained; display derives the semantic tone without rewriting records. Completed and canceled events use gray. Event forms explain the kind-based palette rather than offering conflicting color choices.

## Sizing and behavior

Ordinary icons are 14 px, data/pill icons 12 px, and chevrons 12 px. Icon-button hit areas remain at least 28 px. The supplied Madebeam symbol remains 22.4 x 20 px, and company logos/profile images keep their separate sizing.

Pills have a minimum 22 px height, 16 px line-height, 2 x 6 px padding and 4 px internal gaps. Sibling pills use 6 px gaps; toolbar groups use 8 px; form fields use 16 px. Contact drawers and calendar/calling controls share these roles. The previous request to suppress visible focus outlines remains; keyboard behavior is retained.

No backend, public API, SVG artwork, workspace storage key, contact data or live-calling configuration changed. The existing Site remains private. Integration management remains in Settings; current calendar/CSV import and Twilio gateway boundaries are unchanged.
