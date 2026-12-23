---
name: voce-release-check
description: Verify changes to VOCE Personal Artist Studio or its Tenebris interface. Use for pre-release checks, regression triage, or testing a specific feature after a change. Do not apply to other projects or deploy as part of this skill.
---
# Check a VOCE change

1. Confirm the target Site/checkout and current revision. Inspect the change, available package scripts and relevant project guidance. Preserve authorization boundaries: checking a Site does not authorize publishing, audience changes, live data edits or paid calls. Do not make a new Site if the intended checkout is unavailable.
2. Run the existing minimum relevant static checks and production build. Determine the affected route, shared component, and data dependencies. Do not add a testing dependency just to pass a single check.
3. Exercise the changed behavior through the user's actual entry point in a supported preview. A control is not verified until its visible result matches the request. For save/edit/delete flows use test data and verify the result after refresh, including the empty or error state where relevant. Check an existing nearby flow likely to regress. For a responsive/shared UI change, check desktop and phone width, keyboard navigation where relevant, and reduced motion if animation changed.
4. Use this decision table to scale the check:

| Change | Essential evidence |
|---|---|
| Copy or a localized visual adjustment | Affected screen; wrapping or overflow if applicable. Skip a broad visual audit. |
| Shared navigation or typography | Affected screen, one other screen using the same component, portrait phone, visible focus or selected state. |
| Performances & Films | Open a verified card, compare the visible type and access to the source, check its destination, add/remove a test study-list record and confirm persistence after reload. |
| Repertoire, IPA, notes, or private state | Verify record identity and persistence, preserve backups or existing data, and check allowed/unauthenticated behavior in an authorized test setup. Do not use paid calls or production data as test fixtures. |

5. Report only checks actually run with pass, fail or not run and a short reason. Separate build output, browser behavior, saved revision and live publication. A screenshot is not functional verification; a passing build is not permission to publish. If authenticated or browser verification is unavailable, state the gap rather than inventing evidence or retrying without a clear change. Publish only under the current task's express authorization and normal Site workflow.
