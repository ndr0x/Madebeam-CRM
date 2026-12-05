# Implementation handoff

Continue Madebeam V3.3 using its reviewed V3.5 interaction gallery. Read every file in this specification pack before integrating. `reference-spec.md` explains provenance; `tokens.json` and the shared CSS define values; `components.json` and `guidance.json` define behavior and adaptation boundaries; `motion.json` and `qa.json` define verification.

The gallery was reviewed and integration into V3.3 is now active. Read `integration.md` for the implemented adapter boundaries and verification. Continue through existing native adapters when refining controls/overlays, Records/toolbars/bulk, composers/scheduling, calling/cadence and opportunities/Kanban; do not introduce a second event path or a framework rebuild.

Use existing native HTML/CSS/JavaScript, private font/credentials and current server APIs. Reuse the two shared interaction assets rather than reproducing styles in each versioned component. Maintain exactly one active event path per action. Preserve selected buyer IDs, drafts, attachments, explicit save acknowledgements, callback instants and evidence gates. Do not introduce backend/schema changes for a visual migration.

Apply the declared widths, spacing, borders, shadows, radii, icons, focus and motion rules. Retain Madebeam colors and typography. Use proper empty/error/loading states rather than fake records or success. Do not invent imagery, decorative chrome, gradients, or undocumented reference values. Run automated checks and real browser workflows; document which flows actually passed.
