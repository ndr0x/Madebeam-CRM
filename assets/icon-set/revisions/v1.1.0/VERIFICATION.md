# Icon revision v1.1 — 25 October 2026

Implemented the requested revision in the production collection and staged CRM on port 4318.

- 18 SVG geometries changed: the 14 handset-based assets and variants, Grid, Task, Task complete, and External link.
- All receiver depictions use a shared solid closed silhouette, including miniature receivers in Call queue and Call script.
- Parallel dialer separates its two solid receivers under a shared branch. Call end uses a solid horizontal hang-up receiver.
- Grid uses four equal rounded outline tiles.
- Task, Task complete, and External link reuse pinned extracted Linear sources `b50f26b81dc6`, `ab8abe76d2dc`, and `b32a4295f19a`, respectively.
- The other 62 canonical SVG fingerprints are unchanged. Previous artwork is retained in `../v1.0.0/`.

Verification completed:

- 10 icon-system checks passed, including complete source markup/viewBox equality for all 45 exact references, legacy aliases, calling states, settings and contact rendering, and revision scope.
- All 80 production SVGs parsed as XML; all canonical geometries remain unique.
- The revised family was inspected in the browser at native 16px and enlarged 32px, and the filtered 18-icon family at 14px in dark preview.
- Calling and Task views were inspected in the staged CRM. Receiver paint resolved to the surrounding UI colour, with no legacy artwork in the checked screens and no horizontal document overflow.
- No error-level browser logs were returned from the checked staged CRM views.
- The working CRM on port 4173 was not modified. No calls were placed and no calling transport was started.

The atlas includes a Latest revisions board and a Revised in v1.1 filter. `review.html` provides a before/after comparison at 14, 16, 20, 24, and 48 pixels.
