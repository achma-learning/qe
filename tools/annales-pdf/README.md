# S9 annales PDFs — 2026 update

Rebuilds the four "QCM par cours" PDFs (ORL-Ophtalmo-Maxillo, Gynéco-Obstétrique,
Santé mentale, Urgences-Réa) from the original 2017–2025 editions + the repo's S9 data.
Output lives in `docs/annales-s9/` (not deployed).

What it does to each original PDF (pages are kept as they are, PyMuPDF surgery):
- adds the Session Normale 2026 (+ Santé mentale Rattrapage 2025, + 3 Urgences questions
  the old edition lacked) as a "Complément 2026" block after each cours, numbered after the
  cours' last question, with its correction table and "Déjà posée" cross-references;
- fills "non disponible / n/d / — / non fournie" correction cells when the repo knows the
  answer (◊ official answer published online, ≈ probable) and updates the session legend;
- clickable sommaire (rows → cours, "+n · 2026" chip → complement), "⌂ Sommaire" button
  and header → start of cours on every page, rebuilt bookmarks, page numbers, years, cover counts;
- an update page after the sommaire and a 2026 correction grid in the annex.

Run (Python 3 + `pip install pymupdf`, Node + Playwright), from a work dir whose `../pdfs/`
holds the originals as `orl.pdf gyn.pdf psy.pdf urg.pdf`:

    node repo_dump.js        # repo S9 questions + classification -> repo.json
    python3 structure.py     # cours list / page ranges / codes per cours
    python3 classify.py      # new questions -> cours (dedupe vs older questions)
    python3 gen_comp.py      # complement / update / grid pages as HTML
    node render.js           # HTML -> comp_<m>.pdf
    python3 assemble.py      # -> out_<m>.pdf
    for m in orl gyn psy urg; do cp out_$m.pdf leg_$m.pdf; done
    python3 legend_rows.py orl gyn psy urg   # adds 26/N (+ psy 25/R) rows to the session table -> leg_<m>.pdf (final)

Session code ↔ repo exam name maps are in `config.py`; manual cours fixes in `fix_assign.py`.
