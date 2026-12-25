"""Plan des 3 recueils S6. Pages = numéros (1..n) dans les PDF sources ; mêmes conventions que s10/sessions.py.
Sources : car gas pne = recueils 2014-2021 · carN gasN pneN = recueils 2019-2024 (mêmes scans, annotations effacées) · car22r = cardio, juin 2022 ·
cor = photos de fiches affichées (1 cardio mai 2018 : illisible à l'impression, relue dans data/grilles.json, 2 digestif juin 2017, 3 respiratoire 2e session 2020)."""
def r(a, b): return list(range(a, b+1))
def S(titre, src=None, pages=(), corr=None, banque=None, note='', n=50, trous=(), recopie=False):
    return dict(titre=titre, src=src, pages=list(pages), corr=corr, banque=banque, note=note, texte=None, n=n, trous=trous, recopie=recopie)
B = 'banque'
NIVEAU = 3
MODULES = {
'car': dict(banque='Cardio - Ccv.txt', cle='s6-cardio-ccv', nom='Pathologie cardiovasculaire', court='Pathologie cardiovasculaire', fichier='S6_Examens_Pathologie-Cardiovasculaire.pdf', sessions=[
 S('Juin 2025', corr=B, banque='Juin 2025', note='T'),
 S('Rattrapage 2025', corr=B, banque='Ratt 2025', note='T'),
 S('Mai 2024', 'carN', r(3,9), 'carN:11'),
 S('Rattrapage, juillet 2024', 'carN', r(13,18), 'carN:19'),
 S('Exceptionnelle, septembre 2024', 'carN', r(21,26), 'carN:27'),
 S('Exceptionnelle, novembre 2024', 'carN', r(29,34), 'carN:35', recopie=True),
 S('Exceptionnelle, décembre 2024', 'carN', r(37,42), 'carN:43'),
 S('Mai 2023', 'carN', r(45,50), 'carN:51'),
 S('Juin 2023 (2e session)', 'carN', r(53,58), 'carN:59'),
 S('Mai 2022', 'carN', r(61,66), 'carN:67'),
 S('Juin 2022 (2e session)', 'car22r', r(1,6), 'car22r:7'),
 S('Mai 2021', 'carN', r(69,74), 'carN:75'),
 S('Juin 2021', 'carN', r(77,82), B, 'Juin 2021'),
 S('Juillet 2020', 'carN', r(85,90), 'carN:91'),
 S('2e session 2020', 'car', r(22,27), B, 'Juin 2020'),
 S('Juin 2019 (1re session)', 'carN', r(93,99), 'carN:101'),
 S('2e session 2019', 'car', r(37,42), 'car:43'),
 S('Mai 2018 (3e année)', 'car', r(44,52), 'grille'),
 S('Mai 2018 (4e année)', 'car', r(53,58), 'car:59'),
 S('Mai 2017', 'car', r(60,67), 'car:68'),
 S('Juillet 2017', 'car', r(69,76), 'car:77'),
 S('Mai 2016', 'car', r(78,85), 'car:86'),
 S('Juin 2016', 'car', r(87,94), 'car:95'),
 S('Mai 2015', 'car', r(96,101), 'car:102'),
 S('Juin 2015', 'car', r(103,108), 'car:109'),
 S('Mai 2014', 'car', r(110,115), 'car:116'),
 S('Juin 2014', 'car', r(117,123), 'car:124'),
]),
'gas': dict(banque='Gastro - Viscérale.txt', cle='s6-gastro-viscerale', nom='Pathologie digestive', court='Pathologie digestive', fichier='S6_Examens_Pathologie-Digestive.pdf', sessions=[
 S('Juin 2025', corr=B, banque='Juin 2025', note='T'),
 S('Rattrapage 2025', corr=B, banque='Ratt 2025', note='T', n=49),
 S('Mai 2024', 'gasN', r(3,9), 'gasN:11'),
 S('Rattrapage, juillet 2024', 'gasN', r(13,18), 'gasN:19'),
 S('Exceptionnelle, septembre 2024', 'gasN', r(21,27), 'gasN:29'),
 S('Exceptionnelle, novembre 2024', 'gasN', r(31,37), 'gasN:39'),
 S('Exceptionnelle, décembre 2024', 'gasN', r(41,47), 'gasN:49'),
 S('Mai 2023', 'gasN', r(51,56), 'gasN:57'),
 S('Juin 2023 (2e session)', 'gasN', r(59,65), 'gasN:67'),
 S('Mai 2022', 'gasN', r(69,76), 'gasN:77'),
 S('Mai 2021', 'gasN', r(79,85), 'gasN:87'),
 S('Juin 2021 (2e session)', 'gasN', r(89,96), 'gasN:97'),
 S('Juillet 2020', 'gasN', r(99,106), 'gasN:107'),
 S('Juin 2019 (1re session)', 'gasN', r(109,116), 'gasN:117'),
 S('2e session 2019', 'gas', r(36,43), 'gas:44'),
 S('Mai 2018', 'gas', r(45,52), 'gas:53'),
 S('Janvier 2017', 'gas', r(54,61), 'gas:62'),
 S('Juin 2017 (2e session)', 'gas', r(63,68), 'cor:2'),
 S('Janvier 2016', 'gas', r(71,76)+[69], 'gas:70'),
 S('Juin 2016 (2e session)', 'gas', r(77,84), 'gas:85'),
 S('Janvier 2015', 'gas', r(86,91), 'gas:92'),
 S('Juin 2015', 'gas', r(93,100), 'gas:101'),
 S('Janvier 2014', 'gas', r(102,107), 'gas:108'),
 S('Juin 2014 (2e session)', 'gas', r(109,114), 'gas:115'),
]),
'pne': dict(banque='Pneumo - Chir Thoracique.txt', cle='s6-pneumo-chir-thoracique', nom='Pathologie respiratoire', court='Pathologie respiratoire', fichier='S6_Examens_Pathologie-Respiratoire.pdf', sessions=[
 S('Juin 2025', corr=B, banque='Juin 2025', note='T'),
 S('Juin 2024', 'pneN', r(3,9), 'pneN:11'),
 S('Rattrapage, juillet 2024', 'pneN', r(13,19), 'pneN:21'),
 S('Exceptionnelle, novembre 2024', 'pneN', r(23,29), 'pneN:31', recopie=True),
 S('Exceptionnelle, décembre 2024', 'pneN', r(33,39), 'pneN:41'),
 S('Mai 2023', 'pneN', r(43,49), 'pneN:51'),
 S('Juin 2023 (2e session)', 'pneN', r(53,62), 'pneN:63', trous=(33,)),
 S('Mai 2022', 'pneN', r(65,71), 'pneN:73'),
 S('Mai 2021', 'pneN', r(75,82), 'pneN:83'),
 S('Juin 2021', 'pneN', r(85,91), 'pneN:93'),
 S('Juillet 2020', 'pneN', r(95,101), 'pneN:103'),
 S('Septembre 2020 (2e session)', 'pne', r(26,33), 'cor:3'),
 S('Juin 2019', 'pneN', r(105,112), 'pneN:113'),
 S('Juillet 2019 (2e session)', 'pne', r(43,50), 'pne:51'),
 S('Mai 2018', 'pne', r(52,60), 'pne:61'),
 S('Mai 2017', 'pne', r(62,70), 'pne:71'),
 S('Mai 2016', 'pne', r(72,77), 'pne:78'),
 S('Juin 2016', 'pne', r(79,84), 'pne:85'),
 S('Mai 2015', 'pne', r(86,90), 'pne:91'),
 S('Juin 2015', 'pne', r(92,96), 'pne:97'),
 S('Mai 2014', 'pne', r(98,102), 'pne:103'),
 S('Juin 2014', 'pne', r(104,110), 'pne:111'),
]),
}
# fiches photographiées sur fond gris : le grain hors des grilles, de l'en-tête et de la date est effacé
TAMPONS = {
 ('carN', 75): [(0, .125, 1, .235), (0, .235, .185, .85), (.45, .235, .665, .85), (.905, .235, 1, .85), (.71, .862, 1, 1), (0, .862, .13, 1)],
 ('carN', 91): [(0, .19, 1, .312), (0, .312, .205, .82), (.40, .312, .575, .82), (.755, .312, 1, .82)],
 ('gasN', 87): [(0, .24, 1, .355), (0, .355, .19, .86), (.39, .355, .575, .86), (.785, .355, 1, .86), (0, .86, .17, .95)],
 ('cor', 2): [(.787, 0, .86, .411), (.80, .437, .86, 1)],
 ('carN', 101): [(0, .275, 1, .375), (0, .375, .235, .89), (.43, .375, .59, .89), (.79, .375, 1, .89), (0, .89, .76, 1)],
}
FORT = {('car22r', p) for p in range(1, 8)} | {('carN', 75), ('carN', 91), ('carN', 101), ('gasN', 87), ('pneN', 11), ('cor', 2), ('cor', 3)}
CADRES = {('cor', 2): (0, .205, .842, .835), ('cor', 3): (0, 0, .885, .98), ('pneN', 11): (.10, .06, .90, .94, 14)}
NOTES = {     # liste des rectifications relevée par les étudiants, page 8 du même fichier (car22r)
 ('car', 'Juin 2022 (2e session)'): 'Chirurgie cardiovasculaire, réponses rectifiées selon une liste relevée par des étudiants : 41 = B · 42 = D · 43 = E · 44 = D · 45 = AD · 46 = ABDE · 49 = BE · 50 = CD. La banque QE suit ces rectifications.',
 ('car', '2e session 2020'): 'Question 47 : ligne illisible sur la fiche. Réponse QE : DE (patient âgé avec facteurs de risque, scanner). Pour des questions très proches, la réponse officielle est le patient âgé avec facteurs de risque à la 1re session 2019 (D), et ce patient avec l’échographie en juin 2021 (DE).'}
