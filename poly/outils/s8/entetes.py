"""Édition texte S8 : examen de la banque et en-tête relevé sur le scan de chaque session, sans les noms d'enseignants.
style : voir s6/entetes.py. Une session absente d'ENTETES n'est pas dans la banque : son scan est imprimé."""
def A(t, s): return f'EPREUVE D’ANATOMIE PATHOLOGIQUE {t}|SESSION {s}'
X2 = 'Examen d’anatomie pathologique II|Session '
NO = '|~Vous devez noircir l’intérieur des cases avec un stylo noir sans les dépasser'
def L(s): return 'EPREUVE DE PATHOLOGIE DE L’APPAREIL LOCOMOTEUR|'+s+NO
IP = 'EPREUVE D’IMMUNO-PATHOLOGIE ET GENETIQUE MEDICALE|SESSION '
def G(s): return f'Epreuve de Génétique|4^ème année – Session {s}|~(L’épreuve comporte 50 QCM)'
ENTETES = {
 'ana': {
  'Juin 2025': ('Normal 2025', 'T', '2024-2025', A('SPECIALE', 'JUIN 2025')),
  'Rattrapage, juin 2024': ('Normal 2024', 'T', '2023-2024', X2+'de juin 2024'),
  '1re exceptionnelle, septembre 2024': ('ratt 2024', 'T', '2023-2024', 'Examen d’anatomie pathologique I et II|Session de Septembre 2024'),
  '2e exceptionnelle 2024': ('Exceptionnelle 2024', 'T', '2023-2024', X2+'exceptionnelle'),
  '3e exceptionnelle, décembre 2024': ('Extraordinaire 2024', 'T', '2023-2024', X2+'décembre'),
  'Mai 2023': ('Normal 2023', 'T', '2022-2023', 'Epreuve d’anatomie pathologique II|Session Mai 2023'),
  'Juin 2023 (2e session)': ('Ratt 2023', 'T', '2022-2023', 'Epreuve d’anatomie pathologique II|Session Juin 2023'),
  'Janvier 2022': ('Normal 2022', 'T', '2021-2022', 'Epreuve d’Anatomie Pathologique Spéciale|Session de Janvier 2022'),
  'Janvier 2021': ('Normal 2021', 'T', '2020-2021', A('SPECIALE', 'JANVIER 2021')),
  'Janvier 2020': ('Normal 2020', 'T', '2019-2020', A('SPECIALE II', 'JANVIER 2020')),
  'Janvier 2019': ('Normal 2019', 'T', '2018-2019', A('SPECIALE', 'JANVIER 2019')),
  'Juin 2019 (2e session)': ('Ratt 2019', 'T', '2018-2019', A('SPECIALE', 'JUIN 2019')),
  'Mai 2018, spéciale I': ('Normal 2018', 'N', '', 'Université Cadi Ayyad – Faculté de médecine et de pharmacie Marrakech|Epreuve d’anatomie pathologique spéciale I – 4^ème Année médecine|Session mai 2018 – Année universitaire 2017-2018'),
  'Mai 2017, spéciale I': ('Normal 2017', 'T', '2016-2017', 'Epreuve d’anatomie pathologique spéciale I|Session mai 2017')},
 'loc': {
  'Juin 2025': ('normal 2025', 'T', '2024-2025', 'EPREUVE DE L’APPAREIL LOCOMOTEUR|SESSION JUIN 2025|~Cochez, dans la case correspondante, la ou les réponses justes'),
  '1re session 2024': ('Mai 2024', 'T', '2023-2024', L('1^ère SESSION 2024')),
  '1re exceptionnelle, octobre 2024': ('Novembre 2024', 'T', '2023-2024', L('SESSION EXCEPTIONNELLE 2024')),
  '2e exceptionnelle 2024': ('Juin 2024', 'T', '2023-2024', L('2^e SESSION EXCEPTIONNELLE 2024')),
  '3e exceptionnelle, décembre 2024': ('Décembre 2024', 'T', '2023-2024', L('SESSION DU 2^ème SEMESTRE DECEMBRE 2024')),
  'Mai 2023': ('Mai 2023', 'T', '2022-2023', L('SESSION MAI 2023')),
  'Juin 2023 (2e session)': ('Juin 2023', 'G', '', 'Pathologie de l’appareil locomoteur|4^ème année – Session Juin 2023|Année universitaire 2022-2023'),
  'Mai 2022': ('Mai 2022', 'T', '2021-2022', L('SESSION MAI 2022')),
  'Juillet 2022 (2e session)': ('Juin 2022', 'T', '2021-2022', L('SESSION DE JUILLET 2022')),
  '1re session 2021': ('Mai 2021', 'T', '2020-2021', L('1^ère SESSION 2021')),
  '2e session 2021': ('Juin 2021', 'T', '2020-2021', L('2^ème SESSION 2021')),
  'Juillet 2020': ('Juin 2020', 'N', '', '_Module appareil locomoteur. Examen session juillet 2020.|_TRAUMATO-ORTHOPEDIE : 1 à 20 – RHUMATOLOGIE : 21 à 40|_MEDECINE PHYSIQUE ET READAPTATION : 41 à 50.'),
  'Janvier 2018': ('Mai 2018', 'N', '', 'UNIVERSITE CADI AYYAD|FACULTE DE MEDECINE ET PHARMACIE – MARRAKECH|EPREUVE DE L’APPAREIL LOCOMOTEUR SESSION DE JANVIER 2018'),
  'Janvier 2017': ('Mai 2017', 'D', '', 'EPREUVE DE PATHOLOGIE DE L’APPAREIL LOCOMOTEUR|4^ème année|SESSION JANVIER 2017')},
 'imm': {
  'Juin 2025': ('normal 2025', 'T', '2024-2025', 'EPREUVE DE MEDECINE INTERNE-IMMUNOLOGIE-GENETIQUE|SESSION JUIN 2025'),
  'Mai 2024': ('Mai 2024', 'T', '2023-2024', IP+'MAI 2024'),
  'Rattrapage, juillet 2024': ('Septembre 2024', 'T', '2023-2024', IP+'JUILLET 2024'),
  '1re exceptionnelle 2024': ('Novembre 2024', 'D', '', 'Epreuve Immuno-Patho et génétique médicale|Session exceptionnelle du 2^ème semestre 2024'),
  '3e exceptionnelle, décembre 2024': ('Décembre 2024', 'T', '2023-2024', IP+'DECEMBRE 2024'),
  'Mai 2023': ('Mai 2023', 'T', '2022-2023', 'Epreuve d’Immunopathologie et génétique|Session Mai 2023'),
  'Mai 2022': ('Normal 2022', 'D', '', 'Examen Immuno-patho-et génétique médicale|4^ème Année Session Mai 2022'),
  'Juin 2022 (2e session)': ('Ratt 2022', 'T', '2021-2022', IP+'JUIN 2022'),
  'Mai 2021': ('Normal 2021', 'C', '', 'Module Immunopathologie et génétique médicale|Session Mai 2021'+NO),
  'Juin 2021 (2e session)': ('Ratt 2021', 'D', '', 'Module Immunopathologie et génétique médicale|Session juin 2021'+NO),
  'Juillet 2020 (1re session)': ('Normal 2020', 'D', '', 'Epreuve d’Immuno-pathologie et génétique médicale|1^ère Session – Juillet 2020'),
  'Juillet 2020 (2e session)': ('Ratt 2020', 'D', '', 'Epreuve d’Immuno-pathologie et génétique médicale|2^ème Session – Juillet 2020'),
  '1re session 2019': ('Normal 2019', 'D', '', 'Epreuve : Immuno pathologie et génétique 4^ème année|1^ère session'),
  '2e session 2019': ('Ratt 2019', 'D', '', 'Epreuve : Immuno pathologie et génétique 4^ème année|2^ème session'),
  'Génétique, janvier 2018': ('Normal génétique 2018', 'T', '2017-2018', G('Janvier 2018')),
  'Génétique, janvier 2017': ('Normal génétique 2017', 'T', '2016-2017', G('Janvier 2017'))}}
