# Builder guidance

Load `reference-spec.md`, `tokens.json`, `components.json`, `motion.json`, `guidance.json` and `qa.json` before adapting the gallery components.

The gallery is the review artifact, not a production rollout. Keep the current CRM index and historical styles intact. Components become production candidates only after the gallery is reviewed. Bind one family at a time to existing event/data contracts; remove or bridge the matching older handler so an action cannot commit twice.

Preserve ABC Diatype, the existing type scale and semantic accents. Use the shared `.mb35` token layer, native semantics and locally bundled Iconoir SVGs at stroke width 2; retain the company-picker and board exceptions. Keep the MIT notice. Do not fetch Attio bundles/assets or assume that downloading a signed-in page supplies its application source. Do not copy reference customer records into fixtures or screenshots.

Reference observations are factual only for their named surface/state/viewport. Drawers, confirmations, scheduling and the plain-text inline composer contain adopted rules. Never label these as exact Attio measurements. Use the documented variants rather than improvising larger borders, extra shadows, decorative panels or gradients.

Backend ownership stays unchanged: call attempts, exact selected identity, callback instants, qualification evidence, commercial commitments, payment/signature gates, note persistence, attachments and stale revision handling remain in the existing CRM. Component callbacks request work; they do not fake successful work. Notes remain plain text with explicit saving.

For absent records, show a real empty state. For a loading failure, show the actual failure and a retry path. Keep current data visible until a valid user change is confirmed. Never substitute a different buyer when the selected record is unavailable. In gallery mode, use only the supplied fictional examples and memory state.

Acceptance requires keyboard operation, visible focus, nested Escape, safe cancellation, focus restoration, viewport clipping checks, reduced motion, and the existing acquisition regression suite. Baseline source hashes are provenance; reviewed screenshots and behavior checks validate the new opt-in layer. No visual approval may be inferred from a passing automated test.
