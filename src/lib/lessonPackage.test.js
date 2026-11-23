import test from "node:test";
import assert from "node:assert/strict";
import { correctQuizIndex, emptyLessonPackage, hasLessonPackage, isBlankQuestion, isWordOrder, markFirstKeywords, normalizeAnswer, packageIssues, packagePayload, readLessonPackage, readQuiz } from "./lessonPackage.js";

const vocabulary = ["achieve", "routine", "focus", "improve", "effort", "progress", "confident", "habit"];
const lesson = "A routine helps us focus. With effort, we improve and make progress. Each habit helps us feel confident and achieve goals. A routine brings progress.";
const complete = () => readLessonPackage({
  prereading: { keywords: vocabulary.map(word => ({ word, definition: `Meaning of ${word}`, example: `Example: ${word}` })), email_subject: "Prepare for your lesson", email_body: "Review these eight words." },
  fill_blanks: { word_bank: vocabulary, questions: [{ sentence: "We make _____ every day.", answer: "progress" }] },
  word_order: [{ words: ["worked", "She", "hard"], answer: "She worked hard." }],
  matching: [{ beginning: "We work", ending: "every day." }, { beginning: "We learn", ending: "with effort." }],
});

test("legacy, missing and malformed optional fields have safe empty defaults", () => {
  for (const record of [{}, { title: "Old lesson", lesson, quiz: [] }, { prereading: null, fill_blanks: "invalid", word_order: {}, matching: "null" }]) {
    assert.deepEqual(readLessonPackage(record), emptyLessonPackage());
    assert.equal(hasLessonPackage(readLessonPackage(record)), false);
    assert.deepEqual(packagePayload(readLessonPackage(record)), {});
    assert.deepEqual(packageIssues(readLessonPackage(record), lesson), []);
  }
});

test("new fields round-trip through JSON storage without changing legacy quiz fields", () => {
  const value = complete();
  assert.deepEqual(readLessonPackage(packagePayload(value, true)), value);
  assert.deepEqual(packagePayload(value), value);
  assert.deepEqual(packageIssues(value, lesson), []);
  const quiz = [{ question: "Ready?", options: ["Yes", "No"], correct: 0 }];
  assert.deepEqual(readQuiz(JSON.stringify(quiz)), quiz);
  assert.deepEqual(readQuiz(quiz), quiz);
  assert.deepEqual(readQuiz("not JSON"), []);
  assert.deepEqual(readQuiz([{ question: "Broken", options: [{}] }]), []);
});

test("only the first whole-word occurrence is marked, with case and existing emphasis preserved", () => {
  const result = markFirstKeywords("Art is art, not part. **ART** helps. **Keep this bold.**", [{ word: "art" }]);
  assert.equal(result, "**Art** is art, not part. ART helps. **Keep this bold.**");
  assert.equal(markFirstKeywords(result, [{ word: "art" }]), result);
  assert.equal(markFirstKeywords("We **achieve** goals and **achieve** more.", [{ word: "achieve" }]), "We **achieve** goals and achieve more.");
  assert.equal(markFirstKeywords("We **can achieve goals**.", [{ word: "achieve" }]), "We **can achieve goals**.");
  const formatted = markFirstKeywords(lesson, complete().prereading.keywords);
  assert.equal((formatted.match(/\*\*/g) || []).length, 16);
  assert.equal(formatted.replaceAll("**", ""), lesson);
});

test("phrases, regex metacharacters and non-ASCII word boundaries are handled literally", () => {
  assert.equal(markFirstKeywords("C++ uses C++. Take a deep breath.", [{ word: "C++" }, { word: "deep breath" }]), "**C++** uses C++. Take a **deep breath**.");
  assert.equal(markFirstKeywords("caféine café café", [{ word: "café" }]), "caféine **café** café");
  assert.equal(markFirstKeywords("[word] and [word]", [{ word: "[word]" }]), "**[word]** and [word]");
});

test("eight distinct keywords must all be present; substring matches do not satisfy the rule", () => {
  const value = complete();
  value.prereading.keywords[7].word = "missing";
  assert(packageIssues(value, lesson).some(issue => issue.includes("missing")));
  value.prereading.keywords[7].word = "ACHIEVE";
  assert(packageIssues(value, lesson).some(issue => issue.includes("8 different")));
  assert(packageIssues({ ...complete(), prereading: { ...complete().prereading, keywords: [{ word: "art" }] } }, "part").some(issue => issue.includes("missing")));
});

test("incomplete activities cannot masquerade as valid questions", () => {
  assert(isBlankQuestion({ sentence: "We _____ each day.", answer: "learn" }));
  assert(!isBlankQuestion({ sentence: "No blank here.", answer: "learn" }));
  assert(!isBlankQuestion({ sentence: "_____ and _____", answer: "learn" }));
  assert(!isBlankQuestion({ sentence: "We _____", answer: " " }));
  const value = complete();
  value.fill_blanks.questions.push({ sentence: "Broken", answer: "" });
  value.matching[1].ending = value.matching[0].ending;
  assert(packageIssues(value, lesson).some(issue => issue.includes("gap")));
  assert(packageIssues(value, lesson).some(issue => issue.includes("unambiguous")));
});

test("word-order examples allow sentence punctuation but retain word order and multiplicity", () => {
  assert(isWordOrder({ words: ["worked", "She", "hard"], answer: "She worked hard." }));
  assert(isWordOrder({ words: ["hard.", "She", "worked"], answer: "She worked hard." }));
  assert(!isWordOrder({ words: ["worked", "She", "hard"], answer: "She worked very hard." }));
  assert(!isWordOrder({ words: ["had", "She", "had"], answer: "She had." }));
  assert.equal(normalizeAnswer("  SHE worked hard. ", true), normalizeAnswer("She worked hard", true));
  assert.notEqual(normalizeAnswer("She hard worked", true), normalizeAnswer("She worked hard", true));
  assert.equal(normalizeAnswer(" Progress "), "progress");
});

test("existing numeric correct answers are preserved and the proposed answer variant is supported", () => {
  assert.equal(correctQuizIndex({ options: ["A", "B"], correct: 1, answer: "A" }), 1);
  assert.equal(correctQuizIndex({ options: ["A", "B"], answer: "A" }), 0);
  assert.equal(correctQuizIndex({ options: ["First", "Second"], answer: "B" }), 1);
  assert.equal(correctQuizIndex({ options: ["First", "Second"] }), -1);
});
