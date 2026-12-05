# S9 annales PDFs — 2026 update

Rebuilds the four "QCM par cours" PDFs (ORL-Ophtalmo-Maxillo, Gynéco-Obstétrique,
Santé mentale, Urgences-Réa) from the original 2017–2025 editions + the repo's S9 data.
Output lives in `docs/annales-s9/` (not deployed).

What it does to each original PDF (PyMuPDF surgery, the original vector content is reused):
- merges the Session Normale 2026 (+ Santé mentale Rattrapage 2025, + 3 Urgences questions
  the old edition lacked) **into each cours**, at their chronological place: the cours keep
  their descending order 26 → 25 → 24 …, every card and correction-table row is renumbered,
  headers/counts/bands ("Questions a à b") are rewritten, the cours is re-paginated and new
  cards carry "Déjà posée (ou très proche)" cross-references;
- fills "non disponible / n/d / — / non fournie" correction cells when the repo knows the
  answer (◊ official answer published online, ≈ probable) and updates the session legend;
- clickable sommaire (rows → cours), "⌂ Sommaire" button and header → start of cours on every
  page, rebuilt bookmarks, page numbers, years, cover counts;
- an update page after the sommaire and a 2026 correction grid in the annex.

Run (Python 3 + `pip install pymupdf`, Node + Playwright), from a work dir whose `../pdfs/`
holds the originals as `orl.pdf gyn.pdf psy.pdf urg.pdf`:

    node repo_dump.js        # repo S9 questions + classification -> repo.json
    python3 structure.py     # cours list / page ranges / codes per cours
    python3 classify.py      # new questions -> cours (dedupe vs older questions)
    python3 base.py          # page-level fixes on the originals -> base_<m>.pdf
    python3 gen_comp.py      # update page + 2026 grid as HTML
    node render.js           # HTML -> comp_<m>.pdf
    python3 merge.py orl gyn psy urg   # reflow cours with merged questions -> out_<m>.pdf
    for m in orl gyn psy urg; do cp out_$m.pdf leg_$m.pdf; done
    python3 legend_rows.py orl gyn psy urg   # 26/N (+ psy 25/R) rows in the session table -> leg_<m>.pdf (final)
    python3 check_numbering.py orl gyn psy urg   # sanity check of card numbering

Modules: `analyze.py` (detects cards / case boxes / bands / table rows in a cours),
`draw.py` (cards, case boxes, bands in each PDF's style), `table.py` (correction-table chrome
and rows), `reflow.py` (re-lays out one cours), `merge.py` (whole-document assembly).
`assemble.py` is the older "complement block" approach, kept for its helpers.

Session code ↔ repo exam name maps are in `config.py`; manual cours fixes in `fix_assign.py`.
