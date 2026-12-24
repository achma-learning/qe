# Recueils d'examens imprimables (S9, S10)

Construit les PDF de `docs/examens-<sem>/`, proposés par la page `poly.html` : un par module et par version, les
sujets **complets, session par session**, avec leur fiche de correction. À ne pas confondre avec `docs/annales-s9/`
(QCM classés par cours).

Commun aux semestres : `build.py`, `scans.py`, `verifie.py`, `index.py`, `commun/` (logos N&B).
Propre à un semestre : `s9/`, `s10/` avec `sessions.py`, `entetes.py` et `data/`. Pour un nouveau semestre, créer
`s6/` sur le modèle de `s10/`.

- `sessions.py` — ordre des sessions, pages de chaque scan, origine du corrigé.
- `entetes.py` — édition texte : examen de la banque, en-tête relevé sur chaque scan, figures, retouches de mise en page.
- `scans.py` — nettoyage pour l'impression N&B (fond blanc, bords noirs, filigrane). La page d'origine reste entière :
  ni recadrage, ni déplacement. `FORT` (dans `sessions.py`) : pages très grises ou piquées, nettoyage renforcé.
- `build.py` — sommaire cliquable d'une page, sujets et grilles recomposés à la mise en page de la faculté, signets,
  boutons Sommaire / Sujet / Corrigé, calque OCR invisible.
- `NOTES` (dans `sessions.py`, facultatif) : précision « Note QE » imprimée sous une fiche officielle vide ou contradictoire.
- `verifie.py` — contrôle des PDF produits : un objet lien par page (un lien partagé entre pages ne marche que sur la
  première dans beaucoup de lecteurs), clic sur chaque bouton avec PDFium, liens, folios, toutes les questions, chaque proposition et chaque mot
  d'énoncé de la banque présents sur la page, grilles = banque.
- `index.py` — écrit `data/_poly.js`, la liste lue par `poly.html`. À relancer après chaque construction.
- `s9/data/*.txt` — trois sujets ORL retranscrits car leur scan est noir ou taché (juin 2019, 2e session 2019, juillet 2018).
- `data/grilles.json` — fiches officielles abîmées relues à la main (`?` illisible, `~` peu sûr, `X` annulée).
- `data/jumelles.json` — réponses reprises d'une question identique d'une autre session (`≈` = source elle-même probable).

Un sujet ou une grille recomposés le disent toujours sur la page : ce ne sont pas des originaux.

Deux éditions : `*.pdf` (scans d'origine) et `*_Texte.pdf` (`--texte`, sujets composés depuis le texte de la banque :
70 sessions sur 102 en S9, 56 sur 95 en S10, le reste en scan ou retranscrit). Même sommaire, mêmes corrigés.
Prévue : `*_Par-cours.pdf`, texte seul, questions groupées par leçon.

    python3 build.py <s9|s10> <travail> [modules] [--texte]   # Python 3 + pymupdf, pypdfium2, pillow, numpy, scipy ; Node + Playwright
    python3 verifie.py <s9|s10> <travail>
    python3 index.py

`<travail>` contient `src/<nom>.pdf` (scans ; S9 : `orlN orlO gynN gynO gynR26 psyN psyO urgN urgO` ; S10 : `leg leg20 legN nep
nepN26 nepR26 pub pubN26 syn synN26 synR26`)
et `ocr/<nom>-PPP.pdf` (Tesseract `-l fra -c textonly_pdf=1`, 170 dpi ; suffixe `r` pour les pages tournées). Les scans
ne sont pas dans le dépôt.
