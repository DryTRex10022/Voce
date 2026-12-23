---
name: tenebris-design
description: Implement or review UI changes in VOCE's Tenebris design system. Use for typography, navigation, opera pages, cards, buttons, responsive layout and motion. Preserve approved styling instead of redesigning unrelated screens.
---
# Apply Tenebris to VOCE

- Find the current approved design in the checkout: shared tokens, fonts, button/card primitives, navigation, responsive rules and motion. Follow these sources and the user's latest approved reference. Older screenshots and notes are secondary. If a desired visual change conflicts with the active design, implement it locally or update the right shared token deliberately; do not silently create an alternate system.
- Keep the established typography roles: Tenebris Display for opera hero titles, Cormorant Garamond for editorial titles and text treatments, Inter for navigation and functional UI. Reuse shared type tokens and verify fallback for the actual language; do not make editorial type the default for controls or tables.
- Use the established capsule shape for action controls, softer rounded corners for larger cards, and existing spacing tokens for the sidebar. Equalize related gaps and alignment, not arbitrary panel widths. Use dark surfaces, strong contrast at the reading layer, restrained depth, and a clear hierarchy from artwork to headline to action. Do not apply a blanket Apple-style skin or round every container into a pill.
- Check normal, hover, keyboard focus, active and disabled states as applicable. Preserve labels, current section indication, usable touch targets and flow on narrow screens. Use cinematic motion only when it serves navigation or reveals hierarchy; honor reduced motion and do not reanimate routine form work.
- Preserve the existing component interfaces, data, accessibility names and private behavior. Use real representative content, including long titles and multilingual labels, to check wrapping and hierarchy on both desktop and a phone width. If testing is relevant and available, check the exact control the user wanted and the resulting action, not just its appearance.
- Do not add new fonts, purchased assets, analytics, dependencies, a new preview site or a publication step merely because the skill is active.
