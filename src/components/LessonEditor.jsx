import { useState } from "react";
import LessonText from "./LessonText";
import { markFirstKeywords } from "../lib/lessonPackage";

export default function LessonEditor({ lesson, setLesson, keywords = [] }) {
  const [preview, setPreview] = useState(false);
  return (
    <section className="lesson-edit-section">
      <h2>Lesson</h2>
      {keywords.length > 0 && <div className="lesson-view-buttons">
        <button className="ghost-button" aria-pressed={!preview} onClick={() => setPreview(false)}>Edit lesson</button>
        <button className="ghost-button" aria-pressed={preview} onClick={() => setPreview(true)}>Preview lesson</button>
      </div>}
      {preview && keywords.length > 0 ? <div className="editor-preview"><LessonText text={markFirstKeywords(lesson, keywords)} /></div> : (
        <textarea
          className="editor"
          aria-label="Lesson editor"
          value={lesson}
          onChange={(e) => setLesson(e.target.value)}
          placeholder="Lesson will appear here..."
        />
      )}
    </section>
  );
}
