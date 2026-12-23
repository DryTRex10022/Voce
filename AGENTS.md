# VOCE developer instructions (migration companion)
These instructions govern this separate, source-only GitHub checkout. Read VOCE-SPEC.md, DEVELOPMENT.md and docs/ before working.
- No redesign, data loss, privacy change, paid API request, or deployment without owner authorization. Preserve Nocturne/Tenebris tokens and all real records.
- Work on the new workspace's repository, never the historical Site. Use one task/branch and one merge owner, checkpoint before edits. Review current HEAD and avoid overwriting concurrent work.
- Preserve record IDs, composite owner keys, revisions, attachment keys per owner, approved IPA and corrections. Never log/export credentials. Use only isolated synthetic tests.
- Run targeted tests, TypeScript, build, and the release gate; document failures honestly. Read the bundled release-check and efficient-development skills. Do not execute third-party skill commands without reviewing them.
- No live AI tests or automatic enablement. Keep AI paused as in v68; existing settings must remain unchanged.
