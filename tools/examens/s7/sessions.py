"""Plan des 4 recueils S7. Pages = numéros (1..n) dans les PDF sources ; mêmes conventions que s6/sessions.py.
Sources : der hem enf neu = recueils « QCM S7 (2025-2020) ». Les sessions 2017 à 2019 et 2026 n'ont pas de scan : recomposées depuis la banque."""
def r(a, b): return list(range(a, b+1))
def S(titre, src=None, pages=(), corr=None, banque=None, note='', n=50, trous=(), recopie=False):
    return dict(titre=titre, src=src, pages=list(pages), corr=corr, banque=banque, note=note, texte=None, n=n, trous=trous, recopie=recopie)
B, E = 'banque', 'propose'      # E : corrigé proposé par des étudiants (la faculté n'en a pas publié)
def T(titre, ex, **k): return S(titre, corr=B, banque=ex, note='T', **k)
NIVEAU, LEGER = 4, True
MODULES = {
'der': dict(banque='Glandes Endocrines Et Revêtement Cutanée.txt', cle='s7-glandes-endocrines-revetement', nom='Glandes endocrines et revêtement cutané', court='Dermatologie – Endocrinologie', fichier='S7_Examens_Dermatologie-Endocrinologie.pdf', sessions=[
 T('Session normale 2026', 'normal 2026'),
 S('Février 2025', 'der', r(3,10), 'der:11'),
 S('Janvier 2024', 'der', r(13,20), 'der:21'),
 S('Rattrapage, juillet 2024', 'der', r(23,30), 'der:31'),
 S('Exceptionnelle, octobre 2024', 'der', r(33,39), 'der:41', recopie=E),
 S('Exceptionnelle, novembre 2024', 'der', [43,47,46,45,44,48,49], 'der:51'),      # pages 2 à 5 en ordre inverse dans le recueil source
 S('Exceptionnelle, décembre 2024', 'der', r(53,60)),
 S('Janvier 2023', 'der', r(63,69), 'der:71'),
 S('Janvier 2022', 'der', r(73,79), 'der:81'),
 S('Juin 2022 (2e session)', 'der', r(83,90), 'der:91'),
 S('Janvier 2021', 'der', r(93,100), 'der:101'),
 S('Juin 2021', 'der', r(103,109), 'der:111'),
 S('Février 2020', 'der', r(113,120), 'der:121'),
 T('Session normale 2019', 'normal 2019'),
 T('Rattrapage 2019', 'ratt 2019'),
]),
'hem': dict(banque='Hématologie-oncologie.txt', cle='s7-hematologie-oncologie', nom='Hématologie – Oncologie', court='Hématologie – Oncologie', fichier='S7_Examens_Hematologie-Oncologie.pdf', sessions=[
 T('Session normale 2026', 'Normal 2026'),
 S('Rattrapage, septembre 2025', 'hem', r(3,9), 'hem:10'),
 S('Février 2025', 'hem', r(12,18), 'hem:19'),
 S('Janvier 2024', 'hem', r(21,27), 'hem:29'),
 S('Rattrapage 2024', 'hem', r(31,37), 'hem:39'),
 S('Exceptionnelle, octobre 2024', 'hem', r(41,46), 'hem:47', recopie=E),
 S('Exceptionnelle, novembre 2024', 'hem', r(49,54), 'hem:55'),
 S('Exceptionnelle, décembre 2024', 'hem', r(57,62)),
 S('Janvier 2023', 'hem', r(65,71), 'hem:73'),
 S('Juin 2023 (2e session)', 'hem', r(75,80), 'hem:81'),
 S('Janvier 2022', 'hem', r(83,89), 'hem:91'),
 S('Juin 2022 (2e session)', 'hem', r(93,99), 'hem:101'),
 S('Janvier 2021', 'hem', r(103,110), 'hem:111'),
 S('Janvier 2020', 'hem', r(113,119), 'hem:121'),
 T('Session normale 2019', 'normal 2019'),
 T('Rattrapage 2019', 'Ratt 2019'),
]),
'enf': dict(banque="Maladie De L'enfant.txt", cle='s7-maladie-enfant', nom='Maladies de l’enfant', court='Maladies de l’enfant', fichier='S7_Examens_Maladies-Enfant.pdf', sessions=[
 T('Session normale 2026', 'normal 2026'),
 S('Février 2025', 'enf', r(3,9), 'enf:10'),
 S('Janvier 2024', 'enf', r(14,21), 'enf:22'),
 S('Rattrapage 2024', 'enf', r(24,30), 'enf:32'),
 S('Exceptionnelle, octobre 2024', 'enf', r(34,40), 'enf:42', recopie=E),
 S('Exceptionnelle, novembre 2024', 'enf', r(44,50), 'enf:52'),
 S('Exceptionnelle, décembre 2024', 'enf', r(54,61)),
 S('Janvier 2023', 'enf', r(64,70), 'enf:72'),
 S('Juin 2023 (2e session)', 'enf', r(74,81), 'enf:82'),
 S('Mai 2022', 'enf', r(84,90), 'enf:92'),
 S('Juin 2022 (2e session)', 'enf', r(94,100), 'enf:102'),
 S('Mai 2021', 'enf', r(104,111), 'enf:112'),
 S('2e session 2021', 'enf', r(114,121), 'enf:122'),
 S('Juillet 2020', 'enf', r(124,130), 'enf:132'),
 T('Juin 2019', 'Juin 2019'),
 T('Session normale 2018', 'Normal 2018'),
 T('Rattrapage 2018', 'Ratt 2018'),
 T('Session normale 2017', 'Normal 2017'),
]),
'neu': dict(banque='Neuroneurochir.txt', cle='s7-neuro-neurochir', nom='Neurologie – Neurochirurgie', court='Neurologie – Neurochirurgie', fichier='S7_Examens_Neurologie-Neurochirurgie.pdf', sessions=[
 T('Session normale 2026', 'Normal 2026'),
 S('Rattrapage, septembre 2025', 'neu', r(3,9), 'neu:10'),
 S('Février 2025', 'neu', r(12,19), 'neu:20'),
 S('Janvier 2024', 'neu', r(22,28), 'neu:30'),
 S('Rattrapage, juillet 2024', 'neu', r(32,38), 'neu:40'),
 S('Exceptionnelle, octobre 2024', 'neu', r(42,48), 'neu:50', recopie=E),
 S('Exceptionnelle, novembre 2024', 'neu', r(52,58), 'neu:60'),
 S('Exceptionnelle, décembre 2024', 'neu', r(62,68)),
 S('Janvier 2023', 'neu', r(72,78), 'neu:80'),
 S('Juillet 2023 (2e session)', 'neu', r(82,89), 'neu:90'),
 S('Janvier 2022', 'neu', r(92,100), 'neu:102'),
 S('Juillet 2022 (2e session)', 'neu', r(104,111), 'neu:112'),
 S('Janvier 2021', 'neu', r(114,121), 'neu:122'),
 S('Juin 2021', 'neu', r(124,131), 'neu:132'),
 S('Février 2020', 'neu', r(134,140), 'neu:142'),
 T('Session normale 2019', 'Normal 2019'),
 T('Rattrapage 2019', 'Ratt 2019'),
 T('Session normale 2018', 'Normal 2018'),
 T('Rattrapage 2018', 'Ratt 2018'),
 T('Session normale 2017', 'Normal 2017'),
 T('Rattrapage 2017', 'Ratt 2017'),
]),
}
TAMPONS = {('der', 11): [(0, .93, 1, 1)],      # bas de page noir (ombre de la photo)
 ('enf', 122): [(0, .2, .255, 1), (.255, .2, .42, .296), (.255, .766, .345, .875), (.255, .875, .371, .95)],      # grain de photocopie autour de la grille
 ('neu', 142): [(.84, .45, 1, .9)]}      # bord noir de la photo
