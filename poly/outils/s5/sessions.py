"""Plan des 4 recueils S5. Pages = numéros (1..n) dans les PDF sources ; mêmes conventions que s8/sessions.py.
Sources : <mod>A = recueils « QCM S5 (2015-2020) » ; <mod>B = « QCM S5 (2020-2024) » ; <mod>C = fichiers reçus à part (2021, 2022, 2023, décembre 2024).
Les quatre fiches de la 1re exceptionnelle 2024 sont faites par des étudiants (recopie=E) ; celles de la 2e exceptionnelle sont officielles.
Avant 2018, parasitologie et maladies infectieuses étaient deux épreuves séparées de 50 questions.
« toxico pharma s6 2025 N » (banque Pharmacologie, 40 questions) n'est pas repris : épreuve de toxicologie, hors du module de 3e année."""
def r(a, b): return list(range(a, b+1))
def S(titre, src=None, pages=(), corr=None, banque=None, note='', n=50, trous=(), recopie=False):
    return dict(titre=titre, src=src, pages=list(pages), corr=corr, banque=banque, note=note, texte=None, n=n, trous=trous, recopie=recopie)
B, E = 'banque', 'propose'      # E : corrigé proposé par des étudiants (la faculté n'en a pas publié)
def T(titre, ex, **k): return S(titre, corr=B, banque=ex, note='T', **k)
NIVEAU, LEGER = 3, True
R2, PA, MI = ' (2e session)', 'Parasitologie, ', 'Maladies infectieuses, '
MODULES = {
'ana': dict(banque='Anatomie Pathologique.txt', cle='s5-anatomie-pathologique', nom='Anatomie pathologique générale', court='Anatomie pathologique', fichier='S5_Examens_Anatomie-Pathologique.pdf', sessions=[
 T('Janvier 2026', 'janvier 2026'),
 T('Janvier 2025', 'Janvier 2025'),
 S('Janvier 2024', 'anaB', r(3,9), 'anaB:11'),
 S('Rattrapage, juillet 2024', 'anaB', r(13,18), 'anaB:19'),
 S('1re exceptionnelle 2024', 'anaB', r(21,26), 'anaB:27', recopie=E),
 S('2e exceptionnelle 2024', 'anaB', r(29,34), 'anaB:35'),
 S('Janvier 2023', 'anaB', r(37,42), 'anaB:43'),
 S('Janvier 2022', 'anaB', r(45,50), 'anaB:51'),
 S('Janvier 2021', 'anaB', r(53,58), 'anaB:59'),
 S('Janvier 2020', 'anaB', r(61,66), 'anaB:67'),
 S('Septembre 2020'+R2, 'anaA', [15], note='Q'),
 S('Janvier 2019', 'anaB', r(69,74), 'anaB:75'),
 S('Juin 2019'+R2, 'anaA', r(16,21), 'anaA:22'),
 S('Janvier 2018', 'anaA', r(23,28), 'anaA:29'),
 S('Juin 2018'+R2, 'anaA', r(30,31), note='Q'),
 S('Janvier 2017', 'anaA', r(32,37), 'anaA:38'),
 S('Juin 2017'+R2, 'anaA', [39], note='Q'),
 S('Janvier 2016', 'anaA', r(40,45), 'anaA:46'),
 S('Janvier 2015', 'anaA', r(47,53), 'anaA:54'),
 S('Juin 2015'+R2, 'anaA', r(55,60), 'anaA:61'),
]),
'par': dict(banque='Parasito - Maladie Infectieuse.txt', cle='s5-parasito-maladie-infectieuse', nom='Parasitologie – Mycologie – Maladies infectieuses', court='Parasitologie – Maladies infectieuses', fichier='S5_Examens_Parasitologie-Maladies-Infectieuses.pdf', sessions=[
 T('Janvier 2026', 'janvier 2026'),
 T('Janvier 2025', 'Janvier 2025'),
 S('Janvier 2024', 'parB', r(3,10), 'parB:11'),
 S('Rattrapage 2024', 'parB', r(13,19), 'parB:21'),
 S('1re exceptionnelle, octobre 2024', 'parB', r(23,30), 'parB:31', recopie=E),
 S('2e exceptionnelle, novembre 2024', 'parB', r(33,40), 'parB:41'),
 S('3e exceptionnelle, novembre 2024', 'parB', r(43,50), 'jumelles'),
 S('Janvier 2023', 'parC', r(1,8), 'parC:9'),
 S('Juin 2023'+R2, 'parB', r(51,58), 'parB:59'),
 S('Janvier 2022', 'parB', r(61,67), 'parB:69'),
 S('Janvier 2021', 'parB', r(71,77), 'parB:79'),
 S('Juin 2021'+R2, 'parC', r(10,16), 'parC:17'),
 S('1re session 2020', 'parB', r(81,88), 'parB:89'),
 S('Septembre 2020'+R2, 'parA', r(10,17), 'parA:18'),
 S('Janvier 2019', 'parA', r(19,25), 'parA:26'),
 S('2e session 2019', 'parA', r(27,33), 'parC:18'),
 S('Janvier 2018', 'parA', r(34,42), 'parC:19'),
 S('Juin 2018'+R2, 'parA', r(43,49), 'parA:50'),
 S(PA+'mai 2017', 'parA', r(51,58), 'parA:59'),
 S(MI+'mai 2017', 'parA', r(87,94), 'parA:95'),
 S(PA+'juillet 2017', 'parA', r(60,67), 'parA:68'),
 S(MI+'juillet 2017', 'parA', r(96,103), 'parA:104'),
 S(PA+'mai 2016', 'parA', r(69,76), 'parA:77'),
 S(MI+'mai 2016', 'parA', r(105,111), 'parA:112'),
 S(PA+'juin 2016', 'parA', r(78,85), 'parA:86'),
 S(MI+'juin 2016', 'parA', r(113,119), 'parA:120'),
 S(MI+'mai 2015', 'parA', r(121,128), 'parA:129'),
]),
'pha': dict(banque='Pharmacologie.txt', cle='s5-pharmacologie', nom='Pharmacologie', court='Pharmacologie', fichier='S5_Examens_Pharmacologie.pdf', sessions=[
 T('Janvier 2026', '2026 N'),
 T('Janvier 2025', '2025 N'),
 S('Janvier 2024', 'phaB', r(3,8), 'phaB:9'),
 S('Rattrapage 2024', 'phaB', r(11,16), 'phaB:17'),
 S('1re exceptionnelle, octobre 2024', 'phaB', r(19,24), 'phaB:25', recopie=E),
 S('2e exceptionnelle, novembre 2024', 'phaB', r(27,32), 'phaB:33'),
 S('3e exceptionnelle, décembre 2024', 'phaC', r(1,6), 'jumelles'),
 S('Janvier 2023', 'phaB', r(35,40), 'phaB:41'),
 S('Juin 2023'+R2, 'phaB', r(43,48), 'phaB:49'),
 S('Janvier 2022', 'phaB', r(51,56), 'phaB:57'),
 S('Janvier 2021', 'phaB', r(59,64), 'phaB:65'),
 S('Juin 2021'+R2, 'phaC', r(7,12), 'phaC:13'),
 S('Février 2020', 'phaB', r(67,72), 'phaB:73'),
 S('Septembre 2020'+R2, 'phaA', r(8,13), 'phaA:14'),
 S('Janvier 2019', 'phaA', r(15,22), 'phaA:23'),
 S('Juin 2019'+R2, 'phaA', r(24,29), 'phaA:30'),
 S('Janvier 2018', 'phaA', r(31,38), 'phaA:39'),
 S('Juin 2018'+R2, 'phaA', r(40,45), 'phaC:14'),
 S('Janvier 2017', 'phaA', r(46,53), 'phaA:54'),
 S('Juin 2017'+R2, 'phaA', r(55,62), 'phaA:63'),
 S('Janvier 2016', 'phaA', r(64,71), 'phaA:72'),
 S('Juin 2016'+R2, 'phaA', r(73,80), 'phaA:81'),
 S('Janvier 2015', 'phaA', r(82,89), 'phaA:90'),
 S('Juin 2015'+R2, 'phaA', r(91,99), 'phaA:100'),
 S('Janvier 2014', 'phaA', r(101,106), 'phaA:107'),
]),
'rad': dict(banque='Radiologie.txt', cle='s5-radiologie', nom='Radiologie – Imagerie médicale', court='Radiologie', fichier='S5_Examens_Radiologie.pdf', sessions=[
 T('Janvier 2026', 'janvier 2026'),
 T('Janvier 2025', 'Janvier 2025'),
 S('Janvier 2024', 'radB', r(3,10), 'radB:11'),
 S('Rattrapage 2024', 'radB', r(13,18), 'radB:19'),
 S('1re exceptionnelle, octobre 2024', 'radB', r(21,26), 'radB:27', recopie=E),
 S('2e exceptionnelle, novembre 2024', 'radB', r(29,34), 'radB:35'),
 S('Janvier 2023', 'radB', r(37,44), 'radB:45'),
 S('Juin 2023'+R2, 'radB', r(47,49)+r(51,52), 'radB:53', trous=r(27,35)),      # la page 50 est une page de pharmacologie (phaB:46)
 S('Janvier 2022', 'radB', r(55,62), 'radB:63'),
 S('Janvier 2021', 'radB', r(65,72), 'radB:73'),
 S('Juin 2021'+R2, 'radC', r(1,7), 'radC:9'),
 S('Février 2020', 'radB', r(75,82), 'radB:83'),
 S('Septembre 2020'+R2, 'radA', r(10,18), 'radA:19'),
 S('Janvier 2019', 'radA', r(20,25), 'radA:26'),
 S('Juin 2019'+R2, 'radA', r(27,31), 'radA:32'),
 S('Janvier 2018', 'radA', r(33,38), 'radA:39'),
 S('Juin 2018'+R2, 'radA', r(40,45), 'radA:46'),
 S('Mai 2017', 'radA', r(47,56), 'radA:57'),
 S('Juin 2017'+R2, 'radA', r(58,65), 'radA:66'),
 S('Mai 2016', 'radA', r(67,76), 'radA:77'),
 S('Juin 2016'+R2, 'radA', r(78,86), 'radA:87'),
]),
}
# fiches grises ou photographiées : le grain et le fond hors des grilles, de l'en-tête et de la date sont effacés
TAMPONS = {
 ('anaB', 51): [(0, .215, 1, .308), (0, .308, .24, .83), (.405, .308, .583, .83), (.778, .308, 1, .83), (0, .905, .85, 1), (0, 0, .06, .215), (.915, 0, 1, .215)],
 ('phaB', 73): [(0, .25, 1, .347), (0, .347, .245, .87), (.435, .347, .615, .84), (.795, .347, 1, .825), (0, .83, .58, .92), (0, .975, 1, 1)],
 ('parC', 17): [(0, 0, .125, .58)],
 ('parC', 18): [(.80, 0, 1, .30), (.84, .30, 1, .62)],
}
# pages de sujet photographiées : bords de la feuille et table (haut, gauche, droite, bas), en fractions
for (s_, p_), (h_, g_, d_, b_) in {('phaC', 7): (.028, .125, .875, .885), ('phaC', 8): (.058, .125, .875, .885), ('phaC', 9): (.058, .125, .875, .885), ('phaC', 10): (.07, .125, .891, .895),
  ('phaC', 11): (.08, .125, .886, .885), ('phaC', 12): (.085, .125, .875, .885), ('radC', 1): (0, 0, 1, .93), ('radC', 2): (0, .02, .95, .93), ('radC', 3): (0, 0, 1, .93),
  ('radC', 4): (0, .042, .945, .93), ('radC', 5): (0, 0, 1, .948), ('radC', 6): (0, .052, .985, .948), ('radC', 7): (0, 0, 1, .93)}.items():
    TAMPONS[s_, p_] = [z for z in ((0, 0, 1, h_), (0, 0, g_, 1), (d_, 0, 1, 1), (0, b_, 1, 1)) if z[2] > z[0] and z[3] > z[1]]
