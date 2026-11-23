import { emptyLessonPackage, hasLessonPackage, packageIssues } from "../lib/lessonPackage";

export function PreReadingEditor({ value, onChange, lesson, level }) {
  if (!hasLessonPackage(value)) {
    return (
      <section className="package-section">
        <h2>Lesson Package</h2>
        <p className="muted">Add pre-reading vocabulary and practice activities, or keep this lesson with its existing quiz.</p>
        <button onClick={() => onChange({ ...emptyLessonPackage(), prereading: { ...value.prereading, keywords: Array.from({ length: 8 }, () => ({ word: "", definition: "", example: "" })) } })}>Add Lesson Package</button>
      </section>
    );
  }
  const prereading = value.prereading;
  const update = patch => onChange({ ...value, prereading: { ...prereading, ...patch } });
  const issues = packageIssues(value, lesson);
  return (
    <section className="package-section">
      <h2>Pre-reading</h2>
      <p className="muted">8 target keywords · {level}. Review level suitability, definitions and examples. Their first occurrence is bold in the lesson preview.</p>
      {prereading.keywords.map((keyword, index) => (
        <fieldset className="activity-editor-row" key={index}>
          <legend>Keyword {index + 1}</legend>
          {["word", "definition", "example"].map(field => (
            <label key={field}>{field === "word" ? "Word or phrase" : field === "definition" ? "Definition" : "Example"}
              <input aria-label={`Keyword ${index + 1} ${field}`} value={keyword[field]} onChange={event => update({ keywords: prereading.keywords.map((item, i) => i === index ? { ...item, [field]: event.target.value } : item) })} />
            </label>
          ))}
          <button className="ghost-button" onClick={() => update({ keywords: prereading.keywords.filter((_, i) => i !== index) })}>Remove keyword {index + 1}</button>
        </fieldset>
      ))}
      <button className="ghost-button" disabled={prereading.keywords.length >= 8} onClick={() => update({ keywords: [...prereading.keywords, { word: "", definition: "", example: "" }] })}>Add keyword</button>
      <label>Pre-reading email subject<input value={prereading.email_subject} onChange={event => update({ email_subject: event.target.value })} /></label>
      <label>Pre-reading email body<textarea className="compact-editor" value={prereading.email_body} onChange={event => update({ email_body: event.target.value })} /></label>
      {issues.length > 0 && <div className="package-validation" role="status"><p>Draft needs review before publishing:</p><ul>{issues.map(issue => <li key={issue}>{issue}</li>)}</ul></div>}
    </section>
  );
}

const settings = {
  fill_blanks: { title: "Fill in the blanks", fields: ["sentence", "answer"], empty: () => ({ sentence: "", answer: "" }) },
  word_order: { title: "Word order", fields: ["words", "answer"], empty: () => ({ words: [], answer: "" }) },
  matching: { title: "Match beginnings and endings", fields: ["beginning", "ending"], empty: () => ({ beginning: "", ending: "" }) },
};

export function ExerciseEditor({ type, value, onChange }) {
  if (!hasLessonPackage(value)) return null;
  const setting = settings[type];
  const items = type === "fill_blanks" ? value.fill_blanks.questions : value[type];
  const update = next => onChange(type === "fill_blanks" ? { ...value, fill_blanks: { ...value.fill_blanks, questions: next } } : { ...value, [type]: next });
  return (
    <section className="package-section">
      <h2>{setting.title}</h2>
      {type === "fill_blanks" && <>
        <p className="muted">Use one _____ gap per sentence, primarily with the eight pre-reading words.</p>
        <label>Word bank (comma-separated)<input value={value.fill_blanks.word_bank.join(", ")} placeholder="Defaults to the pre-reading keywords" onChange={event => onChange({ ...value, fill_blanks: { ...value.fill_blanks, word_bank: event.target.value.trim() ? event.target.value.split(",").map(word => word.trim()) : [] } })} /></label>
      </>}
      {items.map((item, index) => (
        <fieldset className="activity-editor-row" key={index}>
          <legend>{setting.title} {index + 1}</legend>
          {setting.fields.map(field => (
            <label key={field}>{field === "words" ? "Scrambled words (separate with |)" : field === "sentence" ? "Sentence with _____" : field.charAt(0).toUpperCase() + field.slice(1)}
              <input aria-label={`${setting.title} ${index + 1} ${field}`} value={field === "words" ? item.words.join(" | ") : item[field]} onChange={event => update(items.map((current, i) => i === index ? { ...current, [field]: field === "words" ? event.target.value.split("|").map(word => word.trim()) : event.target.value } : current))} />
            </label>
          ))}
          <button className="ghost-button" onClick={() => update(items.filter((_, i) => i !== index))}>Remove {setting.title.toLowerCase()} {index + 1}</button>
        </fieldset>
      ))}
      <button className="ghost-button" onClick={() => update([...items, setting.empty()])}>Add {setting.title.toLowerCase()} item</button>
    </section>
  );
}
