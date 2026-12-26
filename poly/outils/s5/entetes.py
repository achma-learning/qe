"""Édition texte S5 : examen de la banque et en-tête relevé sur le scan de chaque session.
style : voir s9/entetes.py et s10/entetes.py ; T = université à gauche, année à droite · V = pharmacologie · D = logos aux deux bords
Les sessions de janvier 2025 et janvier 2026 n'ont pas de scan : en-tête neutre, signalé « recomposé » sur la page.
Anatomie pathologique, janvier 2023 : le sujet imprimé porte « spéciale, session juin 2023 » ; la fiche officielle est datée du 17 janvier 2023 (voir NOTES)."""
R2 = ' (2e session)'
def NEUTRE(m, s, an): return f'{m}|3^ème année – {s}|Année universitaire {an}'
def N(m, ex5, ex6): return {'Janvier 2026': (ex6, 'G', '', NEUTRE(m, 'Session Janvier 2026', '2025-2026')), 'Janvier 2025': (ex5, 'G', '', NEUTRE(m, 'Session Janvier 2025', '2024-2025'))}
AG, A1 = 'Examen d’anatomie pathologique générale|Session de ', 'Examen d’anatomie pathologique I|'
MP = 'EPREUVE du MODULE : MALADIES INFECTIEUSES- PARASITOLOGIE-MYCOLOGIE|'
def PH(an, s): return f'~Année universitaire {an}|~{s} : Epreuve de pharmacologie|~3^ème année'
def RX(s): return f'Epreuve de Radiologie Session {s}|~Vous avez 50 QCM à traiter en 1 heure.|~Une ou plusieurs réponses sont justes. La ou les réponses justes doivent être cochées sur la feuille réponse.'
ENTETES = {
 'ana': {**N('Anatomie pathologique générale', 'Janvier 2025', 'janvier 2026'),
  'Janvier 2024': ('Normal 2024', 'T', '2023-2024', AG+'Janvier 2024'),
  'Rattrapage, juillet 2024': ('Ratt 2024', 'T', '2023-2024', AG+'Juillet 2024'),
  '1re exceptionnelle 2024': ('Exceptionnelle 2024', 'T', '2023-2024', A1+'Session exceptionnelle 2024'),
  'Janvier 2023': ('2023 N', 'T', '2022-2023', 'EPREUVE D’ANATOMIE PATHOLOGIQUE SPECIALE|SESSION JUIN 2023'),
  'Janvier 2022': ('2022 N', 'T', '2021-2022', 'Epreuve d’Anatomie Pathologique Générale|Session de Janvier 2022'),
  'Janvier 2021': ('2021 N', 'T', '2020-2021', AG+'Janvier 2021'),
  'Janvier 2020': ('2020 N', 'T', '2019-2020', AG+'Janvier 2020'),
  'Janvier 2019': ('2019 N', 'T', '2018-2019', AG+'Janvier 2019'),
  'Juin 2019'+R2: ('2019 R', 'T', '2018-2019', A1+'Session de Juin 2019'),
  'Janvier 2018': ('2018 N', 'T', '2017-2018', AG+'Janvier 2018'),
  'Janvier 2017': ('2017 N', 'T', '2016-2017', AG+'Janvier 2017')},
 'par': {**N('Parasitologie – Mycologie – Maladies infectieuses', 'Janvier 2025', 'janvier 2026'),
  'Janvier 2024': ('2024 N', 'T', '2023-2024', MP+'1^ère Session - janvier 2024'),
  'Rattrapage 2024': ('2024 R', 'T', '2023-2024', MP+'Session de Rattrapage'),
  '1re exceptionnelle, octobre 2024': ('2024 Exceptionnel', 'T', '2024-2025', MP+'2^ème rattrapage – Octobre 2024'),
  'Janvier 2023': ('2023 N', 'T', '2022-2023', MP+'1^ère Session - janvier 2023'),
  'Janvier 2022': ('2022 N', 'T', '2021-2022', MP+'1^ère Session - janvier 2022'),
  'Janvier 2021': ('2021 N', 'T', '2020-2021', MP+'1^ère Session - janvier 2021'),
  'Juin 2021'+R2: ('2021 R', 'T', '2020-2021', MP+'2^ème Session - Juin 2021'),
  '1re session 2020': ('2020 N', 'T', '2019-2020', MP+'1^ère SESSION 2020'),
  'Septembre 2020'+R2: ('2020 R', 'T', '2019-2020', 'Epreuve du module : PARASITOLOGIE-MYCOLOGIE -MALADIES INFECTIEUSES|Session de Septembre 2020'),
  'Janvier 2019': ('2019 N', 'T', '2018-2019', MP+'SESSION Janvier 2019'),
  '2e session 2019': ('2019 R', 'T', '2018-2019', MP+'2^ème SESSION 2019')},
 'pha': {**N('Pharmacologie', '2025 N', '2026 N'),
  'Janvier 2024': ('2024 N', 'V', '', PH('2023-2024', '1^ère session Janvier 2024')),
  'Rattrapage 2024': ('2024 R', 'V', '', PH('2023-2024', '2^ème session du premier semestre 2024')),
  '1re exceptionnelle, octobre 2024': ('2024 Exceptionnel', 'V', '', PH('2024-2025', 'Session exceptionnelle octobre 2024')),
  'Janvier 2023': ('2023 N', 'V', '', PH('2022-2023', '1^ère session Janvier 2023')),
  'Juin 2023'+R2: ('2023 R', 'V', '', PH('2022-2023', '2^ème session Juin 2023')),
  'Janvier 2022': ('2022 N', 'V', '', PH('2021-2022', '1^ère session Janvier 2022')),
  'Janvier 2021': ('2021 N', 'V', '', PH('2020-2021', '1^ère session Janvier 2021')),
  'Juin 2021'+R2: ('2021 R', 'V', '', PH('2020-2021', '2^ème session Juin 2021')),
  'Février 2020': ('2020 N', 'V', '', PH('2019-2020', '1^ère session Février 2020')),
  'Janvier 2019': ('2019 N', 'V', '', PH('2018-2019', '1^ère session janvier 2019')),
  'Juin 2019'+R2: ('2019 R', 'V', '', PH('2018-2019', '2^ème session juin 2019')),
  'Janvier 2018': ('2018 N', 'V', '', PH('2017-2018', '1^ère session janvier 2018'))},
 'rad': {**N('Radiologie', 'Janvier 2025', 'janvier 2026'),
  'Janvier 2024': ('2024 N', 'D', '', RX('de janvier 2024')),
  'Rattrapage 2024': ('2024 R', 'D', '', RX('de rattrapage du premier semestre 2023-2024')),
  '1re exceptionnelle, octobre 2024': ('2024 Exceptionnelle', 'D', '', RX('exceptionnelle Octobre 2024')),
  'Janvier 2023': ('2023 N', 'D', '', RX('de janvier 2023')),
  'Janvier 2022': ('2022 N', 'D', '', RX('de Janvier 2022')),
  'Janvier 2021': ('2021 N', 'D', '', RX('de janvier 2021')),
  'Juin 2021'+R2: ('2021 R', 'N', '', RX('de juin 2021')),
  'Février 2020': ('2020 N', 'D', '', RX('de Février 2020')),
  'Septembre 2020'+R2: ('2020 R', 'D', '', RX('de septembre 2020')),
  'Janvier 2019': ('2019 N', 'T', '', RX('janvier 2019 - 3^ème année')),
  'Juin 2019'+R2: ('2019 R', 'T', '', RX('juin 2019')),
  'Janvier 2018': ('2018 N', 'T', '', RX('Janvier 2018'))}}
