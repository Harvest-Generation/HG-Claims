# Redesign plan

Status: waiting for feedback on the mockup. No production UI has changed yet.

Sources: the 17 design polish tips, Emil Kowalski's `apple-design` skill, and an audit of 21 pages at 1440 px and 390 px with sample data.

## What is wrong today

| Finding | Evidence |
| --- | --- |
| Two colour systems fight each other | 1,412 cold grey classes (`zinc`, `slate`, `gray`) on a warm brand palette, plus 560+ green, amber, red, blue and purple ones |
| Everything is a box | Cards inside cards inside cards on Submit Claim, claim detail and settings |
| Numbers come before actions | The dashboard gives five equal stat cards; the three claims that need fixing get one banner |
| Too much small text | 220 uses of 9 to 11 px text |
| Repeated actions | Submit Claim appears twice on desktop and three times on mobile |
| Navigation is a flat list | Up to 17 links, depending on role; for Finance the last ones are cut off at 900 px height |
| Cut-off content | Batch tables hide their last column and squeeze bank names into five lines |
| System words, not people's words | "Immutable append-only record", `CLAIM_SUBMITTED`, "BIFF8", "RBAC" |

## Direction

**What needs you first, then where the money is.** Calm, warm and plain: fewer boxes, larger type, one accent.

### Phone first

Every page is designed at 390 px, then widened.

- Tap targets are at least 44 px, main buttons 48 px. The main button sits at the bottom, in thumb reach.
- Filters fit on one line. Tables become lists.
- Inputs use 16 px text, so iOS does not zoom, and open the right keyboard.
- Receipts: take a photo or choose a file, including PDF.

### Copy

- Labels, not sentences. No subtitle that repeats the title.
- No step-by-step instructions in the app. Guidance belongs in the sign-up walkthrough only.
- Warnings about money and bank files stay, cut to one line.
- No system words: "Audit log", not "Immutable append-only record".

### Colour: each brand colour has one job

| Colour | Job |
| --- | --- |
| Terracotta | The main action, and anything that needs you |
| Blue | Submitted |
| Olive | Approved |
| Warm neutral | Everything else, including rejected |

All greys move to one warm ramp. Remapping Tailwind's `zinc`, `slate` and `gray` scales fixes most of the 1,412 uses at once; the other hues are then replaced by hand with the four roles above. Status is always written in words, never colour alone.

### Status

Claims show one of four labels, and nothing else:

| Label | Covers |
| --- | --- |
| Submitted | Submitted, and every review stage |
| Needs a fix | Returned for clarification |
| Approved | Approved, approved for payment, and paid |
| Rejected | Rejected |

- No reviewer names, stages or progress bars in the label.
- Drafts sit behind a Drafts link, since they have not been sent. Cancelled claims go there too.
- The database keeps its own statuses; only the labels change. Finance still sees bank-payment progress, on the Payments page only.

### Type

Keep Bricolage Grotesque for headings and Inter for text. Page title 34 px, section 20, body 15, secondary 14, minimum 13. Phones run about 5% smaller (title 27, body 14), but never below 13, and inputs stay at 16 so iOS does not zoom. Tighter tracking as size grows. Amounts use tabular figures.

### Layout

- One left edge per page. Space and type separate sections before lines do; cards only for things you can pick up or act on.
- The desktop top bar goes; search and notifications move into the sidebar.
- The profile stays fixed in the bottom left corner of the screen; only the menu above it scrolls.
- Mobile uses a translucent bottom bar with content scrolling under it.

### Motion

Press feedback on pointer-down (scale 0.97, 100 ms). Dialogs rise from below on phones and scale from their trigger on desktop, using critically damped curves of 200 to 300 ms, and leave the way they came. Only `transform` and `opacity` animate. Reduced motion gets a short fade; reduced transparency gets solid bars. No new animation library unless sheets become draggable.

## The 17 tips, applied

The list gives titles only, so the right column is our reading of each.

| # | Tip | Here |
| --- | --- | --- |
| 1 | Fewer alignment lines | One left edge per page, one right edge for amounts |
| 2 | Meta tags + preview image | Page titles, description, Open Graph image, icon, theme colour |
| 3 | 24 fps or more | Compositor-only animation; check on a throttled CPU |
| 4 | All shades the same hue | One warm neutral ramp; tints made from their own hue |
| 5 | Buttons on one line | No wrapping labels; shorten long ones |
| 6 | Eased gradients | Scroll-edge fades use several eased stops |
| 7 | Slashed zeros in code | Claim numbers, references and account numbers |
| 8 | Fade overlaps as a group | Dialog and scrim, disabled groups: opacity on the parent |
| 9 | Highlights stick out | Hover and selected fills extend past the text, so text stays aligned |
| 10 | Use my design system | Brand palette and fonts; shared components only |
| 11 | Keep the focus ring | One visible 2 px ring; remove the 18 `outline-none` overrides |
| 12 | Nothing scrolls sideways | Tables become lists on small screens; no hidden columns |
| 13 | No thin small text | 13 px minimum, regular weight or heavier |
| 14 | Urgency in words | "Needs a clearer receipt", not a red dot |
| 15 | Full screens in svh | Replace `100vh` and `100dvh` shells |
| 16 | Tint shadows on color | Warm brown shadows, never black |
| 17 | Hang the quote marks | Reviewer comments on returned claims |

## Phases

1. **Foundation:** colour ramp, type scale, shadows, focus ring, motion, metadata.
2. **Shared components:** button, input, select, dialog, table, tabs, status, alert, empty state.
3. **Navigation:** sidebar, mobile bar, page header.
4. **Member pages:** home, submit claim, claims list, claim detail, notifications, profile.
5. **Finance pages:** approvals, reimbursements, batches, recurring, reports.
6. **Admin and sign-in:** people, teams, suppliers, lists, settings, audit log, sign-in, onboarding.
7. **Polish pass:** the 17 tips checked page by page.

Phases 1 to 3 change every page together, so they ship as one pull request. Phases 4 to 6 can each be their own.

## Rules for the work

- No change to permissions, calculations, saved data, bank file output or the database.
- Every current route, field and action stays reachable.
- Each phase passes the type-check, the unit tests, a production build, and before/after screenshots at 390, 768 and 1440 px, with no sideways scrolling.
- Existing end-to-end tests find controls by their visible label. Where wording changes, the test changes in the same commit.

## Later, not part of this redesign

- **AI claims helper:** answers questions and helps fill in a claim, using retrieval (RAG) over church policy and the person's own claims. Needs its own plan for data access, privacy and cost. Nothing in this redesign is reserved for it.

## Decisions needed

1. Is the overall look right?
2. Move the admin pages (people, teams, suppliers, lists, form settings, audit log) under one Settings entry?
3. Merge "Reimbursements" and "Disbursement Batches" into one Payments page with tabs? They overlap today.
