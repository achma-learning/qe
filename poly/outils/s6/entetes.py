"""Édition texte S6 : examen de la banque et en-tête relevé sur le scan de chaque session.
Les noms de la banque ne sont pas toujours les dates imprimées (cardio « Novembre 2024 » = la feuille de septembre 2024).
style : voir s9/entetes.py et s10/entetes.py ; B = cadre à gauche, logo à droite (cardio 2022-2024) · K = logos aux deux bords et filet
Les sessions 2025 n'ont pas de scan : en-tête neutre, signalé « recomposé » sur la page."""
def CV(an, ex): return f'Année universitaire : {an}|Niveau : 3^e année|Module Pathologie Cardiovasculaire¦Examen : {ex}¦Durée : 1 h'
CT, C1 = '_EPREUVE DE PATHOLOGIE CARDIOVASCULAIRE|_', '3^ème Année des études médicales|Module de Pathologie Cardiovasculaire – Session de '
NO = '|~Vous devez noircir l’intérieur des cases avec un stylo noir sans les dépasser'
GE, GM, GP = 'Épreuve de Pathologie Digestive|', 'EPREUVE DE MALADIES DE L’APPAREIL DIGESTIF|', 'Examen de pathologie digestive|'
PM, P3 = 'Epreuve de Pathologie Respiratoire 3^ème année Médecine|', 'Epreuve de Pathologie Respiratoire (3^ème année)|'
def NEUTRE(m, s): return f'{m}|3^ème année – {s}|Année universitaire 2024-2025'
ENTETES = {
 'car': {
  'Juin 2025': ('Juin 2025', 'G', '', NEUTRE('Pathologie cardiovasculaire', 'Session Juin 2025')),
  'Rattrapage 2025': ('Ratt 2025', 'G', '', NEUTRE('Pathologie cardiovasculaire', 'Session de rattrapage 2025')),
  'Mai 2024': ('Mai 2024', 'B', '', CV('2023-2024', '2^e session (mai 2024)')),
  'Rattrapage, juillet 2024': ('Juin 2024', 'B', '', CV('2023-2024', '2^e Session (Juillet 2024)')),
  'Exceptionnelle, septembre 2024': ('Novembre 2024', 'B', '', CV('2023-2024', 'Session (Septembre 2024)')),
  'Exceptionnelle, novembre 2024': ('Décembre 2024', 'B', '', CV('2023-2024', 'Session (NOVEMBRE 2024)')),
  'Exceptionnelle, décembre 2024': ('Exceptionnelle Décembre 2024', 'B', '', CV('2023-2024', 'Session DECEMBRE 2024') + '¦3^ème session exceptionnelle'),
  'Mai 2023': ('Mai 2023', 'B', '', CV('2022-2023', 'Session Normale (Mai 2023)')),
  'Juin 2023 (2e session)': ('Juin 2023', 'B', '', CV('2022-2023', '2^e Session (Juin 2023)')),
  'Mai 2022': ('Mai 2022', 'B', '', CV('2021-2022', 'Session Normale (Mai 2022)')),
  'Juin 2022 (2e session)': ('Juin 2022', 'B', '', CV('2021-2022', '2^e Session (Juin 2022)')),
  'Mai 2021': ('Mai 2021', 'D', '', C1+'Mai 2021 – Durée : 1H'+NO),
  'Juin 2021': ('Juin 2021', 'D', '', C1+'Juin 2021 – Durée : 1H'+NO),
  'Juillet 2020': ('Mai 2020', 'T', '2019-2020', CT+'1^ère SESSION'),
  '2e session 2020': ('Juin 2020', 'T', '2019-2020', CT+'2^ème SESSION'),
  'Juin 2019 (1re session)': ('Mai 19', 'T', '2018-2019', CT+'1^ère SESSION JUIN 2019'),
  '2e session 2019': ('Juin 19', 'T', '2018-2019', CT+'2^ème SESSION')},
 'gas': {
  'Juin 2025': ('Juin 2025', 'G', '', NEUTRE('Pathologie digestive', 'Session Juin 2025')),
  'Rattrapage 2025': ('Ratt 2025', 'G', '', NEUTRE('Pathologie digestive', 'Session de rattrapage 2025')),
  'Mai 2024': ('Mai 2024', 'K', '', GE+'Session Mai 2024'),
  'Rattrapage, juillet 2024': ('Juin 2024', 'T', '2023-2024', GM+'SESSION JUILLET 2024'),
  'Exceptionnelle, septembre 2024': ('Septembre 2024', 'D', '', GE+'Session exceptionnelle du 2^ème semestre 2023-2024'),
  'Exceptionnelle, novembre 2024': ('Décembre 2024', 'K', '', GE+'Session Exceptionnelle 2024'),
  'Exceptionnelle, décembre 2024': ('Septembre 2024', 'D', '', GE+'Session rattrapage 2'),
  'Mai 2023': ('Mai 2023', 'K', '', GE+'Mai 2023'),
  'Juin 2023 (2e session)': ('Juin 2023', 'T', '2022-2023', GM+'SESSION JUIN 2023'),
  'Mai 2022': ('Mai 2022', 'D', '', GP+'1^ère session – Mai 2022'),
  'Mai 2021': ('Mai 2021', 'D', '', GP+'1^ère session – Mai 2021'+NO),
  'Juin 2021 (2e session)': ('Juin 2021', 'D', '', GP+'2^ème session – juin 2021'+NO),
  'Juillet 2020': ('Mai 2020', 'D', '', GP+'1^ère session – juillet 2020'),
  'Juin 2019 (1re session)': ('Mai 2019', 'D', '', GP+'1^ère session – juin 2019'),
  '2e session 2019': ('Juin 2019', 'D', '', 'Examen de pathologie digestive – 2^ème session 2019'),
  'Mai 2018': ('Mai 2018', 'D', '', 'Epreuve des maladies de l’appareil digestif|3^ème année|Session Mai 2018')},
 'pne': {
  'Juin 2025': ('Juin 2025', 'G', '', NEUTRE('Pathologie respiratoire', 'Session Juin 2025')),
  'Juin 2024': ('MAI 2024', 'G', '', PM+'Session Juin 2024'),
  'Rattrapage, juillet 2024': ('JUILLET 2024', 'G', '', PM+'Session Juillet 2024'),
  'Exceptionnelle, novembre 2024': ('SEPTEMBRE 2024', 'G', '', PM+'Session Exceptionnelle 2024'),
  'Exceptionnelle, décembre 2024': ('Exceptionnelle Décembre 2024', 'G', '', PM+'Session Décembre 2024|3^ème session exceptionnelle'),
  'Mai 2023': ('MAI 2023', 'G', '', 'Epreuve de Pathologie Respiratoire 3^ème année|Session Mai 2023'),
  'Juin 2023 (2e session)': ('JUIN 2023', 'N', '', 'Epreuve de Pathologie Respiratoire 3^ème année|Session Juin 2023'),
  'Mai 2022': ('MAI 2022', 'D', '', P3+'Session Mai 2022'),
  'Mai 2021': ('MAI 2021', 'D', '', 'Epreuve de Pathologie respiratoire Session Mai 2021'+NO),
  'Juin 2021': ('JUIN 2021', 'D', '', 'Epreuve de Pathologie Respiratoire Session Juin 2021'+NO),
  'Juillet 2020': ('MAI 2020', 'D', '', PM+'Session Juillet 2020'),
  'Septembre 2020 (2e session)': ('JUIN 2020', 'D', '', 'Epreuve de Pathologie Respiratoire 3^ème année|Session Septembre 2020'),
  'Juin 2019': ('MAI 2019', 'D', '', P3+'Session Juin 2019'),
  'Juillet 2019 (2e session)': ('JUIN 2019', 'D', '', P3+'Session Juillet 2019'),
  'Mai 2018': ('MAI 2018', 'A', '2017-2018', 'Epreuve de pathologie Respiratoire|Session Mai 2018|~L’épreuve dure 1 heure et comporte 50 QCM.')}}