# intertitres imprimés sur les originaux : [(première question, texte)]
I, P = 'Epreuve des Maladies Infectieuses : ', 'Epreuve de Parasitologie-Mycologie : '
J, U1 = 'une ou plusieurs propositions sont justes', 'une seule proposition est juste'
PARTIES = {('par', s): [(1, a), (26, b)] for s, a, b in (
 ('Janvier 2024', I+J, P+J), ('Rattrapage 2024', I+J, P+J), ('1re exceptionnelle, octobre 2024', I+J, P+J), ('Janvier 2023', I+J, P+J),
 ('Janvier 2022', P+J, I+J), ('Janvier 2021', I+J, P[:-3]), ('Juin 2021'+R2, I+U1, 'Epreuve de Myco-Parasitologie : une ou plusieurs réponses sont justes'),
 ('1re session 2020', I+J, P+'pour chaque item, une ou deux propositions sont justes'), ('Septembre 2020'+R2, P+J, I+'une seule réponse est juste'),
 ('Janvier 2019', I+J, P+'une ou plusieurs réponses sont justes'), ('2e session 2019', I+U1, P+U1))}
def J18(*c): return [('A', 'B'), *c]
TABLEAUX = {
 ('ana', 'Juin 2018'+R2, 7): [('Histamine', 'Bradykinine', 'Sérotonine'), ('Complément', 'Prostaglandine', 'Facteur de Hageman')],
 ('ana', 'Juin 2018'+R2, 8): J18(('Cellule stable', 'Régénération'), ('Cellule permanente', 'Réparation avec cicatrice'), ('Cellule labile', '')),
 ('ana', 'Juin 2018'+R2, 9): J18(('Lésion exsudative', 'Follicule fibreux'), ('Lésion caséo-folliculaire', 'Follicule simple'), ('Follicule simple', 'Lésion caséo-folliculaire'), ('Lésion caséo-exsudative', 'Caverne caséo-folliculaire'), ('Caverne caséo-folliculaire', 'Caverne fibreuse')),
 ('ana', 'Juin 2018'+R2, 10): J18(('Tuberculose', 'Corps astéroïde'), ('Corps étranger', 'Filaments septés ramifiés'), ('Sarcoïdose', 'Membrane Proligère'), ('Lèpre', 'Cellules géantes de type Muller'), ('Hépatites virale B', 'Cellule de Virchow'), ('Aspergillose', 'Aspect en verre dépoli'), ('Kyste Hydatique', 'Nécrose caséeuse'))}
FIGURES, LEGENDES = {}, {}
ARTEFACTS = [(r'(mmol|mg|\dg) ?/[1I]\b', r'\1/l'), (r'\s*[·|]\s*$', ''), (r'\s*• ', '\n• ')]
STY = {'ana': ('{}-', '{}-'), 'par': ('{}.', '{}.'), 'pha': ('{}-', '{}.'), 'rad': ('{}.', '{}.')}
ENUMERE = True
STYLE = {'ana': 'gyn', 'par': 'gyn', 'pha': 'gyn', 'rad': 'orl'}
