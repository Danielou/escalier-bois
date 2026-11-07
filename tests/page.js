#!/usr/bin/env node
// page.js : la page publiée (index.html et moteur/) dans un navigateur simulé (jsdom). Mêmes essais que tests/leger.js
// du dépôt privé : toutes les formes, saisies normales et absurdes, refus sans dessin ni DXF. Vérifie aussi que la page
// ne charge rien hors de son dossier. Demande jsdom (npm install jsdom, ou JSDOM_DIR=…/node_modules).
//   node tests/page.js
const fs = require('fs'), path = require('path'), os = require('os');
const JSDOM_DIR = process.env.JSDOM_DIR || path.join(os.homedir(), '.cache', 'escalier-tests', 'node_modules');
const { JSDOM, VirtualConsole } = require(path.join(JSDOM_DIR, 'jsdom'));
const ICI = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(ICI, 'index.html'), 'utf8');
if (/\.\.\//.test(html)) { console.log('PROBLÈME la page renvoie hors de son dossier (../)'); process.exit(1); }
html = html.replace(/<script src="moteur\/([\w.-]+\.js)"><\/script>/g, (m, nom) =>
  `<script>\n${fs.readFileSync(path.join(ICI, 'moteur', nom), 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`);
const erreurs = [], problemes = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => erreurs.push(e.detail ? e.detail.message || String(e.detail) : e.message));
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://essai.local/index.html', virtualConsole: vc,
  beforeParse(w) { w.__dl = []; w.URL.createObjectURL = () => 'blob:essai'; w.HTMLAnchorElement.prototype.click = function () { w.__dl.push(this.download); }; } });
