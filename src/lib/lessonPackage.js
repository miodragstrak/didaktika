const text = value => typeof value === "string" ? value : "";
const object = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const array = value => Array.isArray(value) ? value : [];
const parse = value => {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { return undefined; }
};
const words = value => array(value).filter(item => typeof item === "string");

export function emptyLessonPackage() {
  return { prereading: { keywords: [], email_subject: "", email_body: "" }, fill_blanks: { word_bank: [], questions: [] }, word_order: [], matching: [] };
}

export function readLessonPackage(record = {}) {
  const prereading = object(parse(record.prereading));
  const blanks = object(parse(record.fill_blanks));
  return {
    prereading: {
      keywords: array(prereading.keywords).map(item => {
        const keyword = object(item);
        return { word: text(keyword.word), definition: text(keyword.definition), example: text(keyword.example) };
      }),
      email_subject: text(prereading.email_subject),
      email_body: text(prereading.email_body),
    },
    fill_blanks: {
      word_bank: words(blanks.word_bank),
      questions: array(blanks.questions).map(item => ({ sentence: text(item?.sentence), answer: text(item?.answer) })),
    },
    word_order: array(parse(record.word_order)).map(item => ({ words: words(item?.words), answer: text(item?.answer) })),
    matching: array(parse(record.matching)).map(item => ({ beginning: text(item?.beginning), ending: text(item?.ending) })),
  };
}

export function readQuiz(value) {
  return array(parse(value)).filter(item => item && typeof item.question === "string" && Array.isArray(item.options) && item.options.every(option => typeof option === "string"));
}

export function hasLessonPackage(value) {
  return Boolean(value.prereading.keywords.length || value.prereading.email_subject || value.prereading.email_body || value.fill_blanks.questions.length || value.fill_blanks.word_bank.length || value.word_order.length || value.matching.length);
}

export function packagePayload(value, serialized = false) {
  if (!hasLessonPackage(value)) return {};
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serialized ? JSON.stringify(item) : item]));
}

export function normalizeAnswer(value, sentence = false) {
  const result = text(value).normalize("NFKC").trim().replace(/\s+/g, " ").replace(/[’‘]/g, "'").toLocaleLowerCase("en");
  return sentence ? result.replace(/[.,!?;:]/gu, "").replace(/\s+/g, " ").trim() : result;
}

function keywordPattern(keywords) {
  const terms = [...new Set(keywords.map(item => text(item.word).trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!terms.length) return null;
  const escaped = terms.map(term => term.split(/\s+/).map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"));
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${escaped.join("|")})(?![\\p{L}\\p{N}_])`, "giu");
}

export function markFirstKeywords(lesson, keywords) {
  const pattern = keywordPattern(keywords);
  if (!pattern) return text(lesson);
  const targets = new Set(keywords.map(item => normalizeAnswer(item.word)));
  // Normalize AI output that marked every occurrence; preserve other teacher emphasis.
  const source = text(lesson).replace(/\*\*([^*]+)\*\*/g, (marked, inner) => targets.has(normalizeAnswer(inner)) ? inner : marked);
  const boldRanges = [...source.matchAll(/\*\*([^*]+)\*\*/g)].map(match => [match.index, match.index + match[0].length]);
  const seen = new Set();
  return source.replace(pattern, (word, offset) => {
    const key = normalizeAnswer(word);
    if (seen.has(key)) return word;
    seen.add(key);
    return boldRanges.some(([start, end]) => offset >= start && offset < end) ? word : `**${word}**`;
  });
}

export function isBlankQuestion(item) {
  return Boolean(item.sentence.trim() && item.answer.trim() && (item.sentence.match(/_{3,}/g) || []).length === 1);
}

export function isWordOrder(item) {
  if (item.words.length < 2 || !item.answer.trim() || item.words.some(word => !word.trim())) return false;
  const tokens = value => normalizeAnswer(value, true).split(/\s+/).sort().join(" ");
  return tokens(item.words.join(" ")) === tokens(item.answer);
}

export function packageIssues(value, lesson) {
  if (!hasLessonPackage(value)) return [];
  const issues = [];
  const keywords = value.prereading.keywords;
  const unique = new Set(keywords.map(item => normalizeAnswer(item.word)).filter(Boolean));
  if (keywords.length !== 8 || unique.size !== 8) issues.push("Pre-reading needs exactly 8 different, non-empty keywords.");
  const missing = keywords.filter(item => item.word.trim() && !keywordPattern([item]).test(lesson));
  if (missing.length) issues.push(`Keywords missing from the lesson: ${missing.map(item => item.word).join(", ")}.`);
  if (value.fill_blanks.questions.some(item => !isBlankQuestion(item))) issues.push("Each fill-in-the-blanks question needs one _____ gap and a non-empty answer.");
  if (value.word_order.some(item => !isWordOrder(item))) issues.push("Each word-order item needs at least two words and an answer using those words.");
  if (value.matching.some(item => !item.beginning.trim() || !item.ending.trim())) issues.push("Each matching pair needs a beginning and an ending.");
  const endings = value.matching.map(item => normalizeAnswer(item.ending));
  if (new Set(endings).size !== endings.length) issues.push("Use different endings so matching answers are unambiguous.");
  return issues;
}

export function correctQuizIndex(question) {
  if (Number.isInteger(question.correct)) return question.correct;
  // Accept the proposed answer field without rewriting the existing quiz payload.
  if (typeof question.answer === "string") {
    const exact = question.options.indexOf(question.answer);
    if (exact >= 0) return exact;
    if (/^[A-Z]$/i.test(question.answer)) return question.answer.toUpperCase().charCodeAt(0) - 65;
  }
  return -1;
}
