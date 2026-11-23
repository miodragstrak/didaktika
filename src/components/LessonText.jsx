export default function LessonText({ text }) {
  return (
    <div className="lesson-text">
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
        part.startsWith("**") && part.endsWith("**")
          ? <strong key={index}>{part.slice(2, -2)}</strong>
          : part
      ))}
    </div>
  );
}
