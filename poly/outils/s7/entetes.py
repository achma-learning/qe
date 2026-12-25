"""Édition texte S7 : examen de la banque et en-tête relevé sur le scan de chaque session.
style : voir s6/entetes.py ; E = logos aux deux bords, titre au milieu, consignes entre deux filets (dermatologie-endocrinologie).
Sans scan (2017 à 2019, 2026) : en-tête neutre, signalé « recomposé » sur la page. Une session absente d'ENTETES n'est pas dans la banque : son scan est imprimé."""
A4e = '4^ème année'
def NEUTRE(m, s, an): return f'{m}|{A4e} – {s}|Année universitaire {an}'
def N(m, ex, s, an): return (ex, 'G', '', NEUTRE(m, s, an))
UC = 'UNIVERSITE CADI AYYAD – FACULTE DE MEDECINE ET DE PHARMACIE|MARRAKECH|'
def D(t, n='50 QCM'): return UC+t+f'¦1/ CE QUESTIONNAIRE COMPREND {n}, S’IL EST INCOMPLET APPELEZ UN SURVEILLANT.|2/ POUR LES QCM, LA OU LES REPONSES DOIVENT ETRE COCHEES'
RC, DE = 'EPREUVE DE REVETEMENT CUTANE ET GLANDES ENDOCRINES|', 'Epreuve de Dermatologie – Endocrinologie|'
HC, HO = 'Épreuve d’Hémato-Cancérologie|', 'Épreuve d’Hémato-Oncologie|'
ME, NN, PS = 'EPREUVE DES MALADIES DE L’ENFANT', 'Épreuve de neurologie – neurochirurgie|', 'EPREUVE DE PATHOLOGIE DU SYSTEME NERVEUX 4^ème année|'
def ENF(s, an): return f'_4^ème Année {s}|_Année Universitaire {an}|EPREUVE MALADIES DE L’ENFANT'
ENTETES = {
 'der': {
  'Session normale 2026': N('Glandes endocrines et revêtement cutané', 'normal 2026', 'Session normale 2026', '2025-2026'),
  'Février 2025': ('normal 2025', 'E', '', D(RC+'4^ème ANNEE – 1^ère Session – Février 2025', '50 QUESTIONS ET 4 FIGURES')),
  'Janvier 2024': ('Normal 2024', 'E', '', D(RC+'1^ère Session Janvier 2024, 4^ème ANNEE', '50 QCM ET DEUX FIGURES')),
  'Rattrapage, juillet 2024': ('Ratt 2024', 'E', '', D(RC+'4^ème ANNEE – 2^ème Session – Juillet 2024', '50 QCM ET 3 FIGURES')),
  'Exceptionnelle, novembre 2024': ('Novembre 2024', 'E', '', D(RC+'4^ème ANNEE – Session exceptionnelle novembre 2024')),
  'Janvier 2022': ('normal 2022', 'E', '', D('EPREUVE DE GLANDES ENDOCRINES ET REVETEMENT CUTANE|1^ère Session Janvier 2022, 4^ème ANNEE')),
  'Janvier 2021': ('normal 2021', 'D', '', DE+'Session janvier 2021'),
  'Juin 2021': ('ratt 2021', 'D', '', 'Epreuve « Glandes Endocrines et revêtement cutané »|Juin 2021|~Vous devez noircir l’intérieur des cases avec stylo noir dans la feuille de réponse'),
  'Février 2020': ('normal 2020', 'D', '', DE+'Session février 2020'),
  'Session normale 2019': N('Glandes endocrines et revêtement cutané', 'normal 2019', 'Session normale 2019', '2018-2019'),
  'Rattrapage 2019': N('Glandes endocrines et revêtement cutané', 'ratt 2019', 'Session de rattrapage 2019', '2018-2019')},
 'hem': {
  'Session normale 2026': N('Hématologie – Oncologie', 'Normal 2026', 'Session normale 2026', '2025-2026'),
  'Février 2025': ('Normal 2025', 'D', '', 'Épreuve Hémato-Oncologie|1^ère Session Février 2024-2025'),
  'Janvier 2024': ('normal 2024', 'D', '', HC+'1^re session 2023-2024'),
  'Rattrapage 2024': ('ratt 2024', 'D', '', HC+'2^ème session / 1^er semestre 2023-2024'),
  'Exceptionnelle, octobre 2024': ('Octobre 2024', 'D', '', HC+'Session Exceptionnelle Octobre 2024'),
  'Exceptionnelle, novembre 2024': ('session Novembre 2024', 'D', '', HC+'Session Novembre 2023-2024'),
  'Janvier 2023': ('normal 2023', 'D', '', HO+'1^re session Janvier 2023'),
  'Janvier 2022': ('normal 2022', 'K', '', HC+'1^ère Session Janvier 2022'),
  'Juin 2022 (2e session)': ('ratt 2022', 'D', '', HC+'2^ème Session Juin 2022'),
  'Janvier 2021': ('normal 2021', 'K', '', HO+'1^ère Session Janvier 2021|4^ème Année'),
  'Janvier 2020': ('normal 2020', 'K', '', 'Epreuve d’Hématologie-Cancérologie|4^ème Année|1^ère Session, Janvier 2020'),
  'Session normale 2019': N('Hématologie – Oncologie', 'normal 2019', 'Session normale 2019', '2018-2019'),
  'Rattrapage 2019': N('Hématologie – Oncologie', 'Ratt 2019', 'Session de rattrapage 2019', '2018-2019')},
 'enf': {
  'Session normale 2026': N('Maladies de l’enfant', 'normal 2026', 'Session normale 2026', '2025-2026'),
  'Février 2025': ('normal 2025', 'K', '', '_'+ME+'|Session Février 2025'),
  'Janvier 2024': ('normal 2024', 'K', '', '_'+ME+'|Janvier 2024'),
  'Rattrapage 2024': ('Ratt 2024', 'D', '', '_'+ME+'|_2^ème SESSION 2024'),
  'Exceptionnelle, octobre 2024': ('Octobre 2024', 'T', '2023-2024', 'EPREUVE DE MALADIES DE L’ENFANT|SESSION EXCEPTIONNELLE OCTOBRE 2024'),
  'Exceptionnelle, novembre 2024': ('Novembre 2024', 'K', '', '_'+ME+'|Session Novembre 2024'),
  'Janvier 2023': ('Normal 2023', 'K', '', ENF('Session janvier', '2022-2023')),
  'Mai 2022': ('Normal 2022', 'K', '', ENF('Session Mai', '2021-2022')),
  'Mai 2021': ('Normal 2021', 'K', '', '_'+ME+' (Session Mai 2021)|~Très important : vous devez noircir l’intérieur des cases avec un stylo noir sans les dépasser'),
  '2e session 2021': ('Ratt 2021', 'D', '', '_Année universitaire 2020-2021 – 4^ème Année|_EPREUVE MALADIES DE L’ENFANT|_2^ème Session 2021|~IL FAUT NOIRCIR LA CASE'),
  'Juin 2019': N('Maladies de l’enfant', 'Juin 2019', 'Session Juin 2019', '2018-2019'),
  'Session normale 2018': N('Maladies de l’enfant', 'Normal 2018', 'Session normale 2018', '2017-2018'),
  'Rattrapage 2018': N('Maladies de l’enfant', 'Ratt 2018', 'Session de rattrapage 2018', '2017-2018'),
  'Session normale 2017': N('Maladies de l’enfant', 'Normal 2017', 'Session normale 2017', '2016-2017')},
 'neu': {
  'Session normale 2026': N('Neurologie – Neurochirurgie', 'Normal 2026', 'Session normale 2026', '2025-2026'),
  'Février 2025': ('Normal 2025', 'T', '2024-2025', NN+'Session Février 2025'),
  'Janvier 2024': ('Normal 2024', 'T', '2023-2024', NN+'Session Janvier 2024'),
  'Rattrapage, juillet 2024': ('Ratt 2024', 'T', '2023-2024', NN+'Session Juillet 2024'),
  'Exceptionnelle, octobre 2024': ('Octobre 2024', 'T', '2023-2024', NN+'Session exceptionnelle octobre 2024'),
  'Exceptionnelle, novembre 2024': ('Novembre 2024', 'T', '2023-2024', NN+'Session Novembre 2024'),
  'Janvier 2023': ('Normal 2023', 'T', '2022-2023', NN+'Session Janvier 2023'),
  'Janvier 2022': ('Normal 2022', 'T', '2021-2022', NN+'Session Janvier 2022'),
  'Janvier 2021': ('Normal 2021', 'D', '', PS+'Session Janvier 2021|Année Universitaire 2020-2021'),
  'Février 2020': ('Normal 2020', 'D', '', 'Epreuve de Pathologie du système nerveux 4^ème année|Session Février 2020'),
  'Session normale 2019': N('Neurologie – Neurochirurgie', 'Normal 2019', 'Session normale 2019', '2018-2019'),
  'Rattrapage 2019': N('Neurologie – Neurochirurgie', 'Ratt 2019', 'Session de rattrapage 2019', '2018-2019'),
  'Session normale 2018': N('Neurologie – Neurochirurgie', 'Normal 2018', 'Session normale 2018', '2017-2018'),
  'Rattrapage 2018': N('Neurologie – Neurochirurgie', 'Ratt 2018', 'Session de rattrapage 2018', '2017-2018'),
  'Session normale 2017': N('Neurologie – Neurochirurgie', 'Normal 2017', 'Session normale 2017', '2016-2017'),
  'Rattrapage 2017': N('Neurologie – Neurochirurgie', 'Ratt 2017', 'Session de rattrapage 2017', '2016-2017')}}
