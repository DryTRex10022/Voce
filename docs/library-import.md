# VOCE Library Manager · v1

The owner can download [the demonstration ZIP](../public/edition-example.zip). Its dialogue is invented for software testing. The server prevents publishing the demo. [The equivalent JSON](example.json) shows the object shape.

## Prepare an edition

Use one ZIP per edition, with UTF-8 JSON files at the root. A single JSON object with the corresponding filename stems as keys also works. The file, expanded contents and request each have a 6 MiB limit. ZIP allows 32 entries, stored or deflated, with a maximum expansion ratio of 100 to 1 after the first KiB. No folder entries, embedded archives or path components except the media folder described below.

| Filename | Contents |
| --- | --- |
| manifest.json | Required. Numeric version 1, opera from lib/operas.json, edition as permanent ID, optional demo boolean. Keep distinct scores and historic versions separate. |
| metadata.json | Required. Title, language and optional aliases for translated titles. |
| sources.json | Required. Source citation for this exact edition, rights evidence including any translation and image license, and boolean exportable. |
| libretto.json | Required ordered array of up to 16,000 lines. Each has id, act, scene, number, speaker and ordered words. Repeated music needs distinct IDs. Optional repeatOf points to an earlier line. Never reassign a stable ID to unrelated text. |
| roles.json | Array of allowed speaker names. Include every speaker if present. |
| ipa.json | Array of line ID, zero-based word index and ipa. Use the spelling in the example. Conflicting or approved targets fail validation. |
| translations.json | Array of line, lang, literal and/or literary. Use separate en and ru rows. |
| analysis.json | A JSON string containing editorial notes. |
| media/name.jpg | Optional authorized JPEG, PNG or WebP images. Use lowercase jpg, png or webp extensions. The name stem may contain letters, numbers, hyphens and underscores. |

Use 1–70 ASCII letters, digits, hyphens or underscores for IDs. The line ID _resume and built-in edition vissi-study are reserved. Each word requires text. Optional fields are normalized, ipa, lemma, grammar, notes, translation keyed by language, stress, context, variants, source, standard and status (draft, reviewed or approved). Approved IPA needs source and standard. Distinguish variants and contextual corrections from independently reviewed transcriptions. See lib/edition.ts and lib/library-import.ts for exact limits.

## Review and publish

1. Choose a file and run Dry run. Check the opera, edition, sample, and counts of new, changed and removed lines. A matching content digest identifies a repeat. Import as draft stores the original privately and inserts all edition chunks in one database batch.
2. Inspect the complete edition and original package. Confirm that specific texts, translations, images and distribution rights have been checked. The owner is responsible for this decision. The software validates structure and records confirmation.
3. Confirm Publish to change only the shared library pointer for that edition. This operation is distinct from deploying the website. A stale base is refused. Recheck a changed edition against its current base before proceeding.
4. Roll back the active edition to restore its previous pointer, or to withdraw a first publication. Other versions remain in history. Bookmarks, notes and progress stay keyed to each account and edition. A removed line becomes available again if its ID is restored.

Private imported originals and images are written to R2 before the database transaction. A failed database batch can leave unreferenced private objects. Retry the same file to reuse those keys. The legacy studio backup covers entries and their attachments only. Keep original edition packages and separately snapshot the new tables for disaster recovery.
