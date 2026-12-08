---
name: fmpm-curriculum
description: Curriculum officiel FMPM (Faculté de Médecine et de Pharmacie de Marrakech), S1 à S10 — semestres, modules, sous-modules et cours (1508 lignes). À utiliser dès qu'une tâche demande de situer un sujet médical dans le cursus (quel semestre / module / cours), de classer des questions d'examen ou QE sur les cours, de construire un planning de révision, de lister les cours d'un module, ou de vérifier qu'un nom de cours existe exactement.
---

# Curriculum FMPM S1–S10

Source de vérité : `references/curriculum_S1-S10.txt` (texte indenté, 4 niveaux).

## Structure du fichier
```
S<n>                      ← semestre (S1…S10)
- Module                  ← 2 espaces = sous-module, 4 = cours (parfois 3 niveaux sous le module)
  - Sous-module
    - Cours
```
Certains modules n'ont pas de sous-module : leurs cours sont directement au niveau 2 (ex. *Anatomie II*, *Synthèse thérapeutique*).

## Modules par semestre
- **S1** : Anatomie I · Santé publique · Biochimie · Biologie · TICE - Recherche médicale et anglais médical · Méthodologie d'apprentissage - Terminologie
- **S2** : Anatomie II · Histologie-Embryologie I · Biophysique · Histoire et psycho-social
- **S3** : Sémiologie I · Anatomie III · Histologie-Embryologie II · Physiologie I · Microbiologie · Médecine expérimentale - Secourisme
- **S4** : Sémiologie II · Anatomie IV · Biochimie clinique · Physiologie II · Hématologie (sciences fondamentales) · Travaux pratiques
- **S5** : Parasitologie - Mycologie - Maladies infectieuses · Pharmacologie · Radiologie - Imagerie médicale · Anatomie pathologique
- **S6** : Pathologie respiratoire · Pathologie cardiovasculaire · Pathologie digestive
- **S7** : Maladies de l'enfant · Dermatologie - Endocrinologie · Neurologie - Neurochirurgie · Hématologie - Oncologie
- **S8** : Maladies de l'appareil locomoteur · Immunopathologie - Génétique médicale - Maladies de système · Anatomie pathologique II
- **S9** : Gynécologie - Obstétrique · Santé mentale · ORL - Maxillo-facial - Ophtalmologie · Urgences - Réanimation - Soins palliatifs - Chirurgie plastique
- **S10** : Néphrologie - Urologie · Santé publique · Médecine légale - Éthique - Médecine du travail · Synthèse thérapeutique

## Comment l'utiliser
1. **Ne jamais citer un cours de mémoire** : chercher dans le fichier (`Grep` avec `-i` et `-n`), puis remonter au semestre/module/sous-module le plus proche.
2. **Lister un module** : repérer la ligne `- <Module>` et lire jusqu'au prochain `- ` de niveau 0 ou `S<n>`.
3. **Chaînes exactes** : utiliser l'orthographe du fichier (accents, apostrophes typographiques `'`, majuscules) quand elle sert de clé (classification, JSON, Anki).
4. **Doublons volontaires** : un même sujet revient à plusieurs semestres sous des angles différents. Choisir selon le contexte (sémiologie vs pathologie vs thérapeutique) et le signaler :
   - Santé publique : S1 (médecine communautaire, biostatistiques) et S10 (méthodologie, qualité des soins)
   - Anatomie pathologique : S5 (générale) et S8 (organes)
   - Hématologie : S4 (fondamentale), S7 (clinique)
   - Pharmacologie S5 ↔ Synthèse thérapeutique S10 (ex. antidépresseurs, antiépileptiques, ulcère)
   - Immunologie S3 (microbiologie) ↔ Immunopathologie S8 ; Génétique S1 ↔ Génétique médicale S8
   - Choc / IRA / troubles acido-basiques : S3 (médecine expérimentale) ↔ S9 (urgences)
5. **Sujet absent** : le dire, proposer le sous-module le plus proche, ne pas inventer de cours.

## Pièges connus
- « Antithrombotiques 1/2/3 » (S5) sont trois cours distincts.
- Chirurgie et médecine d'un même organe sont des sous-modules séparés (S6 : *Médecine* / *Chirurgie*).
- Les numéros de cours ne sont pas dans le fichier ; seul l'ordre d'apparition fait foi.

## Fichiers du dépôt liés
`modules/*.html` (une page par module, ex. `s6-cardio-ccv.html`), `curriculum.html`, `.claude/agents/qe-classifier.md`.