TAMPONS['radC', 6].append((.90, .5, 1, 1)); TAMPONS['radC', 4].append((0, 0, .06, .72))
FORT = {('phaC', p) for p in r(7, 12)} | {('radC', p) for p in r(1, 7)}      # pages de sujet photographiées, sombres
CADRES = {('parC', 17): (.10, .08, .93, .71, -2.2), ('parC', 18): (.085, .05, .90, .96, -1), ('parC', 19): (.055, 0, .90, .90, -1.5),
          ('phaC', 13): (0, .045, .965, .92), ('phaC', 14): (0, 0, 1, .975)}
OU = 'Écrit à la main sur la fiche : '
RE = 'Rectifications ajoutées sur la fiche : '
NOTES = {
 ('ana', 'Janvier 2023'): 'Le sujet porte « session juin 2023 », la fiche officielle est datée du 17 janvier 2023. Réponses discutables de la fiche ; la banque QE garde : 7 = A · 8 = ABCDE · 9 = CE · 10 = ACDE · 12 = ABCE · 17 = CE · 20 = ABCD.',
 ('ana', 'Janvier 2017'): 'Question 29 : la fiche coche ABE. La banque QE garde BCE : la barrière cutanée est une défense statique, pas les macrophages.',
 ('par', 'Janvier 2023'): RE+'29 = annulée · 31 = BCE · 43 = BD · 49 = BCE. La banque QE suit ces rectifications.',
 ('par', 'Juin 2021'+R2): 'Question 23 : aucune case n’est cochée sur la fiche officielle.',
 ('par', 'Janvier 2018'): 'Deux lignes sont pâlies par un reflet sur la photo de la fiche ; relues à fort grossissement : 3 = BE · 28 = BD.',
 ('par', MI+'mai 2017'): OU+'question 10 = D « ou E ».',
 ('pha', 'Janvier 2023'): RE+'9 = BC · 36 = E · 43 = A. La banque QE suit ces rectifications.',
 ('pha', 'Janvier 2019'): 'Question 5 : aucune case n’est cochée sur la fiche officielle. Réponse QE : B (les essais cliniques exigent des volontaires).',
 ('pha', 'Juin 2016'+R2): OU+'question 12 = ACE « ou AC ».',
 ('rad', 'Juin 2019'+R2): 'Question 49 : la fiche coche AC. La banque QE garde ACD : la métastase d’un neuroblastome est un diagnostic différentiel classique du sarcome d’Ewing.',
 ('rad', 'Juin 2016'+R2): OU+'question 16 = C « ou CE ».',
}