# intertitres imprimés sur les originaux : [(première question, texte)]
t1, r2, m3 = (1, 'I – TRAUMATO-ORTHOPEDIE :'), (23, 'II – RHUMATOLOGIE :'), (43, 'III – MPR :')
PARTIES = {**{('loc', s): [t1, r2, m3] for s in ('1re session 2024', '1re exceptionnelle, octobre 2024', 'Mai 2023', 'Mai 2022', 'Juillet 2022 (2e session)')},
 **{('loc', s): [t1, r2] for s in ('2e exceptionnelle 2024', '3e exceptionnelle, décembre 2024')},
 ('loc', 'Juin 2025'): [(1, 'EPREUVE DE RHUMATOLOGIE'), (21, 'EPREUVE DE READAPTATION FONCTIONNELLE'), (29, 'EPREUVE DE TRAUMATOLOGIE-ORTHOPEDIE')],
 ('loc', '1re session 2021'): [t1, (25, 'II – RHUMATOLOGIE :')], ('loc', '2e session 2021'): [t1, (21, 'II – RHUMATOLOGIE :')]}
TABLEAUX = {}
# arbres généalogiques repris du scan : (fichier, page, x0, y0, x1, y1 en fraction de page)
def g(p, *b): return [('imm', p, *b)]
FIGURES = {
 ('imm', 'Rattrapage, juillet 2024', 36): g(35, .24, .744, .67, .868), ('imm', 'Rattrapage, juillet 2024', 37): g(36, .15, .075, .94, .272),
 ('imm', '1re exceptionnelle 2024', 36): g(46, .25, .728, .70, .862), ('imm', '1re exceptionnelle 2024', 37): g(47, .13, .19, .94, .405),
 ('imm', 'Mai 2023', 38): g(76, .50, .537, .80, .643), ('imm', 'Mai 2022', 42): g(92, .47, .40, .70, .482),
 ('imm', 'Juin 2021 (2e session)', 36): g(122, .50, .438, .88, .57), ('imm', 'Juin 2021 (2e session)', 49): g(124, .16, .38, .58, .525),
 ('imm', 'Juillet 2020 (2e session)', 50): g(141, .20, .775, .61, .90), ('imm', '1re session 2019', 41): g(150, .15, .187, .51, .31),
 ('imm', '2e session 2019', 37): g(159, .445, .75, .92, .855), ('imm', '2e session 2019', 50): g(161, .11, .40, .55, .53),
 ('imm', 'Génétique, janvier 2018', 13): g(166, .31, .737, .58, .845), ('imm', 'Génétique, janvier 2018', 14): g(167, .45, .145, .78, .27),
 ('imm', 'Génétique, janvier 2017', 13): g(176, .43, .60, .80, .695), ('imm', 'Génétique, janvier 2017', 14): g(176, .31, .72, .72, .845),
 ('imm', 'Génétique, janvier 2017', 48): g(181, .07, .208, .42, .322)}
DESSINS = True      # figures au trait : la page scannée reste en noir et blanc pur
LEGENDES = {('imm', 'Mai 2024', q): '[Question annulée : l’arbre manquait déjà sur le sujet de la faculté.]' for q in (37, 38)}
ARTEFACTS = [(r'(mmol|mg|\dg) ?/[1I]\b', r'\1/l'), (r'\s*[·|]\s*$', ''), (r'\s*• ', '\n• ')]
STY = {'ana': ('{}.', '{}-'), 'loc': ('{}-', '{}.'), 'imm': ('{}-', '{}-')}
ENUMERE = True
STYLE = {'ana': 'orl', 'loc': 'gyn', 'imm': 'gyn'}
