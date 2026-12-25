"""Plan des 3 recueils S8. Pages = numéros (1..n) dans les PDF sources ; mêmes conventions que s6/sessions.py et s7/sessions.py.
Sources : ana loc imm = recueils « QCM S8 (2025-2015) ». Avant 2019 : anatomie pathologique spéciale I (4e année) et II (5e année),
génétique et maladies systémiques étaient des épreuves séparées. Les noms de la banque ne sont pas toujours les dates imprimées (voir entetes.py)."""
def r(a, b): return list(range(a, b+1))
def S(titre, src=None, pages=(), corr=None, banque=None, note='', n=50, trous=(), recopie=False):
    return dict(titre=titre, src=src, pages=list(pages), corr=corr, banque=banque, note=note, texte=None, n=n, trous=trous, recopie=recopie)
B, E = 'banque', 'propose'      # E : corrigé proposé par des étudiants (la faculté n'en a pas publié)
def T(titre, ex, **k): return S(titre, corr=B, banque=ex, note='T', **k)
NIVEAU, LEGER = 4, True
P1, P2, GE, MS = ', spéciale I', ', spéciale II', 'Génétique, ', 'Maladies systémiques, '
MODULES = {
'ana': dict(banque='Anapath 2.txt', cle='s8-anapath-2', nom='Anatomie pathologique spéciale', court='Anatomie pathologique II', fichier='S8_Examens_Anatomie-Pathologique.pdf', sessions=[
 S('Juin 2025', 'ana', r(3,8), 'ana:9'),
 S('Rattrapage, juin 2024', 'ana', r(12,17), 'ana:18'),
 S('1re exceptionnelle, septembre 2024', 'ana', r(20,25), B, 'ratt 2024'),
 S('2e exceptionnelle 2024', 'ana', r(28,33), B, 'Exceptionnelle 2024'),
 S('3e exceptionnelle, décembre 2024', 'ana', r(36,40), 'ana:42'),
 S('Mai 2023', 'ana', r(44,49), 'ana:50'),
 S('Juin 2023 (2e session)', 'ana', r(52,57), 'ana:58'),
 S('Janvier 2022', 'ana', r(60,65), B, 'Normal 2022'),      # fiche ana:66 presque noire, relue case par case : identique à la banque
 S('Janvier 2021', 'ana', r(68,73), 'ana:74'),
 S('Janvier 2020', 'ana', r(76,81), 'ana:82'),
 S('Janvier 2019', 'ana', r(84,89), 'ana:90'),
 S('Juin 2019 (2e session)', 'ana', r(92,97), 'ana:98'),
 S('Mai 2018'+P1, 'ana', r(100,105), 'ana:106'),
 S('Mai 2017'+P1, 'ana', r(108,113), 'ana:114'),
 S('Juin 2017'+P1, 'ana', [116], note='Q'),
 S('Mai 2016'+P1, 'ana', r(118,123), 'ana:124'),
 S('Juin 2016'+P1, 'ana', [126], note='Q'),
 S('Mai 2015'+P1, 'ana', r(128,133), 'ana:134'),
 S('Juin 2015'+P1, 'ana', r(136,141), 'ana:142'),
 S('Mai 2019'+P2, 'ana', r(144,149), 'ana:150'),
 S('Juin 2019'+P2, 'ana', r(152,157)),
 S('Mai 2018'+P2, 'ana', r(158,162), 'ana:164'),
 S('Mai 2017'+P2, 'ana', r(166,171), 'ana:172'),
 S('Mai 2016'+P2, 'ana', r(174,179), 'ana:180'),
 S('Juin 2016'+P2, 'ana', [182], note='Q'),
 S('Mai 2015'+P2, 'ana', r(184,189), 'ana:190'),
 S('Juin 2015'+P2, 'ana', r(192,197), 'ana:198'),
]),
'loc': dict(banque='Appareil Locomoteur.txt', cle='s8-appareil-locomoteur', nom='Pathologie de l’appareil locomoteur', court='Appareil locomoteur', fichier='S8_Examens_Appareil-Locomoteur.pdf', sessions=[
 S('Juin 2025', 'loc', r(3,10), 'loc:11'),
 S('Rattrapage, septembre 2025', 'loc', r(14,21), 'loc:22'),
 S('1re session 2024', 'loc', r(24,30), 'loc:32'),
 S('1re exceptionnelle, octobre 2024', 'loc', r(34,41), 'loc:42'),
 S('2e exceptionnelle 2024', 'loc', r(44,50), 'loc:52', recopie=E),
 S('3e exceptionnelle, décembre 2024', 'loc', r(54,61), 'loc:62'),
 S('Mai 2023', 'loc', r(64,70), 'loc:72'),
 T('Juin 2023 (2e session)', 'Juin 2023'),
 S('Mai 2022', 'loc', r(74,80), 'loc:82'),
 S('Juillet 2022 (2e session)', 'loc', r(84,90), 'loc:92'),
 S('1re session 2021', 'loc', r(94,101), 'loc:102'),
 S('2e session 2021', 'loc', r(104,112), 'loc:114'),
 S('Juillet 2020', 'loc', r(116,123), 'loc:124'),
 S('1re session 2019', 'loc', r(126,131)),
 S('2e session 2019', 'loc', r(132,137)),
 S('Janvier 2018', 'loc', r(138,143), 'loc:144'),
 S('Janvier 2017', 'loc', r(146,153), 'loc:154'),
 S('Juin 2017', 'loc', r(156,161), 'loc:162'),
 S('Février 2016', 'loc', r(164,170), 'loc:172'),
 S('Juin 2016', 'loc', r(174,180)),
 S('Janvier 2015', 'loc', r(182,188), 'loc:190'),
 S('Juin 2015', 'loc', r(192,200), 'loc:202'),
]),
'imm': dict(banque='Immuno - Génétique - Med Interne.txt', cle='s8-immuno-genetique-med-interne', nom='Immunopathologie, génétique et maladies de système', court='Immunopathologie – Génétique – Maladies de système', fichier='S8_Examens_Immunopathologie-Genetique.pdf', sessions=[
 S('Juin 2025', 'imm', r(3,9), 'imm:10'),
 S('Rattrapage, septembre 2025', 'imm', r(13,19)),
 S('Mai 2024', 'imm', r(21,27), 'imm:29'),
 S('Rattrapage, juillet 2024', 'imm', r(31,38), 'imm:39', recopie=E, trous=(25,)),
 S('1re exceptionnelle 2024', 'imm', r(41,49), 'imm:50', recopie=E, trous=(25,)),
 S('3e exceptionnelle, décembre 2024', 'imm', r(52,58), 'imm:59', recopie=E),
 S('4e exceptionnelle 2024', 'imm', r(62,69), 'imm:70', recopie=E),
 S('Mai 2023', 'imm', r(72,78), 'imm:79'),
 S('Juin 2023 (2e session)', 'imm', r(81,85)),
 S('Mai 2022', 'imm', r(87,93), 'imm:94'),
 S('Juin 2022 (2e session)', 'imm', r(97,103), 'imm:105'),
 S('Mai 2021', 'imm', r(107,113), 'imm:115'),
 S('Juin 2021 (2e session)', 'imm', r(117,124), 'imm:125'),
 S('Juillet 2020 (1re session)', 'imm', r(127,132), 'imm:133', note='M3', n=37),
 S('Juillet 2020 (2e session)', 'imm', r(135,141), 'imm:143'),
 S('1re session 2019', 'imm', r(145,151), 'imm:153', recopie=E),
 S('2e session 2019', 'imm', r(155,161), 'imm:163'),
 S(GE+'janvier 2018', 'imm', r(165,171), 'imm:173'),
 S(GE+'janvier 2017', 'imm', r(175,181), 'imm:183'),
 S(GE+'juin 2017', 'imm', r(185,188)),
 S(GE+'janvier 2016', 'imm', r(189,195), 'imm:197'),
 S(GE+'juin 2016', 'imm', r(199,205), 'imm:207'),
 S(GE+'janvier 2015', 'imm', r(209,217), 'imm:219'),
 S(GE+'juin 2015', 'imm', r(221,229), 'imm:231'),
 S(MS+'janvier 2018', 'imm', r(233,240), 'imm:241'),
 S(MS+'juin 2018', 'imm', r(243,250)),
 S(MS+'1re session 2017', 'imm', r(251,258), 'imm:259'),
 S(MS+'juin 2017', 'imm', r(261,268), 'imm:269'),
 S(MS+'1re session 2016', 'imm', r(271,277), 'imm:279'),
 S(MS+'juin 2016', 'imm', r(281,288), 'imm:289'),
 S(MS+'janvier 2015', 'imm', r(291,297), 'imm:298'),
 S(MS+'juin 2015', 'imm', r(300,309), 'imm:310'),
]),
}
TAMPONS = {('ana', p): [(.90, .979, 1, 1)] for p in r(1, 198)}      # logo de l'application de numérisation
TAMPONS |= {('imm', 13): [(0, 0, .014, 1), (0, .984, 1, 1)], ('imm', 39): [(0, 0, .012, 1), (0, .984, 1, 1)],      # bords noirs, doigts, coin de la page suivante
            ('imm', 82): [(.30, .955, .47, 1)], ('imm', 83): [(.10, .955, .37, 1), (.80, 0, 1, .085)], ('imm', 85): [(.885, .05, 1, .17)]}
