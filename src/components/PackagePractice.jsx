import { useState } from "react";
import { isBlankQuestion, isWordOrder, normalizeAnswer } from "../lib/lessonPackage";

const headings = { fill_blanks: "Fill in the blanks", word_order: "Word order", matching: "Match beginnings and endings" };

export default function PackagePractice({ type, items, wordBank = [] }) {
  const [answers, setAnswers] = useState({});
  const [score, setScore] = useState(null);
  const valid = items.filter(item => type === "fill_blanks" ? isBlankQuestion(item) : type === "word_order" ? isWordOrder(item) : item.beginning.trim() && item.ending.trim());
  if (!items.length) return null;
  const update = (index, value) => {
    setAnswers(previous => ({ ...previous, [index]: typeof value === "function" ? value(previous[index]) : value }));
    setScore(null);
  };
  const check = () => setScore(valid.reduce((total, item, index) => {
    if (type === "matching") return total + (answers[index] === index ? 1 : 0);
    const response = type === "word_order" ? (answers[index] || []).map(i => item.words[i]).join(" ").replace(/\s+([.,!?;:])/g, "$1") : answers[index];
    return total + (normalizeAnswer(response, type === "word_order") === normalizeAnswer(item.answer, type === "word_order") ? 1 : 0);
  }, 0));
  return (
    <section className="package-section practice-section" aria-label={headings[type]}>
      <h2>{headings[type]}</h2>
      {type === "fill_blanks" && wordBank.length > 0 && <p className="word-bank"><strong>Word bank:</strong> {wordBank.filter(word => word.trim()).join(" · ")}</p>}
      {valid.length === 0 && <p className="muted">This activity is not ready yet.</p>}
      {valid.map((item, index) => (
        <div className="practice-question" key={index}>
          {type === "fill_blanks" && <label htmlFor={`blank-${index}`}>
            <span>{index + 1}. {item.sentence.split(/_{3,}/)[0]}</span>
            <input id={`blank-${index}`} aria-label={`Fill in the blanks answer ${index + 1}`} autoComplete="off" value={answers[index] || ""} onChange={event => update(index, event.target.value)} />
            <span>{item.sentence.split(/_{3,}/)[1]}</span>
          </label>}
          {type === "word_order" && <>
            <p>Sentence {index + 1} · Select the words in order. Select a chosen word to remove it.</p>
            <div className="word-tokens" aria-label={`Available words ${index + 1}`}>
              {item.words.map((word, i) => <button key={i} className="ghost-button" disabled={(answers[index] || []).includes(i)} onClick={() => update(index, selected => (selected || []).includes(i) ? selected : [...(selected || []), i])}>{word}</button>)}
            </div>
            <div className="word-answer" aria-label={`Your sentence ${index + 1}`}>
              {(answers[index] || []).map((i, position) => <button className="ghost-button" key={i} aria-label={`Remove ${item.words[i]}, position ${position + 1}`} onClick={() => update(index, selected => (selected || []).filter(token => token !== i))}>{item.words[i]}</button>)}
              {!(answers[index] || []).length && <span className="muted">Your sentence will appear here.</span>}
            </div>
            <button className="ghost-button" onClick={() => update(index, [])}>Reset sentence {index + 1}</button>
          </>}
          {type === "matching" && <label className="matching-pair" htmlFor={`matching-${index}`}>
            <span>{index + 1}. {item.beginning}</span>
            <select id={`matching-${index}`} aria-label={`Ending for beginning ${index + 1}`} value={answers[index] ?? ""} onChange={event => update(index, event.target.value === "" ? undefined : Number(event.target.value))}>
              <option value="">Choose an ending</option>
              {valid.map((_, i) => (i + 1) % valid.length).map(i => <option key={i} value={i} disabled={Object.entries(answers).some(([row, answer]) => Number(row) !== index && answer === i)}>{valid[i].ending}</option>)}
            </select>
          </label>}
        </div>
      ))}
      {valid.length > 0 && <button onClick={check}>Check {headings[type].toLowerCase()}</button>}
      {score !== null && valid.length > 0 && <p className="activity-result" role="status">Score: {score}/{valid.length} ({Math.round(score / valid.length * 100)}%). {score === valid.length ? "Great work." : "Review your answers and try again."}</p>}
    </section>
  );
}