# parties du sujet de cardiologie, sans le nom des enseignants : (première question, consigne imprimée)
U, M, CH = ' : choix unique', ' : choix multiple', ' : chirurgie cardiovasculaire'
def P(*a): return [(q, f'Questions {q} à {(a[i+1][0]-1) if i+1 < len(a) else 50}{t}') for i, (q, t) in enumerate(a)]
PARTIES = {('car', s): P(*a) for s, a in {
  'Mai 2024': [(1, U), (15, ''), (23, U), (27, U), (41, CH)], 'Rattrapage, juillet 2024': [(1, U), (15, ''), (23, U), (27, U), (41, CH)],
  'Exceptionnelle, septembre 2024': [(1, U), (15, ''), (23, U), (27, U), (41, CH)], 'Exceptionnelle, novembre 2024': [(1, U), (15, ''), (23, U), (27, U), (41, CH)],
  'Exceptionnelle, décembre 2024': [(1, U), (15, ''), (23, U), (27, U), (41, CH)], 'Juin 2022 (2e session)': [(1, U), (17, U), (29, U), (41, CH)],
  'Mai 2023': [(1, U), (17, U), (27, U), (41, U), (45, '')], 'Juin 2023 (2e session)': [(1, U), (17, U), (27, U), (41, M)],
  'Mai 2022': [(1, U), (17, U), (29, U), (41, '')], 'Mai 2021': [(1, U), (15, U), (29, U), (41, M)], 'Juin 2021': [(1, U), (15, U), (29, U), (41, M)],
  'Juillet 2020': [(1, U), (15, U), (25, U), (41, '')], '2e session 2020': [(1, U), (15, U), (25, U), (41, '')]}.items()}