FORT = {('ana', p) for p in [9, *r(144, 149), 182]} | {('imm', p) for p in r(117, 124)} | {('loc', 32), ('imm', 29), ('imm', 79), ('imm', 125)}
CADRES = {('imm', 125): (.10, .03, .87, .95, 12), ('imm', 163): (0, 0, 1, 1, 5.6)}      # fiches photographiées de travers
RECT = 'Rectifications jointes à la fiche dans le recueil des étudiants : '
NOTES = {
 ('ana', 'Juin 2025'): RECT+'8 = annulée · 17 = ABDE · 23 = BD · 27 = CE. La banque QE suit ces rectifications.',
 ('ana', '3e exceptionnelle, décembre 2024'): 'Question 19 : la fiche coche B (infiltrat inflammatoire minime) et oublie C (composante villeuse). La question voisine de mai 2018 a pour réponse officielle : âge, siège rectal, composante villeuse, taille > 1 cm.',
 ('ana', 'Janvier 2021'): 'Question 13 : la fiche coche les cinq cases alors que l’énoncé demande « les quatre sous-types » du lymphome hodgkinien classique. La banque QE retient ABCE, comme en 2017 et 2019. Question 24 : annulée.',
 ('ana', 'Janvier 2020'): 'Question 19 : la fiche coche B (CD3) et oublie D (CD30). La même question de décembre 2024 a pour réponse officielle CD15, CD30 et PAX5, soit ACD, retenue par la banque QE.',
 ('loc', 'Juin 2025'): RECT+'49 = annulée · 50 = CD. La banque QE suit ces rectifications.',
 ('loc', '3e exceptionnelle, décembre 2024'): 'Question 9 : la fiche coche C (chirurgical si la fracture est non déplacée) au lieu de B (chirurgical si déplacée). La même question, dans le même ordre, a pour réponse officielle ABD en mai 2023 et en juin 2025 ; ABD est retenue par la banque QE.',
 ('loc', '1re session 2021'): 'Question 5 : la fiche coche C (traction au lit). La même question de juin 2021 a pour réponse officielle B (ostéosynthèse), retenue par la banque QE.',
 ('imm', 'Juin 2025'): RECT+'14 = ABDE · 44 = D · 47 = ABCD. La banque QE suit ces rectifications.',
 ('imm', 'Mai 2024'): 'Question 15 : la fiche ne coche que A et C alors que l’énoncé demande trois sites ; la banque QE retient ACD, réponse officielle de 2021 et 2022. Question 22 : aucune case cochée. Questions 37 et 38 : annulées, l’arbre généalogique manquait sur le sujet.',
 ('imm', 'Juin 2022 (2e session)'): 'Question 37 : aucune case cochée. Réponse probable : C (si 1/625 est la fréquence de la maladie, q = 1/25 et 2pq ≈ 2/25).',
 ('imm', 'Juillet 2020 (1re session)'): 'Questions 38 à 50 : la dernière page du sujet manque dans le scan et dans la banque QE ; seules leurs réponses sont connues.',
 ('imm', 'Génétique, janvier 2017'): 'Question 8 : la fiche coche aussi E (1/32), en plus de C (1/4). La même question de la 2e session 2019 a pour réponse officielle C seul, retenue par la banque QE.',
}
