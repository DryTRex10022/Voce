# VOCE — Personal Artist Studio
## Master Product Specification

Transform the existing VOCE — Vocal Studio website into a comprehensive, intelligent, private digital workspace for a classical and opera singer.

**Product name:** VOCE

**Tagline:** The Art of Becoming an Artist.

**Product philosophy:** VOCE should support the complete artistic development of a singer, connecting vocal technique, repertoire, language studies, acting, dramaturgy, education, professional opportunities, and artistic history.

This is not a social network, a public artist directory, an Operabase competitor, or a commercial subscription platform at this stage. It is a sophisticated personal studio for one private user.

## 1. Essential implementation principles

- Preserve all existing data, repertoire entries, repertoire lists, uploaded files, cover images, links, notes, and working functionality.
- Inspect the existing application architecture before implementing changes.
- Extend and improve the current website rather than unnecessarily rebuilding it.
- Keep the entire workspace private and accessible only to its authorized owner.
- Do not implement public profiles, social networking, public artist directories, agency databases, opera market analytics, or Operabase integrations.
- Do not introduce subscriptions, payments, or multi-user functionality at this stage.
- Maintain a modular architecture that could support future expansion and native iOS and iPadOS applications.
- All implemented functionality must actually work.
- Do not create fake AI results, fake integrations, placeholder statistics presented as real data, or non-functional buttons.
- Clearly distinguish completed features from planned features.
- Ensure all user-created information can be edited, saved, exported, and deleted.
- Use persistent storage. Do not rely exclusively on temporary browser state.

## 2. Visual identity and design system

Preserve the existing aesthetic while developing it into sophisticated contemporary Gothic minimalism.

The visual identity should combine:

- Dark contemporary minimalism.
- Subtle Gothic and classical artistic influences.
- Romantic paintings, symbolism, chiaroscuro, sculptures, and theatrical imagery.
- Elegant editorial typography.
- Restrained antique gold details.
- Generous spacing and visually calm layouts.

Suggested color palette:

- Obsidian: #0C0D10
- Charcoal: #191A1E
- Antique Gold: #9A825B
- Ivory: #E4DFD4
- Oxblood: #512B32

Use Cormorant Garamond or a similar elegant serif for artistic headings and Inter or a similar clean sans-serif for functional interface elements.

Avoid excessive decoration, neon gradients, cartoon aesthetics, oversized cards, and childish gamification.

Use subtle transitions, refined hover effects, and meaningful animations. Respect reduced-motion accessibility preferences.

Create responsive layouts specifically optimized for desktop, iPhone, and iPad.

## 3. Navigation structure

Organize the website into the following main modules:

### Studio
- Overview
- Repertoire
- Vocal Studio
- Opera Lab
- Calendar

### Professional
- Career

### Knowledge
- Academy
- Opera World

### Personal Archive
- Achievements
- Artist Yearbook

### System
- Settings

Use a collapsible sidebar on desktop and appropriate compact navigation on mobile devices.

Implement global search across the user's repertoire, notes, characters, operas, courses, resources, and professional opportunities.

## 4. Overview — Personal Dashboard

Create a customizable dashboard displaying:

- Today's schedule and tasks.
- Planned practice sessions.
- Upcoming lessons, rehearsals, auditions, and performances.
- Application deadlines.
- Active repertoire.
- Current productions.
- Recently studied pieces.
- Current educational courses.
- Recent achievements.
- Important reminders.
- Quick actions for adding repertoire, notes, events, and resources.

Allow dashboard widgets to be rearranged, hidden, and customized.

All dashboard information must originate from actual saved user data.

## 5. Repertoire Management

Organize the repertoire library into:

- Opera
- Lied & Art Song
- Oratorio & Sacred Music
- Other

Implement search, sorting, and filtering by language, composer, historical period, genre, duration, and preparation status.

Each repertoire entry should contain:

- Title.
- Composer.
- Work or opera.
- Character, if applicable.
- Composition date.
- Language.
- Genre.
- Historical period.
- Duration.
- Key.
- Vocal range and tessitura.
- Preparation status.
- Personal notes.
- Teacher feedback.
- Study history.
- PDF scores.
- External score links.
- Google Drive links.
- Optional forScore deep links, where supported.
- YouTube and Spotify links or supported embedded players.
- Personal audio and video recordings.

Allow custom cover image uploads and optional AI-generated covers.

The cover should reflect the musical, dramatic, poetic, and historical identity of the work while maintaining the VOCE visual aesthetic.

Repertoire statuses:

- To Learn
- In Study
- Memorized
- Performance Ready
- Performed

