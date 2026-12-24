"""Édition texte : examen de la banque et en-tête relevé sur le scan de chaque session.
style : T = université à gauche, année à droite · C = logos centrés + filet · G = logos centrés, grands · D = logos aux deux bords · N = sans en-tête"""
O1, O2 = 'EPREUVE DE PATHOLOGIE ORL OPHTALMO.MAXILLO FACIALE', 'EPREUVES D’ORL OPHTALMOLOGIE ET CHIRURGIE MAXILLO-FACIALE'
U1 = 'EXAMEN ECRIT|EPREUVE URGENCES REANIMATION-CHIRURGIE PLASTIQUE|DOULEURS SOINS PALLIATIFS|'
GO, SM, PP = 'Épreuve de gynécologie obstétrique 5éme année médecine|', 'EPREUVE DE SANTE MENTALE|', 'EPREUVE DE PATHOLOGIE PSYCHIATRIQUE|'
ENTETES = {
 'orl': {
  'Février 2025': ('Février 2025', 'T', '2023-2024', O1+'|1ère SESSION FEVRIER 2025'),
  'Rattrapage 2025': ('Rattrapage 2025', 'T', '2024-2025', O1+'|SESSION DE RATTRAPAGE 2025'),
  'Janvier 2024': ('Janvier 2024', 'T', '2023-2024', 'EPREUVE ORL OPHTALMO. MAXILLO FACIALE|SESSION JANVIER 2024'),
  'Rattrapage 2024': ('Rattrapage 2024', 'T', '2023-2024', O1+'|SESSION DE RATTRAPAGE 2024'),
  'Exceptionnelle, octobre 2024': ('Exceptionnelle Octobre 2024', 'T', '2023-2024', O1+'|SESSION EXCEPTIONNELLE OCTOBRE 2024'),
  'Novembre 2024': ('Novembre 2024', 'T', '2023-2024', 'EPREUVE DE ORL OPHTALMO.MAXILLO FACIALE|SESSION NOVEMBRE 2024'),
  'Janvier 2023': ('Janvier 2023', 'T', '2022-2023', 'EXAMENS ECRITS|EPREUVE ORL – OPHTALMOLOGIE – CHIRURGIE MAXILLOFACIALE|SESSION JANVIER 2023'),
  'Rattrapage 2023': ('Rattrapage 2023', 'T', '2022-2023', 'EPREUVE DE ORL.OPHTALMO. MAXILLO FACIALE|2^ème SESSION 2023'),
  'Janvier 2022': ('Janvier 2022', 'D', '', 'Epreuve d’ORL- Chirurgie Maxillo Faciale- Ophtalmologie|Session janvier 2022'),
  'Janvier 2021': ('Janvier 2021', 'D', '', 'Epreuve d’ORL, Stomatologie Chirurgie Maxillo faciale et d’Ophtalmologie|Session Janvier 2021|5^ème Année'),
  'Janvier 2020': ('Janvier 2020', 'D', '', 'Epreuve ORL, Chirurgie Maxillo-faciale, Ophtalmologie|1ere session Janvier 2020'),
  'Mai 2018': ('Mai 2018', 'T', '2017-2018', 'EXAMENS ECRITS|EPREUVE ORL – OPHTALMOLOGIE –CHIRURGIE MAXILLO-FACIALE|SESSION MAI 2018'),
  'Mai 2017': ('Mai 2017', 'D', '', O2+'|Session Mai 2017|5 ème année'),
  'Juin 2017': ('Juin 2017', 'D', '', O2+'|Session Juin 2017|5 ème année')},
 'gyn': {
  'Rattrapage, juin 2026': ('Rattrapage 2026', 'T', '2025-2026', 'EPREUVE DE GYNECOLOGIE OBSTETRIQUE|SESSION DE RATTRAPAGE JUIN 2026'),
  'Février 2025': ('Février 2025', 'N', '', '_FACULTÉ DE MÉDECINE|_ET DE PHARMACIE - MARRAKECH|_UNIVERSITÉ CADI AYYAD|_Epreuve de gynécologie obstétrique 5éme année médecine|_Session février 2025'),
  'Septembre 2025': ('Septembre 2025', 'G', '', GO+'Session septembre 2025|Année universitaire 2024 – 2025'),
  'Janvier 2024': ('Janvier 2024', 'G', '', GO+'Session JANVIER 2024|Année universitaire 2023 – 2024'),
  'Rattrapage, juillet 2024': ('Juillet 2024', 'G', '', GO+'Session rattrapage 2024|Année universitaire 2023 – 2024'),
  'Rattrapage, octobre 2024': ('Rattrapage Octobre 2024', 'G', '', GO+'Session rattrapage octobre 2024|Année universitaire 2023-2024'),
  'Rattrapage, novembre 2024': ('Rattrapage Novembre 2024', 'G', '', GO+'Session rattrapage Novembre 2024|Année universitaire 2023 – 2024'),
  'Janvier 2023': ('Janvier 2023', 'G', '', GO+'Session JANVIER 2023|Année universitaire 2022 – 2023'),
  'Juin 2023': ('Juin 2023', 'G', '', GO+'Session Juin 2023|Année universitaire 2022 – 2023'),
  'Janvier 2022': ('Janvier 2022', 'G', '', GO+'Session Janvier 2022|Année universitaire 2021 - 2022'),
  'Janvier 2021': ('Janvier 2021', 'G', '', GO+'Session Janvier 2021|Année universitaire 2020 - 2021'),
  'Juillet 2021': ('Juillet 2021', 'G', '', GO+'Session JUILLET 2021|Année universitaire 2020 - 2021'),
  'Février 2020': ('Février 2020', 'T', '2019 - 2020', 'EPREUVE DE GYNECOLOGIE OBSTETRIQUE|SESSION Février 2020'),
  'Septembre 2020': ('Septembre 2020', 'T', '2019 - 2020', 'EPREUVE DE GYNECOLOGIE OBSTETRIQUE|SESSION septembre 2020'),
  'Janvier 2019': ('Janvier 2019', 'T', '2018 - 2019', 'EPREUVE DE GYNECOLOGIE OBSTETRIQUE|SESSION Janvier 2019'),
  'Décembre 2017': ('Décembre 2017', 'T', '2017 - 2018', 'EPREUVE DE GYNECOLOGIE OBSTETRIQUE|SESSION Décembre 2017'),
  'Juin 2017 (2e session)': ('Rattrapage Juin 2017', 'T', '2016 - 2017', 'EPREUVE DE GYNECOLOGIE OBSTETRIQUE|2^ème SESSION Juin 2017'),
  'Décembre 2016': ('Décembre 2016', 'T', '2016 - 2017', 'EPREUVE DE GYNECOLOGIE OBSTETRIQUE|SESSION décembre 2016')},
 'psy': {
  'Février 2025': ('Février 2025', 'C', '', SM+'5^ème ANNEE / 1^ER session Février 2025|ANNEE UNIVERSITAIRE 2024-2025'),
  'Janvier 2024': ('Janvier 2024', 'C', '', SM+'5^ème ANNEE / 1^ère session 2024|ANNEE UNIVERSITAIRE 2023-2024'),
  'Rattrapage, septembre 2024': ('Rattrapage Septembre 2024', 'C', '', SM+'5^ème ANNEE / 2^ème session 2024|ANNEE UNIVERSITAIRE 2023-2024'),
  'Exceptionnelle, octobre 2024': ('Exceptionnelle Octobre 2024', 'C', '', SM+'5^ème ANNEE / session EXCEPTIONNELLE OCTOBRE 2024|ANNEE UNIVERSITAIRE 2024-2025'),
  'Exceptionnelle, novembre 2024': ('Exceptionnelle Novembre 2024', 'C', '', SM+'5^ème ANNEE / 2^ème session exceptionnelle novembre 2024'),
  'Janvier 2023': ('Janvier 2023', 'C', '', SM+'5^ème ANNEE / 1^er session JANVIER 2023|ANNEE UNIVERSITAIRE 2022-2023'),
  'Juin 2023': ('Juin 2023', 'C', '', SM+'5^ème ANNEE / 2^ème session JUIN 2023|ANNEE UNIVERSITAIRE 2022-2023'),
  'Mai 2022': ('Mai 2022', 'C', '', SM+'5^ème ANNEE / 1^er session Mai 2022|ANNEE UNIVERSITAIRE 2021-2022'),
  'Juillet 2022': ('Juillet 2022', 'C', '', PP+'5^ème ANNEE / 2^ème session JUILLET 2022|ANNEE UNIVERSITAIRE 2021-2022'),
  'Mai 2021': ('Mai 2021', 'C', '', PP+'5^ème ANNEE / 1er session 2021|ANNEE UNIVERSITAIRE 2020-2021'),
  'Juin 2021': ('Juin 2021', 'C', '', PP+'5^ème ANNEE / 2^ème session 2021|ANNEE UNIVERSITAIRE 2020-2021'),
  'Juillet 2020': ('Juillet 2020', 'C', '', PP+'5^ème ANNEE / 1^er session de juillet 2020|ANNEE UNIVERSITAIRE 2019-2020'),
  'Septembre 2020': ('Septembre 2020', 'C', '', PP+'5^ème ANNEE / 2^ème session 2020|ANNEE UNIVERSITAIRE 2019-2020'),
  'Janvier 2019': ('Janvier 2019', 'C', '', PP+'SESSION Janvier 2019|5^ème année / Année Universitaire 2018-2019'),
  'Janvier 2018': ('Janvier 2018', 'C', '', PP+'SESSION Janvier 2018|5^ème année / Année Universitaire 2017-2018'),
  'Janvier 2017': ('Janvier 2017', 'C', '', PP+'SESSION JANVIER 2017|5^ème année / Année Universitaire 2016-2017'),
  'Juin 2017': ('Juin 2017', 'C', '', PP+'SESSION JUIN 2017|5^ème année / Année Universitaire 2016-2017')},
 'urg': {
  'Février 2025': ('Février 2025', 'T', '2024-2025', U1+'SESSION Février 2025'),
  'Janvier 2024': ('Janvier 2024', 'T', '2023-2024', 'EXAMEN ECRIT|EPREUVE URGENCES REANIMATION-CHIRURGIE PLASTIQUE-DOULEUR SOINS PALLIATIFS|1^ère SESSION JANVIER 2024'),
  'Rattrapage 2024': ('Rattrapage 2024', 'T', '2023-2024', U1+'2ème SESSION'),
  'Exceptionnelle, octobre 2024': ('Exceptionnelle Octobre 2024', 'T', '2023-2024', U1+'SESSION EXCEPTIONNELLE OCTOBRE 2024'),
  'Novembre 2024': ('Novembre 2024', 'T', '2023-2024', U1+'SESSION NOVEMBRE 2024'),
  'Janvier 2023': ('Janvier 2023', 'T', '2022-2023', 'EXAMEN ECRIT|EPREUVE URGENCES REANIMATION-CHIRURGIE PLASTIQUE-DOULEUR SOINS PALLIATIFS|1^ère SESSION JANVIER 2023'),
  'Rattrapage 2023': ('Rattrapage 2023', 'T', '2022-2023', 'EXAMEN ECRIT|EPREUVE URGENCES REANIMATION- DOULEUR SOINS PALLIATIFS|CHIRURGIE PLASTIQUE|2^ème SESSION'),
  'Janvier 2022': ('Janvier 2022', 'T', '2021-2022', 'EXAMEN ECRIT|EPREUVE URGENCES REANIMATION-CHIRURGIE PLASTIQUE-DOULEURS ET SOINS PALLIATIFS - 1^ère SESSION Janvier 2022'),
  'Janvier 2021': ('Janvier 2021', 'T', '2020-2021', 'EPREUVE ECRITE|1^ère SESSION JANVIER 2021|URGENCES REANIMATION-CHIRURGIE PLASTIQUE|DOULEURS ET SOINS PALLIATIFS'),
  'Juin 2021': ('Juin 2021', 'T', '2020-2021', 'EXAMEN ECRIT|EPREUVE URGENCES REANIMATION-CHIRURGIE PLASTIQUE-DOULEUR SOINS PALLIATIFS|2^ème SESSION JUIN 2021'),
  'Février 2020': ('Février 2020', 'T', '2019-2020', 'EXAMEN ECRIT|EPREUVE URGENCES REANIMATION-CHIRURGIE PLASTIQUE|DOULEURS ET SOINS PALLIATIFS|SESSION FEVRIER 2020'),
  'Septembre 2020': ('Septembre 2020', 'T', '2019-2020', 'EXAMENS ECRITS|EPREUVE URGENCES REANIMATION - DOULEURS SOINS PALLIATIFS|CHIRURGIE PLASTIQUE|2^ème SESSION'),
  'Juin 2019': ('Rattrapage Juin 2019', 'N', '', 'Epreuve Réanimation- Urgences|5^ème Année - 2^ème Session'),
  'Mai 2018': ('Mai 2018', 'D', '', 'Epreuve Réanimation – Urgences|5éme année|Session Mai – 2018'),
  'Juin 2018': ('Rattrapage Juin 2018', 'D', '', 'Epreuve Réanimation – Urgences|5^ème année|Session Juin 2018'),
  'Juin 2017': ('Juin 2017', 'T', '', 'Epreuve de Réanimation-Urgences|5^ème Année - Session Juin 2017')}}
