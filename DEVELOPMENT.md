# VOCE · Personal Artist Studio
The Art of Becoming an Artist.

## Baseline audit · 13 December 2026

Version 3, c27c6566. The owner is the only allowed account. The hosted sign-in gate and server-side identity checks protect each record and file. The local development identity is for the isolated preview only. No public portfolio, social network, billing, Operabase integration or additional audience is intended.

The Vinext React client uses a Cloudflare Worker. A single D1 entries table keys JSON records by owner, kind and id. Updates and deletes require matching revisions. A single R2 bucket holds audio, scores, IPA PDFs and covers under owner-specific keys. The profile, four starter pieces and a weekly practice template supply defaults. Stored rows override defaults, including hidden starter pieces. Planned minutes are distinct from logged sessions. The active timer is tab-scoped until logged.

Existing tools include a dashboard, plans, deadlines and goals, a manual journal, technique ratings, range history, lesson review, pitch monitor, piano, metronome, practice timer and audio recording/comparison. Repertoire supports stages, reusable ordered lists, manual lyrics and IPA, separate PDFs and Drive links, photo uploads and artwork composed from 13 paintings. Exports include session CSV, record JSON and separate media downloads.

### Data risks and mitigations

- Preserve the original Site, owner IDs, bindings, schema, asset keys, attachment references, enum values, revisions and starter IDs. No database migration or production data rewrite in Phase 1. Language preferences are optional profile fields. New fields must survive all profile saves.
- Deleted works have hidden markers. Their associated attachments can be removed at deletion. Keep confirmations. JSON excludes media bytes, and source rollback does not restore deleted files. A complete restorable backup requires a media manifest, authenticated transfer and conflict-aware restore.
- Avoid resetting a loaded entry from stale search results. Search the current owner's in-memory records only. Revision conflicts require reloading. Loading all rows will eventually require server pagination and indexing.
- Keep interface keys separate from user content, IPA, original titles, language of works, file names and export formats. Do not silently translate edited text.
- A configured runtime model, protected API credentials, usage limits and separate versioned drafts are prerequisites for AI. No service credentials are configured. Verified opera data needs licensed or linked references. News and discovery need authorized sources. Notifications require permission and platform support. Calendar file export does not imply account synchronization.

## Delivery sequence

Each release should test the existing owner boundary, older records, new writes, accessible navigation and narrow layouts. Review all items against the master specification before marking a phase complete.

1. Foundation — audit, owner-only persistence, navigation, localization, search and visual system.
2. Repertoire 2.0 — core features available. AI covers remain pending a configured provider.
3. Diction and memorization — partial. Manual analysis, local speech, IPA drafts, parallel translations and recall are available. AI-assisted analysis remains planned.
4. Opera encyclopedia — reference catalogue and personal studies implemented. AI expansion awaits a provider.
5. Character and production lab — implemented with manual analysis and private image uploads. Generative features await a provider.
6. Vocal Studio — implemented. Manual voice biography, range and tessitura history, recording comparison, personal exercises, warm-ups and Before the Stage.
7. Career and calendar — applications, structured source discovery, calendar with ICS, reminders and private multilingual CVs implemented. AI review remains provider-dependent.
8. Academy and Opera World — private resources, courses, linked notes, publisher feeds and reading list implemented.
9. Achievements and Artist Yearbook — implemented. Dated milestones, personal editions and A4 PDF export.
10. Final review — implemented and browser-tested. Private backup, selective restore, record links, deletion guards and responsive accessibility improvements. Physical device verification remains open.

## Phase 1 verification · complete

- Confirmed owner-only access, the original project and live database binding. The production record and file APIs remain unchanged.
- Introduced the shared English, Russian and German interface catalog, localized dates, independent translation preference, two dark themes, reduced motion and a device-local sidebar preference. Some legacy messages, secondary labels and report units still use English. The tagline remains in English.
- Checked search across a note with an umlaut, opening the corresponding piece, returning to results, the sidebar toggle, saving a test note and retrieving it after reload. Confirmed the selected language, appearance and reduced motion persisted in the isolated preview. Confirmed the German editor retains the aria genre and stage.
- Exercised the log, progress, recordings, calendar, repertoire and checklist. Inspected desktop, 375 px phone and 820 px tablet frames in Chromium. Physical iOS and iPadOS tests remain for the final review.
- Run `node scripts/check-foundation.mjs` with Node 24 to check all seven record types, hidden starters, linked resources, profile preferences, translation keys and select values using in-memory examples. No production entries were created or edited during QA.

