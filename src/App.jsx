import { useCallback, useEffect, useRef, useState } from "react";
import SourcePanel from "./components/SourcePanel";
import Controls from "./components/Controls";
import LessonEditor from "./components/LessonEditor";
import LessonSidebar from "./components/LessonSidebar";
import ActionBar from "./components/ActionBar";
import "./styles.css";
import logo from "./assets/logo.png";
import PublicationManager from "./components/PublicationManager";
import QuizPage from "./pages/QuizPage";
import { PreReadingEditor, ExerciseEditor } from "./components/LessonPackageEditor";
import { emptyLessonPackage, markFirstKeywords, readLessonPackage, readQuiz } from "./lib/lessonPackage";
import { ensureLessonIdentity, readLessonIdentity } from "./lib/lessonIdentity";

export default function App() {
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [lesson, setLesson] = useState("");
  const [level, setLevel] = useState("B1");
  const [savedLessons, setSavedLessons] = useState([]);
  const [lessonsLoading, setLessonsLoading] = useState(false);
  const [lessonsError, setLessonsError] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [activeLessonId, setActiveLessonId] = useState();
  const [quiz, setQuiz] = useState([]);
  const [title, setTitle] = useState("");
  const [lessonPackage, setLessonPackage] = useState(emptyLessonPackage);
  const [view, setView] = useState("studio");
  const [lessonError, setLessonError] = useState("");
  const selectionRequest = useRef(0);
  const lessonIdentity = useRef();

  const updateLesson = (content) => {
    if (content) lessonIdentity.current = ensureLessonIdentity(lessonIdentity.current);
    setLesson(content);
  };

  const newLesson = () => {
    selectionRequest.current += 1;
    lessonIdentity.current = undefined;
    setActiveLessonId(undefined);
    setSelectedLesson(null);
    setSelectedArticle(null);
    setLesson("");
    setTitle("");
    setQuiz([]);
    setLessonPackage(emptyLessonPackage());
    setLessonError("");
  };

  const selectLesson = async (savedLesson) => {
    const request = ++selectionRequest.current;
    setLessonError("");
    try {
      let record = savedLesson;
      if (typeof record.lesson !== "string") {
        const url = import.meta.env.VITE_GET_LESSON_BY_ID_URL;
        if (!url || !record.lesson_id) throw new Error("Missing lesson detail URL or ID");
        setLoading(true);
        const response = await fetch(`${url}?lesson_id=${encodeURIComponent(record.lesson_id)}`);
        if (!response.ok) throw new Error(`Lesson request failed (${response.status})`);
        record = { ...record, ...await response.json() };
      }
      if (request !== selectionRequest.current) return;
      // Detail responses may omit identity metadata already supplied by the sidebar.
      record = {
        ...record,
        lesson_id: savedLesson.lesson_id,
        created_at: savedLesson.created_at ?? record.created_at,
      };
      const loadedPackage = readLessonPackage(record);
      lessonIdentity.current = readLessonIdentity(record);
      setActiveLessonId(record.lesson_id);
      setSelectedLesson(record);
      setLessonPackage(loadedPackage);
      setLesson(markFirstKeywords(record.lesson || "", loadedPackage.prereading.keywords));
      setLevel(record.level || "B1");
      setTitle(record.title || "");
      setQuiz(readQuiz(record.quiz));
    } catch (error) {
      if (request === selectionRequest.current) {
        console.error("Error loading lesson content:", error);
        setLessonError("Could not load this lesson. Please select it again.");
      }
    } finally {
      if (request === selectionRequest.current) setLoading(false);
    }
  };

  const loadLessons = useCallback(async () => {
    const lessonsUrl =
      import.meta.env.VITE_GET_LESSONS_URL;

    if (!lessonsUrl) {
      setLessonsError("Missing VITE_GET_LESSONS_URL");
      return;
    }

    try {
      setLessonsLoading(true);
      setLessonsError("");

      const res = await fetch(lessonsUrl);

      if (!res.ok) {
        throw new Error(`Lessons request failed (${res.status})`);
      }

      const data = await res.json();
      const lessons = Array.isArray(data) ? data : data.lessons || [];

      setSavedLessons(lessons);
    } catch (err) {
      console.error("Error loading lessons:", err);
      setLessonsError("Could not load lessons");
    } finally {
      setLessonsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (window.location.pathname !== "/quiz") {
      void Promise.resolve().then(loadLessons);
    }
  }, [loadLessons]);

  function stripHtml(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return doc.body.textContent || "";
  }

  const isQuizPage = window.location.pathname === "/quiz";

    if (isQuizPage) {
      return <QuizPage />;
    }  

return (
  <div className="page">

    {/* 🔝 HEADER */}
    <header className="header">
        <div className="brand">
          <img src={logo} alt="Didaktika" />
        <div>
          <strong>Didaktika</strong>
          <span>Didaktika Lab</span>
        </div>
      </div>
      <span className="poc-badge">Proof of Concept</span>

    <nav className="top-nav" aria-label="Workspace">
      <button
        className={view === "studio" ? "active" : ""}
        aria-pressed={view === "studio"}
        onClick={() => setView("studio")}
      >
        Lesson Studio
      </button>

      <button
        className={view === "publication" ? "active" : ""}
        aria-pressed={view === "publication"}
        onClick={() => setView("publication")}
      >
        Publication Manager
      </button>
    </nav>
    </header>

    <section className="introduction" aria-labelledby="intro-title">
      <h1 id="intro-title">AI-assisted lesson creation with teacher control</h1>
      <p>
        Transform source content into CEFR-adapted lessons, review AI-generated
        materials and connect them with assessment activities.
      </p>
      <p className="model-description">
        The English lesson is the first demonstration of a reusable Didaktika
        model based on learning outcomes, structured activities, assessment and
        expert review. The same process can be adapted to other courses and
        subject areas.
      </p>
    </section>

    <ol className="process-stepper" aria-label="Lesson creation process">
      {["Source", "Learning settings", "AI generation", "Teacher review", "Publish and assess"].map((step, index) => (
        <li key={step}>
          <span className="step-number" aria-hidden="true">{index + 1}</span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
    {/* 🔽 MAIN APP */}
    {view === "studio" && (
      <div className="app">

        {/* LEFT */}
        <div className="left">
          <SourcePanel onSelect={setSelectedArticle} selectedArticle={selectedArticle} />
        </div>

        {/* CENTER */}
        <div className="center">

          <Controls
            level={level}
            setLevel={setLevel}
            article={selectedArticle}
            setLesson={updateLesson}
            setQuiz={setQuiz}
            setTitle={setTitle}
            setLoading={setLoading}
            loading={loading}
            onGenerated={(generatedPackage) => {
              selectionRequest.current += 1;
              setLessonError("");
              setLessonPackage(generatedPackage);
            }}
          />

          {lessonError && <p className="error-text" role="alert">{lessonError}</p>}

          {selectedArticle && (
            <div className="preview">
              <h4>{selectedArticle.title}</h4>
              <p>{stripHtml(selectedArticle.content).slice(0, 500)}...</p>
            </div>
          )}

          {lesson && (
            <section className="teacher-review" aria-labelledby="review-title">
              <h2 id="review-title">Teacher review</h2>
              <p>Review and edit the AI-generated lesson and assessment before publishing.</p>
              <ol className="review-status" aria-label="Review and approval stages">
                <li aria-current={selectedLesson?.status !== "published" ? "step" : undefined}>AI Draft</li>
                <li>Teacher Reviewed</li>
                <li aria-current={selectedLesson?.status === "published" ? "step" : undefined}>Approved</li>
              </ol>
              <p className="muted">
                {selectedLesson?.status === "published"
                  ? "Saved status: published."
                  : "AI draft. Teacher review is required before approval."}
              </p>
            </section>
          )}

          {lesson && <PreReadingEditor value={lessonPackage} onChange={setLessonPackage} lesson={lesson} level={level} />}

          <LessonEditor lesson={lesson} setLesson={updateLesson} keywords={lessonPackage.prereading.keywords} />

          {lesson && <ExerciseEditor type="fill_blanks" value={lessonPackage} onChange={setLessonPackage} />}

          {title && (
            <div className="preview">
              <h3>{title}</h3>
            </div>
          )}

          {quiz.length > 0 && (
            <div className="quiz-editor">
              <h3>Quiz Editor</h3>

              {quiz.map((q, questionIndex) => (
                <div
                  key={questionIndex}
                  className="quiz-editor-question"
                >
                  <label>
                    <strong>Question {questionIndex + 1}</strong>
                  </label>

                  <input
                    type="text"
                    aria-label={`Question ${questionIndex + 1}`}
                    value={q.question}
                    onChange={(e) => {
                      const updated = [...quiz];
                      updated[questionIndex].question = e.target.value;
                      setQuiz(updated);
                    }}
                  />

                  {q.options?.map((option, optionIndex) => (
                    <input
                      key={optionIndex}
                      type="text"
                      aria-label={`Question ${questionIndex + 1}, option ${optionIndex + 1}`}
                      value={option}
                      onChange={(e) => {
                        const updated = [...quiz];
                        updated[questionIndex].options[optionIndex] =
                          e.target.value;
                        setQuiz(updated);
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}

          {lesson && <ExerciseEditor type="word_order" value={lessonPackage} onChange={setLessonPackage} />}
          {lesson && <ExerciseEditor type="matching" value={lessonPackage} onChange={setLessonPackage} />}

          <ActionBar
            lesson={markFirstKeywords(lesson, lessonPackage.prereading.keywords)}
            lessonPackage={lessonPackage}
            level={level}
            title={title}
            quiz={quiz}
            activeLessonId={activeLessonId}
            getLessonIdentity={() => lessonIdentity.current}
            onNewLesson={newLesson}
            loading={loading}
            onSaved={async (savedLesson) => {
              if (lessonIdentity.current?.lesson_id === savedLesson.lesson_id) {
                setActiveLessonId(savedLesson.lesson_id);
                setSelectedLesson(savedLesson);
              }
              await loadLessons();
            }}
            onPublished={async (publishedLessonId) => {
              setSelectedLesson((previous) => (
                previous?.lesson_id === publishedLessonId
                  ? { ...previous, status: "published" }
                  : previous
              ));
              setSavedLessons((previous) => previous.map((savedLesson) => (
                savedLesson.lesson_id === publishedLessonId
                  ? { ...savedLesson, status: "published" }
                  : savedLesson
              )));
              await loadLessons();
            }}
          />
          
        </div>

        {/* RIGHT */}
        <div className="right">
          <LessonSidebar
            lessons={savedLessons}
            loading={lessonsLoading}
            error={lessonsError}
            onRefresh={loadLessons}
            onSelectLesson={selectLesson}
          />
        </div>

      </div>
    )}
    {view === "publication" && <PublicationManager
  lessons={savedLessons}
/>}

  </div>
  );
}
