// Shared, static product concept. Deliberately contains no application controls,
// user input, network access or AI behavior. Used by the homepage and pitch view.
class DidaktikaWorkspace extends HTMLElement {
  connectedCallback() {
    if (this.querySelector('.workspace-shell')) return;
    this.innerHTML = `
      <div class="workspace-shell">
        <div class="workspace-app-header"><span class="workspace-brand">Didaktika <span>Educator Workspace</span></span><span class="workspace-mode">Course design</span></div>
        <ul class="workspace-nav" aria-label="Illustrative application navigation">
          <li>Overview</li><li>Academy</li><li class="is-selected" aria-current="page">AI Mentor</li><li>My Courses</li><li>Certification</li>
        </ul>
        <div class="workspace-content">
          <p class="workspace-course-label">YOUR COURSE</p>
          <p class="workspace-course">Business English for Professionals</p>
          <div class="workspace-step-heading"><span>Step 02 of 07</span><strong>Learning Outcomes</strong></div>
          <ol class="workspace-progress" aria-label="Seven-step methodology: Needs Analysis completed; Goals and Learning Outcomes current; five steps ahead">
            <li class="is-complete" aria-label="1. Needs Analysis — completed"></li><li class="is-current" aria-label="2. Goals and Learning Outcomes — current"></li><li aria-label="3. Syllabus and Assessment"></li><li aria-label="4. Lesson Planning"></li><li aria-label="5. Tasks and Rubrics"></li><li aria-label="6. Feedback and Community"></li><li aria-label="7. Course Evaluation"></li>
          </ol>
          <div class="workspace-panels">
            <div class="workspace-outcome">
              <p class="workspace-panel-label">LEARNING OUTCOME · INITIAL DRAFT</p>
              <p class="workspace-outcome-text">Learners will understand how to participate in business meetings.</p>
              <div class="workspace-taxonomy"><span>Proposed Bloom's taxonomy level</span><strong>Understand</strong></div>
            </div>
            <div class="workspace-feedback">
              <p class="workspace-panel-label">DIDAKTIKA AI MENTOR</p>
              <p class="workspace-feedback-title">Make the learning visible.</p>
              <p>What specific action should your learners be able to demonstrate during a business meeting?</p>
              <p class="workspace-feedback-note">A question to guide your next revision.</p>
            </div>
          </div>
          <div class="workspace-review"><span>Pedagogical review</span><strong>Learning outcome needs refinement.</strong></div>
        </div>
        <p class="workspace-disclaimer">Concept preview — Platform in development</p>
      </div>`;
  }
}

customElements.define('didaktika-workspace', DidaktikaWorkspace);
