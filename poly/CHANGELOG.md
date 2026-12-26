# Changelog — Poly d'exam

All notable changes to the printable exam PDFs (`poly/`) are documented here. The site and the question bank have their own history: [`../CHANGELOG.md`](../CHANGELOG.md).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The PDFs have no version number: they ship with the website on every merge to `main`, so releases are dated and carry their pull request.

**How to read this:**
- Newest first. Entries explain symptom + cause, not just "fixed."
- Paths are the current ones, also in entries older than the `poly/` folder.
- What is still missing (scans, answer keys) is listed under "Known gaps" of each semester, and summed up in [`CONTEXT.md`](./CONTEXT.md).
- Last known-good release: search for `✅`.

---

## [Unreleased]

### Added
- ☑️ **`to-do.md`: everything still missing, as boxes to tick**, by semester and module: exams, scans, answer sheets, pages. Built from the session lists of the 22 modules, 2014 to 2026, two sessions a year. A « ? » marks a session that no module of the semester has. It replaces the paragraph of `CONTEXT.md`, which named only part of the missing exams.
- 📄 **Examens S5 imprimables** — `poly/pdf/s5/`: Anatomie pathologique (20 sessions), Parasitologie – Mycologie – Maladies infectieuses (27), Pharmacologie (25), Radiologie (21), from 2014 to 2026, same design, editions Texte and Original. 85 MB for 8 files. Every semester from S5 to S10 is now on poly.html: 22 modules, 44 PDFs.
  - **39 papers are not in the bank** and were typed from the scans (Anapath 7, Parasitologie 14, Pharmacologie 11, Radiologie 7), with two OCR engines and a reading on the image; the 54 others come from the bank, compared with their scan.
  - **Two papers without any sheet got a partial key** (« Partiel » on the contents page): Parasitologie 3e exceptionnelle novembre 2024 (34 answers of 50) and Pharmacologie 3e exceptionnelle décembre 2024 (32). Each answer comes from a word-for-word identical question with an official key, and the grid names that session and question. The other boxes stay grey.
  - A « Note QE » is printed under the sheet where the bank keeps a better answer or where a mark is doubtful (Anapath janvier 2023 and janvier 2017, Radiologie juin 2019 Q49…).
  - **Known gaps:** no scan of janvier 2025 and janvier 2026 (typeset from the bank, labelled « recomposé »); Radiologie juin 2023 lacks page 4 (questions 27–35: the source has a pharmacology page there); the four 1re exceptionnelle 2024 sheets were made by students and say so; three Anapath essay papers have no key; Anapath janvier 2026 Q35 has no answer. The 2025 toxicology paper labelled S6 is left out.

