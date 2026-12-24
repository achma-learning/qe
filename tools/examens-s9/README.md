# Examens S9 — recueils imprimables

Construit les 4 PDF de `docs/examens-s9/` (non déployés), un par module : les sujets **complets, session par
session**, avec leur fiche de correction. À ne pas confondre avec `docs/annales-s9/` (QCM classés par cours).

- `sessions.py` — ordre des sessions, pages de chaque scan, origine du corrigé.
- `entetes.py` — édition texte : examen de la banque, en-tête relevé sur chaque scan, figures, coquilles corrigées à la mise en page.
- `scans.py` — nettoyage pour l'impression N&B (fond blanc, bords noirs, filigrane). La page d'origine reste entière :
  ni recadrage, ni déplacement.
- `build.py` — sommaire cliquable d'une page, sujets et grilles recomposés à la mise en page de la faculté, signets,
  boutons Sommaire / Sujet / Corrigé, calque OCR invisible.
- `verifie.py` — contrôle des PDF produits (liens, pages, 50 questions, grilles = banque).
- `data/*.txt` — trois sujets ORL retranscrits car leur scan est noir ou taché (juin 2019, 2e session 2019, juillet 2018).
- `data/grilles.json` — fiches officielles abîmées relues à la main (`?` illisible, `~` peu sûr, `X` annulée).
- `data/jumelles.json` — réponses reprises d'une question identique d'une autre session (`≈` = source elle-même probable).

Un sujet ou une grille recomposés le disent toujours sur la page : ce ne sont pas des originaux.

Deux éditions : `S9_Examens_<module>.pdf` (scans d'origine) et `S9_Examens_<module>_Texte.pdf` (`--texte` : 70 sessions
composées depuis le texte de la banque, 32 encore en scan ou retranscrites). Même sommaire, mêmes corrigés.

    python3 build.py <travail> [orl gyn psy urg] [--texte]   # Python 3 + pymupdf, pillow, numpy, scipy ; Node + Playwright
    python3 verifie.py <travail>

`<travail>` contient `src/<nom>.pdf` (scans : `orlN orlO gynN gynO gynR26 psyN psyO urgN urgO`, N = récents, O = anciens)
et `ocr/<nom>-PPP.pdf` (Tesseract `-l fra -c textonly_pdf=1`, 170 dpi ; suffixe `r` pour les pages tournées). Les scans
ne sont pas dans le dépôt.
