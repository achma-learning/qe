# qe — MCQ Question Bank — AI Context File
_Last synced: 2026-12-11 @ a651f98_

## 1. What This Is (Plain English)
- **In one sentence:** a website (and Android app) that drills you on ~16,000 real past medical-school exam multiple-choice questions (S5–S10, 324 papers), fully offline, driven from the keyboard.
- **Why it exists:** the owner is a med student at FMPM (Marrakech) with years of past exam papers saved as plain `.txt` dumps. This turns them into a fast trainer: answer, get corrected, see which topics and lessons you're weak on, sit a paper graded like the real one — no login, no app store.
- **Who uses it:** the owner, probably classmates. Personal study tool; all question data lives in the repo. Content is French.
- **Vibe:** polished personal tool. Heavily iterated (command palette, analytics, exam mode with the real /20 grade and FMPM validation rules, lesson filter, planner, Condensé high-yield sets) but deliberately framework-free and offline-first.

## 2. How To Run It
- **Setup once:** nothing. No install, no env file. Node is only needed to rebuild data.
- **Run dev:**
  ```sh
  python3 -m http.server 8000   # then open http://localhost:8000/
  ```
  Or just double-click `index.html` — it works from `file://`.
- **After editing a question `.txt`:** the site reads the *baked* files, so rebuild:
  ```sh
  node tools/check-data.js      # catches silent typos that drop a question
  node tools/build-data.js      # .txt → data/<slug>.data.js + _counts.js + _topics.js
  node tools/build-lessons.js   # question topics → curriculum lessons (data/_lessons.js)
  node tools/build-condensed.js # Condensé sets (fails loudly if a reviewed question was renamed)
  ```
  Commit the regenerated `data/*` files. Full guide: `how-to-add-new-exam.md`.
