# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). This project does **not** strictly follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html): the **Android app** is versioned `major.minor` (`versionName` in `android/app/build.gradle`, tags `android-v*`); the **website** has no version number and ships on every push to `main`, so its changes appear as dated sections.

**How to read this:**
- Newest first. Dates are commit dates. The whole history is here; search it (`Ctrl+F`) for an error message, a file name or a feature.
- `(a3f291)` is a short SHA — `git show a3f291` to see the diff.
- Entries explain symptom + cause, not just "fixed."
- Last known-good commit: search for `✅`. The first hit from the top is the newest version or change that was checked and worked.
- Android versions and website dates are interleaved newest first. _Correction 2026-10-29: the first rebuild grouped all Android versions on top; reordered by date._
- **Poly d'exam** (the printable exam PDFs, `poly/`) has its own history: [`poly/CHANGELOG.md`](./poly/CHANGELOG.md). The effects on the question bank and on the site stay here.
- Noise skipped: the CI bot's `Rebuild baked data + analysis manifest [skip ci]` commits, `Stamp CONTEXT.md last-synced SHA` commits, merge commits, and the `Create a` / `Delete data/sX/a` placeholder commits used to make folders on github.com.

---

## [Unreleased]

### Added
- 🖨️ **Poly d'exam (`poly.html`)**: every past exam of a module in one printable PDF, S5 to S10, two editions, plus `feuille.html`, the blank A4 answer sheet. Everything about it is in the new [`poly/`](./poly/) folder, with its own README, CONTEXT and [CHANGELOG](./poly/CHANGELOG.md).
- 🔀 **`404.html`**: the PDFs moved from `docs/examens-<sem>/` to `poly/pdf/<sem>/`; links already shared are forwarded to the new address. Any other missing address gets a link back to the dashboard.
- 📝 **Three S6 papers added to the bank** (150 questions, 16,342 → 16,492): Cardio « Exceptionnelle Décembre 2024 » and « Juin 2022 » (2e session), Pneumo « Exceptionnelle Décembre 2024 ». Typed from the scans and checked against the page images; the 150 answers come from the official sheets, each read twice (by eye and by measuring the ticked boxes, no difference).
  - The papers are at the end of their module, so saved answers keep their place. All 150 are classified by cours; repeated questions joined their Condensé items (Cardio 377 items, Pneumo 152), so those merged items open again as « non fait » in the Condensé.
  - **Juin 2022, 8 surgery answers are rectified** (Q41–46, 49, 50) after a student list found with the scan; the quiz shows the first key next to the new one, and the PDF prints the list under the official sheet. Three of them (Q43, 45, 46) agree with the official June 2024 key of the same questions.
  - The papers are typeset in the Texte PDFs (Cardio 231 pages, Pneumo 172), with their ECGs.
  - **The faculty contradicts itself on some repeated questions; each paper keeps its own sheet:** Cardio Décembre 2024 Q43 (varices, « sauf ») = E, but D in Mai 2022 and Mai 2024; Cardio Juin 2022 Q35 (LDL in familial hypercholesterolaemia) = ≥ 1,60 g/l, but ≥ 1,90 in Mai 2024 and Juin 2023; Cardio Juin 2022 Q48 leaves « localisation isthmique » unticked.
- 🔍 **S8 bank checked against the official sheets**, box by box: 36 papers compared.
  - **Immuno Ratt 2020: the official sheet was found.** Its 50 answers were only « probable »; they are now official, and 15 of them changed (Q5, 8, 11, 14–18, 22, 27, 28, 30, 44, 46, 50).
  - **21 more answers corrected or filled in:** Anapath Extraordinaire 2024 Q19 and Q24, Normal 2021 Q24 (annulée), 2020 Q39, 2019 Q12 and Q17, Ratt 2019 Q41; Locomoteur normal 2025 Q1 and Q49 (annulée), Décembre 2024 Q1, Mai 2022 Q6 and Q34; Immuno Mai 2024 Q1, Q37 and Q38 (annulées), Mai 2023 Q32 and Q47, Normal 2022 Q46, Ratt 2022 Q47, Normal 2021 Q33, Normal 2020 Q37.
  - **7 rectifications of juin 2025 applied** (they were only on a note kept with the sheets): Anapath Q8 (annulée), Q17, Q23, Q27; Immuno Q14, Q44, Q47.
  - Locomoteur Juin 2024 was labelled « officielle » but its sheet says the faculty published none: its 50 answers are now « probable ».
  - **25 « probable » answers corrected**, from the official key of the same question elsewhere, or from the family tree or definition itself. They stay « probable ». Immuno Septembre and Novembre 2024 are the same paper and now have the same answers.
  - **Bank kept, explained in a « Note QE » under the sheet:** Anapath 2021 Q13, 2020 Q19; Locomoteur Mai 2021 Q5; Immuno Mai 2024 Q15, Génétique 2017 Q8.