## Phase 2 verification · Repertoire 2.0

- Preserved existing IDs and attachments. Added optional work, role and vocal details, durations, preparation ratings, teacher feedback, study history and reference links. Missing durations are flagged in totals.
- Added filters, programme types, drag and button ordering, distributions, linked video, print and multilingual PDF, Word and CSV exports. Private feedback stays out of print, PDF and Word. CSV requires explicit inclusion.
- Checked an edited piece, uploaded video playback, filters, reordered programme after reload, mixed timed and untimed entries, and Cyrillic exports in the isolated preview. Inspected desktop, 375 px phone and 820 px tablet layouts. Verified rendered PDF glyphs after embedding complete fonts.
- Run `node --import tsx scripts/check-repertoire.ts` alongside the foundation checks. No test data was added to the live studio.
- Custom covers and automatic artwork remain available. AI artwork awaits a provider. Physical iPad, forScore handoff and printing still need device checks.

## Phase 3 verification · Diction and memorization

- Added a Diction shortcut in Practice tools and a workspace per piece. The existing original text, IPA, PDFs and Drive links stay attached. The editor supports six translation languages, grammar, phonetics, stress, context, interpretation, scenes and partner cues. Columns use the original line numbers, including blank lines.
- Saved corrections have a rolling history of up to five prior versions per field with a combined limit of 80 entries and 100,000 characters. Restore changes the editor draft first. Local IPA is a spoken-language suggestion. Drafts are temporary until accepted and saved.
- Playback uses local device voices or a private eSpeak NG worker. It speaks the original text and highlights the current phrase. Tapping a word plays it individually. Personal recordings use the existing private archive. Matching uses phrase text and occurrence. Edited phrases start fresh. Prior recordings remain in the archive.
- Eight recall exercises have three difficulty levels. Again is due today, Hard tomorrow, and Good advances the interval through 1, 3, 7, 14, 30 and 60 days. Each piece keeps the latest 250 rated reviews. A review does not change the manually maintained preparation rating.
- Checked aligned German and Russian texts, local IPA drafts, navigation, looping, typing, ordering, cues, due dates after reload, version creation and direct Word and printable HTML downloads in a private preview. Inspected desktop, 375 px phone and 820 px tablet frames. Physical devices, microphone quality and linguistic accuracy require separate review.
- Run `node --import tsx scripts/check-diction.ts` and `node scripts/check-voices.mjs` alongside the prior checks. The latter exercises 14 languages for non-silent output and transcription availability.
- No AI provider is connected. Automatic identification, classical singing transcription, generated translations and commentary, and per-component AI draft regeneration remain in the backlog. No user text is sent to a remote model.

## Phase 4 verification · Opera Lab

- The opening catalogue has 30 operas, 270 selected roles and 131 external references. The English guides condense scenes into acts or groups. Timings are source examples. Original texts, translations and scores are linked to external resources and subject to availability. The 1869 and 1872 Boris Godunov scene guides are separate.
- Curated material stays separate from personal entries, annotations, sources and study lists. A manual link or unlink overrides a repertoire suggestion. Removed or renamed items in a study list remain visible for review. No AI provider is configured.
- In the isolated preview, checked role and voice filters, versions, repertoire links, notes and study lists after reload. Saved a personal entry with a role and scene and inspected phone and tablet sizes. Production records were left untouched.
- Run `node --import tsx scripts/check-opera.ts` alongside earlier checks. The tests validate source URL structure, not continuing availability or historical accuracy.

## Phase 5 verification · Character and production lab

- Open Characters in Opera Lab or select Study role in a cast. The catalogue suggests roles linked to repertoire. A new production copies the saved study into its own record. Original analysis, alternate interpretations, scene notes, maps, journals and image selections can then change independently.
- Studio questions apply to studies without overrides. A character template takes precedence, then a scene template. Scene and study exports use UTF-8 text with separately selectable interface labels. Uploaded images remain private. Exported text includes references to images, not embedded files.
- The owner-scoped entries table stores character revisions alongside the guarded update in a single transaction. Earlier revisions are fetched individually for comparison and restoration to a draft. Archived studies remain recoverable. Content-addressed moodboard images stay accessible to saved versions and copies. Current records remain part of the JSON export. Backup of media and historical revisions remains for Phase 10.
- Tested the private preview with original and production studies, a scene, directed beat, relationship, uploaded moodboard image, rehearsal dates, notes, version comparison, reload and text download. Inspected phone and tablet widths. No test content added to the hosted studio.
- Run `node --import tsx scripts/check-character.ts` with the previous suites. AI moodboard generation and analysis require a runtime provider. No private material goes to a remote model.