- **Deploy:** push to `main`. `.github/workflows/deploy.yml` validates, bakes (data, lessons, condensed — the condensed step only warns on failure), deploys to GitHub Pages (`https://achma-learning.github.io/qe/`) and best-effort commits the baked files back.
- **Android APK:** copy steps + `./gradlew assembleDebug` in `android/README.md` (needs JDK 17 + Android SDK 34; Maven Central sometimes answers 429 — retry, cached artifacts aren't refetched). Publish with `.github/workflows/release-apk.yml` (Actions → "Release Android APK" → Run workflow with a tag like `android-v1.6.0`; this session's git proxy can't push tags, so the owner runs it). Full routine: `RELEASE.md`.
- **How app users update:** from 1.6, **🔄 Rechercher une mise à jour** (dashboard, Settings, command palette) asks GitHub which release is newest and says "à jour", "vX disponible" (date, notes, download button) or "impossible de vérifier". It also checks once a day by itself (switch in the panel). The download opens the APK in the phone's browser; opening the file updates in place and keeps progress. 1.5 and older only have the blind **⬇ Mettre à jour l'app** button.
- **Required env vars:** none. The only network call is the Android update check.

## 3. Tech Stack
- **Language + runtime:** vanilla browser JavaScript, HTML, CSS. Node scripts for builds — no `package.json`/lockfile; CI pins Node 20. Android wrapper: Java 17, Gradle 8.14.3 wrapper, AGP 8.5.2, minSdk 23 / target 34, `androidx.appcompat:appcompat:1.7.0` only. `tools/annales-pdf/` is Python 3 + PyMuPDF (offline doc tooling, not part of the site).
- **Framework / libraries:** **none on purpose.** No framework, bundler, CDN or npm.
- **What kind of project:** static multi-page web app + installable offline PWA (`sw.js`, `manifest.webmanifest`) + Node CLI tools + a thin Android WebView app.
- **External services:** GitHub Pages hosts; the Android app reads `api.github.com/repos/achma-learning/qe/releases/latest` for the update check. Questions originally from e-qe.online (only linked out via optional `(Correction officielle) : https://…` lines).

## 4. Code Map (The Important Files Only)
- `index.html` — **open first.** Dashboard: loads `modules.js`, `_counts.js`, `_topics.js`, `_condensed.js`, `app.js`, calls `QE.bootDashboard()`.
- `assets/app.js` — **the monolith (~6,250 lines, one IIFE).** Everything: parser, dashboard, viewer, keyboard layer, command palette, analytics, exam grading + validation verdict, focus mode, pomodoro, lesson filter, Condensé trainer, update panel, every page's `boot*()`. Banners `// ===== … =====` split it; exports at `window.QE` (`app.js:6193`).
- `assets/style.css` — all styling: dark/light themes, focus mode, touch layout, responsive breakpoints (1100 / 900 / 600 / 380 px).
- `assets/modules.js` — hand-kept **manifest** `window.QE_MODULES = [{ sem, slug, name, file, cur, exam }]` + `QE_SEMESTERS`. `cur` = module name in the curriculum (lesson filter); `exam.subs` = the module's elements and thresholds for the FMPM validation verdict (S9 filled in; others one element on the barème).
- `modules/<slug>.html` — one viewer page per module (22, near-identical): `data-module="<slug>"`, loads its `.data.js` + `_lessons.js`, calls `QE.bootViewer()`.
- `data/<sem>/<Module>.txt` — **the only hand-edited question data** (S5–S10). Answer lines may list several accepted keys (`= B,C,D,E | B,C,D`, main first); `(Annulée)` marks an annulled question, still scored normally, shown with a "⊘ Question annulée" banner. `(Rectifiée — grille : A,B,C,D)` marks a key the faculty rectified: the key written is the rectified one (it is what's scored); the original grid key shows in a "↻ Correction rectifiée" banner only once the answer is revealed. `(Rectifiée)` alone when the scan's grid already matches the rectification (first use: S9 Gynéco Février 2025, 13 questions).
- `data/<slug>.data.js`, `data/_counts.js`, `data/_topics.js`, `data/_lessons.js`, `data/<slug>.condensed.js`, `data/_condensed.js` — generated. **Never edit.**
- `data/liste cours/` — curriculum S1–S10 outlines, `lesson-aliases.json` (hand fixes topic → lesson), `classification/<slug>.json` (per-question cours, read question by question), `_curriculum.js` (generated).
- `tools/build-data.js` / `check-data.js` / `parser-bridge.js` — bake, validate, and the shared loader that lifts the parser out of `app.js`.
- `tools/build-lessons.js` — maps questions to curriculum lessons: the per-question classification first (`QE_LESSONS[slug].qs`, made with `classify-prep.js` → the `qe-classifier` agent in `.claude/agents/` → `classify-check.js --merge`), else fuzzy topic match + aliases. Shared helpers in `tools/curriculum.js`.
- **Condensé** (`tools/condense-*.js`, `tools/build-condensed.js`, `data/condensed/`) — third global mode (`qe:mode` = `condensed`; pill cycles Training → Exam → Condensé; Settings radio). In that mode `modules/<slug>.html` runs `runCondensed()` (`app.js:5019`) on `data/<slug>.condensed.js` (or a notice with Training/Exam buttons if none yet); `condensed.html` lists the sets and runs one standalone (`?m=<slug>`, `bootCondensed`). Dashboard cards get a 📚 badge. One item per question asked across sessions: union of propositions (most frequent first), majority key per proposition (tie → most recent session; disagreements shown ⚠ with who said what), clinical cases kept whole with per-session key differences; items ordered by number of sessions (×N), session chips (26N, 24R-oct…). Progress in `qe:condensed.<slug>`. **Cours filter** (🏷 Cours button / `C`, `Shift+C` clears): an item belongs to every cours (and its sous-module) of the questions merged into it, from the per-question classification, else the question's topic (`it.tp`, emitted only for unclassified keys); navigation, ⏭ Non fait, sidebar and counters stay inside the filter; saved in `qe:condensed.filter.<slug>`. Same dialog as Training (`openLessonPicker`, `lessonKeysFor` in `app.js`). **Done: all S5–S10 (22 modules: S5–S8 9,823 q → 3,963 items, S9–S10 6,169 q → 2,210 items).** Pipeline and review rules: §5.
- `tools/annales-pdf/` — rebuilds the four S9 "QCM par cours" annales PDFs with the 2026 questions merged in (output `docs/annales-s9/`, not deployed). Own README.
- `tools/build-curriculum.js`, `tools/build-analysis.js` — bake `_curriculum.js` and `qe-analysis/_analysis.js`. `tools/missing-corrections.js` — prompt builder for unanswered questions.
- Other pages: `report.html` (AI prompt from your mistakes), `high-yield.html` (docs in `qe-analysis/<slug>/`), `condensed.html`, `curriculum.html`, `planner.html` (activity heatmap + daily plan), `playlist-fmpm.html`, `data.html` (links inline as `window.QE_DATA_LINKS`), `validation.html` (FMPM validation rules, per-module thresholds, official PDFs in `docs/validation/` with share; the only `docs/` folder deployed).
- `sw.js` + `manifest.webmanifest` — PWA, network-first with 3 s cache fallback (`CACHE = 'qe-v12'`). Bump `CACHE` to evict.
- `android/` — WebView shell around a **copy** of the site in `app/src/main/assets/`; prebuilt `dist/qe-bank-debug.apk`. `MainActivity` exposes `window.QEAndroid`: `appVersion()`, `isVolumeNav()` / `setVolumeNav()`, `shareAsset()`, `checkUpdate()` (→ `UpdateCheck.java`, answers via `window.QEUpdate.done(json)`). `AssetDocs.java` opens bundled PDFs/.docx in an external viewer.
- `.claude/skills/fmpm-curriculum/` — skill with the official S1–S10 curriculum (situate a topic, list a module's cours).
- `docs/UX-AUDIT.md` — design rationale + roadmap (R1–R4).

## 5. Rules For Editing This Code
- **Zero dependencies.** No framework, bundler, `package.json`, CDN, fetched font.
- **Plain `<script>` tags only — no ES `import`/`export`.** Anything needing a server breaks the `file://` offline guarantee.
- **Relative paths only** — the site runs at `/qe/` on Pages, at `/` locally, and from `file:///android_asset/`.
- **Never hand-edit generated files** (`data/*.data.js`, `data/_*.js`, `data/*.condensed.js`, `data/liste cours/_curriculum.js`, `qe-analysis/_analysis.js`). Edit the source, run the `tools/build-*.js`, commit both.
- **Escape every data-derived value before `innerHTML`** with `escapeHtml()` (`app.js:5948`) — medical text contains `<`, `>`, `&`. Toasts are safe (`textContent`).
- **Statistics count every mode.** `moduleResults(slug)` merges Training (`answers.<slug>`, by qIdx) with `stats.<slug>` = `{ qIdx: [score 1|0.5|0, ts, 'e'|'c'] }` (latest submitted-exam / Condensé result per question); the latest attempt wins. It feeds the dashboard hero (answered · T/E/C split), module cards, weakest modules, Weakness analysis and planner. qIdx = index in `data/<slug>.data.js` (exam: `examStarts[ei] + j`; Condensé items carry `qi` from build-condensed, same parser order). Exams submitted before this are backfilled when their module opens (`sess.st`), Condensé progress on each load; module reset clears `stats.<slug>` and Condensé progress too. Activity (streak/heatmap) gets one entry per Training answer, exam question and Condensé item.
- **All state in `localStorage` under `qe:`**, only via the `LS` helper (`app.js:33`). New fields must be optional — old records lack them. Keys: `answers.<slug>`, `progress.<slug>`, `current.<slug>`, `exam.<slug>.<i>`, `activity`, `lessonFilter.<slug>`, `condensed.<slug>`, `condensed.filter.<slug>`, `stats.<slug>`, `appUpdate` / `appUpdateAuto` / `appUpdateTried`, plus UI singletons (`theme`, `mode`, `modePillUsed` (stops the pill's nudge ring once the mode was switched), `focusMode`, `autoAdvance`, `visibleModules`, …).
- **Adding a module** = `.txt` under `data/<sem>/` + entry in `modules.js` (with `cur`) + copy a `modules/<slug>.html` + rebuild (`build-data.js`, `build-lessons.js`).
- **New root page or asset → add it to the `cp` allow-list in `deploy.yml`** ("Stage site" step), or it won't deploy; to `sw.js` `SHELL` if it should work offline; to the Android copy steps in `android/README.md`.
- **Android changes:** bump `versionCode` + `versionName` in `android/app/build.gradle`; never change the signing key. Updates need every release to be: asset named exactly `qe-bank-debug.apk`, signed with `android/qe-debug.keystore` (cert SHA-256 `9dbe19ac…`), higher `versionCode`, and tagged `android-vX.Y.0` with X.Y = `versionName` (the update check reads the version from the tag; other tag shapes count as "impossible de vérifier").
- **Exam mode = the printed paper.** `html.exam-paper` (set in the viewer's `render()` for exam-pick / run / review) forces a white page, black text, ink-blue ticks over both themes. The exam clock counts down 60 min (`EXAM_MS`): time used is banked in `sess.usedMs` every 5 s, on ⏸ Exit and when the page is hidden, so pausing stops it and a reload resumes it; amber at 10 min, red at 1 min, auto-submit at 0 (`durationSec` capped at 3600). Old in-progress sessions without `usedMs` restart at 60:00.
- **Question page layout** (Training, Exam, Condensé; `style.css` "QUESTION PAGE LAYOUT"): one centred reading column (`.qpane { --col }`, 920 px, 1000 px ≥ 1600 px) shared by header, question, propositions, buttons and feedback; the button bar comes before the feedback so Check → Next never moves, and the second Next is only `visibility: hidden` (`.is-dup`) once checked; on a mouse screen ≥ 901 px the bar is `position: sticky; bottom: 0`. ≤ 900 px the question grid goes after the question; ≤ 700 px question pages drop the page links and brand text from the top bar (`body:has(.viewer…)`).
- **Touch screens:** anything placed next to Prev / Check / Next gets mis-tapped. Keep frequent buttons in `.ctl-nav`, everything else in `.ctl-more`; destructive buttons need a second tap on touch (`resetFromButton`, `app.js:4017`).
- **Making a Condensé set** (one module at a time, every group read by a human/agent — no auto-merge):
  1. `node tools/condense-prep.js <slug> --out <dir>` → `<slug>.worksheet.md` (candidate groups G1…, one line per version, ✓ keys, duplicate papers, likely clinical cases) + `<slug>.groups.json`.
  2. Read the worksheet top to bottom, single questions included, and write a review log: `join G3 G8 Mai 2021#4` (merge; a bare key is moved in), `split G12: key, key` (take out as own group), `case: shown keys | repeat keys` (clinical case shown whole; repeats count toward ×N and show key differences when their sub-question lines up — ≥ 2 shared propositions — otherwise they only count), `invert: key, …` (negative stems: "fausse", "sauf", "ne doit pas" — key flipped before voting). `#` lines are comments.
  3. `node tools/condense-apply.js <slug> <log> <groups.json>` → `data/condensed/<slug>.json`; copy the log to `data/condensed/<slug>.review.txt`; `node tools/build-condensed.js <slug> --print` and read the output (⚠ lines, case diffs) before committing.
  4. Proposition matching (`sameOpt` in `tools/condense-lib.js`) tolerates typos/OCR but not meaning changes (short words exact, `IgE`≠`IgG`, `47,XXY`≠`47,XXX`, numbers, `<`/`>`, `+`/`−`, lone capitals `hépatite B`≠`E`, antonym pairs auto/allo, uni/bi, hyper/hypo…, word order in sentences). After touching it run `node tools/condense-lib.js --selftest` (no two options of one question may match), rebuild every module and diff the option counts.
- **Condensé review traps** (seen in every module): same options but the answer depends on the scenario (dose by weight, grade, patient profile, which disease) → split; opposite stems with the same wording around them (avec/sans, justes/fausses, dépistage/détection, obstructif/irritatif, première intention/peuvent être prescrits) → split or invert; a recurring case template with several storylines (e.g. bladder tumour T1 vs T2b) → one case per storyline; papers built from chained case studies (S10 Santé publique) → every scenario block is a case, or "Il s'agit d'une étude :" merges across unrelated studies; genetics problems (risk calculations, pedigrees, karyotype formulas, Hardy-Weinberg) share options but not answers → split by scenario; the same vignette set reused across sessions (S8 Immuno Nov ≡ Sept 2024 ≡ Normal 2019) → one case with repeats.
- **Session codes:** an explicit label wins (Normal/Rattrapage/Exceptionnelle); otherwise the first session of a year is N and later ones R, with a month suffix on collision (24R-nov). Undated compilations become `Rec1/Rec2` and don't count in ×N. Duplicate papers (same exam filed twice) each count as a session — listed in the worksheet and the commit message.

## 6. Fragile Bits & Landmines
- **The parser is extracted by regex.** `tools/parser-bridge.js` grabs `function parseQuestionsFile(text) {` (`app.js:1899`) … up to the first `\n  }\n`. Keep that exact signature, its two-space-indented closing brace, and no other `\n  }\n`-shaped line inside it. _Symptom: "parseQuestionsFile not found" or garbage bakes._
- **`.txt` parsing is heuristic.** Headers (`# <exam> Q<n> - <topic>`) only count after the first `---`/`===` separator and right after a boundary. A line ending in `?`, `!` or `:` is never a header.
- **Corrections attach by exact `exam` + `qn` match, else silently vanish.** `Juin2025` ≠ `Juin 2025`. Run `check-data.js`.
- **Renaming an exam or renumbering questions breaks reviewed files** keyed by `exam#qn`: `data/condensed/<slug>.json` (build-condensed fails with the key) and `classification/<slug>.json`. Rename the keys in those files too.
- **"Unknown correction" is excluded from accuracy on purpose** (`rec.unknown`). Don't "fix" it. Annulled questions, by contrast, are scored normally (owner's choice).
- **`BAREME` (`app.js:156`) is the official FMPM /20 curve** for 50/40/30/20-question papers. Real published values — don't recompute.
- **Exam-review keys:** `handleGlobalKeys` runs first, so single letters `m s l z f p` are taken; review navigation uses arrows + `J/K/N`. Viewer: `C` = lesson filter, `L` = theme.
- **Lesson mapping is only as good as the classification/topics.** Fix in `classification/<slug>.json` or `lesson-aliases.json`, not in code. Subjects with no cours in their module's curriculum stay at sous-module level or under "Autres thèmes" on purpose (S5 Pharmaco toxicologie, S8 Anapath II lymphomes non hodgkiniens, S9 greffes/lambeaux and soins palliatifs généraux, S10 Synthèse transplantation rénale/IRC): don't force them into a wrong cours. Filter keys are stored as indexes — reordering curriculum lessons changes what a saved filter points to.
- **`modules.js` is eval'd in a fake `window`** (`parser-bridge.js`): keep it a plain assignment.
- **`.nojekyll` is load-bearing.** Without it GitHub Pages hides `_`-prefixed files → dashboard counts, analytics and Condensé break.
- **The Android app bundles a frozen copy of the site.** `android/app/src/main/assets/` is synced by hand (`android/README.md` copy steps). It drifts silently (Condensé was missing until 1.6). Re-run the copy steps before every APK build.
- **Android signing key is committed on purpose** (`android/qe-debug.keystore`, from 1.3) so every APK updates in place. Changing it forces users to uninstall = lose all progress. Builds ≤ 1.2 used throwaway keys.
- **Android `INTERNET` permission (1.6) is for the update check only.** Pages never load from the web: http(s) links go to the browser. Keep it that way. The check uses the releases API (60 calls/h per IP; falls back to the `releases/latest` redirect) and retries at most hourly after a failure.
- **Android-only tweaks are injected, not forked:** `MainActivity` prepends a focus-mode default to `assets/app.js` as it's served, phones only (`MainActivity.java:54`). Back closes `.overlay` elements via JS before navigating. PDFs/`.docx` open externally through `FileProvider` — new doc types need `AssetDocs.opensExternally()`/`mimeFor()`.
- **`html.touch-ui`** (set at `app.js:609` when `window.QEAndroid` exists or the pointer is coarse) drives the touch layout. `.ctl-nav` / `.ctl-more` are `display: contents` on desktop and real rows on touch — don't drop them. `#btn-focus` stays in the lower `.ctl-more` row, never next to Next.
- **Volume buttons:** swallowed only on `modules/*.html` while the setting is on. The setting lives in Android `SharedPreferences` because `dispatchKeyEvent` must decide synchronously. Key repeats are ignored.
- **`QE.hwNav(1)` checks the current answer before moving on** — a test script that steps through a set with it marks everything as answered in that browser profile.
- **Hard-won fix — exam timer:** reopening an exam from `?exam=N` never set `examStartT` (banner showed `29887968:00`); now initialised from the session's `startedAt`.
- **CSS class collision:** the generic `.empty` also matched the dashboard's `.sp.empty` sparkline bars and widened the page on phones. Watch generic class names.
- **Service worker** only runs on http(s). Changing caching → bump `CACHE` in `sw.js`.
- **Skip on cleanup — looks dead, isn't:** `.q-chip.flagged` CSS and `resetTrainingExamRange` (`app.js:74`) are reserved for the bookmark feature (R1).
- **Duplicates to know about:** the curriculum file exists in `curriculum data/`, `data/liste cours/` (the one the tools read) and an older S5–S10 copy in `data/`. `data/to add/` holds answer-sheet photos not yet typed in. `anki/`, `issues/`, `curriculum data/idea.txt` are notes, not code.

## 7. Current State
- **Last shipped:** website — Exam mode as the printed paper: white/black theme + 60-min countdown with pause and auto-submit (PR #69); S9 Gynéco Février 2025 rectified keys marked (↻ banner, `(Rectifiée — grille : …)` convention; PR #68); question-page layout, laptop then phone (PR #67); statistics from all three modes + mode-pill nudge (PR #66); Condensé cours/sous-module filter (PR #65); S5–S8 Condensé sets and a stricter proposition matcher (PR #63); hand-reviewed S9/S10 sets (PR #62, merged 2026-12-11); before that the S9 annales work (real session names, 9 added papers, several accepted answers, annulled-question banner, 2026 annales PDFs), FMPM validation rules in exam mode + `validation.html`, per-question cours classification for S5–S10. Android: 1.5 is the latest release (`android-v1.5.0`).
- **Working on now:**
  1. **Android 1.6**: merged; `android/dist/qe-bank-debug.apk` on `main` carries everything up to the unified statistics (1.6 / code 7, same key). The owner runs the "Release Android APK" workflow with tag `android-v1.6.0` (this session can't dispatch workflows or create releases). Not yet tried on a phone.
  2. **Condensé for S5–S8** — done (14 modules, 397 clinical cases), on PR #63's branch. Duplicate papers found: S6 Gastro Mai ≡ Déc 2024 and Juin ≡ Sept 2024, S7 Neuro Oct ≡ Nov 2024, S8 Immuno Sept ≡ Nov 2024. Android assets synced (all 22 sets bundled for 1.6).
- **Next up** (roadmap in `docs/UX-AUDIT.md`):
  0. **Google Drive lesson links** — the owner's Drive is organised by sous-module, then by professor. Plan: `data/liste cours/lesson-links.json` (sous-module folder → professor folders → cours files when known), a 📄 Cours button on question / Condensé pages, in the 🏷 filter and on curriculum.html. Waiting for the Drive links (they will be public on the site and in the APK).
  1. **R4 — export / import progress** as one JSON of all `qe:*` keys (backup, move devices, survive an app reinstall).
  2. **R1 — bookmark / mark-difficult + review queue** (wire the dormant `.flagged` chip).
  3. **R2 — global question/topic search** in the command palette.

## 8. Update Protocol (Verbatim)
> **For the AI Assistant:** When asked to "Update CONTEXT.md":
> 1. Re-run Phase 0 — check for new or changed `CLAUDE.md` / `AGENTS.md` / `GEMINI.md` / `.github/` files, merge what's new, and re-run Phase 3 so each of them still points to `CONTEXT.md`.
> 2. Re-scan the tree, manifests, and `.github/workflows/` for drift.
> 3. Read our recent conversation for new decisions, fragile bits discovered, or shifted goals.
> 4. Refresh the `_Last synced_` line with today's date and current commit SHA.
> 5. Rewrite — do not append. One clean source of truth. Preserve still-true content, revise the rest.
> 6. Keep §1 and §2 in plain English. Keep the file under ~200 lines.