- 🔍 **S7 bank checked against the official sheets**, box by box: 33 papers compared, 16 answers differed.
  - **Bank corrected (12):** Dermato normal 2021 Q29 = ADE, ratt 2021 Q34 = ABC; Hémato normal 2024 Q6 = D, normal 2022 Q45 = ACD; Enfant Ratt 2024 Q38 = CD, Normal 2023 Q3 = AD, Normal 2021 Q20 = BCE; Neuro Ratt 2024 Q1 = ABE (was empty) and Q37 = ABCDE, Normal 2022 Q46 = AD, Normal 2021 Q38 = AD, Novembre 2024 Q43 = BDE.
  - **Bank kept, explained in a « Note QE » under the sheet:** Enfant Mai 2022 Q30 = BCD, Neuro Janvier 2021 Q50 = BCD, Neuro Février 2020 Q39 = C (confirmed by the note attached to the sheet), and Neuro Novembre 2024 Q43 (sheet BCE, but BDE in janvier 2023 for the same question). Dermato normal 2020 Q7 = C becomes « probable »: the sheet ticks nothing.
  - Enfant normal 2024 Q6 and normal 2025 Q5 are now marked « Annulée ».
  - **29 « probable » answers of the octobre 2024 papers corrected** (Hémato 6, Enfant 6, Neuro 17) from the official key of the same question in another session. They stay labelled « probable ». Before that, only 54 of the 78 checkable ones were right.
  - Doubtful, unchanged: Hémato Normal 2026 Q6 = CDE, but the same question has A as its official answer in 2019, 2020 and 2021.
- 🔄 **Android app: "Rechercher une mise à jour"** (Settings, dashboard, command palette). The app asks GitHub which Android release is the newest and says:
  - ✅ up to date, or that the installed build is newer than the last published one;
  - ⬆ a new version, with its date, its notes and a download button;
  - ⚠ that it couldn't check (offline, GitHub refused), with a link to download anyway.
  - It also checks by itself once a day when the dashboard opens; the dashboard button then reads "⬆ Mise à jour : vX disponible". The automatic check can be turned off in the update panel. After a failed check it waits an hour before trying again.
  - How: `UpdateCheck.java` calls the releases API (fallback: the `releases/latest` redirect, if the API refuses — it allows 60 calls/hour per IP) on a background thread and hands the JSON to the page through `window.QEUpdate.done()`. `app.js` compares versions and keeps the last answer in `qe:appUpdate`.
  - This needs the `INTERNET` permission, the app's first. It is a normal permission: granted at install, no prompt. It is used for this check only; links still open in the browser.
- 📚 **Condensé mode** (third mode next to Training and Exam, and `condensed.html`): a high-yield set per module built from all past sessions. The same question asked in several sessions is shown once, with every proposition seen across versions, its count ×N and the sessions that asked it; clinical cases are kept whole. Hand-reviewed sets for the 4 S9 and 4 S10 modules (6,169 questions → 2,210 items). Built by `tools/build-condensed.js` from the review decisions in `data/condensed/`. `(#62)`
- ⚖️ **validation.html** — new page, also in the top bar and the command palette (Ctrl+K). It has:
  - the 4 official documents in `docs/validation/`: modalités de validation, barème de correction, feuille de réponses QCM, éléments de réponse. Each can be opened, downloaded or shared. The 15.6 MB modalités scan was re-rendered to 0.5 MB.
  - the FMPM rules in short: how a module is acquired or compensated, TD/TP, capitalisation, and what happens after the délibération.
  - a calculator for the note /20, on the barème or linear.
  - the thresholds of every module, S9 first, then S10, then S5–S8.
- 🔗 **Partager:**
  - In the Android app, a new `QEAndroid.shareAsset` call opens the system share sheet with the PDF attached.
  - In a browser, the Web Share API shares the file when the browser allows it, else the link; otherwise the link is copied.
  - The service worker caches the page and the PDFs for offline use.
- 📝 **Exam mode follows the FMPM rules** from the modalités document:
  - Validated: module ≥ 10/20 and every element ≥ 7/20.
  - Element à repasser: module ≥ 10 but one element < 7.
  - Compensable: module 7–10 with no element < 7.
  - Rattrapage: otherwise.
- S9 elements are set in `assets/modules.js` (`exam.subs`, `nq`):
  - Gynéco: Gynécologie / Obstétrique; Urgences: Urgences-Réa + Chir plastique / Soins palliatifs; ORL / Maxillo / Ophtalmo. First marked in proportion, now on the barème (see Changed).
  - Santé mentale: one paper on the barème, 30/50 and 22/50.
  - Every other module: one paper on the barème.
