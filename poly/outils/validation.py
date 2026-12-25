"""Page « Guide de validation » (page 3 des recueils) : organisation du module, seuils en bonnes réponses, gestion de l'heure.
Règles : règlement des études et des évaluations de la FMPM (art. 28 à 32) et affiche « La réforme médicale, quelques questions
pratiques » (docs/validation/). Seuils : barème officiel des QCM, lu dans assets/app.js (une seule copie dans le dépôt)."""
import re, math, pathlib
RAC = pathlib.Path(__file__).resolve().parent.parent.parent
_js = (RAC/'assets/app.js').read_text()
BAREME = {n: [float(x) for x in re.search(rf'^    {n}: \[([^\]]*)\]', _js, re.M)[1].split(',')] for n in (50, 40, 30, 20)}
assert all(len(v) == n+1 for n, v in BAREME.items())
FEUILLE = 'https://achma-learning.github.io/qe/feuille.html?qr'   # adresse du QR code (commun/qr-feuille.svg) : page du site qui renvoie vers la feuille réponse A4
def seuil(n, note):
    """(bonnes réponses pour atteindre `note` (10 ou 7) sur n questions, valeur officielle ?). Sans colonne officielle : l'exigence de la
    colonne la plus proche, 60 % pour 10/20 (65 % sous 20 questions) et 50 % pour 7/20 (55 % sous 20 questions)."""
    if n in BAREME: return next(i for i, x in enumerate(BAREME[n]) if x >= note), True
    t = {10: (60, 65), 7: (50, 55)}[note][n < 20]
    return math.ceil(n*t/100), False
