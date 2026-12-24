"""Édition texte S10 : examen de la banque et en-tête relevé sur le scan de chaque session.
Les noms de la banque ne sont pas toujours les dates imprimées (« Mai 2022 » de santé publique = janvier 2022 sur la feuille).
style : voir s9/entetes.py ; A = logos aux deux bords, puis année à gauche et « 5ème année » à droite · P = petits logos à droite, université à gauche"""
FA, MC = 'Faculté de Médecine et de Pharmacie Marrakech|', '|Répondez en choisissant la ou les bonne(s) réponse(s) — 50 questions'
SP = lambda s, a: ('Épreuve de « Médecine Communautaire- Santé Publique »|~'+s+'|~5^ème année - Année universitaire '+a+'|~Répondez en choisissant la ou les bonne(s) réponse(s) · Consistance de l’épreuve : 50 questions')
ST, NO = 'Epreuve de synthèse thérapeutique|', '|~Vous devez noircir l’intérieur des cases avec stylo noir dans la feuille de réponse'
UN = 'UNIVERSITE CADI AYYAD - FACULTE DE MEDECINE ET DE PHARMACIE MARRAKECH|EPREUVE D’URO-NEPHROLOGIE|'
ML25 = '|~Ce questionnaire comporte 25 questions à choix multiples. S’il est incomplet, appeler un surveillant.|_Pour toutes les QCM, une seule proposition est à entourer.'
ENTETES = {
 'leg': {
  'Mai 2026': ('Normal 2026', 'N', '', 'Faculté de Médecine et de Pharmacie de Marrakech|Examen de Médecine légale/ Médecine de Travail et Éthique et déontologie|Année Universitaire 2025-2026|Session Mai 2026'),
  'Juin 2025': ('Normal 2025', 'N', '', 'Epreuve de « Médecine légale-médecine de travail éthique et déontologie »|Session Juin 2025|5ème année - Année universitaire 2024-2025'),
  'Rattrapage, septembre 2025': ('Rattrapage 2025', 'G', '', FA+'Examen Médecine Légale, éthique et Déontologie, Médecine du Travail|Session Septembre 2025'),
  'Juin 2024': ('Juin 2024', 'G', '', 'Examen Éthique-Déontologie, Médecine Légale et Médecine de Travail|Session Juin 2024'),
  'Novembre 2024': ('Novembre 2024', 'N', '', FA+'Épreuve Médecine légale, Médecine du Travail, Éthique et Déontologie|Session Novembre 2024'),
  'Mai 2023': ('Mai 2023', 'C', '', 'EPREUVE DE MEDECINE LEGALE ; MEDECINE DE TRAVAIL ET ETHIQUE ET DÉONTOLOGIE|5^ème ANNEE|ANNEE UNIVERSITAIRE : 2022-2023|2^ème SEMESTRE'),
  'Mai 2022': ('Mai 2022', 'T', '2021-2022', 'EPREUVE DE MÉDECINE LEGALE|MÉDECINE DU TRAVAIL-ETHIQUE/DEONTOLOGIE|SESSION MAI 2022'),
  'Mai 2021': ('Mai 2021', 'G', '', '_Épreuve de Médecine Légale-médecine de travail- déontologie médicale|Session Mai 2021'),
  'Juillet 2020': ('Mai 2020', 'N', '', 'Université Cadi Ayyad|'+FA+'Épreuve de Médecine légale Médecine du travail|Éthique et déontologie - 5^ème ANNEE|ANNEE UNIVERSITAIRE : 2019-2020|Session Juillet 2020'),
  'Janvier 2019, médecine légale et du travail': ('Mai 2019', 'D', '', 'Année Universitaire 2018 – 2019|Epreuve de Médecine légale et Médecine du Travail|Session Janv 2019'),
  'Janvier 2018, médecine légale et du travail': ('Mai 2018', 'N', '', 'FACULTE DE MEDECINE ET DE PHARMACIE DE MARRAKECH|EPREUVE DE MEDECINE LEGALE – MEDECINE DU TRAVAIL|5^ème ANNEE|ANNEE UNIVERSITAIRE : 2017-2018|SESSION Janvier 2018'+ML25),
  'Janvier 2017, médecine légale et du travail': ('Mai 2017', 'N', '', 'FACULTE DE MEDECINE ET DE PHARMACIE DE MARRAKECH|EPREUVE DE MEDECINE LEGALE|5^ème ANNEE|ANNEE UNIVERSITAIRE : 2016-2017|1^er SEMESTRE, 1^ère SESSION'+ML25),
  'Janvier 2016, médecine légale et du travail': ('Mai 2016', 'N', '', 'FACULTE DE MEDECINE ET DE PHARMACIE DE MARRAKECH|EPREUVE DE MEDECINE LEGALE|5^ème ANNEE|ANNEE UNIVERSITAIRE : 2015-2016|1^er SEMESTRE, 1^ère SESSION'+ML25)},
 'nep': {
  'Mai 2026': ('Normal 2026', 'N', '', 'Épreuve Urologie-Néphrologie - 5^ème année de Médecine|Session Mai 2026 - Année universitaire 2025-2026|~Indiquez sur la grille de réponses QCM la ou les réponses correctes à chaque question (50 questions).'),
  'Rattrapage, juin 2026': ('Rattrapage 2026', 'N', '', 'Épreuve Urologie-Néphrologie - 5^ème année de Médecine|Session Rattrapage Juin 2026|~Indiquez sur la grille de réponses QCM la ou les réponses correctes à chaque question (50 questions).'),
  'Juin 2025': ('Normal 2025', 'G', '', 'Epreuve Urologie-Néphrologie|5^ème année de Médecine|Première session juin 2025 - Deuxième semestre - Année Universitaire 2024-2025'),
  'Rattrapage 2025': ('ratt 2025', 'G', '', 'Epreuve Urologie-Néphrologie - 5^ème année de Médecine|Session de rattrapage 2024-2025'),
  'Juin 2024': ('Mai 2024', 'C', '', UN+'1^ère Session JUIN 2024, 5^ème ANNEE|~CE QUESTIONNAIRE COMPREND 50 QCM, S’IL EST INCOMPLET APPELEZ UN SURVEILLANT.'),
  'Septembre 2024': ('Juin 2024', 'C', '', UN+'Septembre 2024, 5^ème ANNEE|~CE QUESTIONNAIRE COMPREND 50 QCM, S’IL EST INCOMPLET APPELEZ UN SURVEILLANT.'),
  'Novembre 2024': ('Novembre 2024', 'C', '', UN+'NOVEMBRE 2024, 5^ème ANNEE|~CETTE EPREUVE COMPREND 50 QCM'),
  'Décembre 2024': ('Décembre 2024', 'C', '', UN+'DECEMBRE 2024, 5^ème ANNEE|~CETTE EPREUVE COMPREND 50 QCM'),
  'Mai 2023': ('Mai 2023', 'D', '', 'Epreuve Uro-Néphrologie session mai 2023'+NO),
  'Juin 2023 (2e session)': ('Juin 2023', 'D', '', 'Epreuve Uro-Néphrologie 2 session juin 2023'+NO),
  'Mai 2022': ('Mai 2022', 'D', '', 'Epreuve Uro-Néphrologie session mai 2022'+NO),
  'Juin 2022 (2e session)': ('Juin 2022', 'D', '', 'Epreuve Uro-Néphrologie 2éme session juin 2022'+NO),
  'Mai 2021': ('Mai 2021', 'N', '', 'FACULTE DE MEDECINE ET DE PHARMACIE DE MARRAKECH|EPREUVE URO-NEPHROLOGIE SESSION MAI 2021'+NO),
  'Juin 2021': ('Juin 2021', 'D', '', 'Epreuve Uro-Néphrologie session juin 2021'),
  'Juillet 2020': ('Juin 2020', 'N', '', 'Faculté de médecine et de pharmacie de Marrakech|Epreuve URO-NEPHRO Session Juillet 2020'),
  'Septembre 2020': ('Septembre 2020', 'N', '', 'Faculté de médecine et de pharmacie de Marrakech|Epreuve URO-NEPHROLOGIE Session Septembre 2020'),
  '1re session 2019': ('Mai 2019', 'D', '', 'Epreuve d’Uro-Néphrologie 4^ème année|1^ère Session 2019'),
  'Mai 2018': ('Mai 2018', 'D', '', 'Epreuve d’Uro-Néphrologie 4^ème année|Session Mai 2018')},
 'pub': {
  'Mai 2026': ('Normal 2026', 'G', '', SP('Session mai 2026', '2025-2026')),
  'Juin 2025': ('Normal 2025', 'G', '', SP('Session Juin 2025', '2024-2025')),
  'Juin 2024': ('juin 2024', 'G', '', SP('Session juin 2024', '2023-2024')),
  'Exceptionnelle, novembre 2024': ('Novembre 2024', 'G', '', SP('Session exceptionnelle Novembre 24', '2023-2024')),
  'Mai 2023': ('Mai 2023', 'G', '', SP('Session Mai 2023', '2022-2023')),
  'Janvier 2022': ('Mai 2022', 'G', '', SP('Session Janvier 2022', '2021-2022')),
  'Janvier 2021': ('Mai 2021', 'G', '', SP('Session Janvier 2021', '2020-2021')),
  'Janvier 2020': ('Mai 2020', 'G', '', SP('Session Janvier 2020', '2019-2020')),
  'Janvier 2019': ('Mai 2019', 'G', '', SP('Session Janvier 2019', '2018-2019')),
  'Janvier 2018': ('Mai 2018', 'G', '', SP('Session Janvier 2018', '2017-2018')),
  'Janvier 2017': ('Mai 2017', 'N', '', 'Faculté de Médecine et de Pharmacie de Marrakech|'+SP('Session Janvier 2017', '2016-2017'))},
 'syn': {
  'Mai 2026': ('Normal 2026', 'G', '', ST+'~5^ème Année|~Session mai 2026'),
  'Juin 2026 (2e session)': ('Rattrapage 2026', 'G', '', ST+'Deuxième session, Juin 2026'),
  'Juin 2025': ('Normal 2025', 'P', '', ST+'Session juin 2025'),
  'Mai 2024': ('Mai 2024', 'G', '', 'Examen de synthèse thérapeutique|Session Mai 2024'),
  'Juillet 2024': ('Juin 2024', 'G', '', 'Examen de synthèse thérapeutique|~Session Juillet 2024'),
  'Mai 2023': ('Mai 2023', 'G', '', ST+'5^ème Année de médecine'),
  'Juin 2023': ('Juin 2023', 'P', '', ST+'Session Juin 2023'),
  'Mai 2022': ('Mai 2022', 'A', '2021-2022', '~Epreuve de synthèse thérapeutique|~Session Mai 2022'),
  'Rattrapage 2022': ('Juin 2022', 'D', '', 'Examen de synthèse thérapeutique|Année universitaire 2021-2022, 5^ème Année'),
  'Mai 2021': ('Mai 2021', 'A', '2020-2021', 'Épreuve de Synthèse thérapeutique|Session mai 2021'),
  'Juillet 2020': ('Mai 2020', 'A', '2019-2020', 'Epreuve de Synthèse thérapeutique|Session juillet 2020'),
  'Septembre 2020': ('Juin 2020', 'A', '2019-2020', 'Epreuve de Synthèse thérapeutique|Session septembre 2020'),
  'Juin 2019': ('Juin 2019', 'A', '2018-2019', 'Epreuve de Synthèse thérapeutique|Session juin 2019'),
  'Mai 2018': ('Mai 2018', 'A', '2017-2018', 'Epreuve de Synthèse thérapeutique 2018|Session mai 2018')}}
