# How to add a new exam

You add exams by **editing the plain `.txt` files** in the `data/sX/` folders — exactly like you guessed. No app, no database. This guide shows the exact format, the few rules that actually matter, and a one-command check so a stray space never silently eats a question.

---

## TL;DR (3 steps)

1. Open the right file, e.g. `data/s6/Cardio - Ccv.txt`, and paste your new exam at the **bottom** (format below).
2. Run the checker: **`node tools/check-data.js`** → fix anything it flags.
3. Rebuild + refresh: **`node tools/build-data.js`**, then reload the page.

That's it. Steps 2 and 3 need [Node](https://nodejs.org) installed.

---

## Where the files are

```
data/
  s5/  Anatomie Pathologique.txt   Pharmacologie.txt   …
  s6/  Cardio - Ccv.txt            Gastro - Viscérale.txt   …
  …
```

Each `.txt` is **one module** and holds **many exams**. To add an exam to a module, edit that module's `.txt`. (To add a brand-new *module*, see the last section.)

---

## The format (copy this template)

Paste this at the end of the file and edit it. The `---` line, the question, its options, and the correction are the whole pattern — repeat per question.

```text
---

Juin 2025 (Correction officielle) : https://www.e-qe.online/exam/xxxxxxxx

Juin 2025 Q1 - Cardiologie

Patient de 60 ans, douleur thoracique depuis 2 heures. Le diagnostic
le plus probable est :

A] Syndrome coronarien aigu
B] Péricardite
C] Embolie pulmonaire
D] Dissection aortique
E] Reflux gastro-œsophagien

Correction officielle - Juin 2025 Q1 - Cardiologie = A

Juin 2025 Q2 - Cardiologie

Deuxième question…

A] …
B] …

Correction officielle - Juin 2025 Q2 - Cardiologie = B C
```

Piece by piece:

- **`---`** — a line of three or more dashes. Starts a new exam block.
- **URL line** *(optional)* — `<Exam> (Correction officielle) : https://…`. Lets the app link out to the official correction. `(Correction collective)` works too.
- **Question header** — `<Exam> Q<number> - <Topic>`. The `- <Topic>` part is optional (topics power the weakness analysis, so they're worth adding).
- **Question text** — one or more lines, right under the header.
- **Options** — one per line, starting with `A]` `B]` `C]` … (`A.` or `A)` also work). Up to `E`.
- **Correction** *(optional)* — `Correction officielle - <Exam> Q<number> = <letters>`. List every correct letter: `A`, or `A C`, or `ACE` — all fine.
  - **Several accepted answers:** separate them with `|`, the main one first: `= B,C,D,E | B,C,D`. Each one counts as fully correct.
  - **Question annulled by the faculty:** add `(Annulée)` after the key, e.g. `= A,C,D,E (Annulée)`, or write just `= Annulée` when there is no key. The question is still corrected and scored normally, with a dark « Question annulée » banner above it.

A question with **no** correction line still works; it just won't count toward your accuracy (the app marks it "no official answer" on purpose).

---

## The 4 rules that actually matter

Most things are forgiving (see below), but these will bite:

1. **The correction's exam name + Q number must match the question's *exactly*** — same spelling, capitals, and spaces. `Correction officielle - Juin2025 Q1` (missing space) will **not** attach to `Juin 2025 Q1`. The answer just vanishes with no error. ← this is the #1 mistake.
2. **There must be a `---` (or a URL line) above your first question** in the file. Existing files already have one, so this only matters if you start a fresh file.
3. **Each option starts at the very start of the line:** `A]` — not `A ]` (no space before the bracket), and no spaces before the `A`.
4. **The header needs a capital `Q` then the number:** `Q1`, `Q12` (a space like `Q 1` is okay).

---

## Will a space break it? (forgiving vs strict)

**Forgiving — go ahead:**
- Leading/trailing spaces on any line (trimmed automatically).
- Blank lines between things — any number, anywhere.
- Spaces around `=`, `-`, and `Q` (`Q1`, `Q 1`, ` = A C ` all fine).
- Writing correct answers as `ACE`, `A C E`, or `A, C, E`.
- Decorative stuff at the top of the file (the title and the "= 50 Questions" tallies) — the app ignores everything above the first `---`.

**Strict — see the 4 rules above:** the correction's exam name/number match, the `---` before the first question, the option-line start, and the `Q<number>` in the header.

You don't have to memorise this — the checker catches all of it.

---

## Check it before you ship

```bash
node tools/check-data.js            # check everything
node tools/check-data.js cardio     # just files matching "cardio"
```

It parses your files with the **same parser the website uses** and flags the silent mistakes:

| Warning | What it means | Fix |
|---|---|---|
| **orphan correction** (line N) | A `Correction officielle …` line didn't attach to any question | Make the exam name + Q number match the question's header exactly |
| **unrecognized correction** (line N) | A line starts with "Correction" but isn't `Correction officielle - …` (e.g. `Correction proposée`). It's dropped **and** swallowed into the option above it | Use exactly `Correction officielle - <Exam> Q<n> = <letters>` |
| **option letters out of sequence** | Options came out like `[A B D]` — one didn't parse | Check the missing letter's line starts with `C]` at the line start |
| **malformed option** (line N) | A space before the bracket (`A ]`) stops it parsing as an option | Write `A]`, not `A ]` |
| **too few options** | A question has < 2 options — an option line didn't parse | Make sure each starts with `A]` `B]` … at the line start |
| **question before the first "---"** | Text above the first separator is ignored | Add a `---` line above your first question |
| **duplicate question** | Two questions share the same exam + Q number | Renumber one of them |

`✓ all clear` means you're good to build. Add `--strict` (`node tools/check-data.js --strict`) to make it exit with an error if anything's wrong — that's what CI uses.

---

## Added an exam but don't have the answer key?

A question with no correction line still works — it just never counts toward your accuracy. To fill the gaps with an AI, let the tool build the prompt for you so the reply comes back in a format that actually attaches:

```bash
node tools/missing-corrections.js              # how many are unanswered, per module
node tools/missing-corrections.js --prompt     # print the prompt to paste into an AI
node tools/missing-corrections.js --prompt --out prompt.txt
node tools/missing-corrections.js --prompt --limit 25    # split a big batch
```

The prompt hands over each unanswered question with its options and demands one line back per question, in exactly this shape:

```text
Correction probable - Juin 2025 Q2 = A C
```

**`Correction probable`, not `Correction officielle`** — an AI's answer is an estimate, not the faculty's key. The parser understands both; questions answered this way get badged **≈ probable** in the app, so an estimate can never be mistaken for an official correction later.

Paste the reply lines back under their questions, then run the usual two commands:

```bash
node tools/check-data.js     # catches any line whose exam name / Q number didn't match
node tools/build-data.js
```

---

## See your changes — online and offline

**If you edit on github.com (or just push to `main`):** commit your `.txt` change and you're done. A GitHub Action re-bakes the data and commits it back; GitHub Pages then redeploys the site on its own, so the **live website** shows your new questions. No Node needed.

**If you edit locally:** run the build yourself, then refresh —

```bash
node tools/check-data.js     # make sure nothing's wrong
node tools/build-data.js     # bake .txt → data/*.data.js
```

Refreshing is required: the site loads the pre-baked `data/<module>.data.js` (so it works offline), **not** the raw `.txt`. Commit **both** the `.txt` and the regenerated `data/*` files.

> **One-time setup (do this once, in your repo's Settings):**
> - **Pages → Build and deployment → Source → "GitHub Actions".** This is the switch the live site needs: every push to `main` runs the build-&-deploy workflow and publishes the site. Watch it in the **Actions** tab.
> - *(Optional)* **Actions → General → Workflow permissions → "Read and write".** Lets the workflow also commit the re-baked `data/*` back so the offline ZIP stays current. Skip it and the live site still updates — only the committed baked data lags.

**Use it offline / install it:** open the live site once, then your browser's **Install** button (address-bar icon, or "Add to Home Screen" on phones) installs it like an app — after that it opens and works with no internet. The downloaded ZIP also works fully offline: just open `index.html`.

---

## Adding a whole new module (new subject)

Adding an exam to an existing subject is the common case (above). To add a *new subject* (a new `.txt`), there are three extra wiring steps:

1. Create `data/sX/Your Subject.txt` with your exams (same format).
2. Add one line to `assets/modules.js` — `{ sem, slug, name, file, cur }` — matching the pattern of the entries already there. `cur` is the module's name exactly as it appears in the curriculum (`data/liste cours/curriculum_FMPM_S1-S10.txt`); it powers the "filter by lesson" (🏷 / `C`) inside the module.
3. Create `modules/<slug>.html` by copying an existing one and changing the title, the `data-module="<slug>"`, and the `data/<slug>.data.js` path.

Then run `node tools/check-data.js`, `node tools/build-data.js` and `node tools/build-lessons.js` as usual. (More detail in [`CONTEXT.md`](./CONTEXT.md).)

## Lesson filter: when a topic lands in "Autres thèmes"

Inside a module, `C` (or the 🏷 button) filters questions by **curriculum lesson**. `tools/build-lessons.js` maps each question's topic (the text after `Q<n> - `) onto the lessons of that module in the curriculum — by fuzzy name match, plus abbreviations ("RAA", "mvte"). A topic it can't place still shows up, under "Autres thèmes".

To fix one, add it to `data/liste cours/lesson-aliases.json` under the module's slug:

```json
"s6-cardio-ccv": {
  "Rao": "Rétrécissement aortique",
  "Pathologies traumatiques": ["Traumatismes du rachis cervical", "Traumatismes crânio-encéphaliques"],
  "Neurochirurgie": "Neurochirurgie",
  "toxico": null
}
```

A target is a lesson name, a sub-module name (= the whole group), a list, or `null` (keep it in "Autres thèmes"). Then `node tools/build-lessons.js --report` shows every topic and where it went. CI runs the build on push to `main`.

If the module is classified question by question (`data/liste cours/classification/<slug>.json`), the new exam's questions fall back to the topic mapping until they're classified too. `node tools/classify-check.js <slug>` lists the missing ones. `node tools/classify-prep.js <slug> --only-missing` makes worksheets for just those questions. See `data/liste cours/README.md`.