Allow independent tracking of musical preparation, diction, memorization, vocal preparation, and interpretation.

### Repertoire Lists

Allow unlimited custom repertoire lists for concerts, exams, competitions, auditions, Erasmus applications, and other projects.

Each list must support:

- Custom title and description.
- Individual uploaded or AI-generated cover.
- Drag-and-drop ordering.
- Adding and removing repertoire entries.
- Automatic total duration.
- Language and composer distribution.
- Historical period distribution.
- Personal notes.
- Export to PDF, DOCX, and CSV.
- Printing.

A repertoire entry must be reusable in multiple lists without duplicating its underlying data.

Allow exporting the complete repertoire library.

## 6. AI Diction and Language Studio

Whenever a new repertoire entry is added, automatically initiate AI-assisted identification and analysis if the necessary backend services are available and enabled.

Generate:

- Identification of the work and composer.
- Original text.
- IPA transcription adapted to classical singing.
- Word-by-word Russian translation.
- Literary Russian translation.
- Optional translations into other selected languages.
- Grammatical explanations.
- Phonetic explanations.
- Important pronunciation details.
- Semantic and textual stresses.
- Historical and poetic context.
- Suggested interpretation of the text.

Display the original text, IPA, literal translation, and literary translation in synchronized, parallel formats.

Allow the user to show or hide individual layers and edit every generated element.

### Pronunciation Audio

Implement audio pronunciation of the original text with:

- Word-level or phrase-level synchronized highlighting.
- Individual word playback.
- Individual phrase playback.
- Adjustable playback speed.
- Phrase looping.
- Navigation between phrases.
- Optional recording of personal pronunciation.

The audio should pronounce the original text according to the intended pronunciation, not read IPA symbols aloud.

If accurate word-level synchronization is unavailable, implement clearly identified phrase-level synchronization instead.

Provide export options for the complete text analysis, including three-column and four-column layouts.

Do not overwrite personal corrections when regenerating AI content.

Each generated component should have an independent Regenerate action and version history.

## 7. Text Memorization Studio

Create an interactive memorization workspace connected to repertoire entries.

Include:

- Missing-word exercises.
- Progressive text hiding.
- First-letter exercises.
- Reordering lines.
- Translation-to-original-language recall.
- Phrase repetition.
- Scene memorization.
- Spaced repetition.
- Identification of difficult passages.
- Partner cue and recitative practice.
- Memorization history.

Provide different difficulty levels without introducing XP or competitive rankings.

## 8. Vocal Studio — Voice Biography

Create a comprehensive manual vocal development journal documenting the complete history of the user's voice.

Include:

- Voice type history.
- Vocal range history.
- Comfortable tessitura.
- Technical observations.
- Vocal sensations.
- Tension, fatigue, and recovery notes.
- Teacher feedback.
- Lesson notes.
- Technical goals.
- Personal exercises.
- Practice session history.
- Monthly reflections.
- Long-term technical development.

The journal must be manually controlled by the user. Do not automatically diagnose vocal problems or assess the health of the vocal apparatus.

Allow notes to be linked to specific repertoire entries, exercises, lessons, and performances.

### Recording Archive

Allow saving personal audio and video recordings with dates, titles, repertoire associations, and notes.

Provide a comparison interface for reviewing recordings of the same piece from different periods.

### Vocal Exercise Library

Allow creating, organizing, and editing individual exercises and personalized warm-up routines.

Include timers, instructions, categories, and links to specific technical goals.

### Before the Stage

Create a focused pre-performance mode with customizable preparation routines.

Include:

- Grounding.
- Body awareness.
- Physical release.
- Feldenkrais-inspired exercises.
- Gentle breathing exercises.
- Individual vocal warm-ups.
- Mental concentration.
- Visualization.
- Performance anxiety management.
- Character preparation.

Provide adjustable exercise durations, timers, and sequential navigation.

Avoid distracting notifications during this mode. Keep routines user-controlled and avoid prescribing medical treatment.

## 9. Opera Lab — Opera Encyclopedia

Create an extensive opera encyclopedia with a verified foundational database and controlled AI-assisted expansion.

Each opera entry should include:

- Original and translated titles.
- Composer and librettist.
- Composition date and premiere information.
- Original language.
- Duration.
- Historical and cultural context.
- Plot.
- Acts and scenes.
- Characters.
- Vocal types of roles.
- Different versions and editions.
- Original libretto.
- Libretto translations where legally available.
- Score references.
- Setting, historical period, and locations.
- Reliable references and source links.

Implement search and filtering by composer, language, period, opera, character, and voice type.

Allow saving interesting operas and roles to personal study lists.

