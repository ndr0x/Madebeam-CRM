# Beam interface system

Current reference: Lightfield, inspected in the user's in-app Browser on 24 October 2026. The earlier Apollo/Linear foundation remains in the product structure; the active visual system uses Lightfield-derived primitives and the user's custom icon family.

## Observed reference

Inspected Lightfield Up next, navigation, Contacts, the All view menu, searchable property filters, Display sorting/property chips, and the Create contact modal. The reference Contacts workspace was empty, so Beam's populated table, contact detail, and Calls composition are independent applications of those measured primitives. No real record was created in Lightfield.

The live reference measurements are saved in the parent workspace's reference/lightfield-primitives.json. The source uses independently authored CSS, not copied application JavaScript.

## Tokens and primitives

- Canvas #fafafa, sidebar #f5f5f5, white action surfaces.
- Primary black at 85% opacity, secondary 50%, subtle metadata 28%.
- Inter Variable, 13px base UI, 12px controls at weight 500, compact 10–11px metadata.
- Header 44px; People toolbar 42px; navigation 248px; table rows 40px or 32px compact.
- Controls 24px high with 6px radius; form inputs 28px high.
- Critical white buttons: 0 1px 3px rgba(0,0,0,.04) shadow and a quiet hairline border.
- Popovers: 8px radius, half-pixel black12% outline plus 0 6px 18px black6% shadow.
- Modal: 540px wide, 10px radius, half-pixel outline plus 0 8px 24px black6% shadow; black12% backdrop without blur.
- Custom icon family v4 on 24px source grids rendered at 12–17px. Four directional chevrons retain Iconoir paths.

## People

Full-width grid with pinned name and selection controls, view menu, searchable filters, optional inline search, persisted Display preferences, pagination and contextual bulk actions. The floating composer is hidden at the user's request. Last interaction is derived from actual saved notes/calls. Contact detail keeps properties next to Overview, Activity and Tasks. Task creation and contact editing return to the same person's panel.

## Calls

A compact toolbar and list/mode controls sit above a queue-and-record workbench. The selected record contains contact properties, account favicon, profile photo, editable notes and recent activity. The call bar stays at the bottom of the record; it carries phase, duration and start/hang-up/wrap-up actions. Selecting a record starts the session from that person. The primary call action is charcoal with a restrained shadow. Power/Parallel, source labels, searchable history and the Twilio connection flow remain functional. Default mode is simulation until an operator connects a configured live gateway.

The Twilio server code is in voice/functions and runs in a separate Twilio Functions service. This keeps signed provider webhooks accessible without making the private CRM public.

## Responsive behavior

Desktop queue and conversation panels sit side by side. Below 700px they stack, with the conversation first and a scrollable queue below. People retains readable columns in an internal horizontal scroller. Navigation collapses to an overlay, contact detail becomes full screen, and forms stack. Dark appearance is a neutral adaptation; it is not a separately inspected Lightfield reference.