# (sous-module, questions, groupes du programme) ; `el` absent = module non divisé, `parts` = composition habituelle de l'épreuve
GUIDE = {
 's5': {
  'ana': dict(parts=[('anatomie pathologique générale et oncologie', 25), ('pathologie générale', 25)]),
  'par': dict(el=[('Parasitologie, mycologie', 25, ['Parasitologie - Mycologie']), ('Maladies infectieuses', 25, ['Maladies infectieuses'])]),
  'pha': dict(parts=[('pharmacologie générale', 25), ('pharmacologie spécifique', 25)]),
  'rad': dict(parts=[('imagerie thoracique et cardiaque', 14), ('ostéo-articulaire', 9), ('uro-génitale et pelvienne', 9), ('digestive', 8), ('neuroradiologie', 6), ('pédiatrique', 4)])},
 's6': {
  'car': dict(el=[('Cardiologie', 40, ['Médecine']), ('Chirurgie cardiovasculaire', 10, ['Chirurgie'])]),
  'gas': dict(el=[('Pathologie médicale digestive', 25, ['Médecine']), ('Pathologie chirurgicale digestive', 25, ['Chirurgie'])]),
  'pne': dict(parts=[('pneumologie', 43), ('chirurgie thoracique', 7)])},
 's7': {
  'der': dict(el=[('Dermatologie', 25, ['Dermatologie']), ('Endocrinologie', 25, ['Endocrinologie'])]),
  'enf': dict(el=[('Pédiatrie et néonatologie', 35, ['Pédiatrie', 'Néonatologie']), ('Chirurgie pédiatrique', 15, ['Chirurgie pédiatrique'])],
              note='Le descriptif du module prévoit 30 + 20 questions ; les épreuves récentes en comptent environ 35 + 15.'),
  'hem': dict(el=[('Hématologie', 30, ['Hématologie']), ('Oncologie', 20, ['Oncologie'])]),
  'neu': dict(el=[('Neurologie', 25, ['Neurologie']), ('Neurochirurgie', 25, ['Neurochirurgie'])])},
 's8': {
  'ana': dict(),
  'loc': dict(el=[('Traumatologie', 22, ['Traumatologie']), ('Rhumatologie', 20, ['Rhumatologie']), ('Médecine physique et réadaptation', 8, ['Médecine physique et de réadaptation (MPR)'])],
              note='Répartition des épreuves depuis 2022 ; le descriptif du module prévoit 20 + 20 + 10 questions.'),
  'imm': dict(el=[('Maladies de système', 17, ['Maladies de système']), ('Immunopathologie', 16, ['Immunopathologie']), ('Génétique médicale', 17, ['Génétique médicale'])],
              note='Une ou deux questions de plus ou de moins par sous-module selon les sessions.')},
 's9': {
  'gyn': dict(el=[('Gynécologie', 25, ['Gynécologie']), ('Obstétrique', 25, ['Obstétrique'])],
              note='Le partage change selon les sessions, souvent à l’avantage de l’obstétrique : 14 + 36 en juillet, octobre et novembre 2024.'),
  'orl': dict(el=[('ORL', 18, ['ORL']), ('Ophtalmologie', 18, ['Ophtalmologie']), ('Chirurgie maxillo-faciale', 14, ['Maxillo-facial'])],
              note='Une ou deux questions de plus ou de moins par sous-module selon les sessions.'),
  'psy': dict(parts=[('psychiatrie clinique', 42), ('psychopharmacologie', 8)]),
  'urg': dict(el=[('Urgences, réanimation, plastique', 40, ['Urgences - Réanimation', 'Chirurgie plastique']), ('Soins palliatifs', 10, ['Soins palliatifs'])],
              note='Dans les 40 premières : environ 30 questions d’urgences-réanimation et 10 de chirurgie plastique.')},
 's10': {
  'leg': dict(el=[('Éthique et déontologie', 20, ['Éthique et déontologie']), ('Médecine légale', 15, ['Médecine légale']), ('Médecine du travail', 15, ['Médecine du travail'])]),
  'nep': dict(el=[('Néphrologie', 25, ['Néphrologie']), ('Urologie', 25, ['Urologie'])],
              note='Certaines sessions comptent 24 questions de néphrologie et 26 d’urologie.'),
  'pub': dict(), 'syn': dict()},
}
def corps(sem, mod, M, niv, P, esc, qr):
    """(css, corps) ; P : leçons du module (groups, lessons, lessonGroup)"""
    g = GUIDE[sem][mod]; el = g.get('el'); N = sum(e[1] for e in el) if el else 50
    lg = P['lessonGroup'] or [0]*len(P['lessons']); G = P['groups'] or ['']
    def cours(noms):
        assert all(x in G for x in noms), (mod, noms, G); return sum(G[i] in noms for i in lg)
    app = False
    def case(n, note, cl=''):
        nonlocal app; k, off = seuil(n, note); app |= not off
        return f'<td class="{cl}">{"" if off else "<i>≈</i>"}<b>{k}</b><small>/{n}</small></td>'
    tps = lambda n: f'{math.floor(n*.9)} à {n} min'
    L = [(a, n, cours(c)) for a, n, c in el] if el else [('Module entier', 50, len(P['lessons']))]
    assert not el or sum(x[2] for x in L) == len(P['lessons']), (mod, 'cours hors sous-module')
    li = ''.join(f'<tr><td class=n>{esc(a)}</td><td>{c}</td><td>{n}</td><td>{tps(n)}</td>{case(n, 10, "v")}{case(n, 7)}</tr>' for a, n, c in L)
    if el: li += f'<tr class=tot><td class=n>Épreuve entière</td><td>{len(P["lessons"])}</td><td>{N}</td><td>{tps(N)}</td>{case(N, 10, "v")}{case(N, 7)}</tr>'
    nb = {2: 'deux', 3: 'trois'}
    if el: org = f'Ce module est divisé en <b>{nb[len(el)]} sous-modules</b>. Ils sont réunis dans la même épreuve, mais chacun a sa propre note sur 20 : il faut <b>valider chaque sous-module séparément</b>.'
    else:
        org = 'Ce module <b>n’est pas divisé en sous-modules</b> : une seule épreuve et une seule note sur 20.'
        if g.get('parts'):
            p = [f'{n} questions {"d’" if a[0] in "aeiouéh" else "de "}{a}' if k == 0 else f'{n} {"d’" if a[0] in "aeiouéh" else "de "}{a}' for k, (a, n) in enumerate(g['parts'])]
            org += f' Composition habituelle : environ {", ".join(p[:-1])} et {p[-1]}.'
    if g.get('note'): org += ' '+esc(g['note'])
    if el:
        R = ['<b>Validé</b> : note du module ≥ 10/20, et aucun sous-module sous 7/20.',
             '<b>Pas de compensation entre sous-modules</b> : sous 7/20, un sous-module est à refaire au rattrapage, même si le module a 10/20.',
             '<b>Module sous 10/20</b> : tous ses sous-modules sont à refaire au rattrapage, même ceux qui ont 10/20.']
        but = 'Le seul résultat sûr : <b>10/20 ou plus dans chaque sous-module</b>.'
    else:
        R = ['<b>Validé</b> : note du module ≥ 10/20.', '<b>Entre 7 et 10/20</b> : module non validé, mais encore compensable en fin d’année.', '<b>Sous 7/20</b> : rattrapage, sans compensation possible.']
        but = f'Le résultat à viser : <b>{seuil(50, 10)[0]} bonnes réponses sur 50</b>, soit exactement 10/20.'
    R.append('<b>Compensation entre modules</b>, en fin d’année : 2 modules au plus, chacun ≥ 7/20'+(' sans sous-module sous 7/20' if el else '')+', avec une moyenne générale ≥ 10/20.')
    bar = ''.join(f'<tr><td>{v}/20</td>'+''.join(f'<td>{next(i for i, x in enumerate(BAREME[n]) if x >= v)}</td>' for n in BAREME)+'</tr>' for v in (7, 10, 12, 14, 16))
    css = '''@page{size:A4;margin:0}.p{width:595pt;height:841pt;padding:52pt 40pt 34pt;font-family:Inter,sans-serif;display:flex;flex-direction:column;overflow:hidden;font-size:8.9pt;line-height:1.42}
h1{font:700 15pt/1.25 Inter;margin:0 0 2pt;text-align:center;letter-spacing:-.2pt}.s{text-align:center;font-size:8.4pt;padding-bottom:8pt;border-bottom:1.2pt solid #000}
h2{font:700 11pt Inter;margin:12pt 0 6pt;padding:4pt 8pt;background:#e4e4e4;border-radius:4pt}p{margin:0 0 6pt}
table{border-collapse:collapse;width:100%}th{font-weight:600;font-size:7.6pt;line-height:1.25;text-align:center;padding:0 4pt 4pt;border-bottom:1pt solid #000;vertical-align:bottom}th:first-child{text-align:left}
.t td{text-align:center;padding:4.5pt 4pt;border-bottom:.4pt solid #aaa}.t .n{text-align:left;font-weight:600;font-size:9.6pt}.t b{font-size:13pt;line-height:1}.t small{font-size:8.4pt}.t i{font-style:normal;margin-right:2pt}
.t td.v{background:#e4e4e4}.t .v b{font-size:16pt}.t tr.tot td{border-top:1pt solid #000;border-bottom:1pt solid #000}.nt{font-size:7.2pt;margin:4pt 0 0;color:#222}
.c{display:flex;gap:18pt}.c>div:first-child{flex:1}ul,ol{margin:0;padding:0 0 0 12pt}li{margin:0 0 3.6pt}.but{border:1pt solid #000;border-radius:5pt;padding:5pt 8pt;margin:6pt 0 0}
.b{width:176pt}.b td{text-align:center;padding:2.3pt 0;border-bottom:.4pt solid #aaa;font-size:8.4pt}.b tr:nth-child(3) td{font-weight:700;background:#e4e4e4}.b th{padding-bottom:3pt}.b .k{font-size:7.6pt;font-weight:600;margin:0 0 4pt}
.h{display:flex;margin:2pt 0 3pt}.h div{border:1pt solid #000;padding:5pt 8pt;text-align:center;font-weight:600}.h div:first-child{flex:5;border-radius:5pt 0 0 5pt;border-right:0}.h div:last-child{flex:1.35;background:#000;color:#fff;border-radius:0 5pt 5pt 0}
.g{display:flex;justify-content:space-between;font-size:7.6pt;margin:0 0 6pt}.d{columns:2;column-gap:20pt}.d li{break-inside:avoid}
.q{display:flex;gap:18pt;align-items:flex-end;margin-top:auto}.q>div:first-child{flex:1}.q a{flex:none;width:112pt;text-align:center;color:#000;text-decoration:none;font-size:7.6pt;line-height:1.3;font-weight:600}.q svg{display:block;width:88pt;height:88pt;margin:0 auto 3pt}
.x td{text-align:center;padding:2.6pt 0;border:.4pt solid #aaa;font-size:7.8pt;width:10%}.x td b{margin-right:4pt}.x td.o{background:#e4e4e4}
.ft{border-top:.6pt solid #000;padding-top:5pt;margin-top:8pt;font-size:7.2pt;line-height:1.5}
.k h2{margin:8.5pt 0 5pt;padding:3pt 8pt}.k p{margin-bottom:4pt}.k .t td{padding:2.6pt 4pt}.k .t th{padding-bottom:3pt}.k li{margin-bottom:2.4pt}.k .but{padding:4pt 8pt;margin-top:4pt}.k .h div{padding:4pt 8pt}.k .g{margin-bottom:4pt}.k .ft{margin-top:6pt}'''
    x = ''
    if not el:   # assez de place : tout le barème sur 50
        n_ = lambda k: f'{BAREME[50][k]:.2f}'.replace('.', ',')
        x = '<h2>Convertir votre score sur 50 en note sur 20</h2><table class=x>'+''.join('<tr>'+''.join(f'<td class="{"o" if BAREME[50][k] >= 10 else ""}"><b>{k}</b>{n_(k)}</td>' for k in range(10*i+1, 10*i+11))+'</tr>' for i in range(5))+'</table>'
    return css, f'''<div class="p {"k" if el and len(el) == 3 else ""}"><h1>Guide de validation</h1><div class=s>{esc(M["nom"])} &nbsp;·&nbsp; {niv}<sup>e</sup> année, semestre {sem[1:]} &nbsp;·&nbsp; épreuve de {N} QCM en 1 heure</div>
<h2>L’organisation du module et les seuils</h2><p>{org}</p>
<table class=t><tr><th>{"Sous-module" if el else "Épreuve"}</th><th>Cours</th><th>Questions</th><th>Temps conseillé</th><th>Bonnes réponses<br>pour 10/20 (validé)</th><th>Bonnes réponses<br>pour 7/20 (compensation)</th></tr>{li}</table>
{"<p class=nt>≈ : le barème officiel n’a de colonne que pour 20, 30, 40 et 50 questions. Ailleurs, estimation sur la colonne la plus proche : 60 % de bonnes réponses pour 10/20 et 50 % pour 7/20 (65 % et 55 % sous 20 questions). À recalculer si le partage change le jour de l’examen.</p>" if app else ""}
<h2>Comment valider</h2><div class=c><div><ul>{"".join(f"<li>{x}</li>" for x in R)}</ul><div class=but>{but}</div></div>
<div class=b><p class=k>Barème officiel : bonnes réponses nécessaires</p><table><tr><th>Note</th>{"".join(f"<th>sur {n}</th>" for n in BAREME)}</tr>{bar}</table></div></div>
<h2>Gérer l’heure d’épreuve</h2><div class=h><div>Répondre aux {N} questions</div><div>Vérifier</div></div><div class=g><span>0 min</span><span style="margin-left:300pt">45 à 50 min</span><span>60 min</span></div>
<ul class=d><li>Remplissez d’abord l’en-tête de la feuille : code, nom, prénom.</li><li>Une minute par question au maximum. Si vous bloquez, marquez-la sur le sujet et avancez.</li><li>Le barème ne compte que les bonnes réponses : ne laissez aucune question vide.</li><li>Les 10 dernières minutes : vérifiez que chaque réponse est sur la bonne ligne et qu’aucune ligne n’est vide.</li></ul>{x}
<div class=q><div><h2>S’entraîner comme à l’examen</h2><ol><li>Scannez le QR code et imprimez la feuille réponse A4 (Q1 à Q50, A à E), au format de celle de la faculté.</li><li>Choisissez une session de ce recueil et réglez un chronomètre sur 1 heure.</li><li>Corrigez avec la page « Corrigé », puis comptez les bonnes réponses{" de chaque sous-module" if el else ""}.</li><li>Comparez avec {"les seuils du tableau, sous-module par sous-module" if el else "le barème"}.</li></ol></div>
<a href="{FEUILLE}">{qr}Feuille réponse A4<br>à imprimer et à remplir</a></div>
<div class=ft>Règles : règlement des études et des évaluations de la FMPM (articles 28 à 32), affiche « La réforme médicale, quelques questions pratiques » et barème de correction des QCM. Répartition des questions : descriptif des modules et épreuves de ce recueil. Guide rédigé par QE ; l’affichage de la faculté fait foi.</div></div>'''