## Phase 6 verification · Vocal Studio

- Dated observations, lesson and performance notes, milestones and monthly reflections complement practice sessions. The most recent dated range takes priority, with the original profile as a fallback. Only saved sessions contribute to practice minutes. The journal stores personal observations without inferring vocal health.
- Personal exercises support goal links. Routine steps hold editable copies of the original cues with optional links to personal exercises. The silent timer starts on request and waits at step boundaries by default. Saving a practice session after a run is optional.
- The recording archive can filter audio and video. Compare offers the oldest and newest matching takes from the filtered list when available. Media playback depends on browser codec support.
- In the isolated preview, saved a linked milestone, personal exercise and warm-up, checked persistence, auto-advance, pause and duration changes, and compared two generated WAV files. Reviewed phone and tablet layouts at 375 and 820 px. Physical device and codec checks remain for final review.
- Run `node --import tsx scripts/check-vocal.ts` with the earlier checks. Phase 7 covers Career and Calendar.


## Phase 7 verification · Career and calendar

- Applications include status, tasks, source and verification date, requirements, feedback, and references to programmes and recordings. Programme checks compare the user’s numeric limits and exact language names. Free-text AI assessment awaits a provider. Discover reads a user-selected RSS, Atom or structured JSON source, including JSON-LD in HTML. Browser cross-origin rules apply. Local files work without a network request. Listing dates are draft calendar dates, never verified automatically.
- The calendar preserves practice plans. Brussels wall times convert to UTC for timed events. All-day dates are inclusive in the editor and exclusive at the exported end. The first occurrence of a repeated autumn hour is used. Deadline alerts stop at submission. Optional device alerts require an open studio. ICS includes alarms and omits notes. It is a snapshot. Course names are reusable until the Academy catalogue in Phase 8.
- CVs use manual language variants with localized headings, editable content, private portraits, separate revision snapshots, and PDF and Word export. Deletion removes the selected CV and its history. Shared content-addressed image data can remain in the private bucket. Retention and cleanup of unreferenced media are part of the final backup review.
- In isolated preview, checked an Erasmus application, linked lesson, month/week/day views, ICS download, feed import, German CV with test portrait, PDF/DOCX downloads and previous revision loading. Inspected 375 and 820 px layouts. No live entries created. Run `node --import tsx scripts/check-career.ts` with the existing checks. Next phase is Academy and Opera World.

## Phase 8 verification · Academy and Opera World

- Resources and courses share the owner-scoped record store, optimistic revision guards, search and JSON backup. Files, PDF certificates and cover photos use the existing private asset route with per-record ownership checks. Non-PDF personal documents download as attachments. File bytes remain outside the JSON backup.
- Lecture completion determines course progress when a syllabus has lectures. Assignments are tracked independently. Calendar appointments retain both a course reference and a readable title. Links use study and scene IDs, including for production copies. References to removed records can be unlinked.
- Opera World requests the publishers’ RSS metadata on opening and refresh. Only predefined publisher URLs are requested by the Worker. Successful combined responses can be reused for 15 minutes. Files supplied by the user are parsed in memory. Only explicit saves store items. Publication links and dated editorial picks remain available when a feed cannot be reached. Topic and country are estimates.
- Isolated preview covered uploads, bookmark search and reopening, links to Der Atlas, lecture entry, progress, assignment tracking, scheduling, RSS file import, Academy saves and Career drafts. Checked 375 and 820 px frames. Remote publisher feeds were unreachable from the preview environment. Physical device and live feed verification remain open.
- Run `node --import tsx scripts/check-academy.ts` with the earlier checks. Phase 9 covers Achievements and Artist Yearbook.

## Phase 9 verification · Achievements and Artist Yearbook

