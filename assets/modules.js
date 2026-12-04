// Auto-generated module manifest. Kept in JS so all pages can use it.
// `cur` = this module's name in the FMPM curriculum (data/liste cours/<sem> liste cours.txt);
// tools/build-lessons.js uses it to map each question's topic onto a curriculum lesson.
// `exam` (optional) = how the paper splits into "éléments de module" for the exam-mode
// verdict (FMPM rules, see validation.html): { subs: [{ name, groups }] }. `groups` are
// sous-module names from the curriculum; each question goes to its element through its
// classified cours (data/_lessons.js). Each element needs ≥ 7/20 (never compensated) and
// counts for its validation at ≥ 10/20; thresholds scale with its questions in that paper,
// rounded up (25 Q → 13 / 9, 40 → 20 / 14, 10 → 5 / 4). Optional `val` / `comp` per element
// override the 10/20 and 7/20 shares. Without `subs` the paper is one element graded on
// the official barème (50 Q: validation 30, compensation 22). `nq` (number or [min, max])
// = the usual number of questions of the paper / element — display only (validation.html,
// exam picker); the verdict always counts the questions actually in the paper.
window.QE_MODULES = [
  { sem: "s5",  slug: "s5-anatomie-pathologique",          name: "Anatomie Pathologique",              file: "data/s5/Anatomie Pathologique.txt", cur: "Anatomie pathologique" },
  { sem: "s5",  slug: "s5-parasito-maladie-infectieuse",   name: "Parasito - Maladie Infectieuse",     file: "data/s5/Parasito - Maladie Infectieuse.txt", cur: "Parasitologie - Mycologie - Maladies infectieuses" },
  { sem: "s5",  slug: "s5-pharmacologie",                  name: "Pharmacologie",                      file: "data/s5/Pharmacologie.txt", cur: "Pharmacologie" },
  { sem: "s5",  slug: "s5-radiologie",                     name: "Radiologie",                         file: "data/s5/Radiologie.txt", cur: "Radiologie - Imagerie médicale" },

  { sem: "s6",  slug: "s6-cardio-ccv",                     name: "Cardio - CCV",                       file: "data/s6/Cardio - Ccv.txt", cur: "Pathologie cardiovasculaire" },
  { sem: "s6",  slug: "s6-gastro-viscerale",               name: "Gastro - Viscérale",                 file: "data/s6/Gastro - Viscérale.txt", cur: "Pathologie digestive" },
  { sem: "s6",  slug: "s6-pneumo-chir-thoracique",         name: "Pneumo - Chir Thoracique",           file: "data/s6/Pneumo - Chir Thoracique.txt", cur: "Pathologie respiratoire" },

  { sem: "s7",  slug: "s7-glandes-endocrines-revetement",  name: "Glandes Endocrines & Revêtement Cutané", file: "data/s7/Glandes Endocrines Et Revêtement Cutanée.txt", cur: "Dermatologie - Endocrinologie" },
  { sem: "s7",  slug: "s7-hematologie-oncologie",          name: "Hématologie - Oncologie",            file: "data/s7/Hématologie-oncologie.txt", cur: "Hématologie - Oncologie" },
  { sem: "s7",  slug: "s7-maladie-enfant",                 name: "Maladie De L'Enfant",                file: "data/s7/Maladie De L'enfant.txt", cur: "Maladies de l'enfant" },
  { sem: "s7",  slug: "s7-neuro-neurochir",                name: "Neuro - Neurochir",                  file: "data/s7/Neuroneurochir.txt", cur: "Neurologie - Neurochirurgie" },

  { sem: "s8",  slug: "s8-anapath-2",                      name: "Anapath 2",                          file: "data/s8/Anapath 2.txt", cur: "Anatomie pathologique II" },
  { sem: "s8",  slug: "s8-appareil-locomoteur",            name: "Appareil Locomoteur",                file: "data/s8/Appareil Locomoteur.txt", cur: "Maladies de l'appareil locomoteur" },
  { sem: "s8",  slug: "s8-immuno-genetique-med-interne",   name: "Immuno - Génétique - Med Interne",   file: "data/s8/Immuno - Génétique - Med Interne.txt", cur: "Immunopathologie - Génétique médicale - Maladies de système" },

  { sem: "s9",  slug: "s9-gyneco-obstetricale",            name: "Gynéco - Obstétricale",              file: "data/s9/Gyneco-obstétricale.txt", cur: "Gynécologie - Obstétrique",
    exam: { nq: 50, subs: [
      { name: "Gynécologie", groups: ["Gynécologie"], nq: 25 },
      { name: "Obstétrique", groups: ["Obstétrique"], nq: 25 },
    ] } },
  { sem: "s9",  slug: "s9-orl-ophtalmo-maxillo",           name: "ORL - Ophtalmo - Maxillo",           file: "data/s9/Orl-ophtalmo-maxillo.txt", cur: "ORL - Maxillo-facial - Ophtalmologie",
    // Question count per sous-module varies each year (≈ ORL 17–19, Maxillo 13–15, Ophtalmo 17–18).
    exam: { nq: 50, subs: [
      { name: "ORL",      groups: ["ORL"],            nq: [17, 19] },
      { name: "Maxillo",  groups: ["Maxillo-facial"], nq: [13, 15] },
      { name: "Ophtalmo", groups: ["Ophtalmologie"],  nq: [17, 18] },
    ] } },
  { sem: "s9",  slug: "s9-sante-mentale",                  name: "Santé Mentale",                      file: "data/s9/Santé Mentale.txt", cur: "Santé mentale",
    exam: { nq: 50 } },
  { sem: "s9",  slug: "s9-urgence-rea-soins-palliatifs",   name: "Urgence - Réa - Soins Palliatifs - Plastique", file: "data/s9/Urgence-rea-soins-palliatifs-plastique.txt", cur: "Urgences - Réanimation - Soins palliatifs - Chirurgie plastique",
    exam: { nq: 50, subs: [
      { name: "Urgences Réa + Chir plastique", groups: ["Urgences - Réanimation", "Chirurgie plastique"], nq: 40 },
      { name: "Soins palliatifs",              groups: ["Soins palliatifs"],                              nq: 10 },
    ] } },

  { sem: "s10", slug: "s10-med-legal-ethique",             name: "Med Légal - Éthique - Travail - Déontologie", file: "data/s10/Med Legal-éthique-travail-deontology.txt", cur: "Médecine légale - Éthique - Médecine du travail" },
  { sem: "s10", slug: "s10-nephro-uro",                    name: "Néphrologie - Uro",                  file: "data/s10/Néphrologieuro.txt", cur: "Néphrologie - Urologie" },
  { sem: "s10", slug: "s10-sante-publique",                name: "Santé Publique",                     file: "data/s10/Santé Publique.txt", cur: "Santé publique" },
  { sem: "s10", slug: "s10-synthese-therapeutique",        name: "Synthèse Thérapeutique",             file: "data/s10/Synthèse Thérapeutique.txt", cur: "Synthèse thérapeutique" },
];

window.QE_SEMESTERS = {
  s5:  "Semestre 5",
  s6:  "Semestre 6",
  s7:  "Semestre 7",
  s8:  "Semestre 8",
  s9:  "Semestre 9",
  s10: "Semestre 10",
};
