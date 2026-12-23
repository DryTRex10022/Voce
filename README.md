# VOCE — Personal Artist Studio
Private collaborative development baseline for classical singing, repertoire, diction, opera, practice, education and career. The Nocturne / Tenebris design and source are derived from approved Sites v68. This is a separate GitHub repository; it does not deploy or change the original Site.

## Quick start
Requires Node >=22.13 (Node 24 recommended for SQLite-based tests), npm and Git. Install pinned dependencies: `npm run install:ci` (see [Sites runtime setup](docs/SITES_STARTER.md)). Use `npm run dev` locally and `npm run build` for production output. The Sites hosting adapter requires fresh DB and BUCKET bindings when deployed, and its own identity configuration. The owner authorization is intentionally unconfigured and fails closed. Do not copy real data or secrets into Git. Use .env.example for variable names only and configure secrets server-side.

## Development
Read [AGENTS.md](AGENTS.md), [VOCE-SPEC.md](VOCE-SPEC.md), [DEVELOPMENT.md](DEVELOPMENT.md), [architecture](docs/ARCHITECTURE.md), [collaboration](docs/COLLABORATION.md) and [baseline](docs/GITHUB_BASELINE.md). Use short-lived task branches, review changes and test before merging main; no automatic production deploy. Use isolated synthetic data only. AI generation stays disabled until owner authorization.

## Tests
Run `npx tsc --noEmit`, `npm run build`, and the appropriate scripts/check-* with Node (`node --import tsx scripts/check-backup.ts`, for example). Review scripts before running; use mock provider tests only, never real paid requests. The scripts/fixtures directory holds public musical examples for testing. Design/engineering skill guidance is in skills/.
