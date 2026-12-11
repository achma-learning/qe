# Google Drive course links

Links every curriculum cours to its files in the shared FMPM Drive
(organised year → semester → module → sous-module → professor → files), for the
"📄 Cours" buttons (Training, Condensé, exam review, 🏷 filter).

Output: `data/liste cours/lesson-links.json`, keyed by module slug and **cours
name**, then baked into `data/_lessons.js` by `tools/build-lessons.js`.

```sh
cd tools/drive
python3 crawl.py        # re-read the Drive (public folder pages) → tree.json (cache/ = raw pages)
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
  module's folders. S10 has no course folder in the Drive yet.