# intertitres imprimés sur les originaux : [(première question, texte)]
d1, e2, h1, o2 = (1, 'Dermatologie'), (26, 'Endocrinologie'), (1, 'I- Hématologie :'), (31, 'II- Oncologie :')
PARTIES = {**{('der', s): [d1, e2] for s in ('Janvier 2024', 'Rattrapage, juillet 2024', 'Exceptionnelle, novembre 2024', 'Janvier 2021')},
 ('der', 'Février 2025'): [(1, 'Dermatologie : QCU ET QCM'), (26, 'ENDOCRINOLOGIE : QCU')],
 ('der', 'Janvier 2022'): [(1, 'Epreuve d’Endocrinologie-Maladies Métaboliques'), (26, 'Epreuve de Dermatologie')],
 ('der', 'Juin 2021'): [(1, 'Endocrinologie'), (26, 'Dermatologie')], ('der', 'Février 2020'): [(1, 'Endocrinologie'), (26, 'Dermatologie')],
 **{('hem', s): [h1, o2] for s in ('Février 2025', 'Janvier 2024', 'Rattrapage 2024', 'Exceptionnelle, octobre 2024', 'Exceptionnelle, novembre 2024', 'Janvier 2023', 'Janvier 2022', 'Juin 2022 (2e session)', 'Janvier 2021')},
 ('hem', 'Janvier 2020'): [h1, (31, 'II- Cancérologie :')],
 ('neu', 'Février 2025'): [(1, 'Neurochirurgie'), (26, 'Neurologie')], ('neu', 'Février 2020'): [(1, 'Questions de Neurochirurgie'), (26, 'Questions de Neurologie')]}