Clearly distinguish verified factual content from AI-generated interpretation.

Do not scrape or reproduce proprietary opera databases without authorization.

Respect copyright and use public-domain, licensed, user-provided, or properly linked materials.

## 10. Character Lab

Create a sophisticated character research and acting workspace.

Each character should have a comprehensive editable profile containing:

### Identity
- Name.
- Age, where known.
- Social status.
- Background.
- Biography.
- Life Objective.
- Super Objective.

### Psychology
- Motivation.
- Fears.
- Desires.
- Beliefs.
- Psychological conflicts.
- Internal contradictions.
- Emotional needs.
- Character development.

### Dramaturgy
- Dramatic function.
- Conflict.
- Stakes.
- Obstacles.
- Character arc.
- Relationships.
- Subtext.
- Intertextuality.
- Historical, philosophical, literary, and cultural references.

### Acting methodologies
- Laban movement analysis.
- Michael Chekhov technique.
- Psychological gesture.
- Imaginary body.
- Atmosphere.
- Commedia dell'arte archetypes.
- Other customizable acting methodologies.

### Musical characterization
- Vocal writing.
- Musical motifs.
- Harmony.
- Rhythm.
- Orchestration.
- Relationship between music and dramatic action.

### Visual identity
- AI-generated character moodboards.
- Uploaded personal images.
- Costume references.
- Visual symbolism.
- Artistic references.
- Colors, textures, and aesthetic concepts.

Create editable character relationship maps showing connections, conflicts, alliances, emotional relationships, and changing power dynamics.

Allow adding, deleting, repositioning, and editing nodes and relationships.

AI analysis should always distinguish evidence from the original work, reasonable inference, and subjective interpretation.

## 11. Scene Workspace

Every character's scenes should have an individual editable workspace.

For each scene, include:

- Act and scene number.
- Location.
- Date and time within the story.
- Given circumstances.
- Events preceding the scene.
- Characters present.
- Life Objective.
- Super Objective.
- Scene Objective.
- Obstacles.
- Stakes.
- Six Questions.
- Acting Verbs.
- Subtext.
- Emotional trajectory.
- Laban analysis.
- Psychological gesture.
- Musical cues.
- Director's notes.
- Personal notes.

### Six Questions

Use an editable six-question acting template, initially based on Uta Hagen's approach:

1. Who am I?
2. What are my circumstances?
3. What are my relationships?
4. What do I want?
5. What is my obstacle?
6. What do I do to get what I want?

Allow the user to customize the questions globally or individually for each character and scene.

Answers should be editable and may be written from the character's first-person perspective.

### Acting Verbs and Beats

Allow selecting or creating action verbs directed toward another character.

Examples include:

- Beg
- Dominate
- Ridicule
- Worship
- Lecture
- Amuse
- Shame
- Hypnotize
- Negotiate
- Soothe

Divide each scene into dramatic beats.

Each beat should support:

- Associated libretto text.
- Score page and measure references.
- Acting verb.
- Target character.
- Immediate objective.
- Obstacle.
- Tactic.
- Subtext.
- Physical action.
- Musical cues.

Allow editing, reordering, and exporting the complete scene analysis.

## 12. Productions and Rehearsals

Separate the original character analysis from interpretations created for specific productions.

Allow creating individual productions with:

- Production title.
- Associated opera.
- Character or role.
- Director and conductor.
- Production concept.
- Rehearsal dates.
- Performance dates.
- Venue.
- Stage blocking and mise-en-scène notes.
- Costume references.
- Production-specific moodboards.
- Rehearsal journal.
- Director's feedback.
- Personal observations.

Allow multiple independent interpretations of the same character without overwriting the original analysis.

Preserve previous versions and allow comparison between interpretations.

## 13. Calendar and Reminders

Create an integrated personal calendar with daily, weekly, and monthly views.

Support:

- Singing lessons.
- Individual practice.
- Acting and conducting lessons.
- Rehearsals.
- Performances.
- Auditions.
- Competitions.
- Application deadlines.
- Educational activities.
- Repertoire revision.
- Personal tasks.

Allow linking calendar events to repertoire, productions, courses, and professional applications.

Implement customizable deadline reminders and event notifications where supported by the platform.

Support ICS export for Apple Calendar and other calendar applications.

Do not claim direct calendar synchronization unless a working and authorized integration is available.

## 14. Career

Create a private professional opportunity and application management workspace.

Categories:

- Auditions
- Competitions
- Summer Academies
- Opernstudios
- Masterclasses
- Erasmus
- Professional Projects

Support manual opportunity creation and automated discovery from official or authorized sources where technically possible.

