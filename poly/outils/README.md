# Outils des recueils d'examens (S5 à S10)

Vue d'ensemble : [`../README.md`](../README.md). Règles, manques et suite : [`../CONTEXT.md`](../CONTEXT.md).

Construit les PDF de `poly/pdf/<sem>/`, proposés par la page `poly.html` : un par module et par version, les
sujets **complets, session par session**, avec leur fiche de correction. À ne pas confondre avec `docs/annales-s9/`
(QCM classés par cours).

Commun aux semestres : `build.py`, `scans.py`, `verifie.py`, `index.py`, `commun/` (logos N&B).
Propre à un semestre : `s5/` … `s10/` avec `sessions.py`, `entetes.py` et `data/`. Pour un nouveau semestre,
créer son dossier sur le modèle de `s8/` (`NIVEAU` = année d'études, 5 par défaut).

- `sessions.py` — ordre des sessions, pages de chaque scan, origine du corrigé.
- `entetes.py` — édition texte : examen de la banque, en-tête relevé sur chaque scan, figures, retouches de mise en page.
- `scans.py` — nettoyage pour l'impression N&B (fond blanc, bords noirs, filigrane). La page d'origine reste entière :
  ni recadrage, ni déplacement. Exceptions, dans `sessions.py` : `FORT` (pages très grises ou piquées, nettoyage renforcé),
  `TAMPONS` (zones à blanchir), `CADRES` (photos de fiches à redresser et recadrer). Le cache `<travail>/cache/` ne suit que
  `scans.py` : effacer les pages concernées après un changement de ces listes.
- `build.py` — sommaire cliquable d'une page, page 2 « Programme du module » (cours de `data/_lessons.js`, sans nom
  d'enseignant, avec le nombre de questions tombées), sujets et grilles recomposés à la mise en page de la faculté,
  signets, calque OCR invisible. Bandeau de chaque page : boutons Sommaire / Sujet / Corrigé à gauche, session à droite
  (sur téléphone la barre de défilement est à droite) ; le sommaire n'a pas de bandeau.
- `PARTIES` (dans `entetes.py`, facultatif) : intertitres du sujet (« Questions 1 à 14 : choix unique »), sans nom d'enseignant.
- `DESSINS = True` (dans `entetes.py`) : les figures sont des dessins au trait (arbres généalogiques), la page scannée reste en noir et blanc pur.
- `LEGER = True` (dans `sessions.py`, S7 et suivants) : pages de questions en noir et blanc pur 300 dpi (CCITT G4), cinq fois plus
  légères et plus nettes à l'impression. Restent en gris : fiches de correction, pages à l'encre pâle, photos (`FIGURES`).
- `LEGENDES` (dans `entetes.py`, facultatif) : précision sous un énoncé, par exemple une photo absente du scan.
- `recopie='propose'` (dans `sessions.py`) : corrigé proposé par des étudiants, la faculté n'en a pas publié ; la page le dit.
- `NOTES` (dans `sessions.py`, facultatif) : précision « Note QE » imprimée sous une fiche officielle vide ou contradictoire.
- `verifie.py` — contrôle des PDF produits : un objet lien par page (un lien partagé entre pages ne marche que sur la
  première dans beaucoup de lecteurs), clic sur chaque bouton avec PDFium, liens, folios, toutes les questions, chaque proposition et chaque mot
  d'énoncé de la banque présents sur la page, grilles = banque.
- `validation.py` — page 3 « Guide de validation » : `GUIDE[semestre][module]` = sous-modules (nom, nombre de questions, groupes de cours) ; barème officiel lu dans `assets/app.js` ;
  adresse du QR code dans `FEUILLE` (image `commun/qr-feuille.svg`, à refaire avec `segno` si l'adresse change).
- `index.py` — écrit `data/_poly.js`, la liste lue par `poly.html`, et le tableau des PDF de `poly/README.md`. À relancer après chaque construction.
- `s9/data/*.txt` — trois sujets ORL retranscrits car leur scan est noir ou taché (juin 2019, 2e session 2019, juillet 2018).
- `data/grilles.json` — fiches officielles abîmées relues à la main (`?` illisible, `~` peu sûr, `X` annulée).
- `data/jumelles.json` — réponses reprises d'une question identique d'une autre session (`≈` = source elle-même probable).

Un sujet ou une grille recomposés le disent toujours sur la page : ce ne sont pas des originaux.

Deux éditions : `*.pdf` (scans d'origine) et `*_Texte.pdf` (`--texte`) : **dans l'édition Texte, aucune page de questions
n'est un scan** ; seule la fiche de correction officielle reste une image. Le texte vient de la banque quand le sujet y est,
sinon du fichier `poly/sujets/<sem>/<module>/<session>.txt`, retranscrit d'après le scan (deux moteurs OCR comparés, puis relecture sur l'image).
Même sommaire, mêmes corrigés.

Format d'un sujet retranscrit : `% style|année[;niveau]|en-tête` puis, une ligne par élément, `@ partie`, `~ cas clinique ou consigne`,
`& note de l'éditeur`, `1. énoncé` (`6b.` = « 6 bis »), `A. proposition` (A à F ; aucune pour une question rédactionnelle),
`! source:page:x0,y0,x1,y1` (figure découpée dans le scan, en fractions de page). `¶` = retour à la ligne, `^ème` = exposant.
`verifie.py` échoue si un sujet est encore en scan ou si une ligne du fichier n'est pas imprimée.

Prévue : `*_Par-cours.pdf`, texte seul, questions groupées par leçon.

    python3 poly/outils/build.py <s5|s6|s7|s8|s9|s10> <travail> [modules] [--texte]   # Python 3 + pymupdf, pypdfium2, pillow, numpy, scipy ; Node + Playwright
    python3 poly/outils/verifie.py <s5|s6|s7|s8|s9|s10> <travail> [modules]
    python3 poly/outils/index.py

`<travail>` contient `src/<nom>.pdf` (scans ; S5 : `anaA anaB parA parB parC phaA phaB phaC radA radB radC` ; S6 : `car car22r carN gas gasN pne pneN cor` ; S7 : `der hem enf neu` ; S8 : `ana loc imm` ; S9 : `orlN orlO gynN gynO gynR26 psyN psyO urgN urgO` ; S10 : `leg leg20 legN nep
nepN26 nepR26 pub pubN26 syn synN26 synR26`)
et `ocr/<nom>-PPP.pdf` (Tesseract `-l fra -c textonly_pdf=1`, 170 dpi ; suffixe `r` pour les pages tournées). Les scans
ne sont pas dans le dépôt.