# tableaux redessinés et figures reprises du scan (fichier, page, x0, y0, x1, y1 en fraction de page) ; les propositions restent imprimées
TABLEAUX = {
 ('pub', 'Janvier 2022', 27): [('', '', 'Surpoids', 'Poids normal'), ('Sexe', 'Masculin', '27', '65'), ('', 'Féminin', '73', '35'), ('Régime méditerranéen', 'Oui', '25', '60'), ('', 'Non', '75', '40'), ('Total', '', '100', '100')],
 ('pub', 'Janvier 2021', 40): [('', '', 'Diabète : oui', 'Diabète : non', 'Total'), ('Sexe', 'Masculin', 'X', '23', 'Y'), ('', 'Féminin', '30', '29', '59'), ('Milieu de résidence', 'Rural', '13', '20', '33'),
   ('', 'Urbain', '39', '32', '71'), ('Tabagisme', 'Oui', '12', '8', '20'), ('', 'Non', '40', '36', '76'), ('Total', '', '52', '52', '104')],
 ('pub', 'Janvier 2020', 35): [('Provenance', 'Médecine générale', 'Spécialité', 'Total'), ('Rural', 'X', '30', 'Y'), ('Urbain', '90', '70', '160'), ('Total', '100', '100', '200')]}
FIGURES = {
 ('pub', 'Juin 2025', 24): [('pub', 4, .09, .585, .86, .765)],
 ('pub', 'Exceptionnelle, novembre 2024', 25): [('pub', 22, .05, .127, .69, .275)],
 ('pub', 'Juin 2024', 24): [('pub', 39, .10, .685, .69, .83), ('pub', 40, .08, .015, .70, .255)],
 ('pub', 'Janvier 2022', 12): [('pub', 54, .06, .655, .67, .795), ('pub', 55, .08, .055, .68, .265)],
 ('pub', 'Janvier 2021', 21): [('pub', 65, .08, .115, .69, .265)],
 ('pub', 'Janvier 2021', 27): [('pub', 66, .10, .07, .95, .325)],
 ('pub', 'Janvier 2021', 28): [('pub', 66, .08, .545, .92, .765)],
 ('pub', 'Janvier 2020', 23): [('pub', 74, .12, .565, .82, .905)],
 ('pub', 'Janvier 2020', 28): [('pub', 75, .06, .675, .83, .91)],
 ('pub', 'Janvier 2017', 13): [('pub', 100, .17, .20, .76, .41)],
 ('leg', 'Janvier 2017, médecine légale et du travail', 13): [('leg', 99, .705, .48, .905, .69)],
 ('nep', 'Juin 2025', 33): [('nep', 6, .305, .265, .70, .44)],
 ('nep', 'Juin 2025', 37): [('nep', 7, .335, .285, .61, .475)]}