Each opportunity should include:

- Title.
- Organization.
- Country and city.
- Application deadline.
- Event dates.
- Eligibility.
- Age requirements.
- Voice type requirements.
- Language requirements.
- Repertoire requirements.
- Required documents.
- Participation cost.
- Contact information.
- Official source link.
- Source verification date.
- Personal notes.
- Application status.

Application statuses:

- Interested
- Preparing
- Submitted
- Invited
- Accepted
- Rejected
- Completed

Include application checklists, deadline reminders, linked repertoire lists, and feedback after auditions.

Allow AI-assisted checking of repertoire programs against stated requirements, with clear references to official requirements and uncertainty where relevant.

### Private CV

Create an editable professional CV and biography builder.

Include:

- Personal details.
- Education.
- Teachers.
- Voice type.
- Performed roles.
- Concerts.
- Productions.
- Competitions.
- Masterclasses.
- Awards.
- Languages.
- Professional photographs.
- Recording links.

Provide multilingual PDF and DOCX exports.

Keep the CV entirely private. Do not create public portfolio pages.

## 15. Academy — Personal Knowledge Library

Create an extensive personal educational library.

Support:

- Books.
- Articles.
- Interviews.
- Videos.
- Masterclasses.
- PDFs.
- External links.
- Personal documents.
- Educational courses.

Categories should include:

- Vocal Technique
- Vocal Pedagogy
- Acting
- Dramaturgy
- Directing
- Psychology
- Philosophy
- Music
- Conducting
- Art & History

Allow saving interviews, discussions, performances, and educational materials involving important historical and contemporary opera singers.

Do not build a comprehensive public artist database.

Each resource should support:

- Cover image.
- Title and author.
- Category.
- Tags.
- Reading or viewing status.
- Progress.
- Bookmarks.
- Quotes.
- Page references.
- Video timestamps.
- Personal notes.
- Practical exercises.
- Links to other resources.

Allow linking knowledge directly to repertoire entries, characters, scenes, productions, and vocal exercises.

### Courses

Create a dedicated course-management system.

Support:

- Planned courses.
- Current courses.
- Completed courses.
- Course modules.
- Individual lectures.
- Progress tracking.
- Lecture notes.
- Assignments.
- Certificates.
- Practical applications of learned concepts.

## 16. Opera World

Create a personalized opera news reader.

Include:

- Opera news.
- New productions.
- Premieres.
- Interviews.
- Reviews.
- Professional announcements.
- Educational opportunities.

Use official sources, authorized feeds, or other permitted retrieval methods.

Display the original source, publication date, and article link.

Allow filtering by topic, language, country, and interests.

Allow saving articles directly into Academy and relevant opportunities into Career.

Do not reproduce entire copyrighted articles or fabricate current news.

## 17. Achievements

Implement an elegant achievement collection without XP, experience levels, leaderboards, competitive rankings, or compulsory daily streaks.

Achievement categories:

- Vox — Vocal Development
- Musica — Repertoire
- Persona — Character and Acting
- Sapientia — Knowledge and Education
- Scaena — Performance
- Hereditas — Artistic Legacy

Design achievements as sophisticated engraved medallions inspired by classical art, Gothic ornament, antique gold, and historical artistic symbols.

Example achievements:

- Prima Voce — First documented performance.
- Memoria I — Ten memorized pieces.
- Memoria II — Twenty-five memorized pieces.
- Polyglotta — Prepared repertoire in five languages.
- Magister Personae — Ten completed character analyses.
- Magnum Opus — First completed full opera role.
- Humanista — Twenty-five completed books.
- Renaissance Artist — Completed courses across five artistic disciplines.

Achievements should unlock based on actual recorded milestones and user-confirmed completion, not meaningless clicks or time spent on the website.

Support hidden achievements, unlock dates, descriptions, linked milestones, and a collection view.

Create refined optional unlock animations using subtle lighting, engraving effects, and antique gold particles.

## 18. Artist Yearbook

Create a beautiful annual artistic archive titled My Year in Music.

Automatically compile each year's real saved information, including:

- Performances.
- Opera productions.
- Roles studied and performed.
- New repertoire.
- Auditions and competitions.
- Vocal development.
- Educational courses.
- Books and articles.
- Achievements.
- Important milestones.
- Photographs.
- Personal reflections.
- Favorite recordings.
- Artistic discoveries.

Allow the user to select, edit, reorder, and exclude content.

Create an annual timeline and meaningful statistics based exclusively on saved data.

Generate an elegant editorial book layout with classical artwork, typography, photographs, personalized chapter covers, and annual reflections.

