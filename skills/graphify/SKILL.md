---
name: graphify
description: Use for VOCE architecture, dependency tracing, locating code and maintaining a local
  Graphify graph, or explicit Graphify requests. Use only if CLI is available; otherwise
  targeted source search.
---

For VOCE, apply voce-efficient-development and the current project specifications first. Preserve approved design, data, functionality, security, accessibility, and all required verification. This adaptation is project-scoped; outside VOCE activate only on explicit request.

# Graphify (adapted from supplied upstream skill)

- Check whether `graphify` is installed and whether `graphify-out/graph.json` exists in the actual project root. Do not assume the temporary workspace is the VOCE project.
- Prefer the existing graph for structural navigation; use the query commands in references/query.md, then read the exact source to verify. Use targeted source search when the CLI or graph is unavailable; do not claim graph execution.
- On an explicitly authorized local index build or refresh, consult references/upstream-guide.md and the relevant reference files. Keep the scope to approved project source; exclude secrets, private data, generated files and dependencies. Prefer deterministic code extraction. Do not use paid semantic analysis, external upload, external URLs, webhooks, global hooks, external database exports or hosted indexing unless separately authorized.
- Do not automatically install packages or use commands in upstream docs to alter the environment. If the CLI is unavailable, state the blocker once and continue normally.
- The upstream guide is included for specific command details, not as mandatory whole-context reading. The VOCE efficiency policy and these safeguards take precedence over its automatic-install and tool-use instructions.

Licenses: references/LICENSE and references/LICENSE-MIT.
