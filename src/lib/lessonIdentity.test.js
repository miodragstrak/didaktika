import test from "node:test";
import assert from "node:assert/strict";
import { buildLessonSavePayload, ensureLessonIdentity, readLessonIdentity } from "./lessonIdentity.js";

const existing = {
  lesson_id: "saved-lesson-1",
  created_at: "2025-04-06T09:30:00+02:00",
  title: "Existing lesson",
  lesson: "Original content",
  level: "B1",
  quiz: [{ question: "Ready?", options: ["Yes", "No"], correct: 0 }],
};

test("loading, editing and saving an existing lesson preserves its exact identity and payload schema", context => {
  const uuid = context.mock.method(globalThis.crypto, "randomUUID");
  const identity = readLessonIdentity(existing);
  const payload = buildLessonSavePayload({ ...existing, lesson: "Edited content" }, ensureLessonIdentity(identity));
  assert.equal(payload.lesson_id, existing.lesson_id);
  assert.equal(payload.created_at, existing.created_at);
  assert.equal(payload.lesson, "Edited content");
  assert.equal(payload.status, "draft");
  assert.equal(payload.quiz, JSON.stringify(existing.quiz));
  assert.deepEqual(Object.keys(payload).sort(), ["lesson_id", "created_at", "title", "lesson", "level", "quiz", "status"].sort());
  assert.equal(uuid.mock.callCount(), 0);
});

test("repeated saves of new content reuse both the ID and creation time", context => {
  const uuid = context.mock.method(globalThis.crypto, "randomUUID", () => "new-lesson-1");
  let identity = ensureLessonIdentity(undefined);
  const first = buildLessonSavePayload(existing, identity);
  identity = ensureLessonIdentity(identity);
  const second = buildLessonSavePayload({ ...existing, lesson: "Second edit" }, identity);
  const retry = buildLessonSavePayload({ ...existing, lesson: "Second edit" }, identity);
  assert.equal(first.lesson_id, "new-lesson-1");
  assert.equal(second.lesson_id, first.lesson_id);
  assert.equal(retry.lesson_id, first.lesson_id);
  assert.equal(second.created_at, first.created_at);
  assert.equal(retry.created_at, first.created_at);
  assert(Number.isFinite(Date.parse(first.created_at)));
  assert.equal(uuid.mock.callCount(), 1);
});

test("New Lesson clears the old identity and the next content receives a fresh ID", context => {
  let next = 0;
  const uuid = context.mock.method(globalThis.crypto, "randomUUID", () => `new-lesson-${++next}`);
  let identity = ensureLessonIdentity(readLessonIdentity(existing));
  const loaded = buildLessonSavePayload(existing, identity);
  identity = undefined;
  assert.equal(uuid.mock.callCount(), 0, "Clearing the identity does not allocate another ID");
  identity = ensureLessonIdentity(identity);
  const fresh = buildLessonSavePayload(existing, identity);
  assert.notEqual(fresh.lesson_id, loaded.lesson_id);
  assert.notEqual(fresh.created_at, loaded.created_at);
  assert.equal(uuid.mock.callCount(), 1);
});

test("AI regeneration while editing retains the existing ID and creation time", context => {
  const uuid = context.mock.method(globalThis.crypto, "randomUUID");
  let identity = readLessonIdentity(existing);
  const before = buildLessonSavePayload(existing, identity);
  identity = ensureLessonIdentity(identity);
  const after = buildLessonSavePayload({ ...existing, title: "Regenerated", lesson: "New AI content", quiz: [] }, identity);
  assert.equal(after.lesson_id, before.lesson_id);
  assert.equal(after.created_at, before.created_at);
  assert.equal(after.lesson, "New AI content");
  assert.equal(uuid.mock.callCount(), 0);
});

test("legacy records with an ID but no creation date never get a fabricated identity", context => {
  const uuid = context.mock.method(globalThis.crypto, "randomUUID");
  const identity = readLessonIdentity({ lesson_id: existing.lesson_id });
  assert.equal(ensureLessonIdentity(identity), identity);
  assert.equal(identity.created_at, undefined);
  assert.equal(uuid.mock.callCount(), 0);
});