const w = dom.window, d = w.document, $ = id => d.getElementById(id);
const saisir = vals => { for (const [k, v] of Object.entries(vals)) { $(k).value = String(v); } $('pal').dispatchEvent(new w.Event('input')); };
const verifier = nom => {
  const cl = d.body.cloneNode(true); cl.querySelectorAll('script, style').forEach(e => e.remove());
  const t = cl.textContent;
  for (const m of ['NaN', 'undefined', 'Infinity', 'null']) if (t.includes(m)) problemes.push(`${nom} : « ${m} » affiché`);
  // 07/11/2026 : un limon de « 14 729 220 mm » passait, faute de NaN. Aucune pièce de débit ne dépasse 20 m.
  d.querySelectorAll('#debit tr').forEach(tr => [...tr.children].slice(1, 4).forEach(td => {
    const v = +td.textContent.replace(/\s/g, '').replace(',', '.');
    if (v > 20000) problemes.push(`${nom} : débit « ${tr.children[0].textContent} » ${td.textContent} mm`); }));
  d.querySelectorAll('svg *').forEach(e => { for (const a of e.getAttributeNames()) if (/NaN|Infinity|undefined/.test(e.getAttribute(a))) { problemes.push(`${nom} : SVG faux`); return; } });
};
let n = 0;
const formes = ['0', '1', '2', '3', '6', '7', '4', '5', '8', '9'];
for (const pal of formes) for (const imp of ['0', '1']) for (const rcon of ['A', 'B']) {
  saisir({ pal, imp, rcon, Hbrut: 2700, Rtot: 4600, dg: 600, R2: 2600, cage: '', ju: 0, emm: 850, e: 250, nr: '1' }); n++;
  const nom = `forme ${pal}, giron ${imp === '1' ? 'calé' : 'Blondel'}, ${rcon}`;
  verifier(nom);
  for (const id of ['dessus', 'cote']) if (!$(id).querySelector('svg')) problemes.push(`${nom} : pas de dessin dans #${id}`);
  if (!$('debit').querySelector('table')) problemes.push(`${nom} : pas de débit`);
  ['dxfDessus', 'dxfCote', 'dxfLimon'].forEach(b => $(b).click());
}
// U : jour, cage, et la cote calée remplie au millimètre (A ou B, depuis le mur du fond ; FO-19)
for (const pal of ['4', '5', '8', '9']) for (const [ju, cage] of [[150, ''], [0, 1800], [300, '']]) for (const rcon of ['A', 'B']) {
  saisir({ pal, imp: '1', rcon, Hbrut: 2700, Rtot: 3600, dg: 600, R2: 2700, cage, ju, emm: 800, e: 250, nr: '1' }); n++;
  const nom = `U ${pal}, jour ${ju}, cage ${cage || 'libre'}, calé sur ${rcon}`;
  verifier(nom);
  for (const id of ['dessus', 'cote']) if (!$(id).querySelector('svg')) problemes.push(`${nom} : pas de dessin dans #${id}`);
  if (!$('debit').querySelector('table')) problemes.push(`${nom} : pas de débit`);
  if ($('cage').closest('label').hidden || $('ju').closest('label').hidden) problemes.push(`${nom} : champs du U cachés`);
  const cible = rcon === 'B' ? /B, du mur du fond au bord de la trémie : 2 700 mm occupés/ : /A, du devant de la 1re marche au mur du fond : 3 000 mm occupés/;
  if (!cible.test($('controles').textContent.replace(/\u202f|\u00a0/g, ' '))) problemes.push(`${nom} : la cote calée n'est pas remplie`);
  ['dxfDessus', 'dxfCote', 'dxfLimon'].forEach(b => $(b).click());
}
saisir({ pal: '0', imp: '0', rcon: 'A', Hbrut: 2700, Rtot: 4600, dg: 600, R2: '', cage: '', ju: 0, emm: 850, e: 250, nr: '1' });
if (!$('cage').closest('label').hidden) problemes.push('droit : les champs du U restent visibles');
// saisies absurdes : rien ne doit planter ni afficher NaN
for (const vals of [{ Hbrut: 0 }, { Hbrut: -500 }, { Rtot: 0, imp: '1' }, { emm: 0 }, { Hbrut: 9000 }, { Rtot: '', R2: '', emm: '' }, { pal: '6', Hbrut: 400 }, { pal: '2', imp: '1', rcon: 'B', R2: 100 }, { pal: '8', cage: 500 }, { pal: '4', ju: -50 }, { pal: '9', imp: '1', rcon: 'B', R2: 300 }, { pal: '5', imp: '1', Rtot: 900 }]) {
  saisir({ pal: '0', imp: '0', rcon: 'A', Hbrut: 2700, Rtot: 4000, dg: 600, R2: '', cage: '', ju: 0, emm: 800, e: 250, nr: '1', ...vals }); n++;
  verifier('absurde ' + JSON.stringify(vals));
}
// hauteur vide ou refusée par controles() : « à saisir », rien de dessiné, aucun DXF (revue cloud du 27/10/2026, défaut 3)
for (const [Hbrut, attendu] of [['', 'hauteur à monter : à saisir'], [0, 'hauteur à monter à 0'], [-500, 'hauteur à monter à 0']]) {
  saisir({ pal: '0', imp: '0', rcon: 'A', Hbrut: 2700, Rtot: 4000, dg: 600, R2: '', cage: '', ju: 0, emm: 800, e: 250, nr: '1' });
  saisir({ Hbrut }); n++;
  const nom = `hauteur « ${Hbrut} »`, avant = w.__dl.length;
  if (!$('resume').textContent.includes(attendu)) problemes.push(`${nom} : pas de « ${attendu} »`);
  for (const id of ['dessus', 'cote']) if ($(id).querySelector('svg')) problemes.push(`${nom} : dessin laissé dans #${id}`);
  ['dxfDessus', 'dxfCote', 'dxfLimon'].forEach(b => $(b).click());
  if (w.__dl.length !== avant) problemes.push(`${nom} : DXF écrit malgré le refus`);
  if (!$('resume').textContent.includes('Aucun DXF écrit')) problemes.push(`${nom} : le refus du DXF n'est pas dit`);
}
// bornes de la version légère (Daniel, 04/11/2026) : hors bornes, champ rougi, rien de dessiné, aucun DXF
for (const [vals, champ] of [[{ emm: 1500 }, 'emm'], [{ emm: 600 }, 'emm'], [{ Hbrut: 5000 }, 'Hbrut'], [{ Rtot: 9000 }, 'Rtot'], [{ dg: 4000 }, 'dg'],
  [{ e: 50 }, 'e'], [{ pal: '2', R2: 500 }, 'R2'], [{ pal: '8', cage: 1000 }, 'cage'], [{ pal: '4', ju: 800 }, 'ju']]) {
  saisir({ pal: '0', imp: '0', rcon: 'A', Hbrut: 2700, Rtot: 4000, dg: 600, R2: '', cage: '', ju: 0, emm: 800, e: 250, nr: '1', ...vals }); n++;
  const nom = `borne ${JSON.stringify(vals)}`, avant = w.__dl.length;
  if (!$('resume').textContent.includes('hors des valeurs courantes')) problemes.push(`${nom} : la borne n'est pas dite`);
  if (!$(champ).classList.contains('hors')) problemes.push(`${nom} : le champ ${champ} n'est pas marqué`);
  for (const id of ['dessus', 'cote']) if ($(id).querySelector('svg')) problemes.push(`${nom} : dessin laissé dans #${id}`);
  ['dxfDessus', 'dxfCote', 'dxfLimon'].forEach(b => $(b).click());
  if (w.__dl.length !== avant) problemes.push(`${nom} : DXF écrit malgré la borne`);
}
// dans les bornes, rien n'est marqué : dégagement de 3 000, B vide, cage vide
saisir({ pal: '2', imp: '0', rcon: 'A', Hbrut: 2700, Rtot: 6500, dg: 3000, R2: '', cage: '', ju: 0, emm: 1200, e: 250, nr: '1' }); n++;
if ($('resume').textContent.includes('hors des valeurs courantes') || [...w.document.querySelectorAll('input.hors')].length > 0) problemes.push('bornes : une valeur permise est refusée');
erreurs.forEach(e => console.log('ERREUR JS', e));
problemes.forEach(p => console.log('PROBLÈME', p));
console.log(`${n} saisies, ${w.__dl.length} DXF écrits, ${erreurs.length} erreur(s) JS, ${problemes.length} problème(s)`);
process.exit(erreurs.length || problemes.length ? 1 : 0);