# parties rédactionnelles qui suivent les QCM et que la banque n'a pas
SUITE = {
 ('leg', 'Janvier 2019, médecine légale et du travail'): ('Médecine du Travail (Double Feuille rose)', 'Répondez en 30 mn aux deux questions suivantes :', ['Expliquez les éléments qui composent un tableau de réparation des maladies professionnelles (4 points)', 'Citer les éléments qui permettent de différencier une dermatose professionnelle irritative d’une dermatose professionnelle allergique (6 points)']),
 ('leg', 'Janvier 2018, médecine légale et du travail'): ('Epreuve de médecine du travail', '', ['Expliquez les éléments qui composent un tableau de réparation d’une maladie professionnelle (6 points)', 'Citez les éléments qui permettent de retenir le diagnostic d’une dermatose irritative d’origine professionnelle (4 points)']),
 ('leg', 'Janvier 2017, médecine légale et du travail'): ('Epreuve de Médecine du travail – Session Janvier 2017', 'Répondez en 30 mn aux questions suivantes :', ['Les risques psychosociaux au travail :\na. Facteurs de risques (2 points)\nb. Effets sur la santé (2 points)\nc. Effets sur le travail (2 points)', 'Expliquez, de manière succincte, les principes généraux de la radioprotection (4 points)']),
 ('leg', 'Janvier 2016, médecine légale et du travail'): ('Epreuve de médecine du travail – 1er semestre, 1ère session 2015-2016', '', ['Expliquez l’intérêt et les principes généraux de la radioprotection (6 points)', 'Définition médico-légale de la surdité professionnelle (4 points)'])}
ARTEFACTS = [(r'(mmol|mg|\dg) ?/[1I]\b', r'\1/l'), (r'\s*[·|]\s*$', ''), (r'\s*• ', '\n• ')]
STY = {'leg': ('{}.', '{}.'), 'nep': ('{})', '{})'), 'pub': ('{}.', '{}.'), 'syn': ('{})', '{}.')}
ENUMERE = True     # affirmations numérotées de l'énoncé : une par ligne
STYLE = {'leg': 'orl', 'nep': 'orl', 'pub': 'gyn', 'syn': 'gyn'}
