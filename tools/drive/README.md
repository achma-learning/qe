# Google Drive course links

Links every curriculum cours to its files in the shared FMPM Drives, for the
"📄 Cours" buttons (Training, Condensé, exam review, 🏷 filter).

Sources (all public "anyone with the link"):
- **Hub — "Tous les drives FMPM"** `1gKgmN_JpX5qMoH12AaKiBvETh_pyDfJN`: promo drives,
  one folder per semester (S1→S10), CLINIQUES, Externat, Internat, Tutorat.
- **Médecine FMPM Promo 2022-2023** `1tNKvCq6DrvHlFScx-0xGJgrpzMaUSq0rBTpqVw1yd2uZEDGwV9iKs3v03_fqLV__fQys6FRO`
  (year 1A→5A → semester → module → sous-module → professor → files) → `tree.json`,
  source for S5–S9.
- **Hub S10 folder** `1TYo18W_q_cpdseYyV-lJdPsNtHeHW1Qt` → `tree-s10.json` (paths
  starting with `HUB-S10` in `MOD`/`REC`), source for S10 ("S10 25-26", then 2024-2025).
- **Promo 2021/2022** `1EmvssSlOtpTqj5qVlGh6EXa0lWANBKqK` (1A→5A, guide de l'externat,
  Ninja Nerd) and **Promo 2019-2020** `1oNkQGAiFsofIx2lYPh01e5w82Q0PJfbx`: listed on
  data.html, not used for the links.

Output: `data/liste cours/lesson-links.json`, keyed by module slug and **cours
name**, then baked into `data/_lessons.js` by `tools/build-lessons.js`.

```sh
cd tools/drive
python3 crawl.py        # re-read the Promo 2022-2023 Drive (public folder pages) → tree.json (cache/ = raw pages)
python3 crawl.py 1TYo18W_q_cpdseYyV-lJdPsNtHeHW1Qt tree-s10.json   # the hub's S10 folder
node -e 'global.window={};require("../../data/_lessons.js");require("fs").writeFileSync("lessons.json",JSON.stringify(window.QE_LESSONS))'
python3 match.py        # automatic file ↔ cours matches → auto.json (rarity-weighted, typo/abbreviation aware)
python3 apply.py        # + review.txt (hand decisions) → lesson-links.json
cp lesson-links.json "../../data/liste cours/lesson-links.json"
cd ../.. && node tools/build-lessons.js
```

- `match.py` → `MOD`: which Drive folders hold each module's course files (newest
  year first). `apply.py` → `REC`: recording folders. Add a module or a new
  academic year there.
- `review.txt`: one block per module. `i -` rejects the automatic match for cours
  index *i*, `i =0,1` keeps only those candidates, `i + text` adds the file(s)
  whose title contains *text* (accents/case ignored). Every module was read by
  hand; unlisted cours keep the automatic match. While reviewing:
  `python3 show.py <slug>` lists each cours with its candidates, `python3 docs.py
  <slug>` every course file of the module.
- A cours with no file in the Drive simply has no entry: the app then shows the
  module's folders.