- The archive uses dated evidence for achievements and annual statistics. Users can edit captions, reorder or omit items, add reflections and photos, then save an edition. Later edits to the source records leave saved editions intact.
- Run `node --import tsx scripts/check-yearbook.ts` to check dates, hidden achievements, separate yearly totals, editing, photo snapshots, multilingual content and A4 PDF rendering.

## Phase 10 verification · Final quality review

- Settings now includes a private .voce export of saved records, linked uploads and earlier character and CV revisions. Verify the manifest and each file with SHA-256. Store downloaded backups privately. They are unencrypted. The index has a 48 MiB limit. Unsaved changes and device preferences stay on the device. External links remain references.
- The restore preview compares the archive with saved records. Add missing records and repair missing uploads after confirmation. Changed records require individual selection. Existing archive editions are protected. Replacing a character or CV preserves the current revision chain. Restoring a missing one includes its earlier revisions. Older JSON imports skip records dependent on missing file bytes.
- File writes are owner-scoped and conditional. Each database batch checks revisions and rolls back together. If a transfer stops between batches, reopen the file to review the remainder. Unreferenced or shared images can remain in private storage. Automatic removal would put historical references at risk.
- In the isolated preview, a damaged backup was rejected. A valid backup restored seven sample records with seven files and a CV history. Reloaded the linked piece, session and score, reopened the private record URL, checked the deletion guard and cancelled it. Exported the populated preview and verified all 15 files and five historical revisions. No production data was used for restore tests.
- Inspected phone, tablet and desktop layouts in Chromium across English, Russian and German. Adjusted touch targets, wrapping, keyboard focus, navigation, dialog naming, heading levels, mobile form sizing and chart labels. Excluded future sessions from current practice totals. Rechecked affected screens at 320, 375, 820 and 1280 px.
- Run all scripts matching `scripts/check-*` including `node --import tsx scripts/check-backup.ts`, then TypeScript and the release build. The backup suite checks media, revision preservation, owner isolation, damaged inputs, repeat restores and stale-write rollback.
- Remaining verification includes physical iOS and iPadOS interaction, microphone hardware and remote publisher feed availability. Optional generative features in earlier phases still require a configured provider.

## Private ChatGPT integration

- The Site exposes the 19 VOCE tools at POST /mcp. Sites authenticates requests and the handler checks the site-scoped identity against the original workspace owner's SHA-256 digest. The server has no local development login fallback. Access remains owner-only. A transferred or remixed project will need intentional rebinding to use MCP.
- The tools read the existing entries and write through the same revision checks and private upload paths as the website. Search also supports lists, operas and characters. Use the revision returned from each write for the next operation. Existing manual text and pending drafts are protected. New IPA and translation drafts remain separate until the owner uses a draft and saves in the diction editor.
- In Academy, use Notes to explicitly approve a reference excerpt for a language. The reference tool returns that excerpt and the corresponding citation, without fetching documents or sharing personal Academy notes.
- File tools accept authorized temporary ChatGPT file grants. Accept only supported signed HTTPS download hosts, disable redirects, check bounded file sizes and format, and persist the bytes as a VOCE upload. No file argument opens a picker for compatible ChatGPT clients. If an upload cannot be confirmed, check the piece in VOCE. No background AI calls or external API subscriptions.
- Run `node --import tsx scripts/check-mcp.ts` with the other checks. The isolated UI workflow used a local file transport with an actual PNG and PDF, compared both retrieved files by SHA-256, and checked a saved IPA and two pending translations after refresh. Live ChatGPT file grants, direct generated images and the host widget require a connected owner session.

## Reversible pause for model-backed features

The shared `lib/ai-availability.ts` switch ships off. It removes model controls
from the studio, disables the background processor, refuses stale API/MCP
calls, and prevents OpenRouter calls even if a protected key is configured.
Existing profile choices, budget settings, drafts and pending jobs are not
migrated or rewritten. Local IPA tools, file import, Wikisource, recordings,
manual editing, backups and the independent VOCE Career feed remain available.

On an explicit request to restore AI, review the owner's existing permission,
model and budget settings and any pending jobs before enabling the switch:
previously queued manual work may resume when the site is open. Do not remove
the existing fine-grained gates. Verify with the isolated tests in
`scripts/check-ai-disabled.mjs`, `scripts/check-routes.mjs` and
`scripts/check-mcp.ts`; the enabled-path route test uses mock responses only.
