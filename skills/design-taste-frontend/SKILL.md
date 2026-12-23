---
name: design-taste-frontend
description: Design and critique distinctive websites, applications and dashboards using brief-specific visual direction, composition, plain language and responsive browser review. ChatGPT guidance-only adaptation of Taste Skill 2.6.
metadata:
  source: https://github.com/Leonxlnx/taste-skill
  compatibility: Guidance-only adaptation; the automatic Claude Stop hook, executable kit, and large resource bundle are intentionally not installed.
---

# Taste Skill 2.6 — ChatGPT guidance-only adaptation

Based on the original Taste Skill by Leonxlnx. The upstream source is preserved in [upstream-guidance.md](references/upstream-guidance.md). The full package could not be uploaded through the personal skills store. This installation preserves the design and review guidance and reference documents, not the executable example-selection kit. Never claim its scripts, asset catalogue, gate, or automatic checks are present. Do not fetch or run external code automatically.

## Design workflow

1. Respect the user's brief, established identity, language, existing stack, accessibility, and functionality. State the task in concrete terms; do not redesign unrelated areas.
2. Select a purposeful visual relationship rather than generic defaults: one dominant idea, meaningful artwork, clear type hierarchy, deliberate alignment, grouped labels and controls. For functional dashboards, prioritize the main task over decorative sections. Refer to [layouts](references/layouts.md), [type elements](references/type-elements.md), and [system](references/system.md).
3. Reuse real, rights-cleared artwork and existing fonts and components. Adapt contrast, cropping, and whitespace to the content and viewport, rather than inventing decoration. Use actual labels, not filler. Follow [photos](references/photos.md), [cards](references/cards.md), and [writing](references/writing.md).
4. Build working interactions with visible states and keyboard/touch support. Keep the primary action close to its results, test filters and return paths, preserve focus, and make motion responsive and purposeful. Read [interactions](references/interactions.md), [motion](references/motion.md), and [performance](references/perf.md).
5. Render the actual implementation in the available local browser or supported preview mechanism. Inspect desktop and mobile layouts, contrast, crops, overflow, typography, and interaction. Compare the weakest view to the user's references and fix it. Test the primary action and keyboard return, including reduced motion where supported. Report actual results and gaps. Do not substitute generated screenshots for browser evidence.

Use the bundled reference documents as guidance only; references to the original kit or scripts may be unavailable in this adapted edition. Preserve user-approved brand choices and prioritize project requirements over generic preferences.
