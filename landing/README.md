# Didaktika public website — DID-LP-002B / DID-LP-002C / DID-LP-002D

Standalone HTML/CSS/JavaScript, with no runtime dependencies or build step. The educator-first homepage is at `/`; the preserved English learning experience is at `/english/`. Didaktika Lab remains the independent React/Vite application in the repository root.

The implementation is based on `main` at `a390245` and developed on `feat/educator-landing-v2`. DID-LP-002F1 prepares the release candidate commit and feature-branch push for the existing Vercel Preview integration. The production branch and deployment settings remain unchanged.

## Pages and initialization

| Path | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Educator homepage, mentoring scenario, authentic founder profiles and Lab capture, canonical journey/methodology, and pilot announcement with an inert form template. |
| `workspace.js`, `workspace.css` | Shared static `<didaktika-workspace>` HTML/CSS concept, used by the homepage and presentation view. No controls, AI, inputs or network requests. |
| `workspace.html` | Standalone workspace composition for a 1920×1080 pitch-deck capture; explicitly labeled as a concept in development. |
| `config.js` | Educator-only public configuration: `DIDAKTIKA_EDUCATOR_CONFIG`. |
| `english/index.html`, `english/styles.css` | Preserved English page and design, with repaired asset paths and audience/mobile navigation. |
| `english/app.js`, `english/config.js` | Original English behavior and configuration, retained unchanged from the baseline. |
| `navigation.js` | Shared accessible navigation only; no registration logic. |
| `assets/` | Original Didaktika wordmark, preserved A2/B1 course artwork, authentic founder photographs and genuine Lab screenshot. |
| `tests/` | Dependency-free contract checks and a browser regression runner. |

Each page loads only its own app and configuration. `navigation.js` supports both pages, compact-menu keyboard dismissal, and viewport changes; links remain available if JavaScript is disabled. English `config.js` continues to load before English `app.js`.

Existing root English anchors `#how`, `#lessons`, `#waitlist`, `#faq`, `#activity`, and `#waitlist-form` forward to `/english/` with the complete original query string and fragment. This applies on load and hash changes. The educator page uses distinct anchors such as `#educator-pilot` and `#educator-faq`. Plain historical `/` links without an English-specific anchor cannot identify their former audience; campaign links should be updated to `/english/`.

Both pages have distinct English-language titles and description/social metadata. Absolute canonical/social URLs await confirmation of the public domain; no production domain or Lab URL is invented.

## Product status and content boundaries

The educator platform, training/certification pathway, AI Mentor and pilot are in preparation. The homepage does not implement a chatbot, LLM integration, certification system, course publication backend, payments or account creation.

The four-stage educator journey is **Learn, Create, Certify, Teach**. The separate course methodology retains these exact steps and order: **Needs Analysis; Goals & Learning Outcomes; Syllabus & Assessment; Lesson Planning; Tasks & Rubrics; Feedback & Community; Course Evaluation**.

Didaktika certification will be required to teach on the future platform; it is not currently available and no external accreditation is claimed. Founder biographies use only the supplied approved facts. English education and the existing Lab lesson-creation prototype are distinguished from the planned Mentor and the full methodology.

## Educator pilot: deliberately disabled

`DIDAKTIKA_EDUCATOR_CONFIG` contains:

- `registrationEnabled: false`
- `waitlistWebhookUrl: ''`
- `privacyVersion: 'educator-pilot-v1'` (reserved for the future integration)

The prepared form includes full name, email, professional role, area of expertise, online teaching experience, optional goals and explicit consent. There is no CEFR requirement.

The full form is retained inside `#educator-registration-template`. Template contents are inert: no active form or personal-data fields are presented, including without JavaScript. Visitors see the compact “Become a Didaktika pioneer” announcement and “Pilot program coming soon” status. Both primary CTAs say “Explore the educator pilot” and navigate to `#educator-pilot`.

The educator app also guards against accidental form insertion: any active educator form is hidden, reset and disabled on initialization/pageshow; a capturing submit handler prevents forced submission and clears/hides the form. It never constructs a registration payload, performs a network request or stores applicant data.

**Changing the configuration flag or URL alone does not enable this form.** A separate ticket must implement and qualify the dedicated educator n8n integration, consent contract, validation, storage and response handling. There is no fallback to the English endpoint. Do not enter real applicant data during testing.

## Visual concepts and final assets