FORT = set()
NOTES = {
 ('der', 'Février 2020'): 'La fiche ne coche aucune case à la question 7. Réponse probable : C (échographie cervicale systématique devant un nodule thyroïdien).',
 ('enf', 'Février 2025'): 'Rectifications jointes à la fiche dans le recueil des étudiants : 5 = annulée · 6 = B · 35 = ABCE · 43 = C · 46 = D. La banque QE suit ces rectifications.',
 ('enf', '2e session 2021'): 'Colonne de gauche peu lisible ; réponses relues case par case : 1 ACD · 2 BD · 3 BCDE · 4 AC · 5 ABE · 6 AB · 7 AD · 8 BCE · 9 A · 10 BCE · 11 ACDE · 12 BDE · 13 AB · 14 ABCD · 15 AC · 16 A · 17 C · 18 A · 19 ACE · 20 A · 21 ABC · 22 ABDE · 23 DE · 24 ACDE · 25 BCD.',
 ('enf', 'Mai 2022'): 'Question 30 : la fiche ne coche pas C (« se manifeste par un syndrome néphrotique pur »), qui est pourtant la définition de la néphrose lipoïdique. La banque QE retient BCD.',
 ('neu', 'Exceptionnelle, novembre 2024'): 'Question 43 : la fiche coche C (radiographie du crâne) et oublie D (IRM encéphalique), examen clé de la SEP. La même question de janvier 2023 a pour réponse officielle BDE, retenue par la banque QE.',
 ('neu', 'Janvier 2021'): 'Question 50 : la fiche coche E (« uniquement les sujets immunocompétents ») et oublie D (rechercher la porte d’entrée). La même question du rattrapage 2024 a pour réponse officielle BCD, retenue par la banque QE.',
 ('neu', 'Février 2020'): 'Question 39 : la grille coche aussi E, « Atteinte fluctuante », qui n’est pas un examen paraclinique (erreur du sujet). La note jointe à la fiche donne C, retenue par la banque QE.',
}