# figures absentes de la banque : tableau recomposé, ou zone du scan (fichier, page, x0, y0, x1, y1 en fraction de page)
TABLEAUX = {('psy', 'Juillet 2022', 44): [('', 'Dénomination Commune Internationale (DCI)', 'Nom commercial', 'Posologie (mg/jour)'),
  ('A', 'Amitriptyline', 'Laroxyl°', '75 – 150'), ('B', 'Escitalopram', 'Seroplex°', '10 – 20'), ('C', 'Fluoxetine', 'Prozac°', '50 – 200'),
  ('D', 'Paroxetine', 'Deroxat°', '50 – 200'), ('E', 'Venlafaxine', 'Effexor°', '75 – 150')]}
FIGURES = {('urg', 'Janvier 2022', 13): ('urgN', 56, .143, .4255, .459, .683)}
# coquilles de la banque relevées en comparant au scan (la réponse officielle ne change pas) : (question, option) -> (avant, après)
COQUILLES = {('gyn', 'Février 2025', 11, 'D'): ("l'hypocoagulabilité", "hypercoagulabilité"),
             ('gyn', 'Février 2020', 3, 'B'): ("l'hypo oestrogénie", "l'hyper-estrogénie")}
# artefacts d'OCR restés dans la banque (motif -> texte)
ARTEFACTS = [(r'repouse fausse', 'réponse fausse'), (r'otorthée', 'otorrhée'), (r"buLles d' air", "bulles d'air"), (r'celulite', 'cellulite'), (r'\bfotale', 'fœtale'),
  (r'angiopatbie', 'angiopathie'), (r'\bIors\b', 'lors'), (r'bêtaHcg', 'bêta-HCG'), (r'semames', 'semaines'), (r'prlmigeste', 'primigeste'), (r'obligatolre', 'obligatoire'),
  (r'\bvole basse', 'voie basse'), (r'pelvirnétrie', 'pelvimétrie'), (r'confinnée', 'confirmée'), (r'ménoPause', 'ménopause'), (r'abandances', 'abondances'), (r'Schizophrenic\b', 'Schizophrénie'),
  (r'anhedonic\b', 'anhédonie'), (r'à la manic\b', 'à la manie'), (r'HCOz™', 'HCO3⁻'), (r'gastdque', 'gastrique'), (r'infonnation', 'information'), (r'Néc~ssitent', 'Nécessitent'),
  (r'chnrge', 'charge'), (r'Mauvaise observation du', 'Mauvaise observance du'), (r'(mmol|mg|\dg) ?/[1I]\b', r'\1/l'), (r'\s*[·|]\s*$', ''), (r'\s*• ', '\n• ')]