### Fixed
- 🐛 **Stray letters removed from 21 typed papers of S6, S7, S8 and S10, Texte edition (42 lines).** OCR had read students' ticks as text (« une dysphagie V/ », « Les pollens vi », « La profession Gp »), glued the next option's letter to the line (« critères de Camitta B », Hématologie décembre 2024) or a section title to the last option (« Une ostéoporose EPREUVE DE READAPTATION FONCTIONNELLE »). One word was cut (« n'anticorps » → « Un anticorps ») and one arrow lost (« ADN viral ↑↑ »).
  - Cause: the check compared each line with the **whole** paper, so a wrong ending found elsewhere on the page passed. All 185 typed papers were checked again, each option against the scan lines under its own question, and the endings where the two OCR engines disagree were read on the image. No option was missing and no answer letter is affected.
- 📐 **The one-page course list no longer overflows** when a module has many groups (S5 Radiologie, 36 cours in 6 groups): the groups go to two columns. Caught by `verifie.py` before release.

### Changed
- 🔗 **The QR code of every PDF now opens the answer sheet on the Internet Archive** (`https://archive.org/download/fmpm-training-paper-qcm/training%20paper%20QCM.pdf`, uploaded by the owner; compared with ours: same sheet). Only `FEUILLE_ARCHIVE` in `../assets/app.js` changed: the PDFs already printed or downloaded follow, because their QR code goes through `feuille.html?qr`. The address of a single server (`ia600504.us.archive.org`) is not used: it can change.

---

## 2026-12-25 — S7 and S8, validation guide, text editions without scans, `poly/` folder (PR #89) ✅

### Added
- 📁 **One folder for everything: `poly/`** (owner's request), with this file, a README and a CONTEXT. The PDFs moved from `docs/examens-<sem>/` to `pdf/<sem>/`, the typed papers from `tools/examens/<sem>/sujets/` to `sujets/<sem>/`, the builder from `tools/examens/` to `outils/`.
  - Links already shared keep working: `404.html` forwards `docs/examens-<sem>/<file>.pdf` to the new address, and `/poly/` opens the page.
  - The table of PDFs in the README is written by `outils/index.py`, so it follows every rebuild.
- 🎯 **« Guide de validation », page 3 of every poly (S6–S10, both editions).** One page written for each module: how it is organised (one exam, or 2–3 sub-modules inside the same 50 questions), how many good answers give 10/20 and 7/20 for the whole paper and for each sub-module, how to validate, how to use the hour (answer in 45–50 min, keep 10 min to check), and four steps to train with a real answer sheet. It has its own line on the contents page, a « Programme » button and a bookmark.
  - Thresholds are the faculty's marking scale (50, 40, 30 or 20 questions). For other sizes (25, 10, 7…) the page gives an estimate, marked « ≈ », and says how it was made: 60 % of good answers for 10/20, 65 % under 20 questions.
  - Rules come from the « Règlement des études et des évaluations » (articles 28–32) and the « La réforme médicale, quelques questions pratiques » poster: no compensation between sub-modules, a sub-module under 7/20 is retaken, two modules at most compensated at the end of the year.
  - Texts and splits are in `poly/outils/validation.py`; the scale is read from `assets/app.js`, so site and PDFs cannot differ. `verifie.py` checks the thresholds, the links and decodes the QR code.
- 📝 **`feuille.html`, the A4 answer sheet (Q1–Q50, A–E)**: print or download, linked from poly.html and the command palette. The QR code of every guide opens it. The download is now a clean vector PDF (`docs/validation/feuille-reponses-qcm.pdf`, 4 KB). The QR address is ours on purpose: `FEUILLE_ARCHIVE` in `app.js` decides where scanned visitors go, without reprinting any PDF.
- 📄 **Examens S8 imprimables** — `poly/pdf/s8/`: Anatomie pathologique spéciale (27 sessions), Appareil locomoteur (22), Immunopathologie – Génétique – Maladies de système (32), from 2015 to 2025, original and text editions (44 of the 81 sessions typeset from the bank, with 17 family trees taken from the scans). 70 MB for 6 files. S8 now appears on poly.html.
  - **37 papers exist as scans but are not in the bank**, printed as scans in both editions: the 13 older Anapath papers (spéciale I and II, 2015–2019, 3 of them essay papers); Locomoteur septembre 2025, both 2019 sessions, juin 2017, 2016 and 2015; Immuno septembre 2025, juin 2023, 4e exceptionnelle 2024, Génétique juin 2017 to 2015, and the 8 « Maladies systémiques » papers of 2015–2018.
  - **Known gaps:** no key for 11 papers; the student keys (Locomoteur 2e exceptionnelle 2024, Immuno 2024 ×4 and 1re session 2019) are labelled as such; the last page of Immuno juillet 2020 (questions 38–50) is missing everywhere. The black Anapath sheet of janvier 2022 was read box by box (50/50 identical to the bank) and typeset.
- 📄 **Examens S7 imprimables** — `poly/pdf/s7/`: Dermatologie-Endocrinologie (15 sessions), Hématologie-Oncologie (16), Maladies de l'enfant (18), Neurologie-Neurochirurgie (21), from 2017 to 2026, same design as the other semesters, original and text editions (54 of the 70 sessions typeset from the bank). S7 now appears on poly.html.
  - **Much lighter:** the 8 files weigh 52 MB (S6: 142 MB for 6). Text pages are pure black and white at 300 dpi, sharper in print; correction sheets, pages with very pale ink and clinical photos stay in grey (`LEGER`, `scans.py`).
  - **16 papers exist as scans but are not in the bank** (800 questions), printed as scans in both editions: Dermato octobre and décembre 2024, janvier 2023, juin 2022; Hémato septembre 2025, décembre 2024, juin 2023; Enfant décembre 2024, juin 2023, juin 2022, juillet 2020; Neuro septembre 2025, décembre 2024, juillet 2023, juillet 2022, juin 2021.
  - **Known gaps:** no scan of the 2026 normal session nor of 2017–2019 (typeset from the bank, labelled « recomposé »); no key for the four décembre 2024 papers (blank grids); the four octobre 2024 keys were proposed by students, the faculty published none, and the page says so. Four photos of Dermato 2026 and three of Dermato juillet 2024 are missing from the sources.

### Changed
- 📝 **The guide says « compensation » for the 7/20 threshold** (it said « plancher »), in every PDF and in the S9 report (`docs/rapport-s9/`).
- 📝 **Poly d'exam, édition Texte: no scanned question page any more, S6 to S10.** The 146 papers that the bank does not have (S6 25, S7 16, S8 37, S9 29, S10 39) are now real text, typed from the original scan: two OCR engines compared word by word, the bank used as third voice when it has the same question, then doubtful lines read on the image. Correction sheets stay scans, as the faculty published them.
  - Photos, ECGs and family trees that a question needs are cut from the scan and placed under it.
  - Each of these papers says on its first page that it is a transcription. Text left unreadable on the scan is marked, never guessed (three question stems in all: S7 Enfant juillet 2020 Q22, S9 Santé mentale juin 2018 Q30, S10 Synthèse juin 2016 Q22).
  - Each paper is one text file in `poly/sujets/<sem>/`; `verifie.py` now fails if a Texte PDF still has a scanned question page or if one transcribed line is missing on the page.

### Fixed
- 🔍 **The 243 papers typeset from the question bank were compared with their original scans** (S6–S10), line by line, with two OCR engines; every line the readers could not confirm was looked at on the image. The bank and the PDFs were corrected together; the detail is in [`../CHANGELOG.md`](../CHANGELOG.md). What changes on paper:
  - **15 questions had their propositions in the wrong order**, so the letters did not match the correction sheet printed after the paper (for example Synthèse Mai 2023 Q47, Néphro Juin 2020 Q12, Neuro Octobre 2024 Q29, Anapath Normal 2025 Q14).
  - **One question was not the printed one:** Enfant octobre 2024 Q49 showed a Hématologie question of the same session.
  - Wrong numbers and words that change the meaning (« Hb 3,4 » printed as 6,4, « pancréatite » as « péritonite », « PCP ≤ 15 »…).
  - Two new « Note QE » under a sheet: Cardio 2e session 2020 Q47 (line unreadable) and Locomoteur décembre 2024 Q9 (the sheet ticks C where two other official keys tick B). The note of Locomoteur janvier 2020 now says which proposition the sheet forgets.
- 🐛 **Two mistakes in the S6 PDFs already online:** the « Rattrapage 2025 » papers carried the header of the S9 psychiatry exam, and one page of the digestive paper of janvier 2016 (questions 48–50) was printed in juin 2017.

---

## 2026-12-24 — S6, course list, buttons on the left (PR #87, #88) ✅

### Added
- 📄 **Examens S6 imprimables** — `poly/pdf/s6/`: Pathologie cardiovasculaire (27 sessions), digestive (24), respiratoire (22), from 2014 to 2025, same design as S9 and S10, original and text editions (48 sessions typeset from the bank).
  - The correction sheets are the original ones. Three cardio sheets were unreadable and are typeset, and say so: Juin 2021 and 2e session 2020 from the bank (checked box by box against the sheet), Mai 2018 (3e année) read from an enlarged photo (3 boxes marked « ~ peu lisible », Q35 cancelled).
  - Seven more dark or tilted sheets were cleaned, cropped or straightened (`FORT`, `TAMPONS`, `CADRES` in `s6/sessions.py`).
  - Juin 2025 and Rattrapage 2025 are typeset from the bank, without scan. Student or probable keys are labelled: Cardio and Pneumo novembre 2024, Cardio and Digestif Rattrapage 2025.
  - **Missing papers:** scans of Juin 2025 and Rattrapage 2025 (Pneumo Rattrapage 2025 is missing entirely); every 2026 session; Pneumo exceptionnelle septembre/octobre 2024; Digestif and Pneumo 2e session 2022; Digestif 2e session 2020; Cardio, Digestif and Pneumo juin 2018; Pneumo juin 2017; official sheets of Cardio and Pneumo novembre 2024. Digestif Rattrapage 2025 has no Q50, Digestif Juin 2025 Q44 has no answer.
- 📚 **Page « Programme du module » in all 22 exam PDFs** (S6, S9, S10), right after the contents page: the courses of the module without the professors' names, a box to tick, and how many bank questions fell on each course.

### Changed
- 👈 **Exam PDFs, phone reading:** the Sommaire / Sujet / Corrigé buttons are now on the left of every page and the session on the right, because the phone's scroll bar covered the buttons.

### Fixed
- 🖨️ **S6 Original PDFs, wrong header:** the typeset « Rattrapage 2025 » paper of Cardio and Digestif was headed « Épreuve de santé mentale, 5ème année », the S9 header. Cause: `build.py` picked the header by session title alone; it now does so for S9 only. Both PDFs rebuilt. The Texte editions were right.

---

## 2026-12-24 — buttons that work on every page (PR #86)

### Fixed
- 🔘 **Exam PDFs: the « Sommaire », « Sujet » and « Corrigé » buttons did nothing after the first page** in some readers (all 16 files, S9 and S10). Cause: saving with `garbage=4` merged identical link objects, so one « Sommaire » link was shared by up to 223 pages; ISO 32000 (12.5.2) allows a link on one page only, and strict readers activate it once. Fix: `liens_uniques()` in `poly/outils/build.py` gives each link its page (`/P`) and its own name. The tap area is also twice as high, for phones. `verifie.py` now fails on a shared link and clicks every button with PDFium.
  - The S9 rebuild also gives 14 typeset pages of the original edition the layout of the text edition: clinical case first, then the numbered question.

---

## 2026-12-24 — first PDFs: S9 and S10, and the page poly.html (PR #84, #85)

### Added
- 🖨️ **poly.html, « Poly d'exam »** — new page, also in the top bar and the command palette: every exam of a module in one printable A4 black-and-white PDF, by semester, in up to three versions (Texte, Original, Par cours — the last one shows « bientôt »). Open, download or share the link. S9 and S10 are there.
  - The PDFs are deployed with the site (`poly/pdf/`), never cached by the service worker nor bundled in the Android app, which opens them online.
  - The list is `data/_poly.js`, generated by `poly/outils/index.py`.
- 📄 **Examens S10 imprimables** — `poly/pdf/s10/`: Médecine légale, Néphrologie-Urologie, Santé publique, Synthèse thérapeutique, 95 sessions from 2014 to 2026, same design as S9, original and text editions (56 sessions typeset from the bank).
  - 180 lines of the S10 bank had OCR typos corrected (e.g. PTa, 4RHZE/5RH, voie canalaire, doses). Those edits changed no official answer.
  - 30 very grey or speckled pages get a stronger cleaning (`FORT` in `s10/sessions.py`). The Synthèse Juillet 2018 sheet was almost black: its 50 answers were measured box by box and typeset, 4 of them marked « ~ peu lisible ».
  - Known gaps: Synthèse Juillet 2024 page 3 is missing from the scan and was typeset from the bank; Synthèse Septembre 2025 has no official sheet (22 answers of 40, from identical questions); the October and November 2024 sheets of Médecine légale and Santé publique are student copies, labelled as such; 11 sessions have no correction (essay papers, and Médecine légale Janvier 2015); no Rattrapage 2026 paper for these two modules.
  - Sheet vs bank: the 10 answers that differed were re-read box by box and settled (bank session names in brackets when different).
    - **Bank corrected:** Néphro-uro Juin 2022 Q29 BDE → BD, Juin 2024 (Mai 2024) Q6 ABE → ABD; Synthèse Mai 2023 Q23 D → C; Santé publique Mai 2023 Q49 CD → BCD and Q44 ACE → CE (rectifications typed under the sheet; Q44 is an 11th case found while re-reading).
    - **Bank kept, explained in a « Note QE » printed under the sheet:** Médecine légale Juillet 2020 (Mai 2020) Q43 and Mai 2021 Q42 = CD (the sheet ticks D and E « aucune réponse n'est juste », which contradict each other; the Juin 2024 sheet gives CD for the same question); Santé publique Janvier 2021 (Mai 2021) Q50 = Faux (the paper prints « C. Vrai, D. Faux »); Synthèse Septembre 2020 (Juin 2020) Q45 = D (the sheet ticks the true ones, the question asks for the false one).
    - **No tick on the sheet, so « probable »:** Médecine légale Janvier 2018 (Mai 2018) Q11 = E (was marked official), Synthèse Juin 2026 Q27 = AD.
  - 8 questions cancelled on the official sheets are now marked « Annulée » in the bank: Médecine légale Mai 2023 Q24, Q29; Santé publique Mai 2023 Q11, Q28; Synthèse Mai 2022 Q40, Mai 2024 Q19, Q26, Q39.
- 📄 **Examens S9 imprimables** — `poly/pdf/s9/`: one PDF per module (ORL, Gynéco, Santé mentale, Urgences), in two editions, 102 past sessions from 2013 to 2026, each paper followed by its correction sheet. Deployed for poly.html.
  - One-page contents with clickable buttons, bookmarks, Sommaire / Sujet / Corrigé buttons on every page, invisible OCR text for search, black-and-white logos.
  - Original scans keep their layout and are only cleaned for printing. Papers with no scan, or an unreadable one, are typeset in the faculty's layout and say so on the page.
  - Two editions: original scans (`S9_Examens_*.pdf`), and a crisp text one (`*_Texte.pdf`) typeset from `data/s9/*.txt` for the 70 sessions the bank holds. The text was compared with the scans: same order and numbering; 79 lines of the S9 bank with OCR typos were corrected, two of which reversed the meaning (hypo → hyper: gynéco Février 2025 Q11 D, Février 2020 Q3 B). No official answer changed.
  - Known gaps: ORL Mai 2015 Q1–12 and Santé mentale Juin 2013 Q26–34 were missing from the scans; 3 sessions have no correction, 8 only a partial one, and Santé mentale octobre 2024 only a probable (unofficial) one.
  - Built by `poly/outils/` (first named `tools/examens-s9/`) (own README; the source scans are not in the repo).