Allow exporting the entire yearbook as a print-ready PDF.

Maintain a permanent archive of previous yearbooks and provide year-to-year comparisons.

## 19. AI architecture

Prepare secure backend services for:

- Repertoire identification.
- IPA transcription.
- Translation.
- Text analysis.
- Pronunciation audio.
- Character analysis.
- Dramaturgical research.
- Scene analysis.
- Cover generation.
- Moodboard generation.
- Opera encyclopedia expansion.
- Professional opportunity discovery.

New repertoire entries should initiate automatic analysis when these services are enabled.

Provide visible processing states, error handling, retry controls, cancellation where possible, and individual regeneration controls.

Never expose API keys in client-side code.

Do not assume that a ChatGPT subscription provides API access.

If the hosting environment cannot support a requested AI feature, explain the technical dependency and keep the corresponding feature in the development backlog.

Preserve manually edited content and store generated drafts separately from user-approved versions.

## 20. Connected data architecture

All modules should share structured, interconnected data.

For example:

- A repertoire entry may belong to multiple lists.
- An aria may belong to an opera and character.
- A character may have multiple scenes and productions.
- A scene may have multiple dramatic beats.
- Vocal journal entries may reference repertoire and exercises.
- Educational resources may reference characters and productions.
- Career applications may reference repertoire lists.
- Calendar events may reference rehearsals, performances, and deadlines.
- Achievements may reference completed milestones.
- Yearbooks should compile data from all relevant modules.

Avoid duplicate data and disconnected feature implementations.

## 21. Languages, privacy, and settings

Create a multilingual interface with a scalable localization system.

Initially prioritize English, Russian, and German, while making it possible to add Ukrainian, Italian, French, and other languages.

Keep the interface language independent from:

- The original language of a work.
- The translation language.
- The language of educational resources.
- The language of exported documents.

Settings should include:

- Private account security.
- Interface language.
- Default translation language.
- AI preferences.
- Notification preferences.
- Appearance preferences.
- Reduced-motion preferences.
- Data export.
- Backup and restoration.
- Data deletion.

All personal information, recordings, documents, journal entries, and interpretations must remain private.

## 22. Technical quality requirements

- Responsive and accessible interface.
- Persistent and reliable data storage.
- Secure authentication.
- Private file storage.
- Proper error handling.
- Loading and empty states.
- Reliable search and filtering.
- Version history for important documents.
- Backup and restoration.
- Protection against accidental deletion.
- Stable URLs for individual records.
- Reusable components.
- Maintainable application architecture.
- Future compatibility with native iOS and iPadOS clients.

## 23. Implementation roadmap

Do not attempt to implement the entire specification in one uncontrolled update.

Implement the project in sequential, testable phases:

**Phase 1 — Foundation**

Audit the existing application, preserve existing data, establish privacy, persistence, navigation, localization, and the design system.

**Phase 2 — Repertoire 2.0**

Implement categories, filters, covers, scores, recordings, repertoire lists, statuses, and exports.

**Phase 3 — Diction and Memorization**

Implement text analysis, IPA, translations, pronunciation audio, synchronization, and memorization tools.

**Phase 4 — Opera Encyclopedia**

Implement structured opera records, characters, scenes, libretti, editions, and verified source management.

**Phase 5 — Character and Production Lab**

Implement dramaturgy, acting methodologies, Six Questions, objectives, beats, relationship maps, moodboards, and production-specific interpretations.

**Phase 6 — Vocal Studio**

Implement the manual vocal journal, voice history, exercise library, recordings, and pre-performance routines.

**Phase 7 — Career and Calendar**

Implement opportunities, applications, deadline reminders, private CV, and calendar functionality.

**Phase 8 — Academy and Opera World**

Implement educational resources, courses, connected notes, and authorized news retrieval.

**Phase 9 — Achievements and Artist Yearbook**

Implement achievement logic, animations, annual artistic archives, and PDF export.

**Phase 10 — Final Quality Review**

Test all functionality, verify data persistence, optimize mobile and tablet layouts, improve accessibility, and remove broken or misleading functionality.

## Immediate instruction

Treat this document as the master specification for the entire VOCE project.

Begin with an audit of the existing website and its technical capabilities. Identify existing functionality, missing features, backend dependencies, and potential risks to existing data.

Then implement Phase 1 while preserving everything that already works.

After each phase, verify the implemented functionality and update a development checklist indicating what is complete, what is partially implemented, and what remains planned.

The final product must feel like one coherent, elegant, deeply personal artistic studio rather than a collection of unrelated tools.

VOCE — The Art of Becoming an Artist.