- The exam picker of every module shows its validation line, with a link to the page.
- For Gynéco, a question counts in the element of its part of the real paper. The parts come from the official annales (`el` in the classification). If the part is unknown, it counts in the sous-module of its cours.
- ⊘ **Annulled questions** (owner's choice): corrected and scored like any other question. The faculty's key is kept next to the word (`B,D (Annulée)`), and only a dark « ⊘ Question annulée » banner above the question (training, exam, correction) marks them. Annulled questions without a key stay without a correction.

- 📚 **9 S9 papers added from the official annales** (450 questions), appended at the end of each module so saved progress stays in place:
  - Gynéco: Septembre 2020, Rattrapage Juin 2017, Décembre 2016.
  - Santé mentale: Septembre 2020, Juin 2017, Janvier 2017.
  - ORL: Juin 2017.
  - Urgences: Rattrapage Juin 2018, Juin 2017.
- Each new paper includes its clinical-case text, its official key with the rectifications applied, and a cours for every question (from the "par cours" annales).
- Santé mentale keys were checked against the "par cours" correction tables: 150/150 agree.
- Gynéco Septembre 2020, ORL Juin 2017 and Urgences Rattrapage Juin 2018 have no official grid. Questions identical to one already in the app get its answer as a « Correction probable » (42 questions); the others have no correction.
- ✅ **Several accepted answers per question:** `= B,C,D,E | B,C,D`. Any accepted answer counts as fully correct, in training and in exams, and the correction shows "B, C, D, E ou B, C, D". First use: Gynéco Décembre 2016 Q8 (hématome rétroplacentaire), owner's decision. Gynéco Rattrapage Juin 2017 Q13 is annulled (struck on the scan).

### Changed
- ⚖️ **S9 elements are marked on the official barème, like the PDF guides** (owner's choice). Each sous-module was marked in proportion (half of the questions = 10/20), which could show « validé » where the faculty's scale would not.
  - Good answers for 10/20 and 7/20: Gynécologie and Obstétrique ≈ 15 and 13 of 25 (were 13 and 9); Urgences-Réa + Chir plastique 22 and 18 of 40 (20 and 14); Soins palliatifs ≈ 7 and 6 of 10 (5 and 4); ORL ≈ 12 and 10 of 18 (9 and 7); Maxillo ≈ 10 and 8 of 14 (7 and 5).
  - The barème only has columns for 20, 30, 40 and 50 questions. Other sizes are estimates, marked « ≈ »: 60 % for 10/20 and 50 % for 7/20 (65 % and 55 % under 20 questions), the rule printed in the PDFs. One function for both, `elementGrade` in `assets/app.js`, compared with `seuil` of `poly/outils/validation.py` from 1 to 60 questions.
  - The module's note stays the average of its elements weighted by their questions (règlement, art. 27). Santé mentale and the modules of the other semesters do not change.
  - Papers already submitted are judged again with the new marks: a past « validé » can become « compensable » or « rattrapage ». The answers themselves are untouched.
  - Same marks on `validation.html` and its calculator, on the exam picker, and in the five PDFs of `docs/rapport-s9/`. `sw.js` → `qe-v17`.
- 🔗 **The printed QR codes open the answer sheet on the Internet Archive** (`archive.org/details/fmpm-training-paper-qcm`): `FEUILLE_ARCHIVE` is set in `assets/app.js`, and `feuille.html` shows the link. In the Android app the sheet stays the bundled one. `sw.js` → `qe-v16`.
- 🏷️ **S9 exams renamed to their real session names**, as in the official annales, so the app and the annales match:
  - "Normal 2025" → "Février 2025" in all 4 modules.
  - Gynéco: Septembre 2025, Rattrapage Octobre / Novembre 2024, Juillet 2021, Février 2020, Décembre 2017.
  - Santé mentale: Rattrapage Septembre 2024, Exceptionnelle Octobre / Novembre 2024, Mai 2022, Juillet 2022, Mai 2021, Juillet 2020.
  - ORL: Rattrapage 2024, Exceptionnelle Octobre 2024, Novembre 2024, Rattrapage 2023, Mai 2018, Mai 2017.
  - Urgences: Rattrapage 2024, Exceptionnelle Octobre 2024, Novembre 2024, Rattrapage 2023, Février 2020, Septembre 2020, Mai 2018, Rattrapage Juin 2019.
  - Exams not in the annales keep their name: Normal 2026, Santé mentale "2025 Rattrapage" and "Juin 2021", ORL "regroupés".
  - Gynéco "Juillet 2024" is an exact copy of "Rattrapage Novembre 2024", same 50 questions and answers, and keeps its name.
  - Progress is unaffected: it is stored by position, not by name. Classification keys were renamed with the exams.

### Fixed
- 🔍 **Bank compared line by line with the original scans, S5 to S10** (289 papers: 243 of S6–S10, 46 of S5). Two OCR engines read every page; what both confirm is kept, everything else was looked at on the image. The typo pass of last week could not see these errors, because the wrong text was good French.
  - **Propositions in the wrong order, 20 questions.** The letters did not match the paper, so an answer copied from the official sheet pointed at the wrong line. S5: Anapath 2019 N Q40, 2019 R Q23, Parasito 2021 N Q11, Radio 2021 N Q29, 2019 R Q43. S6: Cardio Juin 2020 Q47. S7: Neuro Octobre 2024 Q29, Novembre 2024 Q37. S8: Anapath ratt 2024 Q28, Exceptionnelle 2024 Q23, Extraordinaire 2024 Q29, Normal 2025 Q14, 2022 Q43, 2020 Q19, Immuno Ratt 2019 Q11, Locomoteur Décembre 2024 Q9. S10: Néphro Juin 2020 Q12, Juin 2021 Q22, Mai 2021 Q43, Synthèse Mai 2023 Q47.
  - **One question replaced:** Enfant Octobre 2024 Q49 held « L'hormonothérapie des cancers », which is Q49 of the Hématologie paper of the same session. It is now the printed question (« Quel examen paraclinique demandez-vous ? », vomiting infant of Q48), with the students' answer C and the right cours.
  - **Words and numbers that change the meaning**, for example Enfant Normal 2023 Q27 Hb 3,4 g/dl (was 6,4), Ratt 2024 Q38 4 ans (was 14); Gastro Mai 2018 Q38 « pancréatite » (was « péritonite »); Pneumo Juin 2021 Q41 « PCP ≤ 15 »; Hémato 2021 Q26 « frissons-hyperthermie »; Neuro 2023 Q17 « ralentit »; Immuno Décembre 2024 Q49 « âge maternel »; Immuno Ratt 2021 Q43 karyotypes; Anapath 2023 Q9 « tumeur de Brenner »; the whole Locomoteur Décembre 2024 paper (31 lines).
  - Section titles of the next part, glued to the end of option E, removed from 10 questions.
- 🔑 **Answers corrected from the official sheets, 16:**
  - S5 Anapath Normal 2024 Q24 BE, 2023 N Q26 annulée, 2020 N Q36 D, 2019 N Q40 B, 2019 R Q11 ABD, 2018 N Q6 ABCE, 2017 N Q19 AD and Q48 E (koïlocytes → HPV); Parasito 2021 N Q2 C (ponction lombaire first in a suspected meningitis, was IRM); Pharmaco 2024 N Q1 BCDE, 2018 N Q2 annulée; Radio 2024 N Q35 annulée, 2020 R Q49 and Q50 C (double bulle).
  - S6 Cardio Juin 2020 Q47 DE; S8 Locomoteur Décembre 2024 Q9 ABD (the sheet says ACD, two other official keys of the same question say ABD).
- 🔑 **« Probable » answers aligned with the official key of the same question in another session, 124.** They stay « probable ». S5 1re exceptionnelle 2024 (students' keys) 37: Anapath 5, Parasito 12, Pharmaco 8, Radio 12. S6 4. S8 4. S9 35: ORL 24, Santé mentale 11. S10 44: Néphro 34, Santé publique 6, Médecine légale 4. Where two official keys disagree, or where the official key is medically wrong, nothing was changed.
- 🏷️ **Hémato, two ghost exams:** « Ratt 2022 » (Q37, Q38) and « Normal 2019 » (Q39) were written with a capital, so the site listed them as separate exams; they are back in « ratt 2022 » and « normal 2019 ».
- 🔑 **Five provisional S6 answers corrected** (the faculty never published these two November 2024 sheets; same question, official December 2024 key, confirmed by the students' copied sheet): Cardio « Décembre 2024 » Q20 B → E (600 mg of clopidogrel before primary angioplasty); Pneumo « SEPTEMBRE 2024 » Q4 CD → BCD, Q10 ABCE → ABE, Q24 ABCD → ACD, Q34 BC → ABC. They stay marked « probable ».
- ✏️ Cardio S6 slips: LDL thresholds of Mai 2024 Q33 (« > » → « ≥ », as printed), « I majeur », « Tqui », « concave le haut ».
- 🔑 **Pneumo S6, Juin 2020: the whole answer key was wrong.** The bank held the key of the other 2020 session (Mai 2020) under this paper's questions. The 50 answers now come from the official sheet « 2ème session »; 48 changed. Cross-check on propositions reused in other years: agreement went from 54 % to 92 %. A scan of the 16,342 questions found no other copied key.
- 🔑 **Cardio S6, 3 answers corrected from the official sheets:** Mai 2024 Q27 C → D (HTA grade 3), Mai 2022 Q32 C → D (coronarien = très haut risque), Mai 2020 Q3 B → C (tabac, facteur réversible).
- 🔑 **S5 keys read again on the official sheets while building the S5 PDFs.** Parasito 2023 N Q31, Q43 and Q49, Pharmaco 2023 N Q9, Q36 and Q43 are marked « Rectifiée » and show the sheet's own answer next to ours; Parasito 2023 N Q29 is marked « Annulée »; Pharmaco 2019 N Q5, blank on the sheet, gets a « probable » B. Two questions stay without an answer: Parasito 2021 R Q23 (blank on the sheet) and Anapath janvier 2026 Q35. About 20 typos corrected in the four S5 files.
- ✍️ **Typos in the whole question bank, S5 to S10:** about 2,900 lines of the 22 `.txt` files (scan errors such as « lgE », « spontanné », « fœtalles », lost accents, glued words, « mmol/I », doubled words). Found by spell-check and by comparing questions repeated across sessions. The S6 papers were also compared line by line with their scans, which showed misread signs that change the meaning: « ≥ 140 mmHg » written « 2140 mmHg » or « > 140 », « LDL » written « LOL », « PAP ≥ 25 » written « ≥ 5 ». Only question and proposition text changed: no session name, number or topic, so progress, notes and lesson links are kept.
- ✍️ **S6 bank, last misreadings found while building the PDFs:** Cardio Mai 2024 Q25 C « hypolipémiantes » → « hypokaliémiantes » (the correct option), Novembre 2024 Q27 (September paper) « > » → « ≥ », « thrombolyse TV » → « IV », « signe de Romans » → « Homans », Pneumo « TOM » → « TDM ». Digestif Mai 2020 Q28 is cancelled on the official sheet and is now marked « Annulée ».
- 🧭 **Top bar cut off on laptops:** between 1100 and 1536 px the dashboard's links, search box and icons were wider than the screen, so the theme, help and settings buttons were out of reach. Spacing is tighter there and the bar wraps when it still doesn't fit.
- **S9 corrections** (listed by the old exam names): 37 corrections were checked against the official annales and their rectifications, the orange "correction of the correction". The list is in the PR.
  - Gynéco: 12 · Santé mentale: 11 · ORL: 2 · Urgences: 12.
  - This includes annulled questions and Santé mentale Novembre 2024 Q37, which was rewritten from the paper.
- **Parser:** a `Probable answer: [pending]` key was read as the letters D, E, because of the "d" and "e" in "pending". This affected 36 questions in S5–S10, which showed a fake "probable" answer. Only real letter lists are now accepted.

### Android
- versionName 1.6 / versionCode 7: the share bridge, the update check, the Condensé page and data, and an asset sync with all of the above.

---

## [android v1.5] — 2026-10-29

### Changed
- 🎯 Focus button back in the question controls on touch screens (owner's request) — now in the lower row, ~65 px below Prev / Check / Next, instead of hidden as in 1.4. `(64da8a3)`

---

## 2026-10-29 — website: 🎯 Focus back on touch screens

### Changed
- `html.touch-ui` no longer hides `#btn-focus`; it sits in the lower `.ctl-more` row with Reset / Auto / 🏷. Desktop unchanged. `(64da8a3)`

---

## [android v1.4] — 2026-10-29 — tag android-v1.4.0 (caeba61) ✅ known good

### Added
- **Volume buttons turn questions** like pages in a reader (ReadEra-style): ▼ first reveals the correction of an answered question, then goes to the next; ▲ goes back. Question pages only, key repeats ignored, switch in Settings. `(bd3f737)`
- **⬇ Mettre à jour l'app** (dashboard, Settings, command palette): opens the newest release APK in the browser; opening it updates in place and keeps progress. Still no INTERNET permission. `(bd3f737)`
- Settings: 🎯 Focus mode and 📱 Volume buttons switches, installed version shown. `(bd3f737)`
- Bundles the website as of `bd3f737` (touch layout, exam timer fix — see the website section below). `(bd3f737)`

### Changed
- Touch layout: Prev / Check / Next on their own big row; Reset, Auto, 🏷… in a smaller row well below, out of a thumb's way. `(bd3f737)`
- Reset / Clear need a second tap within 1.5 s on touch screens — one mis-tap next to Next used to wipe the answer. `(bd3f737)`

### Removed
- 🎯 Focus button in the question controls on touch screens (added in 1.3) — it got hit by mistake while going to the next question. Leave focus mode with the floating ✕ Focus; turn it on in Settings. `(bd3f737)`

### Fixed
- Tapping a web link with no browser installed could crash the app — `ActivityNotFoundException` not caught; now a toast. `(bd3f737)`

---

## 2026-10-29 — website: touch layout + exam timer

### Changed
- `html.touch-ui` (phones, tablets, the app): big Prev / Check / Next row apart from secondary actions, no 🎯 Focus button, two-tap Reset/Clear. Mouse/desktop layout unchanged. `(bd3f737)`
- Settings: 🎯 Focus mode switch (also `Z`). `(bd3f737)`

### Fixed
- Exam banner showed `29887968:00` (minutes since 1970) after reopening an exam from its link (reload, Back) — `examStartT` never set on the `?exam=N` path. Grading was unaffected (uses `startedAt`). `(bd3f737)`
- Floating ✕ Focus covered the topic tag / dashboard intro on phones — no room reserved for it. `(bd3f737)`

---

## 2026-10-29 — docs: CONTEXT, CHANGELOG, README, RELEASE

### Added
- `CHANGELOG.md` (this file, full rebuild from the first commit), a rewritten `CONTEXT.md`, a refreshed `README.md` with a real screenshot, and `RELEASE.md`. `(5cfb37a, 62786d7, b9142bc)`
- _Correction 2026-10-29: this entry sat under `[Unreleased]`; docs ship outside every version, so it moved here._

---

## [android v1.3] — 2026-10-29 — tag android-v1.3.0 (c98b689) ✅ known good

### Added
- 🎯 Focus and ▶ Auto buttons in the question controls; both stay visible in focus mode, so a phone needs no keyboard. `(132ab9a)`
- Bundles the website as of `132ab9a`: lesson filter (`C` / 🏷), refreshed Data page, responsive fixes (see the 2026-10-29 website section). `(132ab9a)`

### Changed
- **Breaking:** 1.3 can't install over 1.2 ("App not installed") — 1.2 and earlier used throwaway build-machine keys. Uninstall first (clears saved progress). `(132ab9a, 30f8eb8)`
- Every build now signs with the committed `android/qe-debug.keystore`, so later APKs update in place. Owner's choice (sideload-only app); APK re-signed, still versionCode 4. `(30f8eb8)`
- Focus mode is the default on phones only; tablets (smallest width ≥ 600 dp) keep the sidebar layout. `(132ab9a)`
- Back closes an open panel (filter, settings, palette, help) before leaving the page. `(132ab9a)`
- Window, status bar and nav bar use the site's dark `#0B1020` — no white flash at launch. `(132ab9a)`

### Fixed
- App's Data page was missing links added since 1.2 — the bundled `data.html` copy was never re-synced. `(132ab9a)`

---

## 2026-10-29 — website: lesson filter + tablet/phone pass

### Added
- **Lesson filter** inside each module (`C` / 🏷, training mode): pick curriculum lessons or sub-modules, see count + accuracy per lesson; `Shift+C` clears. `(132ab9a)`
- `tools/build-lessons.js` + `data/liste cours/lesson-aliases.json` map question topics → lessons (15,383 / 15,542 questions); bakes `data/_lessons.js`, run in CI. `(132ab9a)`
- 🎯 Focus toggle in the question controls; ▶ Auto no longer hidden in focus mode. `(132ab9a)`

### Changed
- Architectural: `assets/modules.js` entries gain `cur` (module name in the curriculum); every `modules/<slug>.html` loads `data/_lessons.js`; `sw.js` cache → `qe-v9`. `(132ab9a)`

### Fixed
- Top bar ran off the right edge on portrait tablets — it only wrapped below 600 px; now wraps ≤ 1100 px. `(132ab9a)`
- Stacked sidebar on tablets spread question chips over 5 huge columns — fixed column count; now auto-fills. `(132ab9a)`
- Dashboard scrolled sideways on phones (641 px wide at 390 px) — generic `.empty` padding (60 px) also hit the sparkline's `.sp.empty` bars. `(132ab9a)`

---

## 2026-10-11 → 2026-10-17 — Data page links

### Added
- Data page: S-ECN 1.0.7 (PC zip + Android apk), S-ECN Codex links, FMPM playlist archive, Osmosis Prime archive (closes #48). `(945a7a5, bdc3f37, 16def81)`

### Changed
- Architectural: Data page links moved from `app.js` into `data.html` as `window.QE_DATA_LINKS`; `bootData()` just renders them. `(9838f83)`
- Service worker: assets/data now network-first with a 3 s cache fallback (was stale-while-revalidate); `CACHE` → `qe-v8`. `(9838f83)`

### Fixed
- New links only appeared on the second reload after a deploy — stale-while-revalidate served the previous `app.js` once. `(9838f83)`

---

## [android v1.2] — 2026-09-07 — tag android-v20260909-100947 (c9591ee) ✅ known good

### Added
- High-yield PDFs/`.docx` bundled in the APK and opened in the device's viewer via `FileProvider` (a WebView can't render them). `(16572ce)`

### Fixed
- High-yield "Ouvrir ↗" dead-ended with `net::ERR_FILE_NOT_FOUND` and "Aperçu" showed a blank pane in the app — WebView has no PDF/Office viewer. "Aperçu" now shows an explanation page. `(16572ce)`

---

## [android v1.1] — 2026-09-06 — tag android-v20260906-195533 (26c25a5) ✅ known good

### Changed
- Focus mode on by default at first launch to use the phone screen; seeded by injecting one line into `app.js` as it's served, so the bundled copy stays an unmodified `cp`. `(769f3d4)`

---

## [android v1.0] — 2026-09-06 — tag android-v20260906-171508 (62fcfdf) ✅ known good

### Added
- Android app (`online.qe.mcqbank`): offline WebView wrapper around a bundled copy of the site, no network permission, external links open in the browser. `(bcb8124)`
- Manual GitHub workflow publishing `android/dist/qe-bank-debug.apk` as a Release (`release-apk.yml`); README download link via `releases/latest/download/qe-bank-debug.apk`. `(798c748, da0e995)`

---

## 2026-09-06 — planner

### Added
- `planner.html`: activity calendar, module × semester heatmap, daily study scheduler, data-health view, CSV export. `(bcb8124)`

---

## 2026-08-15 → 2026-08-20 — bug hunt + Data page

### Added
- `data.html` "Data — liens utiles": archives, drives, The Collection 22 linktree, YouTube channels & playlists. `(3690997, 2b4f222, 3800c13)`
- Playlist page: full S2–S10 video backup link. `(d67e9d4)`
- `tools/missing-corrections.js`: lists questions without an answer and builds a paste-ready AI prompt (`Correction probable` format). `(c700056)`

### Changed
- Playlist page: dropped the "(Teams)" label from S9 modules. `(7242a32)`

### Fixed
- Pressing `1`–`5` after closing the Ask-AI menu opened new AI tabs (several per keypress) — duplicate keydown listener never unbound. `(c700056)`
- Weakness analysis always said "No answers yet" on module pages and its links 404'd (`modules/modules/…`) — viewer pages didn't load `_topics.js`; hrefs not relative. `(c700056)`
- Playlist page couldn't open offline in the installed PWA — missing from the service-worker shell. `(c700056)`
- Pomodoro stuck at `0:00` with an empty ring on every load — a session that expired while closed stayed `running`. `(c700056)`

---

## 2026-06-12 → 2026-07-06 — content drops

### Added
- High-yield: "Ressources complémentaires" section. `(0bed569)`
- `playlist-fmpm.html`: S1–S10 YouTube/Teams playlist links from the FMPM PDF; added to the deploy staging list. `(b1a8a22, be1dd98, 599b6b0)`
- New exams: S7 Neuro-Neurochir and Hématologie-Oncologie session **2026 normale**. `(2c1f7ff, cf5aa9a, 57833d5)`
- High-yield analysis docs (PDF + `.docx`) for cardio, gastro, pneumo, pharmacologie, anapath, parasito/infectieux; later re-exported smaller. `(eefef3f, d507ab2, c65719e, 2a2c7cf, 1894ffb, 62d60a6, 0bc7db9, 5f06c88)`
- Source material: FMPM playlist PDFs, answer-sheet photos in `data/to add/` (not yet typed in), Anki idea notes. `(95dd598, 0deda88, 5e0acf8)`

### Fixed
- S9 playlist module names took the accent colour meant for the "(Teams)" tag. `(871cf03)`

---

## 2026-06-06 → 2026-06-07 — curriculum page + answers for every question

### Added
- `curriculum.html`: FMPM S1–S10 program as collapsible Module → Sub-module → Course trees, per-semester `.txt` download; baked by `tools/build-curriculum.js`. `(e6cc226, a73da83, 061ba34)`
- **"Correction probable"** — best-estimate answers for the 1,470 questions with no official key, shown with a "≈ probable" badge so they're never mistaken for the official answer. `(756d833)`
- Exam correction screen: previous/next exam footer. `(f9696b7)`
- High-yield: both "Open" and "Download" for every analysis doc. `(60f8972)`

### Changed
- 350 questions re-tagged from "Questions inclassifiables" to their most probable lesson (6 left as-is: they belong to another module). `(7034f94)`
- Architectural: curriculum sources moved into `data/liste cours/` and `curriculum data/` (from `New folder/` and `issues/`). `(6df8ad4)`

### Fixed
- S4 showed "Curriculum non disponible" after its `.txt` was added — page only read the stale bake; now re-reads the live `.txt` on a server. `(b606bd2)`

---

## 2026-06-01 → 2026-06-05 — AI report, high-yield page, review navigation

### Added
- `report.html`: pick modules → one Markdown AI prompt from all wrong/partial answers, with error stats, typology, high-yield notions and an on-page revision plan. `(7ddd6e1, 824b13e, 602e828, 62d64c0)`
- `high-yield.html` + `qe-analysis/<slug>/` folders + `tools/build-analysis.js` manifest; analysis docs for 15+ modules uploaded over the following days. `(84ae940, 9defa10, f219114, be9bb5a, fcb3649, 2869282, 584928b, 7679d8b, e09abd9, 74e1e3a, fda9504, 2beaf78)`
- Exam picker arrow-key navigation; dashboard "visible modules" toggle; per-question 📋 copy in exam review. `(0bc63de)`
- Exam correction screen: card navigation (`↑↓`/`J`/`K`) and `Alt+C` prompt copy for the hovered card. `(6d1f2d8)`
- Mobile/tablet responsive pass. `(7ddd6e1)`

### Fixed
- Exam-mode auto-advance countdown never reset between questions — `startTimer()` only lived in the training render; new `syncTimer()`. `(7f85027)`
- Copy-prompt threw on `file://` — `navigator.clipboard` unavailable in non-secure contexts; textarea fallback. `(66e5886)`
- Report kept showing wiped errors after a module reset (back button / other tab) — page restored from bfcache never re-ran. `(f0cf362)`

---

## 2026-05-31 — power features, CI, PWA

### Added
- Command palette (`Ctrl/⌘+K`), local learning analytics, focus mode (`Z`). `(5f66cce)`
- Exam answer sheet + official FMPM /20 grade (`BAREME`), per-module error report `.txt`, loadout ↔ pomodoro sync, home ordering. `(578e809)`
- Installable offline PWA (`sw.js` + `manifest.webmanifest`). `(5da5175)`
- `tools/check-data.js` validator + `how-to-add-new-exam.md`; `CONTEXT.md` and a human README. `(fba07c6, 4f9a690, df883d2)`
- CI: bakes data on push, commits it back, validates PRs with `--strict`; `.nojekyll` so Pages serves `_`-prefixed files. `(7e212ef, 3b68e34)`

### Changed
- Architectural: deployment switched to branch-based Pages, then back to GitHub Actions → Pages (`deploy.yml`). `(2836346, 2d7ea23)`

### Fixed
- 5 S9 answers ignored and glued onto option E — lines said `Correction proposée -`, parser only knows `Correction officielle -`; validator now flags it. `(63f8ebd)`
- Live site stopped updating after PRs #11/#12 — workflow swapped to one that only baked data, while Pages expected an Actions deploy. `(2d7ea23)`
- Names/questions containing `&`, `<`, `>` could break rendering — escaped in some paths only; now escaped everywhere. Plus SW caching and `NaN%` guards. `(c399c7a)`

### Security
- Consistent HTML-escaping of every data-derived value before `innerHTML` (exam names, topics, URLs) — closes markup injection from hand-edited `.txt`. `(c399c7a)`

---

## 2026-05-24 → 2026-05-25 — first trainer

### Added
- Keyboard-driven MCQ trainer over `data/*.txt`: dashboard by semester, per-module viewer, instant correction. `(e478428)`
- Works offline from a ZIP: questions pre-baked into `data/<slug>.data.js`, loaded with `<script>` tags. `(ec503de)`
- Exam mode (full paper, then correction). `(c13540b)`
- Reset progress per module/exam; collapsible exam groups; dashboard global stats + hover prefetch; weakness analysis per topic with jump to first wrong. `(4a8b543, d14b124, 0ee4f7a, a8be061)`

### Fixed
- Current-question chip lost its highlight once answered — `.correct`/`.wrong` CSS came after `.current`; now a ring that always wins. `(c13540b)`
- Exam tiles rendered twice and the ↗ link could start an exam — invalid nested `<a>`; plus stale timer firing mid-exam and `?exam=N` crash on an out-of-range cursor. `(e6bba3d)`

---

## 2026-05-24 — the first commit
- Project started: empty README, then the S5–S10 question `.txt` files uploaded through github.com. `(e13d884, 5542b30, c13dbd0, aafcf2d, 9e5c30c, 070bae7, ee14107)`

---

[Unreleased]: https://github.com/achma-learning/qe/compare/android-v1.4.0...HEAD
[android v1.4]: https://github.com/achma-learning/qe/compare/android-v1.3.0...android-v1.4.0
[android v1.3]: https://github.com/achma-learning/qe/compare/android-v20260909-100947...android-v1.3.0
[android v1.2]: https://github.com/achma-learning/qe/compare/android-v20260906-195533...android-v20260909-100947
[android v1.1]: https://github.com/achma-learning/qe/compare/android-v20260906-171508...android-v20260906-195533
[android v1.0]: https://github.com/achma-learning/qe/releases/tag/android-v20260906-171508
