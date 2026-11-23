import { emptyLessonPackage, packagePayload } from "./lessonPackage.js";

export function readLessonIdentity(record) {
  return { lesson_id: record.lesson_id, created_at: record.created_at };
}

export function ensureLessonIdentity(identity) {
  if (identity?.lesson_id) return identity;
  return { lesson_id: crypto.randomUUID(), created_at: new Date().toISOString() };
}
export function buildLessonSavePayload({ lesson, level, title, quiz, lessonPackage = emptyLessonPackage() }, identity) {
  return {
    lesson_id: identity.lesson_id,
    level,
    title: title || lesson.split("\n")[0].replace(/#/g, "").trim(),
    lesson,
    quiz: JSON.stringify(quiz),
    status: "draft",
    created_at: identity.created_at,
    ...packagePayload(lessonPackage, true),
  };
}