TABLEAUX = {}
# tracés ECG repris du scan : (fichier, page, x0, y0, x1, y1 en fraction de page, légende)
FIGURES = {
 ('car', 'Mai 2024', 24): [('carN', 6, .10, .015, .785, .322)],
 ('car', 'Rattrapage, juillet 2024', 24): [('carN', 16, .115, .05, .79, .353)],
 ('car', 'Exceptionnelle, septembre 2024', 24): [('carN', 6, .10, .015, .785, .322, 'Même ECG, repris du sujet de mai 2024 : le tracé est effacé sur la photocopie de septembre.')],
 ('car', 'Exceptionnelle, novembre 2024', 24): [('carN', 32, .06, .03, .955, .29)],
 ('car', 'Exceptionnelle, décembre 2024', 24): [('carN', 40, .055, .05, .935, .435)],
 ('car', 'Juin 2022 (2e session)', 17): [('car22r', 3, .065, .178, .80, .44)],
 ('car', 'Mai 2023', 20): [('carN', 47, .065, .303, .625, .493)],
 ('car', 'Mai 2023', 23): [('carN', 47, .065, .768, .625, .99)],
 ('car', 'Mai 2022', 17): [('carN', 63, .20, .205, .83, .40)],
 ('car', 'Mai 2022', 23): [('carN', 64, .11, .03, .885, .262)],
 ('car', 'Mai 2021', 2): [('carN', 69, .12, .369, .735, .514)],
 ('car', 'Juin 2021', 3): [('carN', 77, .095, .441, .968, .612)],
 ('car', 'Juillet 2020', 15): [('carN', 86, .06, .466, .845, .60)],
 ('car', 'Juin 2019 (1re session)', 1): [('carN', 93, .08, .297, .82, .547)]}
ARTEFACTS = [(r'(mmol|mg|\dg) ?/[1I]\b', r'\1/l'), (r'\s*[·|]\s*$', ''), (r'\s*• ', '\n• ')]
STY = {'car': ('{}.', '{}.'), 'gas': ('{}.', '{}.'), 'pne': ('{}.', '{}.')}
ENUMERE = True
STYLE = {'car': 'orl', 'gas': 'orl', 'pne': 'gyn'}