The shared workspace is authored HTML/CSS rendered by a dependency-free custom element. Its navigation is a static list, not clickable tabs; no part of the concept is in the keyboard tab order. It shows the course, current methodology step, seven-step progress, initial learning outcome, the “Proposed Bloom's taxonomy level” classification, illustrative Mentor feedback and pedagogical review. The “Concept preview — Platform in development” label remains visible at every size. Container queries stack panels and simplify the illustrative navigation on narrow screens while retaining type at 14px or larger. Without JavaScript, a truthful concept description replaces the illustration.

`workspace.html` uses the same component and includes larger typography at presentation widths. Capture its viewport at **1920×1080** for a 16:9 slide. It is a visual foundation for future work, not an AI Mentor demonstrator. The separate homepage scenario is labeled “Illustrative mentoring scenario — not a live AI response.” No quality scores or operational Mentor/certification claims are introduced.

The authentic assets added for DID-LP-002D are integrated directly; the supplied originals are preserved byte for byte. Inspection used the file signatures, image-header verification and a complete image decode:

| Asset | Actual format | Dimensions | Original size | Rendering |
| --- | --- | --- | --- | --- |
| `assets/milena-tanasijevic.jpg` | Progressive JPEG, RGB | 900×750 | 91,379 bytes (89.2 KiB) | Milena’s CEO profile; 160×200 CSS frame. |
| `assets/miodrag-strak.jpg` | Progressive JPEG, RGB | 200×200 | 5,978 bytes (5.8 KiB) | Miodrag’s CTO profile; matching 160×200 CSS frame. |
| `assets/didaktika-lab-screenshot.png` | PNG, RGBA | 1639×958 | 210,217 bytes (205.3 KiB) | Full-width, uncropped Lab evidence with intrinsic aspect ratio. |

All three files pass integrity/full-decode checks. Their combined payload is **307,574 bytes (300.4 KiB)**, so no optimized derivatives are necessary. All have explicit intrinsic width/height, lazy loading and asynchronous decoding. Founder photographs use `object-fit: cover` in matching 4:5 frames with natural cropping; at 160×200 the small Miodrag source is not enlarged. Cards place photos beside biographies on wider screens and above them below 540px. A higher-resolution Miodrag original would be needed for substantially larger portraits, but is not required by this compact presentation.

The Lab screenshot was visually inspected at its native size: no visible email addresses, credentials, API keys or private user details were found. Public news headlines and saved lesson titles/statuses are visible. Its embedded metadata contains only creation time and software fields. The supplied capture shows an empty lesson editor, not generated lesson content or exercises; its caption explicitly says no lesson is loaded. A later capture with a generated lesson would demonstrate those capabilities more directly, but this genuine image is suitable for the current showcase.

The screenshot spans the existing section to keep interface details legible on desktop, preserves all supplied pixels and the original aspect ratio, and links to the original image in a protected new tab for mobile inspection/zoom. The “Existing functional prototype — Didaktika Lab” label, description of implemented capabilities, distinction from the planned Mentor/full methodology and `/english/` link remain intact. The A2/B1 files and English page are unchanged. No public Lab application URL is configured or invented.

## Preserved English integration

Both CEFR assessment links retain their original Google Forms URL, `target="_blank"` and `rel="noopener noreferrer"`. Assessment results are not automatically returned to the page. The lesson sample, tabs, keyboard controls, practice feedback, privacy dialog and FAQ remain available.

English registration stays enabled with the original production webhook and `privacyVersion: 'pilot-v1'`. Its JSON POST contract remains:

- `full_name`, `email`: trimmed input.
- `role`: `teacher`, `learner` or `other`.
- `cefr_level`: A2–C2, `unknown` or `below_a2`.
- `level_source`: `self_reported`, `external_test` or `unknown`; unknown/below-A2 levels normalize to `unknown`.
- `consent`, original `consent_text`, and `consent_version`.
- ISO `submitted_at`, UUID `submission_id`, `source: 'didaktika-landing'`.
- `utm`: `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, with empty strings for missing parameters.

Required fields, email validation, whitespace-name rejection, required checkbox consent, honeypot, one-pending-request guard, 15-second timeout and strict success handling are preserved. Success requires HTTP success **and** parsed JSON `success === true`. Invalid/empty JSON, false/missing/non-boolean success, HTTP/network/CORS failure or timeout retains the form and enables retry. An unchanged retry retains its submission ID; an input edit starts a new attempt. No confirmation email is promised.

No production registration is used for local verification. Acceptance of an HTTP/JSON response alone does not prove durable storage. Live n8n storage, deduplication, email behavior, Google Forms availability/content and production-origin CORS remain external integration checks.

## Local preview

From the repository root:

```sh
node landing/tests/preview-server.mjs
```

Open `http://127.0.0.1:8087/`, `/english` or `/english/`. The test fixture serves both English routes directly with HTTP 200 and no redirect, reproducing Vercel's observed behavior. English resources use explicit `/english/` and shared root paths. A Python server that redirects directory URLs is insufficient for this routing regression.

