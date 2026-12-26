# Poly d'exam — AI Context File
_Last synced: 2026-12-25_

Read the root [`../CONTEXT.md`](../CONTEXT.md) first for the site and the question bank. This file covers only `poly/`.

## 1. What This Is (Plain English)
- **In one sentence:** printable A4 black-and-white PDFs with every past exam of a module, each paper followed by its correction sheet, for S5 to S10 of FMPM (Marrakech).
- **Why it exists:** the owner and classmates revise on paper; the old compilations are dark phone scans, unsorted and incomplete.
- **Three editions planned per module:** **Texte** (questions typeset), **Original** (the faculty's pages, cleaned), **« Par cours »** (text only, grouped by lesson; not built yet).
- **Where people get them:** the page `../poly.html`, linked from the top bar of the site.

## 2. How To Run It
- **Build:** `python3 poly/outils/build.py <s5|s6|s7|s8|s9|s10> <work dir> [modules] [--texte]` → `poly/pdf/<sem>/`. Needs pymupdf, pypdfium2, pillow, numpy, scipy, Node + Playwright, and `<work dir>/src` + `<work dir>/ocr` (the scans and their OCR layer, **not in the repo**).
- **Check:** `python3 poly/outils/verifie.py <sem> <work dir> [modules]` — run it after every build, both editions.
- **List for the page and the README:** `python3 poly/outils/index.py` → `../data/_poly.js` + the table of `README.md`. Then copy `data/_poly.js` to `android/app/src/main/assets/data/`.
- **Order matters:** rebuild the bank data first (`node tools/build-data.js`), then the PDFs. Never rebuild the bank while a PDF is being built: `build.py` reads `data/<slug>.data.js` at start.
- **Deploy:** merge to `main`; `.github/workflows/deploy.yml` publishes `poly/pdf/` and `poly/index.html` only.

## 3. Folder Map
- `pdf/<sem>/` — the PDFs. File names are public addresses: never rename one without a redirect in `../404.html`.
- `sujets/<sem>/<module>/<session>.txt` — 185 papers the bank does not have (S5 39, S6 25, S7 16, S8 37, S9 29, S10 39), typed from the scans. Format: `outils/README.md`.
- `outils/` — `build.py`, `scans.py` (cleaning), `validation.py` (page 3), `verifie.py`, `index.py`, `commun/` (logos, QR), and one folder per semester: `sessions.py` (order, pages, source of each key, `NOTES`), `entetes.py` (headers, figures, layout fixes), `data/` (keys read by hand).
- `to-do.md` — what is still missing, as boxes to tick.
- `index.html` — sends `/poly/` to `poly.html`.
- Outside: `../poly.html` + `bootPoly()` in `../assets/app.js`, `../data/_poly.js` (generated), `../feuille.html` (answer sheet behind the QR code), the `/poly/pdf/` rule in `../sw.js` (never cached).

## 4. Rules (owner's decisions)
- **Texte edition: no scanned question page, ever.** Only the official correction sheet stays a scan. Photos, ECGs and family trees are cut out and placed under their question.
- **Source order:** the original scan first, the `.txt` bank second. When both agree, keep the text; when they differ, look at the image and keep the most probable reading. Unreadable text is marked, never guessed.
- **Answers:** the bank follows the official sheet. If the sheet contradicts itself or the same question elsewhere, keep the better answer and print a « Note QE » (`NOTES`). When the faculty contradicts itself between years, each paper keeps its own key. Student keys are labelled as such.
- **Same layout as the faculty's papers**, black-and-white logos, no colours. From Hamza's annales take the idea (clean question pages, clickable contents), not the design.
- **Pages 1–3 are fixed:** one-page Sommaire, Programme du module, Guide de validation.
- **No professor's name** in the course list nor in typeset headers.
- **Buttons at the top left, session at the top right** (the phone's scroll bar covers the right edge); the Sommaire page has none. Every button must work on every page, not only the first.
- **Wording:** the 7/20 threshold is called « compensation », not « plancher ».
- Anything recomposed says so on the page. It is a study aid, not an official document.

## 5. Validation Guide (page 3)
- Rules come from the « Règlement des études et des évaluations » (art. 28–32) and the poster « La réforme médicale » (`../docs/validation/`). A module is validated at 10/20 with no sub-module under 7/20; at year end at most two modules can be compensated, each ≥ 7/20.
- Good answers needed for 10/20 and 7/20, official scale: 50 questions 30 and 22; 40 questions 22 and 18; 30 questions 18 and 15; 20 questions 13 and 11. Other sizes are estimates, marked « ≈ ».
- **Open point:** the site's exam mode grades S9 sub-modules in proportion (Urgences 20/40), the guide uses the official scale (22/40), which is stricter. The owner has not chosen yet.

## 6. Fragile Bits & Landmines
- **One link object per page.** `garbage=4` merges identical links, and strict readers then activate them once only. `liens_uniques()` must run before every save.
- **Option order.** The bank had 14 S6–S10 questions with shuffled options, so the official letters pointed at the wrong sentences. Compare the order with the scan before trusting a key.
- **Marks on the paper become letters.** OCR reads a tick as « V/ », « ff » or « Gp », and glues the next option's letter or a section title to the end of a line. After typing a paper, compare each option with the scan lines under **its own** question, not with the whole paper (that is how « L'âge » passed for « La taille »).
- **The one-page course list** switches to two columns per group when it would overflow (S5 Radiologie: 36 cours in 6 groups).
- **Session names differ** between the bank and the printed papers (all of 2024 in S6, for example). The mapping is in `entetes.py`.
- **The cleaning cache** (`<work dir>/cache/`) follows `scans.py` only: delete a page's cache after changing `FORT`, `TAMPONS` or `CADRES`.
- **Renaming an exam in a `.txt`** also means renaming its keys in `data/liste cours/classification/<slug>.json`.
- **Size:** GitHub Pages allows 1 GB for the whole site; `.git` also keeps every version of every PDF. Group fixes and rebuild once. New semesters use `LEGER = True` (pure black and white pages, five times lighter).
- **Old addresses:** the PDFs were in `docs/examens-<sem>/` until December 2026; `../404.html` forwards those links.

## 7. Current State
- **Done:** S5, S6, S7, S8, S9, S10 (22 modules), editions Texte and Original (table in [`README.md`](./README.md)).
- **Next:**
  1. **« Par cours » edition** (`*_Par-cours.pdf`; `index.py` and the page already expect it): bank text grouped by lesson with the per-question classification.
  2. To decide with the owner: add the 185 typed papers to the question bank.
- **Missing exams, scans, answer sheets and pages:** all in [`to-do.md`](./to-do.md), by semester and module (also the 3 unreadable questions). It is the only list: never copy it here.
- **Left out on purpose:** the « Toxicologie » paper of 2025 (40 questions, in the Pharmacologie bank as « toxico pharma s6 2025 N »), a paper labelled S6.

## 8. Update Protocol
> **For the AI Assistant:** when `poly/` changes, rewrite this file (do not append), refresh the `_Last synced_` date, add the change to [`CHANGELOG.md`](./CHANGELOG.md), run `outils/index.py` so the README table follows, and tick what the change brings in [`to-do.md`](./to-do.md). Keep the root `CONTEXT.md` to a pointer and one status line.
