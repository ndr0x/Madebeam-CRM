# Deal board drag interaction

Replaces native HTML drag-and-drop for pipeline cards with a pointer-controlled preview. Calendar drag behavior is unchanged.

- Six-pixel intent threshold keeps ordinary clicks opening the deal editor.
- Floating card uses independent CSS translation, rotation and scale, with the existing theme-aware high shadow. The initial lift takes 160 ms. Nearby cards move into place over 200 ms. Release settles over 180 ms.
- A card-sized placeholder previews the position, including empty stages. Board edges scroll while dragging.
- Desktop can grab the card. Touch uses the visible 44 px Move grip so swiping elsewhere still scrolls.
- Move button: Space/Enter to pick up, Left/Right for stage, Up/Down for position, Space/Enter to drop, Escape/Tab to cancel. Screen-reader guidance and position announcements are included. Focus returns to the Move button.
- Outside release, pointer cancellation, lost capture, window blur, resize, navigation and workspace rerenders cancel without saving. A completed drop suppresses its synthetic edit click.
- Reduced-motion preference, including system preference, disables lift/reflow/settling animations. Interaction and drop feedback remain available.
- Completed stage and position changes persist using the existing deal array; no record fields, backup format, backend, dependencies or calling behavior change. A filtered board preserves hidden records.

Verification: real DOM handler integration and isolated Happy DOM pointer/keyboard tests cover stage persistence, same-stage ordering, no-op pickup/drop, click/edit compatibility, cancellation, touch grips, and reduced motion. These are not pixel or physical-device tests. Browser preview could not initialize on this host (`failed to write kernel assets`, OS error 3), so animation feel and touch-device appearance have not been visually verified.