## Local checks

```sh
node --check landing/app.js
node --check landing/config.js
node --check landing/navigation.js
node --check landing/workspace.js
node --check landing/english/app.js
node --check landing/english/config.js
node landing/tests/contracts.test.js
node src/lib/lessonIdentity.test.js
node src/lib/lessonPackage.test.js
npm run lint
npm run build
git diff --check
```

The Lab build is a regression check only and produces its usual ignored `dist/`; it is not needed to serve the landing site.

For browser checks, start the static server above and a temporary Chrome instance:

```sh
google-chrome --headless=new --disable-gpu --disable-dev-shm-usage --remote-debugging-port=9226 --user-data-dir=/tmp/didaktika-educator-v2-final-assets-chrome about:blank
node landing/tests/browser-check.mjs
```

Use `--no-sandbox` only if required by the isolated test environment. The runner uses Node's built-in WebSocket, replaces browser `fetch` before page scripts run, and blocks all browser requests except same-origin GETs before transmission. Mocked form data is fictional. It verifies both pages at 320, 390, 720, 1000 and 1440px, navigation/keyboard interaction, English lesson and privacy interactions, both registration boundaries, the preserved English payload, strict error handling and campaign redirects. It fails if any external request or browser console error occurs. Both English routes and five query/fragment variants must load the actual English CSS, configuration and application responses; their browser response bodies are compared byte for byte with release files. Every variant also exercises lessons, assessment attributes, required consent, an intercepted waitlist payload with UTMs, fragment navigation and all five responsive widths. `browser-results.json` records resolved resource URLs and response hashes outside the repository.

The browser runner defaults to `http://127.0.0.1:8087` and Chrome debugging at `http://127.0.0.1:9226`. Optional test-only environment variables are `DIDAKTIKA_PREVIEW_URL`, `DIDAKTIKA_CHROME_URL` and `DIDAKTIKA_SCREENSHOT_DIR`. These are not production runtime settings.

Screenshots default to `/tmp/didaktika-educator-v2-final-assets/`, outside the repository:

- `educator-desktop-full.png`, `educator-mobile-full.png`: full homepage at 1440px / 390px.
- `hero-desktop.png`, `mentor-scenario-desktop.png`: workspace hero and mentoring section.
- `workspace-1920x1080.png`: standalone 16:9 concept for the pitch deck.
- `prototype-desktop.png`, `prototype-mobile.png`: genuine Lab showcase at 1440px / 390px.
- `founders-desktop.png`, `founders-mobile.png`: authentic founder profiles at 1440px / 390px.
- `pilot-desktop.png`: retained pilot announcement.
- Additional viewport and preserved English captures aid regression review.

The runner verifies the absence of active personal-data fields with and without JavaScript, guards a deliberately inserted template clone with fictional input, checks truthful pilot CTAs and absence of requests/storage, and confirms the workspace contains no application controls. It checks both the inline and standalone workspace at all five widths, readable workspace type, consistent proposed Bloom’s level wording, the 16:9 composition and no horizontal overflow. Asset checks verify correct founder mapping, natural dimensions, equal 4:5 frames without enlargement, an uncropped screenshot with a protected full-resolution link and a combined new-image payload below 320 KiB. Stop the owned Chrome/server processes after qualification.

## Static Vercel compatibility

`landing/vercel.json` is unchanged: framework `Other` (`null`), empty install/build commands, output `.`. The existing landing project should use Root Directory `landing`; no external files or Vite environment variables are needed. Do not copy the repository-root Lab SPA rewrite or Vite build command into this project.

Production deployment settings were not changed. A future release review must check `/`, `/english/`, directory slash handling, all assets, cache behavior, public-domain metadata and the independent Lab project. No educator backend is part of this deployment ticket.
