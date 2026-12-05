# Madebeam production icon set · v1.1

80 canonical SVGs: **45 exact atlas references, 8 derived compositions, 27 custom drawings**. Aliases and retained legacy entries do not add to this count.

The v1.1 revision gives all handset-based icons a solid silhouette. Parallel dialer uses two separated receivers and a shared branch; Call end uses a solid horizontal receiver. Grid uses four equal rounded outline tiles. Task and Task complete reuse the extracted Linear Resolved and IssueStatusDone geometries, while External link reuses the extracted northeast arrow. The prior set is retained under `revisions/v1.0.0/`.

## Review and use

- Open `index.html` for the self-contained searchable atlas. It works offline.
- Use `svg/` for production assets and `editable/` for their editable constructions.
- Use `icon-registry.json` for per-icon paint, original viewBox, provenance and geometry fingerprints.
- Use `placement-manifest.json` for semantic CRM placements.
- The integrated CRM exposes `icon-atlas.html`, `icon-fixtures.html`, and `#/design`.

## Geometry

Exact reference bodies and viewBoxes are copied without rewriting their geometry. The fingerprint hashes the original viewBox and complete inner SVG markup. Reference classes and colour normalization were already recorded in the research atlas.

Custom outline icons start as editable 16-unit centreline drawings with nominal 1.5-unit width, round joins and terminals. Production paths expand these centrelines into nonzero filled contours. The phone family uses closed, solid receiver silhouettes instead of hollow outlines. Parallel receivers and miniature receiver modifiers reuse the same filled base geometry through transforms. Editable definitions remain in `source/geometry.mjs` and `source/definitions.mjs`.

Derived icons record their reference IDs, when applicable. Rotation, clipping, newly added modifiers, or composition make an icon derived rather than exact. Backup and restore compose the new database primitive with directional arrows.

## Renderer contract

`renderIcon(name, className)` resolves canonical names or explicit aliases and returns a decorative SVG with `data-icon`, `data-icon-origin`, original viewBox and per-icon paint. Unknown names throw. Clipping IDs are namespaced per rendered instance. The CRM keeps the previous `icon(name, className)` helper signature.

All previous 70 semantic names remain resolvable. Previously supplied source assets remain intact. Unused legacy drawings are retained separately, flagged `legacy`, and excluded from the production set and production gallery.

Meaningful standalone graphics require an accessible name from their consuming component. Decorative SVGs remain hidden from assistive technology; labelled CRM controls retain their text or accessible button name.

## Rebuild

In this workspace: `node production/build.mjs` followed by `node production/build-atlas.mjs`.

In the integrated CRM: `npm run build:icons`. The archived exact reference catalog is bundled with the collection; rebuilding does not need access to Linear or an external icon library.

Calling fixtures use the actual calling view with mocked transport. They do not import the telephony SDK, send audio, access a gateway, or write workspace records.


## Approved dropdown pairings — v1.2.0
The 80 canonical icons are retained. Nine additional unchanged Linear references are registered in control-icon-registry.json, with standalone assets in svg/controls. source/control-policy.mjs maps stable field IDs/names and option values; unknown fields remain text-only instead of receiving Grid. Build all icon assets with npm run build:icons. The main atlas and design gallery show the additional exact references.