TABLEAUX = {}
# photos cliniques reprises du scan : (fichier, page, x0, y0, x1, y1 en fraction de page)
FIGURES = {
 ('der', 'Février 2025', 13): [('der', 4, .567, .789, .978, .983)],
 ('der', 'Février 2025', 20): [('der', 5, .554, .772, .949, .984)],
 ('der', 'Février 2025', 21): [('der', 6, .419, .094, .773, .180)],
 ('der', 'Février 2025', 24): [('der', 6, .464, .431, .721, .526)],
 ('der', 'Janvier 2024', 12): [('der', 14, .543, .821, .902, .991)],
 ('der', 'Janvier 2024', 13): [('der', 15, .560, .097, .868, .211)]}
SANS = '[Photo non reproduite : elle manque dans le scan de ce sujet.]'
LEGENDES = {('der', 'Rattrapage, juillet 2024', q): SANS for q in (13, 14, 20)} | {('der', 'Session normale 2026', q): '[Photo non disponible : pas de scan de ce sujet.]' for q in (19, 20, 21, 24)}
ARTEFACTS = [(r'(mmol|mg|\dg) ?/[1I]\b', r'\1/l'), (r'\s*[·|]\s*$', ''), (r'\s*• ', '\n• ')]
STY = {'der': ('{}-', '{}-'), 'hem': ('{}-', '{}-'), 'enf': ('{}.', '{}.'), 'neu': ('{}.', '{}.')}
ENUMERE = True
STYLE = {'der': 'orl', 'hem': 'orl', 'enf': 'orl', 'neu': 'gyn'}
