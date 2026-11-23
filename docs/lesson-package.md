# Lesson Package contract

The frontend accepts the existing production response `{ title, lesson, quiz }` unchanged. New activity fields are optional, with empty defaults when missing, null, malformed or returned as invalid JSON. The existing generation URL and POST body `{ article, level }` are unchanged. CEFR suitability remains an AI-generation/teacher-review responsibility; the frontend does not invent vocabulary when the production workflow returns the old format.

## Extended generation and lesson-detail response

```json
{
  "title": "Small steps",
  "lesson": "A **routine** helps us **focus**. With **effort**, we **improve** and make **progress**. Each **habit** helps us feel **confident** and **achieve** goals. A routine brings progress.",
  "prereading": {
    "keywords": [
      { "word": "achieve", "definition": "to succeed in doing something", "example": "You can achieve your goal." },
      { "word": "routine", "definition": "things you do regularly", "example": "Reading is part of my routine." },
      { "word": "focus", "definition": "to give something your attention", "example": "Focus on one task." },
      { "word": "improve", "definition": "to become better", "example": "Practice helps you improve." },
      { "word": "effort", "definition": "the work you put into something", "example": "Learning takes effort." },
      { "word": "progress", "definition": "movement towards a goal", "example": "We make progress every week." },
      { "word": "confident", "definition": "feeling sure about your ability", "example": "I feel confident when I speak." },
      { "word": "habit", "definition": "something you do often", "example": "A short daily walk is a good habit." }
    ],
    "email_subject": "Vocabulary for your next English lesson",
    "email_body": "Review these eight words before reading the lesson."
  },
  "fill_blanks": {
    "word_bank": ["achieve", "routine", "focus", "improve", "effort", "progress", "confident", "habit"],
    "questions": [{ "sentence": "We make _____ every day.", "answer": "progress" }]
  },
  "quiz": [{ "question": "What helps us focus?", "options": ["A routine", "No practice"], "correct": 0 }],
  "word_order": [{ "words": ["worked", "She", "hard"], "answer": "She worked hard." }],
  "matching": [
    { "beginning": "We work", "ending": "every day." },
    { "beginning": "We learn", "ending": "with effort." }
  ]
}
```

Exactly eight distinct keywords must occur as whole words/phrases in the lesson. The frontend marks the first occurrence of each target with Markdown `**…**` on generation, preview, saving and learner-email submission, while preserving other teacher emphasis. Lesson rendering treats text as text and supports bold markers; it never inserts generated HTML.

The teacher can add a package to an old lesson, edit all vocabulary (including definitions/examples and pre-reading email metadata), and add/edit/remove practice items. Drafts may be incomplete. Publishing an extended package checks the eight-word rule and the validity of any supplied practice items; absent activity arrays remain allowed. Legacy quiz-only lessons have no new publication requirements.

Fill-in-the-blanks questions use one `_____` gap and a non-empty answer, primarily from the target vocabulary. If no word bank is supplied, learners see the pre-reading keywords as a fallback. Word-order answers must use all supplied words, including repeated words. Matching pairs need non-empty beginnings/endings and distinct endings.

## Save, load and email

- Existing webhook URLs and existing fields are retained. Save reuses the current lesson's `lesson_id` and `created_at`, sends `quiz` as a JSON string, and activates that exact ID for publishing and `/quiz?lesson_id=…`. Identity is allocated once when genuinely new content is created; edits and AI regeneration retain it. **New Lesson** clears the identity and editor content so the next lesson gets a new ID and creation time.
- When a package has content, the save body additionally contains `prereading`, `fill_blanks`, `word_order`, and `matching`, each as a JSON string suitable for storage, following the existing `quiz` convention. Old quiz-only saves omit these extra fields.
- The existing learner-email body additionally receives these same four fields as native objects/arrays. Pre-reading subject/body are metadata within `prereading`; this change does not add separate pre-reading delivery or scheduling.
- Both native objects/arrays and stored JSON strings are accepted when loading. If the sidebar returns only metadata, the frontend uses the existing lesson-by-ID GET endpoint to load the lesson and package.
- The publish request is still exactly `{ "lesson_id": activeLessonId }`.

The n8n workflows must be updated separately to generate these fields, persist all four additional columns/fields, return them from lesson-detail reads, and consume them in email templates. A successful response from the current production save endpoint does not prove that additional fields were stored. No workflows, environment variables or endpoints are changed by this frontend implementation.

## Learner activities and scoring

The learner route presents pre-reading, the marked lesson, fill in the blanks, the existing Quiz, word order, and matching in that order. New practice sections have independent checks and retry controls; they do not change the existing Quiz's total or score. Typed answers ignore case and repeated whitespace; word order also ignores sentence punctuation. Repeated word tokens retain separate positions. Each matching ending can be used once.

The existing quiz payload is not rewritten: numeric `correct` indices keep their behavior. The proposed string `answer` variant is also readable as an exact option value, or a letter A/B/C/D when it is not an option value. Unanswered questions receive no credit.

## Local verification

```sh
node --test src/lib/lessonIdentity.test.js src/lib/lessonPackage.test.js
npm run lint
npm run build
git diff --check
```

Use mocked responses for generation, save, publish, learner email and lesson retrieval. Do not use live POST requests to test this contract. Live n8n persistence and rendered email content remain integration checks for the workflow update.
