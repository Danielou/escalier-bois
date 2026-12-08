// escalier-calcul.js : calcul de l'escalier en bois et pièces dessinées (version légère).
// Charger dxf.js et balancement.js avant ce fichier.
// © 2026 Daniel Requejo. Sous licence EUPL (voir LICENCE).
if (typeof DXF === 'undefined' && typeof require !== 'undefined') globalThis.DXF = require('./dxf.js');
if (typeof BAL === 'undefined' && typeof require !== 'undefined') globalThis.BAL = require('./balancement.js');
const REG = { dtu: { hmax: 210, gmin: 190, mmin: 580, mmax: 660 }, pmr: { hmax: 170, gmin: 280, mmin: 600, mmax: 660 }, erp: { hmax: 160, gmin: 280, mmin: 600, mmax: 660 } };
function nombreAuto(p, H) {
  const r = REG[p.reg] || REG.dtu;
  return Math.max(3, Math.round(H / (p.hs || 190)), Math.ceil(H / r.hmax));
}
const jourDeCage = (...a) => BAL.jourDeCage(...a);
const LPQ = p => p.lpq > 0 ? p.lpq : 110;
const HRP = p => p.hrp > 0 ? p.hrp : 1000;
const rFoulee = e => e <= 1200 ? e / 2 : 600;
function calcul(p) {
  const r = REG[p.reg] || REG.dtu;
  const H = p.Hbrut + p.fh - p.fb;
  const R = p.Rtot - p.dg;
  const n = p.n > 0 ? p.n : nombreAuto(p, H);
  const h = H / n;
  const av = p.lux ? Math.max(0, p.av) : 0;
  const pal = n < 4 ? null : p.pal === 1 ? 'alignement' : p.pal === 2 || p.pal === 3 ? 'quart' : p.pal === 4 || p.pal === 5 ? 'U' : null;
  const m = pal ? Math.min(n - 2, Math.max(2, p.pm > 0 ? Math.round(p.pm) : Math.round(n / 2))) : 0;
  const cageU = pal === 'U' && p.cage > 0 ? jourDeCage(p.cage, p.emm, p.lt, p.ps, p.pmx) : null;
  const ju = cageU ? cageU.jour : Math.max(0, p.ju || 0);
  const Jd = pal === 'U' ? (ju > 0 ? 2 * p.lt + ju : p.lt) : 0;
  const rP = rFoulee(p.emm);
  const Lp = pal === 'alignement' ? p.emm : pal === 'quart' ? Math.PI * rP / 2 : pal === 'U' ? Math.PI * rP + Jd : 0;
  let g = p.gi > 0 ? p.gi : p.bl - 2 * h;
  if (p.imp) g = (R - av - Lp - p.nez) / (n - 1 - (m ? 1 : 0));
  const balQ = p.pal === 6 || p.pal === 7, balU = p.pal === 8 || p.pal === 9, surB = p.rcon === 'B' && p.R2 > 0;
  if (p.imp && pal === 'quart') g = surB ? (p.R2 - p.lt - p.emm - p.nez) / (n - m - 1) : (R - av - p.emm - p.lt) / (m - 1);
  if (p.imp && pal === 'U') g = surB ? (p.R2 - p.lt - p.emm - p.nez) / (n - m - 1) : (R - av - p.emm - p.lt) / (m - 1);
  if (p.imp && (balQ || balU) && n >= 4) {
    const pmb = Math.min(n - 1, Math.max(2, p.bpm > 0 ? Math.round(p.bpm) : Math.round(n / 2)));
    const q = pmb - 1 + (p.bmil === 'nez' ? 0 : 0.5);
    const La = Math.PI * rFoulee(p.emm) / 2;
    const lt = p.lt || 45, jU = p.cage > 0 ? jourDeCage(p.cage, p.emm, lt, p.ps || 80, p.pmx).jour : Math.max(0, p.ju || 0);
    const Lv = balU ? 2 * La + (jU > 0 ? 2 * lt + jU : lt) : La;
    g = surB ? (p.R2 - p.lt - p.emm - p.nez + Lv / 2) / (n - 1 - q) : (R - av - p.emm - p.lt + Lv / 2) / q;
  }
  const ta = h / g, al = Math.atan(ta), sa = Math.sin(al), ca = Math.cos(al);
  const E = Math.hypot(g, h);
  const marches = [];
  for (let k = 1, x = 0; k <= n; k++) { const gk = k < n ? (k === m ? Lp : g) : 0; marches.push({ k, x, z: k * h, giron: gk, palier: k === m }); x += gk; }
  const xk = k => (k >= 1 && k <= n ? marches[k - 1].x : (k - 1) * g);
  const xNez = xk(n), xBord = xNez + p.nez;
  const run = xNez + av;
  const versLimon = (x, z) => ({ s: (x + g) * ca + z * sa, d: -(x + g) * sa + z * ca });
  const versPlan = (s, d) => ({ x: s * ca - d * sa - g, z: s * sa + d * ca });
  const asm = p.cmm === 2 && p.ct > 0;
  const rec = asm ? p.cmr + p.ct : p.rec;
  const logements = [];
  for (let k = 1; k < n; k++) {
    const x0 = xk(k), x1 = Math.min(xk(k) + marches[k - 1].giron + rec, k === n - 1 ? xBord : Infinity), z1 = k * h, z0 = z1 - p.et;
    logements.push({ k, pts: [[x0, z1], [x1, z1], [x1, z0], [x0, z0]] });
  }
  logements.push({ k: n, pts: [[xNez, H], [xBord, H], [xBord, H - p.et], [xNez, H - p.et]] });
  const contremarches = !asm ? [] : marches.map(({ k }) => {
    const xf = k === n ? Math.min(xk(k) + p.cmr, xBord - p.ct) : xk(k) + p.cmr, z0 = k === 1 ? 0 : (k - 1) * h - p.cmf, z1 = k * h - p.et + p.cmp;
    return { k, xf, xb: xf + p.ct, z0, z1, pts: [[xf, z1], [xf + p.ct, z1], [xf + p.ct, z0], [xf, z0]] };
  });
  const k2 = m ? m + 1 : 0;
  const decal = m ? versLimon(xk(k2), k2 * h).d : 0;
  let dHaut = -Infinity, dBas = Infinity;
  logements.concat(contremarches).forEach(L => { if (L.k === m) return; const o = m && L.k > m ? decal : 0;
    L.pts.forEach(([x, z]) => { const q = versLimon(x, z); dHaut = Math.max(dHaut, q.d - o); dBas = Math.min(dBas, q.d - o); }); });
  const T = dHaut + p.bd, B = dBas - p.bb;
  const grand = 1e5;
  let poly = [versPlan(-grand, T), versPlan(grand, T), versPlan(grand, B), versPlan(-grand, B)].map(q => [q.x, q.z]);
  const xH = m ? xk(k2) : 0, zH = m ? k2 * h : h;
  let ressaut = null;
  if (m) {
    const zTp = m * h + p.bd, zBp = m * h - p.et - p.bb;
    const v1 = (x, o) => h + x * ta + o / ca, v2 = (x, o) => zH + (x - xH) * ta + o / ca;
    const xa = (zTp - h - T / ca) / ta, xb = xH + (zTp - zH - T / ca) / ta;
    const xc = (zBp - h - B / ca) / ta, xd = xH + (zBp - zH - B / ca) / ta;
    poly = [[-grand, v1(-grand, T)], [xa, zTp], [xb, zTp], [grand, v2(grand, T)], [grand, v2(grand, B)], [xd, zBp], [xc, zBp], [-grand, v1(-grand, B)]];
    ressaut = { zTp, zBp, xa, xb, xc, xd, v1, v2 };
  }
  poly = clip(poly, 0, -1, 0);
  const avecPoteau = p.nr > 0;
  let tenon = null;
  if (avecPoteau) {
    poly = clip(poly, -1, 0, 0);
    const zT = h + T / ca, zB = Math.max(0, h + B / ca), ep = 15;
    const ht = zT - zB - 2 * ep;
    tenon = { zT, zB, ep, ht, tiers: ht / 3, long: p.tl, court: p.tc, tire: p.dt, dc: p.dc, axePot: 1.5 * p.dc, axeTen: 1.5 * p.dc - p.dt, ep2: p.te, joue: (p.lt - p.te) / 2 };
    const zh = zT - ep, ti = tenon.tiers;
    tenon.profil = [[0, zT], [0, zh], [-p.tl, zh - p.tl * ta], [-p.tl, zh - ti], [-p.tc, zh - ti], [-p.tc, zh - 2 * ti],
      [-p.tl, zh - 2 * ti], [-p.tl, zB + ep], [0, zB + ep], [0, zB]];
    const xc = -tenon.axeTen;
    tenon.chevilles = [[xc, ((zh + xc * ta) + (zh - ti)) / 2], [xc, zB + ep + ti / 2]];
  }
  let tenonHaut = null;
  if (avecPoteau) {
    const xP = xBord - p.ps + p.enc, ep = 15;
    poly = clip(poly, 1, 0, xP);
    const zT = Math.min(H, zH + (xP - xH) * ta + T / ca), zB = zH + (xP - xH) * ta + B / ca;
    const ht = zT - zB - 2 * ep, ti = ht / 3, zh = zT - ep, zb = zB + ep;
    tenonHaut = { x: xP, zT, zB, ep, ht, tiers: ti, long: p.tl, court: p.tc, tire: p.dt, dc: p.dc, axePot: 1.5 * p.dc, axeTen: 1.5 * p.dc - p.dt, ep2: p.te };
    tenonHaut.profil = [[xP, zT], [xP, zh], [xP + p.tl, zh], [xP + p.tl, zh - ti], [xP + p.tc, zh - ti], [xP + p.tc, zh - 2 * ti],
      [xP + p.tl, zh - 2 * ti], [xP + p.tl, zb + p.tl * ta], [xP, zb], [xP, zB]];
    const xc = xP + tenonHaut.axeTen;
    tenonHaut.chevilles = [[xc, zh - ti / 2], [xc, ((zb + (xc - xP) * ta) + (zh - 2 * ti)) / 2]];
  }
  poly = clip(poly, 1, 0, xBord);
  poly = clip(poly, 0, 1, H);
  const sl = poly.map(([x, z]) => versLimon(x, z).s);
  const sMin = Math.min(...sl), sMax = Math.max(...sl);
  const longueur = sMax - sMin;
  const dl = poly.map(([x, z]) => versLimon(x, z).d);
  const dMin = m ? Math.min(...dl) : B, largeur = m ? Math.max(...dl) - dMin : T - B;
  const sousFace = p.Hbrut - p.fb - p.e;
  const xPl = m ? xH - g : 0;
  const pente = m ? (x => x <= xk(m) ? h + x * ta : x < xPl ? m * h : zH + (x - xH) * ta) : (x => h + x * ta);
  const coudesPente = m ? [xk(m), xPl] : [];
  const yEch = sousFace - p.ech;
  const xEchMax = !m ? (sousFace - p.ech - h) / ta : yEch < m * h ? (yEch - h) / ta : yEch === m * h ? xPl : xH + (yEch - zH) / ta;
  const bordHaut = dPerp => m ? (x => Math.max(Math.min(ressaut.v1(x, T + dPerp), ressaut.zTp + dPerp), ressaut.v2(x, T + dPerp)))
    : (x => pente(x) + (T + dPerp) / ca);
  const coudesBord = dPerp => m ? [(ressaut.zTp + dPerp - h - (T + dPerp) / ca) / ta, xH + (ressaut.zTp + dPerp - zH - (T + dPerp) / ca) / ta] : [];
  const Lmin = Math.max(0, xBord - xEchMax);
  const ouvert = !!p.ouv;
  const Lused = ouvert ? 0 : (p.Lreal > 0 ? p.Lreal : Lmin);
  const xTrem = ouvert ? -Infinity : xBord - Lused;
  const echBord = ouvert ? Infinity : sousFace - pente(xTrem);
  const xFin = tenonHaut ? tenonHaut.x : xBord;
  const logementsLimon = logements.concat(contremarches).map(L => ({ k: L.k, pts: clip(L.pts, 1, 0, xFin) })).filter(L => L.pts.length > 2);
  let sabot = null;
  const seuil = poly.filter(([, z]) => Math.abs(z) < 1e-6).map(([x]) => x);
  if (p.sab && !avecPoteau && seuil.length >= 2 && Math.max(...seuil) - Math.min(...seuil) > 1) {
    const xV = Math.max(...seuil), Ls = xV - Math.min(...seuil), Rs = Ls * Math.tan(Math.atan(ta) / 2);
    const xF = xV + Ls, U = [xV + Ls * ca, Ls * sa], a1 = Math.atan2(U[1] - Rs, U[0] - xF) - 2 * Math.PI, N = 24;
    const arc = Array.from({ length: N + 1 }, (_, i) => { const a = -Math.PI / 2 + (a1 + Math.PI / 2) * i / N; return [xF + Rs * Math.cos(a), Rs + Rs * Math.sin(a)]; });
    sabot = { xV, L: Ls, R: Rs, haut: U[1], pts: [[xV, 0], ...arc] };
  }
  const c = { pal, m, Lp, k2, decal, ressaut, dMin, coudesPente, bordHaut, coudesBord, marches, ouvert, tenon, tenonHaut, logementsLimon, r, H, R, n, h, g, av, al, sa, ca, ta, E, xk, xNez, xBord, run, versLimon, versPlan, logements, dHaut, dBas, T, B, largeur,
           poly, sabot, rec, contremarches, sMin, sMax, longueur, sousFace, pente, xEchMax, Lmin, Lused, xTrem, echBord, pas: 2 * h + g };
  if (m && pal === 'alignement') limonsPalier(p, c, avecPoteau, xFin);
  if (pal === 'quart') { c.qt = planQuart(p, c); limonsQuart(p, c, avecPoteau, xFin); }
  if (!m && !pal) c.crem = cremaillere(p, c);
  if (pal === 'U') { c.Jd = Jd; c.ju = ju; c.cageU = cageU; c.qt = planU(p, c); }
  const balF = p.pal >= 6 && p.pal <= 9 ? (p.pal <= 7 ? 'quart' : 'U') : null;
  if (balF && n >= 4 && g > 0 && typeof BAL !== 'undefined') {
    const pmb = Math.min(n - 1, Math.max(2, p.bpm > 0 ? Math.round(p.bpm) : Math.round(n / 2)));
    const a = balF === 'U' ? 3 : 2, b = balF === 'U' ? 4 : 3;
    const k1 = p.bk1 > 0 ? Math.round(p.bk1) : Math.max(2, pmb - a), k2 = p.bk2 > 0 ? Math.round(p.bk2) : Math.min(n - 1, pmb + b);
    const o = { sens: p.pal % 2 === 0 ? 'gauche' : 'droite', H, n, h, g, e: p.emm, pm: pmb, k1, k2, methode: p.bmeth === 'oeil' ? 'oeil' : 'prop',
      mil: p.bmil === 'nez' ? 'nez' : 'marche', forme: balF, jour: Math.max(0, p.ju || 0), pmx: p.pmx, cage: p.cage, pj: p.bpj !== false, pe: p.bpe !== false, peMur: p.bext !== 'ouvert', fa: p.bmeth === 'oeil' ? 0 : p.bfa,
      ps: p.ps || 80, ka: p.bka, cA: p.bcA > 0 ? p.bcA : 100, part: (p.bpart > 0 ? p.bpart : 50) / 100, cmin: p.bcmin > 0 ? p.bcmin : 70,
      lt: p.lt || 45, et: p.et || 35, rec, bd: p.bd, bb: p.bb, emb: p.emb || 10 };
    o.cercle = !(p.bk1 > 0) && !(p.bk2 > 0);
    c.balP = o; c.bal = BAL.balancer(o);
    if (o.cercle) { o.k1 = c.bal.k1; o.k2 = c.bal.k2; o.cercle = false; c.balCercle = true; }
    for (let i = 0; !(p.bk1 > 0) && !(p.bk2 > 0) && c.bal.mini.collet < o.cmin && i < 2 * n; i++) {
      const k1n = i % 2 ? o.k1 : Math.max(2, o.k1 - 1), k2n = i % 2 ? Math.min(n - 1, o.k2 + 1) : o.k2;
      if (k1n === o.k1 && k2n === o.k2) { if (o.k1 <= 2 && o.k2 >= n - 1) break; continue; }
      o.k1 = k1n; o.k2 = k2n; c.bal = BAL.balancer(o); c.balElargi = true;
    }
  }
  return c;
}
function tenonBout(p, x, zT, zB, sens, pente) {
  const ep = 15, ht = zT - zB - 2 * ep, ti = ht / 3, zh = zT - ep, zb = zB + ep, L = p.tl, C = p.tc;
  const t = { x, zT, zB, ep, ht, tiers: ti, long: L, court: C, tire: p.dt, dc: p.dc, axePot: 1.5 * p.dc, axeTen: 1.5 * p.dc - p.dt, ep2: p.te, joue: (p.lt - p.te) / 2, sens };
  if (sens > 0) {
    t.profil = [[x, zT], [x, zh], [x + L, zh], [x + L, zh - ti], [x + C, zh - ti], [x + C, zh - 2 * ti], [x + L, zh - 2 * ti], [x + L, zb + L * pente], [x, zb], [x, zB]];
    const xc = x + t.axeTen; t.chevilles = [[xc, zh - ti / 2], [xc, ((zb + (xc - x) * pente) + (zh - 2 * ti)) / 2]];
  } else {
    t.profil = [[x, zT], [x, zh], [x - L, zh - L * pente], [x - L, zh - ti], [x - C, zh - ti], [x - C, zh - 2 * ti], [x - L, zh - 2 * ti], [x - L, zb], [x, zb], [x, zB]];
    const xc = x - t.axeTen; t.chevilles = [[xc, ((zh + (xc - x) * pente) + (zh - ti)) / 2], [xc, zb + ti / 2]];
  }
  return t;
}
function limonsPalier(p, c, avecPoteau, xFin) {
  const { m, h, ta, ca, T, B, ressaut, H } = c, { v1, v2 } = ressaut, grand = 1e5;
  const pl = p.ppl === 0 || p.ppl === 2 ? p.ppl : 1, xm = c.xk(m), x2 = c.xk(c.k2);
  const A0 = [xm, xm - p.ps / 2, xm - p.ps][pl], B0 = [x2 - p.ps, x2 - p.ps / 2, x2][pl], A1 = A0 + p.ps, B1 = B0 + p.ps, lg = T - B;
  const zTopP = p.plp > 0 ? m * h + p.plp : m * h - p.et, zBotP = zTopP - lg;
  const bande = (v) => [[-grand, v(-grand, T)], [grand, v(grand, T)], [grand, v(grand, B)], [-grand, v(-grand, B)]];
  let L1 = clip(bande(v1), 0, -1, 0);
  if (avecPoteau) L1 = clip(L1, -1, 0, 0);
  L1 = clip(L1, 1, 0, A0);
  let L2 = clip(bande(v2), -1, 0, -B1);
  L2 = clip(clip(L2, 1, 0, xFin), 0, 1, H);
  const LP = [[A1, zTopP], [B0, zTopP], [B0, zBotP], [A1, zBotP]];
  const ext = (P, i) => Math.max(...P.map(q => q[i])) - Math.min(...P.map(q => q[i]));
  const dans = (x0, x1, zb) => c.logements.concat(c.contremarches).map(L => { let pts = clip(clip(L.pts, -1, 0, -x0), 1, 0, x1); if (zb) pts = clip(clip(pts, 0, 1, zb[1]), 0, -1, -zb[0]); return { k: L.k, pts }; }).filter(L => L.pts.length > 2 && ext(L.pts, 0) > 0.5 && ext(L.pts, 1) > 0.5);
  const x1min = Math.min(...L1.map(q => q[0])), x2max = Math.max(...L2.map(q => q[0]));
  c.palierPot = { placement: 'abc'[pl], A0, A1, B0, B1, xA: A0 + p.ps / 2, xB: B0 + p.ps / 2, zTopP, zBotP, lg };
  const ptm = p.pdm ? p.ps / 2 * Math.tan(Math.min(75, Math.max(0, p.apt || 30)) * Math.PI / 180) : 0;
  const sus = p.ppal === 1;
  c.palierPot.mur = [['A', Math.max(v1(A0, T), zTopP), Math.min(v1(A0, B), zBotP)], ['B', Math.max(v2(B1, T), zTopP), Math.min(v2(B1, B), zBotP)]]
    .map(([nom, zh, zb]) => ({ nom, x: nom === 'A' ? A0 + p.ps / 2 : B0 + p.ps / 2, z0: sus ? zb - p.desc - ptm : 0, z1: zh + p.dep + ptm, suspendu: sus, pt: ptm }));
  c.palierPot.cotesMur = p.nr === 2 ? [] : p.nr === 1 ? [p.rcg ? 'avant' : 'arrière'] : ['avant', 'arrière'];
  c.limons = [
    { nom: 'Limon de volée 1', poly: L1, angle: true, x0: x1min, x1: A0, ligne: x => v1(x, 0),
      tenons: [c.tenon && { ...c.tenon, x: 0 }, tenonBout(p, A0, v1(A0, T), v1(A0, B), +1, ta)].filter(Boolean), logements: dans(x1min, A0) },
    { nom: 'Limon du palier', poly: LP, angle: false, x0: A1, x1: B0, ligne: () => m * h,
      tenons: [tenonBout(p, A1, zTopP, zBotP, -1, 0), tenonBout(p, B0, zTopP, zBotP, +1, 0)], logements: dans(A1, B0, [zBotP, zTopP]) },
    { nom: 'Limon de volée 2', poly: L2, angle: true, x0: B1, x1: x2max, ligne: x => v2(x, 0),
      tenons: [tenonBout(p, B1, v2(B1, T), v2(B1, B), -1, ta), c.tenonHaut].filter(Boolean), logements: dans(B1, x2max) },
  ];
  c.limons.forEach(Lm => { const s = Lm.poly.map(([x, z]) => Lm.angle ? c.versLimon(x, z).s : x); Lm.longueur = Math.max(...s) - Math.min(...s); });
  c.largeur = lg;
}
function nezArrondi(pts, r, nseg = 6) {
  const x0 = pts[0][0], z1 = pts[0][1], x1 = pts[1][0], z0 = pts[2][1];
  r = Math.max(0, Math.min(r || 0, (z1 - z0) / 2, Math.abs(x1 - x0)));
  if (!r) return pts;
  const sens = x1 > x0 ? 1 : -1, cx = x0 + sens * r;
  const arc = (cz, a0, a1) => Array.from({ length: nseg + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / nseg; return [cx + sens * r * Math.cos(a), cz + r * Math.sin(a)]; });
  return [[x1, z1], [x1, z0], ...arc(z0 + r, -Math.PI / 2, -Math.PI), ...arc(z1 - r, Math.PI, Math.PI / 2)];
}
function profilMarche(p, c, L) {
  if (L.k !== c.n) return nezArrondi(L.pts, p.rn);
  const q = nezArrondi(L.pts, p.rn), xQ = c.xNez + LPQ(p), eq = p.fh || 15;
  return [[xQ, c.H], [xQ, c.H - eq], [c.xBord, c.H - eq], ...q.slice(1)];
}
function clip(pts, a, b, cc) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const P = pts[i], Q = pts[(i + 1) % pts.length];
    const dp = a * P[0] + b * P[1] - cc, dq = a * Q[0] + b * Q[1] - cc;
    if (dp <= 0) out.push(P);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) { const t = dp / (dp - dq); out.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]); }
  }
  return out;
}
function planU(p, c) {
  const { m, n, g } = c, lt = p.lt, e = p.emm, ps = p.ps, Jd = c.Jd, xm = c.xk(m);
  const y2 = lt + e, y3 = y2 + Jd, y4 = y3 + e, W = y4 + lt;
  const sy = p.pal === 5 ? -1 : 1, Y = y => sy > 0 ? y : W - y;
  const xk2 = k => xm - (k - m - 1) * g;
  const xMur = xm + e + lt;
  const marches = [];
  for (let k = 1; k <= n; k++) {
    if (k < m) marches.push({ k, rect: [c.xk(k), lt, c.xk(k) + g, y2], nez: 'x', arriere: c.xk(k) + g + c.rec });
    else if (k === m) marches.push({ k, rect: [xm, lt, xm + e, y4], nez: 'x', palier: true, arriere: xm - c.rec });
    else marches.push({ k, rect: [xk2(k) - (k < n ? g : LPQ(p)), y3, xk2(k), y4], nez: '-x', arriere: k < n ? xk2(k) - g - c.rec : null });
  }
  const xFin = xk2(n) - LPQ(p), x0 = Math.min(0, xFin);
  const entre = Jd - lt - ps, large = c.ju > 0 && BAL.unPoteauAuJour(Jd, ps, lt, p.pmx);
  const J = c.ju > 0 && !large ? [[xm - lt / 2, y2 + lt / 2, ps / 2], [xm - lt / 2, y3 - lt / 2, ps / 2]]
    : large ? [[xm - lt / 2, (y2 + y3) / 2, (Jd + ps - lt) / 2]] : [[xm - lt / 2, y2 + lt / 2, ps / 2]];
  const M = { M1: [xm, ps / 2], M2: [xMur - ps / 2, ps / 2], M3: [xMur - ps / 2, W - ps / 2], M4: [xm, W - ps / 2] };
  const limons = [
    { nom: 'volée 1, côté mur', r: [0, 0, M.M1[0] - ps / 2, lt] }, { nom: 'palier, le long du 1er mur', r: [M.M1[0] + ps / 2, 0, M.M2[0] - ps / 2, lt] },
    { nom: 'palier, le long du fond', r: [xMur - lt, M.M2[1] + ps / 2, xMur, M.M3[1] - ps / 2] }, { nom: 'palier, le long du 3e mur', r: [M.M4[0] + ps / 2, W - lt, M.M3[0] - ps / 2, W] },
    { nom: 'volée 2, côté mur', r: [xFin, W - lt, M.M4[0] - ps / 2, W] },
    { nom: 'volée 1, côté jour', r: [0, y2, J[0][0] - ps / 2, y2 + lt] }, { nom: 'volée 2, côté jour', r: [xFin, y3 - lt, J[J.length - 1][0] - ps / 2, y3] },
  ];
  if (J.length > 1) limons.push({ nom: 'palier, entre les poteaux du jour', r: [xm - lt, J[0][1] + ps / 2, xm, J[1][1] - ps / 2] });
  const xf = J[0][0] - ps / 2;
  const zHautB = c.h * (m + 1) + (xm - xf) * c.ta + c.B / c.ca, zBasT = c.h + xf * c.ta + c.T / c.ca;
  const ecartRSR = c.ju > 0 ? null : zHautB - zBasT;
  const prise = ecartRSR != null && ecartRSR < 0 ? -ecartRSR + 5 : 0;
  const decoupeRSR = prise ? { prise, reste: (c.h * (m + 1) - p.et) - (zHautB + prise) } : null;
  const poteauLarge = large ? Math.round(2 * J[0][2]) : 0, limonCourt = J.length > 1 && entre < ps ? Math.round(entre) : 0;
  const r = rFoulee(e), foulee = [[x0 - 300, y2 - r], [xm, y2 - r]];
  for (let i = 1; i <= 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 24; foulee.push([xm + r * Math.cos(a), y2 + r * Math.sin(a)]); }
  for (let i = 0; i <= 12; i++) { const a = i * Math.PI / 24; foulee.push([xm + r * Math.cos(a), y3 + r * Math.sin(a)]); }
  foulee.push([xFin + 40, y3 + r]);
  const xA = xMur + c.av, xB = xMur - (xk2(n) - p.nez);
  return { U: true, ecartRSR, decoupeRSR, poteauLarge, limonCourt, sy, Y, W, xm, y2, y3, y4, xk2, xMur, xFin, x0, runX: xMur + c.av - x0, runY: W, xA, xB, J, M, marches, limons, foulee, rF: r, LpFoulee: c.Lp, Jd };
}
function planQuart(p, c) {
  const { m, n, g } = c, lt = p.lt, e = p.emm, ps = p.ps, W = 2 * lt + e, xm = c.xk(m), y2 = lt + e;
  const sy = p.pal === 3 ? -1 : 1, Y = y => sy > 0 ? y : W - y;
  const yk = k => y2 + (k - m - 1) * g;
  const xMur = xm + e + lt;
  const marches = [];
  for (let k = 1; k <= n; k++) {
    if (k < m) marches.push({ k, rect: [c.xk(k), lt, c.xk(k) + g, lt + e], nez: 'x', arriere: c.xk(k) + g + c.rec });
    else if (k === m) marches.push({ k, rect: [xm, lt, xm + e, lt + e], nez: 'x', palier: true, arriere: y2 + c.rec });
    else marches.push({ k, rect: [xm, yk(k), xm + e, yk(k) + (k < n ? g : LPQ(p))], nez: 'y', arriere: k < n ? yk(k) + g + c.rec : null });
  }
  const yFin = yk(n) + LPQ(p), runX = xMur + c.av, runY = yFin;
  const C = [xm, y2], rF = rFoulee(e);
  const J = [xm - lt / 2, y2 + lt / 2];
  const M = { M1: [xm, ps / 2], M2: [xMur - ps / 2, ps / 2], M3: [xMur - ps / 2, y2] };
  const limons = [
    { nom: 'volée 1, côté mur', r: [0, 0, M.M1[0] - ps / 2, lt] }, { nom: 'palier, le long du 1er mur', r: [M.M1[0] + ps / 2, 0, M.M2[0] - ps / 2, lt] },
    { nom: 'palier, le long du 2e mur', r: [xMur - lt, M.M2[1] + ps / 2, xMur, M.M3[1] - ps / 2] }, { nom: 'volée 2, côté mur', r: [xMur - lt, M.M3[1] + ps / 2, xMur, yFin] },
    { nom: 'volée 1, côté jour', r: [0, y2, J[0] - ps / 2, W] }, { nom: 'volée 2, côté jour', r: [xm - lt, J[1] + ps / 2, xm, yFin] },
  ];
  return { sy, Y, W, xm, y2, yk, xMur, yFin, runX, runY, C, rF, J, M, marches, limons, LpFoulee: c.Lp };
}
function limonsQuart(p, c, avecPoteau, xFin) {
  const q = c.qt, { m, h, ta, T, B, H } = c, { v1, v2 } = c.ressaut, ps = p.ps, lt = p.lt, e = p.emm, grand = 1e5;
  const xm = q.xm, y2 = q.y2, xMur = q.xMur, xK2 = c.xk(m + 1), lg = T - B;
  const bande = (v) => [[-grand, v(-grand, T)], [grand, v(grand, T)], [grand, v(grand, B)], [-grand, v(-grand, B)]];
  const zTopP = p.plp > 0 ? m * h + p.plp : m * h - p.et, zBotP = zTopP - lg;
  const dans = (L, x0, x1, ks, zb) => L.filter(Lg => ks.includes(Lg.k)).map(Lg => {
    let pts = clip(clip(Lg.pts, -1, 0, -x0), 1, 0, x1);
    if (zb) pts = clip(clip(pts, 0, 1, zb[1]), 0, -1, -zb[0]);
    return { k: Lg.k, pts };
  }).filter(Lg => Lg.pts.length > 2 && [0, 1].every(i => Math.max(...Lg.pts.map(v => v[i])) - Math.min(...Lg.pts.map(v => v[i])) > 0.5));
  const tous = c.logements.concat(c.contremarches), avant = [], apres = [];
  for (let k = 1; k <= c.n; k++) (k < m ? avant : apres).push(k);
  const palier1 = { k: m, pts: [[xm, m * h], [xm + e, m * h], [xm + e, m * h - p.et], [xm, m * h - p.et]] };
  const palier2 = { k: m, pts: [[lt, m * h], [y2 + c.rec, m * h], [y2 + c.rec, m * h - p.et], [lt, m * h - p.et]] };
  const cm = k => c.contremarches.filter(L => L.k === k);
  const versY = L => ({ k: L.k, pts: L.pts.map(([x, z]) => [x + y2 - xK2, z]) });
  const LV1 = (x1) => { let P = clip(bande(v1), 0, -1, 0); if (avecPoteau) P = clip(P, -1, 0, 0); return clip(P, 1, 0, x1); };
  const LV2 = (x0) => clip(clip(clip(bande(v2), -1, 0, -x0), 1, 0, xFin), 0, 1, H);
  const rect = (a, b) => [[a, zTopP], [b, zTopP], [b, zBotP], [a, zBotP]];
  const xJ1 = q.J[0] - ps / 2, xM1 = xm - ps / 2, xJ2 = xK2 + (q.J[1] + ps / 2 - y2), xM3 = xK2 + ps / 2;
  const a1 = xm + ps / 2, b1 = xMur - ps, a2 = ps, b2 = y2 - ps / 2;
  const tenonsV1 = x1 => [c.tenon && { ...c.tenon, x: 0 }, tenonBout(p, x1, v1(x1, T), v1(x1, B), +1, ta)].filter(Boolean);
  const tenonsV2 = x0 => [tenonBout(p, x0, v2(x0, T), v2(x0, B), -1, ta), c.tenonHaut].filter(Boolean);
  const tenonsP = (a, b) => [tenonBout(p, a, zTopP, zBotP, -1, 0), tenonBout(p, b, zTopP, zBotP, +1, 0)];
  const v1x0 = P => Math.min(...P.map(v => v[0])), v2x1 = P => Math.max(...P.map(v => v[0]));
  const PJ1 = LV1(xJ1), PM1 = LV1(xM1), PJ2 = LV2(xJ2), PM2 = LV2(xM3);
  const limons = [
    { nom: 'Volée 1, côté jour', cote: 'jour', poly: PJ1, angle: true, x0: v1x0(PJ1), x1: xJ1, ligne: x => v1(x, 0), ks: avant,
      tenons: tenonsV1(xJ1), logements: dans(tous, v1x0(PJ1), xJ1, avant), bouts: 'poteau de départ, poteau J' },
    { nom: 'Volée 2, côté jour', cote: 'jour', poly: PJ2, angle: true, x0: xJ2, x1: v2x1(PJ2), ligne: x => v2(x, 0), ks: apres,
      tenons: tenonsV2(xJ2), logements: dans(tous, xJ2, v2x1(PJ2), apres), bouts: "poteau J, poteau d'arrivée" },
    { nom: 'Volée 1, côté mur', cote: 'mur', poly: PM1, angle: true, x0: v1x0(PM1), x1: xM1, ligne: x => v1(x, 0), ks: avant,
      tenons: tenonsV1(xM1), logements: dans(tous, v1x0(PM1), xM1, avant), bouts: 'poteau de départ, poteau M1' },
    { nom: 'Palier, le long du 1er mur', cote: 'mur', poly: rect(a1, b1), angle: false, x0: a1, x1: b1, ligne: () => m * h, ks: [],
      tenons: tenonsP(a1, b1), logements: dans([palier1, ...cm(m), ...tous.filter(L => L.k === m - 1)], a1, b1, [m - 1, m], [zBotP, zTopP]), bouts: 'poteaux M1 et M2' },
    { nom: 'Palier, le long du 2e mur', cote: 'mur', poly: rect(a2, b2), angle: false, x0: a2, x1: b2, ligne: () => m * h, ks: [],
      tenons: tenonsP(a2, b2), logements: dans([palier2, ...cm(m + 1).map(versY)], a2, b2, [m, m + 1], [zBotP, zTopP]), bouts: 'poteaux M2 et M3' },
    { nom: 'Volée 2, côté mur', cote: 'mur', poly: PM2, angle: true, x0: xM3, x1: v2x1(PM2), ligne: x => v2(x, 0), ks: apres,
      tenons: tenonsV2(xM3), logements: dans(tous, xM3, v2x1(PM2), [m, ...apres]), bouts: "poteau M3, poteau d'arrivée" },
  ];
  limons.forEach(Lm => { Lm.qte = 1; const s = Lm.poly.map(([x, z]) => Lm.angle ? c.versLimon(x, z).s : x); Lm.longueur = Math.max(...s) - Math.min(...s); });
  c.limonsQt = limons;
  c.largeurQt = lg;
  c.palierQt = { zTopP, zBotP, lg };
}
function rampe(p, c) {
  if (c.bal) return null;
  if (c.qt && c.qt.U) return null;
  if (!(p.nr > 0)) return null;
  const ang = !!(c.crem && c.crem.tenon);
  const xDep = ang ? c.xk(1) + c.rec - p.ps / 2 : -p.ps / 2, xArr = c.xBord - p.ps / 2 + p.enc;
  const D = p.Dp > 0 ? p.Dp : (xArr - xDep) - p.ps;
  const nb = p.bw + p.jm > 0 ? Math.min(500, Math.max(0, Math.floor((D - p.jm) / (p.bw + p.jm)) + 1)) : 0;
  const jour = (D - nb * p.bw) / (nb + 1);
  const hLimon = c.T / c.ca;
  const lisse = p.lbx && !(c.crem && c.crem.nVide) ? { dBas: c.T + p.lv, dHaut: c.T + p.lv + p.lsh, long: D / c.ca + 2 * p.tn } : null;
  const hPied = lisse ? lisse.dHaut / c.ca : hLimon;
  const hBal = p.hr - p.mch - hPied;
  const apt = Math.min(75, Math.max(0, p.apt || 30));
  const pt = p.pdm ? p.ps / 2 * Math.tan(apt * Math.PI / 180) : 0;
  const zMC = x => c.pente(x) + p.hr;
  const bas = { z0: 0, z1: zMC(xDep) + p.dep + pt };
  const haut = { z0: c.sousFace - p.desc - pt, z1: zMC(xArr) + p.dep + pt, rainure: c.H - c.sousFace, enc: p.enc };
  if (c.crem && c.crem.tenonHaut && c.crem.tenonHaut.zB - 60 < haut.z0 + pt) { haut.z0 = c.crem.tenonHaut.zB - 60 - pt; haut.allonge = c.sousFace - haut.z0 - pt; }
  const profE = Math.max(0, (p.ps - p.lt) / 2 + p.emb);
  const profA = c.crem && c.crem.tenonHaut ? Math.max(0, (p.ps - c.crem.epV) / 2 + p.emb) : profE;
  const entailles = [];
  const P = c.palierPot;
  [['départ', xDep], ['arrivée', xArr], ...(P ? [['palier A', P.xA], ['palier B', P.xB]] : [])].forEach(([poteau, x]) => {
    if (!(profE > 0) || (ang && poteau === 'départ')) return;
    c.logements.forEach(L => {
      let q = clip(profilMarche(p, c, L), -1, 0, -(x - p.ps / 2));
      q = clip(q, 1, 0, x + p.ps / 2);
      if (q.length < 3) return;
      const xs = q.map(v => v[0]), zs = q.map(v => v[1]);
      if (Math.max(...xs) - Math.min(...xs) < 0.5) return;
      entailles.push({ poteau, k: L.k, pts: q, prof: ang && poteau === 'arrivée' ? profA : profE, long: Math.max(...xs) - Math.min(...xs), haut: Math.max(...zs) - Math.min(...zs) });
    });
  });
  const zLis0 = lisse ? (c.m ? c.bordHaut(p.lv) : (x => c.pente(x) + lisse.dBas / c.ca)) : null;
  const zLis1 = lisse ? (c.m ? c.bordHaut(p.lv + p.lsh) : (x => c.pente(x) + lisse.dHaut / c.ca)) : null;
  const zPied = c.m ? (lisse ? zLis1 : c.bordHaut(0)) : (x => c.pente(x) + hPied);
  const xa = xDep + p.ps / 2, xb = xArr - p.ps / 2, dedans = x => x > xa && x < xb;
  const coudesMC = c.coudesPente.filter(dedans);
  const coudesLisse = lisse && c.m ? [...c.coudesBord(p.lv), ...c.coudesBord(p.lv + p.lsh)].filter(dedans).sort((u, v) => u - v) : [];
  const longueurLigne = (fz, coudes) => { const xs = [xa, ...coudes, xb]; let s = 0; for (let i = 1; i < xs.length; i++) s += Math.hypot(xs[i] - xs[i - 1], fz(xs[i]) - fz(xs[i - 1])); return s; };
  let hBalMax = hBal, longBal = hBal + p.bw * c.ta + 2 * p.tn, longMC = D / c.ca + 2 * p.tn;
  let travees = null, palier = null, nbTot = nb;
  const tr = (x0, x1, ta, zmc, zl0) => {
      const Dt = (x1 - x0) - p.ps, nbt = p.bw + p.jm > 0 ? Math.min(500, Math.max(0, Math.floor((Dt - p.jm) / (p.bw + p.jm)) + 1)) : 0;
      const jt = (Dt - nbt * p.bw) / (nbt + 1), cs = Math.cos(Math.atan(ta));
      const zl1 = x => zl0(x) + (lisse ? p.lsh / cs : 0), zPd = lisse ? zl1 : zl0;
      return { x0, x1, ta, D: Dt, nb: nbt, jour: jt, zMC: zmc, zMCb: x => zmc(x) - p.mch, zLis0: zl0, zLis1: zl1, zPied: zPd,
        longMC: Dt / cs + 2 * p.tn, longLisse: Dt / cs + 2 * p.tn };
  };
  const bilanTravees = () => {
    nbTot = travees.reduce((a, t) => a + t.nb, 0);
    hBalMax = 0; longBal = 0;
    travees.forEach(t => { for (let i = 0; i < t.nb; i++) { const x = t.x0 + p.ps / 2 + t.jour + i * (p.bw + t.jour) + p.bw / 2, hv = t.zMCb(x) - t.zPied(x);
      hBalMax = Math.max(hBalMax, hv); longBal = Math.max(longBal, hv + p.bw * t.ta + 2 * p.tn); } });
    longMC = travees.reduce((a, t) => a + t.longMC, 0);
    if (lisse) lisse.long = travees.reduce((a, t) => a + t.longLisse, 0);
  };
  let J = null;
  let surMarches = null;
  if (c.crem && c.crem.nVide) {
    const nbm = Math.max(1, Math.round(p.bpmr || 2)), pasM = c.g / nbm;
    surMarches = [];
    for (let k = 1; k < c.n; k++) for (let i = 0; i < nbm; i++) {
      const x = c.xk(k) + c.rec + i * pasM;
      if (x < xa || x + p.bw > xb) continue;
      surMarches.push({ k, x, z0: k * c.h, z1: zMC(x + p.bw / 2) - p.mch });
    }
    hBalMax = Math.max(...surMarches.map(b => b.z1 - b.z0));
    longBal = hBalMax + p.bw * c.ta + 2 * p.tn;
    nbTot = surMarches.length;
  }
  if (c.qt) {
    const { v1, v2 } = c.ressaut, T = c.T, lv = lisse ? p.lv : 0;
    const xJ1 = c.qt.J[0], xJ2 = c.xk(c.m + 1) + (c.qt.J[1] - c.qt.y2);
    travees = [tr(xDep, xJ1, c.ta, x => v1(x, 0) + p.hr, x => v1(x, T + lv)), tr(xJ2, xArr, c.ta, x => v2(x, 0) + p.hr, x => v2(x, T + lv))];
    bilanTravees();
    const sus = p.ppal === 1, zMC1 = v1(xJ1, 0) + p.hr, zMC2 = v2(xJ2, 0) + p.hr;
    const basLimon = Math.min(v1(xJ1 - p.ps / 2, c.B), v2(xJ2 + p.ps / 2, c.B));
    J = { x1: xJ1, x2: xJ2, zMC1, zMC2, ecart: zMC2 - zMC1, z0: sus ? basLimon - p.desc - pt : 0, z1: Math.max(zMC1, zMC2) + p.dep + pt, suspendu: sus };
    const q = c.qt, e = p.emm, lt = p.lt, emb = p.emb, xm = q.xm, y2 = q.y2;
    const Jc = [q.J[0] - p.ps / 2, q.J[1] - p.ps / 2, q.J[0] + p.ps / 2, q.J[1] + p.ps / 2];
    J.entailles = q.marches.filter(M => Math.abs(M.k - c.m) <= 1).map(M => {
      const r = M.palier ? [xm, lt - emb, xm + e + emb, y2 + c.rec] : M.nez === 'x' ? [M.rect[0], lt - emb, M.arriere, y2 + emb] : [xm - emb, M.rect[1], xm + e + emb, M.arriere];
      const x0 = Math.max(r[0], Jc[0]), y0 = Math.max(r[1], Jc[1]), x1 = Math.min(r[2], Jc[2]), y1 = Math.min(r[3], Jc[3]);
      return { k: M.k, palier: !!M.palier, plan: [x0, y0, x1, y1], dx: x1 - x0, dy: y1 - y0, z0: M.k * c.h - p.et, z1: M.k * c.h };
    }).filter(E => E.dx > 0.5 && E.dy > 0.5);
  }
  if (P) {
    const { v1, v2 } = c.ressaut, T = c.T;
    const lv = lisse ? p.lv : 0;
    travees = [
      tr(xDep, P.xA, c.ta, x => v1(x, 0) + p.hr, x => v1(x, T + lv)),
      tr(P.xA, P.xB, 0, () => c.m * c.h + HRP(p), () => P.zTopP + lv),
      tr(P.xB, xArr, c.ta, x => v2(x, 0) + p.hr, x => v2(x, T + lv)),
    ];
    bilanTravees();
    const haut = x => Math.max(...travees.filter(t => x >= t.x0 - 1 && x <= t.x1 + 1).map(t => t.zMC(x))) + p.dep + pt;
    const basLimon = { A: Math.min(v1(P.A0, c.B), P.zBotP), B: Math.min(v2(P.B1, c.B), P.zBotP) };
    palier = ['A', 'B'].map(n => { const x = n === 'A' ? P.xA : P.xB, sus = p.ppal === 1;
      return { nom: n, x, z0: sus ? basLimon[n] - p.desc - pt : 0, z1: haut(x), suspendu: sus }; });
  }
  return {
    travees, palier, nbTot, J, quart: !!c.qt, surMarches, ang, nbm: surMarches ? Math.max(1, Math.round(p.bpmr || 2)) : 0,
    entailles, zLis0, zLis1, zPied, coudesMC, coudesLisse,
    xDep, xArr, D, nb, jour, pt, bas, haut,
    ...(surMarches ? { nb: surMarches.length, jour: c.g / Math.max(1, Math.round(p.bpmr || 2)) - p.bw } : {}),
    jourRampe: (c.qt ? travees[0].jour : jour) / c.ca, pas: (p.bw + (c.qt ? travees[0].jour : jour)) / c.ca, mortaise: p.bw / c.ca, decalage: p.bw * c.ta,
    lisse, hPied, hBal: hBalMax, longBal, longMC,
  };
}
function debit(p, c) {
  if (c.bal) {
    const b = c.bal, lgM = p.emm + 2 * p.emb, rows = [];
    ['jour', 'mur'].forEach(cote => BAL.developpe(b, cote, c.balP).morceaux.filter(Boolean).forEach((m, i) =>
      rows.push([`Limon côté ${cote === 'mur' ? 'extérieur' : 'jour'}, morceau ${i + 1}`, 1, Math.ceil((m.longueur + 2 * p.sur) / 10) * 10, Math.ceil(m.largeur / 5) * 5, p.lt, 'développé, largeur d\'équerre à la corde ; assemblages aux angles à dessiner'])));
    rows.push(['Marche droite', c.n - 1 - b.distinctes, lgM, Math.ceil(c.g + c.rec), p.et, `giron ${Math.round(c.g)} + recouvrement ${c.rec}`]);
    rows.push(['Marche balancée', b.distinctes, 0, 0, p.et, `marches ${b.k1} à ${b.k2}, toutes différentes : un gabarit chacune (vue de dessus), deux entailles biaises`]);
    rows.push(['Plaquette d\'arrivée', 1, lgM, LPQ(p), p.et, `en L : nez ${p.nez} × ${p.et}, queue ${LPQ(p) - p.nez} × ${p.fh || 15}`]);
    return { rows, vol: rows.reduce((a, r) => a + (r[2] ? r[1] * r[2] * r[3] * r[4] : 0), 0) / 1e9 };
  }
  const L = Math.ceil((c.longueur + 2 * p.sur + (c.tenon ? c.tenon.long : 0) + (c.tenonHaut ? c.tenonHaut.long : 0)) / 10) * 10;
  const K = c.crem, nL = K ? 2 - K.nCr : 2;
  const RP = K && K.rap, lgCr = K ? (RP ? RP.largeurBrute : K.largeur) : 0;
  const rapN = RP ? ` ; rapportée : débitée à ${Math.round(RP.largeurBrute)} au lieu de ${Math.round(K.largeur)}, ${RP.dents.length} triangles de ${Math.round(RP.gT)} × ${Math.round(RP.hT)} sciés au fond des crans et recollés à l'avant, fil dans le sens de la longueur, recoupés au trait (marge ${Math.round(RP.m)})` : '';
  const lgM = K ? p.emm + nL * p.emb + K.nMur * K.ep + K.nVide * (K.epV + p.nez) : p.emm + 2 * p.emb;
  const lgC = K ? p.emm + nL * p.emb + K.nMur * K.ep + (K.onglet ? K.nVide * K.epV : 0) : lgM;
  const rows = c.limonsQt
    ? c.limonsQt.map(Lm => [`Limon : ${Lm.nom.toLowerCase()}`, 1, Math.ceil((Lm.longueur + 2 * p.sur + Lm.tenons.length * p.tl) / 10) * 10, Math.ceil(c.largeurQt / 5) * 5, p.lt, `entre ${Lm.bouts} ; ${Lm.tenons.length} tenon${Lm.tenons.length > 1 ? 's' : ''} de ${p.tl} compris ; même planche que les autres limons`])
    : c.qt ? [[c.qt.U ? 'Limons (U à palier)' : 'Limons (quart tournant)', c.qt.limons.length, 0, Math.ceil((c.T - c.B) / 5) * 5, p.lt,
      c.qt.U ? `à venir : ${c.qt.limons.length} limons, voir la vue de dessus` : 'à venir : six limons, voir la vue de dessus']]
    : c.limons
    ? c.limons.map(Lm => [Lm.nom, 2, Math.ceil((Lm.longueur + 2 * p.sur + Lm.tenons.length * p.tl) / 10) * 10, Math.ceil(c.largeur / 5) * 5, p.lt, `jumeaux ; ${Lm.tenons.length} tenon${Lm.tenons.length > 1 ? 's' : ''} de ${p.tl} compris ; même planche que les autres limons`])
    : c.crem ? [['Limon', 2 - c.crem.nCr, L, Math.ceil(c.largeur / 5) * 5, p.lt, (c.crem.nMur ? 'côté vide' : 'contre le mur') + (c.tenon ? `, tenons de pied et de tête de ${p.tl} compris` : '')],
        ['Crémaillère (contre le mur)', c.crem.nMur, Math.ceil((c.crem.longueur + 2 * p.sur) / 10) * 10, Math.ceil(lgCr / 5) * 5, c.crem.ep, `redans sous chaque marche, ${Math.round(c.crem.bp)} de bois portant ; ${c.crem.porteuse ? 'porteuse' : 'fixée au mur'} ; sans poteau ni tenon : pied coupé au sol, tête d'aplomb au bord du plancher${rapN}`],
        ['Crémaillère (côté vide, à l\'anglaise)', c.crem.nVide, Math.ceil(((c.crem.longueurV || c.crem.longueur) + 2 * p.sur) / 10) * 10, Math.ceil(lgCr / 5) * 5, c.crem.epV, `redans sous chaque marche, ${Math.round(c.crem.bp)} de bois portant${c.crem.onglet ? ' ; redans d\'aplomb coupés d\'onglet' : ''} ; balustres posés sur les marches${c.crem.tenon ? ` ; tenons de pied et de tête de ${p.tl} compris` : ''}${rapN}`]].filter(r => r[1] > 0)
    : [['Limon', 2, L, Math.ceil(c.largeur / 5) * 5, p.lt, 'jumeaux, tracés ensemble' + (c.tenon ? `, tenons de pied et de tête de ${p.tl} compris` : '')]];
  if (c.sabot) rows.push(['Sabot de pied', 2, Math.ceil((c.sabot.L + 2 * p.sur) / 10) * 10, Math.ceil((c.sabot.haut + p.sur) / 5) * 5, p.lt,
    `collé sous le pied de chaque limon, fil dans le sens du limon ; arc R ${Math.round(c.sabot.R)} tangent au sol et au limon`]);
  const nP = c.m ? 1 : 0;
  if (p.lux) {
    const lgL = p.emm + 2 * p.lt + 2 * p.dl;
    rows.push(['Marche de départ (luxe)', 1, lgL, Math.ceil(c.g + c.rec + c.av), p.et, `hors limons : avancée ${p.av}, débord ${p.dl} de chaque côté`]);
    rows.push(['Contremarche de départ', 1, lgL, Math.round(c.h - p.et), p.ct > 0 ? p.ct : p.et, `porte la marche de luxe${p.ct > 0 ? '' : ', épaisseur des marches par défaut'}`]);
    rows.push(['Marche', c.n - 2 - nP, lgM, Math.ceil(c.g + c.rec), p.et, `giron ${Math.round(c.g)} + recouvrement ${c.rec}` + (c.contremarches.length ? ` ; dessous : rainure ${p.ct} × ${p.cmp} à ${p.cmr} du nez ; arrière : feuillure ${p.ct} × ${p.cmf}` : '')]);
  } else {
    const court = !c.qt && c.rec > p.nez ? 1 : 0, cm = c.contremarches.length ? ` ; dessous : rainure ${p.ct} × ${p.cmp} à ${p.cmr} du nez ; arrière : feuillure ${p.ct} × ${p.cmf}` : '';
    rows.push(['Marche', c.n - 1 - nP - court, lgM, Math.ceil(c.g + c.rec), p.et, `giron ${Math.round(c.g)} + recouvrement ${c.rec}` + cm]);
    if (court) rows.push([`Marche ${c.n - 1} (la dernière)`, 1, lgM, Math.ceil(c.g + p.nez), p.et, `giron ${Math.round(c.g)} + ${p.nez} : elle s'arrête au bord du plancher, sa feuillure reçoit la contremarche plaquée contre lui` + cm]);
  }
  if (c.qt && c.qt.U) rows.push(['Palier (marche ' + c.m + ')', 1, Math.ceil(c.qt.W - 2 * p.lt + 2 * p.emb), Math.ceil(p.emm + p.emb + c.rec), p.et, `${p.emm} de profondeur, ${Math.round(c.qt.W - 2 * p.lt)} entre limons, + embrèvements et recouvrement sous la marche ${c.m + 1} ; panneau à assembler, entaillé autour du poteau du jour`]);
  else if (c.qt) rows.push(['Palier (marche ' + c.m + ')', 1, lgM, Math.ceil(p.emm + p.emb + c.rec), p.et, `carré ${p.emm} × ${p.emm} entre limons, + embrèvement côté mur et recouvrement sous la marche ${c.m + 1} ; panneau à assembler`]);
  else if (c.m) rows.push(['Palier (marche ' + c.m + ')', 1, lgM, Math.ceil(c.Lp + c.rec), p.et, `longueur ${Math.round(c.Lp)} = largeur des volées, + recouvrement ${c.rec} ; panneau à assembler`]);
  rows.push(['Plaquette d\'arrivée', 1, lgM, LPQ(p), p.et, `en L : nez ${p.nez} × ${p.et}, queue ${LPQ(p) - p.nez} × ${p.fh || 15}`]);
  if (c.contremarches.length && !c.qt) {
    const cm = c.contremarches, h1 = cm[0].z1 - cm[0].z0, hk = cm.length > 1 ? cm[1].z1 - cm[1].z0 : 0;
    const asm = `rainure ${p.cmp} sous la marche (face avant à ${p.cmr} du nez), feuillure ${p.ct} × ${p.cmf} à l'arrière de la marche du dessous ; ${K ? (K.nVide && K.onglet ? 'posée sur les redans, coupée d\'onglet côté vide' : 'posée sur les redans') + (nL ? ', logée dans le limon' : '') : 'logée dans les limons'}`;
    if (!p.lux) rows.push(['Contremarche du bas', 1, lgC - (K && K.tenon && K.onglet ? K.nVide * K.epV : 0), Math.ceil(h1) + (p.cmt !== false ? 2 : 0), p.ct, `du sol à la rainure de la marche 1 ; ${K && K.tenon ? asm.replace(', coupée d\'onglet côté vide', '') : asm}${p.cmt !== false ? ' ; mise en tension : 2 mm de plus, sommet bombé et ciré' : ''}${K && K.tenon ? ' ; butée contre la crémaillère côté vide (le tenon de pied passe à côté)' : ''}`]);
    const tens = p.cmt !== false, mt = tens ? ' ; mise en tension : 2 mm de plus, champ du haut bombé (deux pentes de 3 mm depuis le milieu), sommet ciré ou paraffiné contre les grincements' : '';
    if (cm.length > 1) rows.push(['Contremarche', cm.length - 1, lgC, Math.ceil(hk) + (tens ? 2 : 0), p.ct, asm + mt]);
  } else if (c.qt && p.cmm === 2 && p.ct > 0) rows.push(['Contremarches (quart tournant)', c.n, 0, 0, p.ct, 'à venir : coupes biaises verticales dans les balancées']);
  else if (p.ct > 0) rows.push(['Contremarche', c.n - (p.lux ? 1 : 0), lgC, Math.round(c.h), p.ct, 'une par hauteur, à ajuster selon le montage']);
  const ra = rampe(p, c);
  if (ra) {
    const nR = ra.quart ? 1 : p.nr;
    rows.push(['Main courante', nR, Math.ceil((ra.longMC + 2 * p.sur) / 10) * 10, p.mcl, p.mch, ra.travees ? `en ${ra.travees.length} morceaux entre poteaux (${ra.travees.map(tv => Math.round(tv.longMC)).join(' + ')}), tenons compris` : 'longueur le long de la rampe, tenons compris']);
    if (ra.lisse) rows.push(['Lisse basse', nR, Math.ceil((ra.lisse.long + 2 * p.sur) / 10) * 10, p.lsl, p.lsh, `à ${p.lv} du limon, mortaisée pour les balustres`]);
    rows.push(['Balustre', nR * ra.nbTot, Math.ceil(ra.longBal / 5) * 5, p.bw, p.be > 0 ? p.be : p.bw, `${p.be > 0 ? 'largeur dans le plan de la rampe, épaisseur en travers' : 'section carrée supposée'} ; ${Math.round(ra.hBal)} visibles + biais + tenons`]);
    rows.push(['Poteau de départ', nR, Math.ceil((ra.bas.z1 - ra.bas.z0 + p.sur) / 10) * 10, p.ps, p.ps, `mortaise pour le tenon ${c.crem && c.crem.tenon ? 'de la crémaillère ; sa face à la contremarche 1' : 'du limon'}${p.pdm ? ', pointe de diamant' : ''}`]);
    if (ra.J) rows.push(['Poteau J (angle du jour)', 1, Math.ceil((ra.J.z1 - ra.J.z0 + p.sur) / 10) * 10, p.ps, p.ps, `${ra.J.suspendu ? 'suspendu, pointe de diamant en bas' : 'au sol'} ; mortaises des deux limons du jour et des deux mains courantes, à ${Math.round(ra.J.ecart)} mm de hauteur l\'une de l\'autre${ra.J.entailles.length ? ` ; entaillé pour ${ra.J.entailles.map(E => (E.palier ? 'le palier' : 'la marche ' + E.k) + ' (' + Math.round(E.dx) + ' × ' + Math.round(E.dy) + ')').join(', ')}` : ''}`]);
    if (ra.palier) rows.push(['Poteau de palier, côté rampe', 2 * p.nr, Math.ceil((Math.max(...ra.palier.map(q => q.z1 - q.z0)) + p.sur) / 10) * 10, p.ps, p.ps,
      `${ra.palier[0].suspendu ? 'suspendus, pointe de diamant en bas' : 'au sol'} ; mortaises des limons et de la main courante${ra.entailles.some(e => e.poteau.startsWith('palier')) ? ', entaillés pour le palier' : ''}`]);
    const ent = ra.entailles.filter(e => e.poteau === 'arrivée');
    rows.push(['Poteau d\'arrivée', nR, Math.ceil((ra.haut.z1 - ra.haut.z0 + p.sur) / 10) * 10, p.ps, p.ps, `${ra.ang ? 'mortaise pour le tenon de tête de la crémaillère ; ' : ''}encoche ${Math.round(ra.haut.rainure)} × ${p.enc} pour le plancher, descend ${Math.round(ra.haut.allonge || p.desc)} sous le plafond${p.pdm ? ', pointes de diamant' : ''}${ent.length ? `, entaillé pour ${ent.map(e => 'la marche ' + e.k + (e.k === c.n ? ' (plaquette)' : '')).join(' et ')}` : ''}`]);
  }
  if (c.palierPot && c.palierPot.cotesMur.length) { const q = c.palierPot.mur;
    rows.push(['Poteau de palier, côté mur', 2 * c.palierPot.cotesMur.length, Math.ceil((Math.max(...q.map(v => v.z1 - v.z0)) + p.sur) / 10) * 10, p.ps, p.ps,
      `mortaises décentrées, à fleur du mur ; entailles des marches ${Math.round(p.ps - p.lt + p.emb)} de profondeur ; dépasse les limons de ${p.dep}`]); }
  const vol = rows.reduce((a, r) => a + (r[2] ? r[1] * r[2] * r[3] * r[4] : 0), 0) / 1e9;
  return { rows, vol };
}
function cremaillere(p, c) {
  const nMur = p.cmur === 'cremaillere' ? Math.max(0, 2 - (p.nr || 0)) : 0, nVide = p.cvd === 'cremaillere' ? Math.min(2, p.nr || 0) : 0;
  const nCr = nMur + nVide; if (!nCr) return null;
  const onglet = p.cjo !== 'butee';
  const { n, h, ta, ca, H, xBord } = c, et = p.et, porteuse = p.cfx === 'porteuse', ep = p.ecr > 0 ? p.ecr : porteuse ? p.lt : Math.min(p.lt, 30), bp = p.bpc > 0 ? p.bpc : 150;
  const xr = k => Math.min(c.xk(k) + c.rec, xBord);
  const pts = [[xr(1), -1e4], [xr(1), h - et]];
  for (let k = 1; k <= n; k++) { const z = k * h - et, xe = k < n ? xr(k + 1) : xBord; pts.push([xe, z]); if (k < n) pts.push([xe, (k + 1) * h - et]); }
  if (xBord - xr(n) < 0.5) pts.splice(-2, 2);
  const zTete = pts[pts.length - 1][1];
  pts.push([xBord, -1e4]);
  let dmin = Infinity; for (let k = 1; k < n; k++) dmin = Math.min(dmin, c.versLimon(xr(k + 1), k * h - et).d);
  const Bc = dmin - bp, zb = x => h + x * ta + Bc / ca;
  let poly = clip(pts, ta, -1, -(h + Bc / ca));
  poly = clip(poly, 0, -1, 0);
  const arrivee = zTete - zb(xBord);
  let polyV = null, tenon = null, tenonHaut = null, arriveeV = null, longueurV = null;
  const greffe = (pl, T) => { const i = pl.findIndex((P, j) => { const Q = pl[(j + 1) % pl.length]; return Math.abs(P[0] - T.x) < 1e-6 && Math.abs(Q[0] - T.x) < 1e-6; });
    if (i < 0) return pl; const P = pl[i], Q = pl[(i + 1) % pl.length];
    return pl.slice(0, i + 1).concat((P[1] > Q[1] ? T.profil : T.profil.slice().reverse()).slice(1, -1), pl.slice(i + 1)); };
  if (nVide && p.nr > 0) {
    const xP = Math.min(xBord, xBord - p.ps + p.enc);
    let pv = clip(poly, 1, 0, xP);
    const aP = pv.filter(q => Math.abs(q[0] - xP) < 1e-6).map(q => q[1]), zTP = Math.max(...aP), zBP = Math.min(...aP);
    arriveeV = zTP - zBP;
    tenon = tenonBout(p, xr(1), h - et, 0, -1, 0);
    tenonHaut = tenonBout(p, xP, zTP, zBP, +1, ta);
    polyV = greffe(greffe(pv, tenon), tenonHaut);
    const dv = polyV.map(([x, z]) => c.versLimon(x, z)); longueurV = Math.max(...dv.map(q => q.s)) - Math.min(...dv.map(q => q.s));
  }
  const dl = poly.map(([x, z]) => c.versLimon(x, z)), largeur = Math.max(...dl.map(q => q.d)) - Math.min(...dl.map(q => q.d));
  const longueur = Math.max(...dl.map(q => q.s)) - Math.min(...dl.map(q => q.s));
  let rap = null;
  if (p.crr) {
    const dents = [];
    for (let k = 1; k <= n; k++) { if (k === n && xBord - xr(n) < 0.5) break; const xe = k < n ? xr(k + 1) : xBord;
      dents.push({ k, x: xr(k), z: k * h - et, g: xe - xr(k) }); }
    const g0 = dents[0].g, t = g0 * h / Math.hypot(g0, h);
    const m = p.crm >= 0 && p.crm !== '' && p.crm != null ? +p.crm : 10;
    const zRive = x => h - et - h / 2 + m / ca + (x - xr(1)) * ta;
    const irreg = dents.filter(d => Math.abs(d.g - g0) > 0.5).map(d => d.k);
    const tenonsColles = [[tenon, 'pied'], [tenonHaut, 'tête']].filter(([T]) => T && T.zT - T.ep > zRive(T.x) + 0.5).map(([, q]) => q);
    const dRive = c.versLimon(xr(1), zRive(xr(1))).d, largeurBrute = dRive - Math.min(...dl.map(q => q.d));
    const kT = 0.5 + m / t;
    rap = { t, m, largeurBrute, dents, gT: g0 * kT, hT: h * kT, irreg, tenonsColles, zRive, trop: m >= t / 2 };
  }
  return { nCr, nMur, nVide, onglet, porteuse, ep, epV: p.ecr > 0 ? p.ecr : p.lt, bp, poly, polyV, tenon, tenonHaut, arriveeV, longueurV, arrivee, largeur, longueur, xr, Bc, rap };
}
function pieceLimonsPalier(p, c) {
  const qt = !!c.limonsQt, liste = qt ? c.limonsQt : c.limons, larg = qt ? c.largeurQt : c.largeur;
  const poche = `POCHE_${p.emb}`, Cl = ent => (a, b, d) => ent.push(...DXF.cote(a, b, d, { h: 14, fl: 10, ext: 6, jeu: 3 }));
  const pieces = liste.map(Lm => {
    const ent = [];
    let cont = Lm.poly.slice();
    Lm.tenons.forEach(T => {
      const i = cont.findIndex((P, j) => { const Q = cont[(j + 1) % cont.length]; return Math.abs(P[0] - T.x) < 1e-6 && Math.abs(Q[0] - T.x) < 1e-6; });
      if (i < 0) return;
      const P = cont[i], Q = cont[(i + 1) % cont.length];
      cont = cont.slice(0, i + 1).concat((P[1] > Q[1] ? T.profil : T.profil.slice().reverse()).slice(1, -1), cont.slice(i + 1));
    });
    const L = Lm.angle ? ([x, z]) => { const q = c.versLimon(x, z); return [q.s, q.d]; } : ([x, z]) => [x, z];
    const sl = cont.map(L), s0 = Math.min(...sl.map(q => q[0])), d0 = Math.min(...sl.map(q => q[1]));
    const V = ([s, d]) => [s - s0, d - d0], XZ = pt => V(L(pt));
    ent.push({ type: 'poly', calque: 'CONTOUR', ferme: true, pts: sl.map(V) });
    Lm.logements.forEach(Lg => ent.push({ type: 'poly', calque: poche, ferme: true, pts: Lg.pts.map(XZ) }));
    ent.push({ type: 'ligne', calque: 'AXE', a: XZ([Lm.x0, Lm.ligne(Lm.x0)]), b: XZ([Lm.x1, Lm.ligne(Lm.x1)]) });
    for (let k = 1; k <= c.n; k++) {
      const x = c.xk(k); if (x < Lm.x0 - 1e-6 || x > Lm.x1 + 1e-6 || (Lm.ks && !Lm.ks.includes(k))) continue;
      const q = XZ([x, k * c.h]);
      ent.push({ type: 'ligne', calque: 'REPERE', a: [q[0], q[1] - 8], b: [q[0], q[1] + 8] });
      ent.push({ type: 'texte', calque: 'REPERE', p: [q[0], q[1] + c.T + 12], h: 14, t: String(k), align: 'c' });
    }
    Lm.tenons.forEach(T => {
      ent.push({ type: 'ligne', calque: 'ARASE', a: XZ([T.x, T.zB]), b: XZ([T.x, T.zT]) });
      T.chevilles.forEach(pt => ent.push({ type: 'cercle', calque: `PERCAGE_D${T.dc}`, c: XZ(pt), r: T.dc / 2 }));
    });
    const cx = cont.map(XZ), Xmax = Math.max(...cx.map(q => q[0])), Ymax = Math.max(...cx.map(q => q[1]));
    Cl(ent)([0, 0], [Xmax, 0], -40);
    Cl(ent)([Xmax, 0], [Xmax, Ymax], -40);
    ent.push({ type: 'texte', calque: 'TEXTE', p: [0, Ymax + 60], h: 22, t: `${Lm.nom} × ${Lm.qte || 2}` });
    return { entites: ent };
  });
  let y = 0;
  pieces.forEach(pc => { const b = DXF.boite(pc); pc.ou = [0, y - b.y1]; y -= (b.y1 - b.y0) + 120; });
  return {
    nom: qt ? 'Limons du quart tournant' : 'Limons', quantite: qt ? 1 : 2, matiere: p.ess || '', epaisseur: p.lt,
    calques: { CONTOUR: { couleur: 7, fond: '#c99a52' }, [poche]: { couleur: 1, fond: '#fff' } },
    note: qt ? `vus côté intérieur, pied à gauche ; six limons, un de chaque : deux côté jour (poteau J), quatre côté mur (M1, M2, M3) ; même planche de ${Math.round(larg)} ; poches ${p.emb} de profondeur`
      : `vus côté intérieur, pied à gauche ; les seconds en symétrique. Palier : trois limons par côté, tenonnés dans les poteaux A et B ; même planche de ${Math.round(c.largeur)} ; poches ${p.emb} de profondeur`,
    entites: DXF.assembler(pieces).entites,
  };
}
function pieceLimon(p, c) {
  const Lm = pieceLimon0(p, c);
  if (!c.crem) return Lm;
  const Cr = pieceCremaillere(p, c);
  if (c.crem.nCr === 2) return Cr;
  const bL = DXF.boite(Lm), bC = DXF.boite(Cr); Cr.ou = [0, bL.y0 - 250 - bC.y1];
  return Object.assign(DXF.assembler([Lm, Cr], 'Limon et crémaillère'), { quantite: 1, matiere: p.ess || '', epaisseur: p.lt,
    note: `limon ${c.crem.nMur ? 'côté vide' : 'contre le mur'} (${Lm.note}) ; dessous, la crémaillère ${c.crem.nMur ? 'contre le mur' : 'côté vide'}` });
}
function pieceLimon0(p, c) {
  if (c.bal) {
    const J = BAL.pieceDeveloppe(c.bal, c.balP, 'jour'), M = BAL.pieceDeveloppe(c.bal, c.balP, 'mur'), bJ = DXF.boite(J), bM = DXF.boite(M);
    M.ou = [0, bJ.y0 - 300 - bM.y1];
    return Object.assign(DXF.assembler([J, M], 'Limons balancés, développés'), { quantite: 1, matiere: p.ess || '', epaisseur: p.lt,
      note: 'développés : chaque limon déroulé sur sa face, nez numérotés ; morceaux entre les angles (poteau ou assemblage)' });
  }
  if (c.limons || c.limonsQt) return pieceLimonsPalier(p, c);
  if (c.qt) return { nom: c.qt.U ? 'Limons du U à palier' : 'Limons du quart tournant', entites: [{ type: 'texte', calque: 'TEXTE', p: [0, 0], h: 40, t: c.qt.U ? `Limons du U à palier : à venir (${c.qt.limons.length} limons, voir la vue de dessus).` : 'Limons du quart tournant : à venir (six limons, voir la vue de dessus).' }] };
  const tn = c.tenon, ent = [];
  let cont = c.poly.slice();
  const inserer = (xa, prof) => {
    const i = cont.findIndex((P, j) => { const Q = cont[(j + 1) % cont.length]; return Math.abs(P[0] - xa) < 1e-6 && Math.abs(Q[0] - xa) < 1e-6; });
    if (i < 0) return;
    const P = cont[i], Q = cont[(i + 1) % cont.length];
    const ins = (P[1] > Q[1] ? prof : prof.slice().reverse()).slice(1, -1);
    cont = cont.slice(0, i + 1).concat(ins, cont.slice(i + 1));
  };
  if (tn) inserer(0, tn.profil);
  if (c.tenonHaut) inserer(c.tenonHaut.x, c.tenonHaut.profil);
  const L = ([x, z]) => { const q = c.versLimon(x, z); return [q.s, q.d]; };
  const sl = cont.map(L);
  const s0 = Math.min(...sl.map(q => q[0])), d0 = c.m ? c.dMin : c.B;
  const V = ([s, d]) => [s - s0, d - d0];
  const XZ = pt => V(L(pt));
  ent.push({ type: 'poly', calque: 'CONTOUR', ferme: true, pts: sl.map(V) });
  const poche = `POCHE_${p.emb}`;
  c.logementsLimon.forEach(Lg => ent.push({ type: 'poly', calque: poche, ferme: true, pts: Lg.pts.map(XZ) }));
  if (c.sabot) ent.push({ type: 'poly', calque: 'SABOT', ferme: true, pts: c.sabot.pts.map(XZ) });
  const sA = Math.max(c.sMin, 0), sB = c.sMax;
  if (!c.m) ent.push({ type: 'ligne', calque: 'AXE', a: V([sA, 0]), b: V([sB, 0]) });
  else {
    const xs = c.poly.map(q => q[0]), x0 = Math.max(Math.min(...xs), 0), x1 = Math.max(...xs);
    ent.push({ type: 'poly', calque: 'AXE', ferme: false, pts: [x0, ...c.coudesPente, x1].map(x => XZ([x, c.pente(x)])) });
    for (let k = 1; k <= c.n; k++) {
      const q = L([c.xk(k), k * c.h]);
      ent.push({ type: 'ligne', calque: 'REPERE', a: V([q[0], q[1] - 8]), b: V([q[0], q[1] + 8]) });
      ent.push({ type: 'texte', calque: 'REPERE', p: V([q[0], q[1] + c.T + 12]), h: 14, t: String(k), align: 'c' });
    }
  }
  if (!c.m) for (let k = 1; k <= c.n; k++) {
    const s = k * c.E;
    if (s < c.sMin - 1e-6 && !tn) continue;
    ent.push({ type: 'ligne', calque: 'REPERE', a: V([s, -8]), b: V([s, 8]) });
    ent.push({ type: 'texte', calque: 'REPERE', p: V([s, c.T + 12]), h: 14, t: String(k), align: 'c' });
  }
  if (c.sMin <= 0) ent.push({ type: 'texte', calque: 'REPERE', p: V([0, 14]), h: 14, t: 'O', align: 'c' });
  [[tn, 0], [c.tenonHaut, c.tenonHaut && c.tenonHaut.x]].forEach(([T, xa]) => { if (T) ent.push({ type: 'ligne', calque: 'ARASE', a: XZ([xa, T.zB]), b: XZ([xa, T.zT]) }); });
  [tn, c.tenonHaut].forEach(T => { if (T) T.chevilles.forEach(pt => ent.push({ type: 'cercle', calque: `PERCAGE_D${T.dc}`, c: XZ(pt), r: T.dc / 2 })); });
  const Cl = (a, b, d) => ent.push(...DXF.cote(a, b, d, { h: 14, fl: 10, ext: 6, jeu: 3 }));
  const cx = cont.map(XZ), Xmax = Math.max(...cx.map(q => q[0])), Ymax = Math.max(...cx.map(q => q[1]));
  Cl([0, 0], [Xmax, 0], -40);
  Cl([Xmax, 0], [Xmax, c.largeur], -40);
  const n1 = V([c.E, 0]), n2 = V([2 * c.E, 0]);
  Cl([n1[0], n1[1]], [n1[0], c.largeur], 60);
  Cl(n1, n2, c.T + 45);
  const notes = [`ligne des nez à ${Math.round(c.T * 10) / 10} sous l'arête`, `entraxe des nez ${Math.round(c.E * 10) / 10}`,
    `poches ${p.emb} de profondeur`];
  if (c.sabot) notes.push(`sabot collé sous le pied (violet), ${Math.round(c.sabot.L)} au sol, arc R ${Math.round(c.sabot.R)}`);
  if (tn) notes.push(`tenons de pied et de tête ép. ${Math.round(tn.ep2 * 10) / 10} centrés, chevilles D${tn.dc} à tire`);
  return {
    nom: 'Limon', quantite: 2, matiere: p.ess || '', epaisseur: p.lt,
    calques: { CONTOUR: { couleur: 7, fond: '#c99a52' }, [poche]: { couleur: 1, fond: '#fff' }, SABOT: { couleur: 200, fond: '#9b7fc4' } },
    note: `vu côté intérieur, pied à gauche ; le second en symétrique. ${notes.join(' ; ')}`,
    entites: ent,
  };
}
function pieceElevation(p, c) {
  if (c.bal) return BAL.pieceDeveloppe(c.bal, c.balP, 'jour');
  if (c.qt) return pieceDeveloppeQuart(p, c);
  const ent = [], P = (calque, pts) => ent.push({ type: 'poly', calque, ferme: true, pts });
  const Lg = (calque, a, b) => ent.push({ type: 'ligne', calque, a, b });
  const ra = rampe(p, c);
  const xg = Math.min(-c.av, ra ? ra.xDep - p.ps / 2 : 0) - 600, xd = c.xBord + 600;
  Lg('SOL', [xg, 0], [xd, 0]);
  P('PLANCHER', [[c.xBord, c.H], [xd, c.H], [xd, c.sousFace], [c.xBord, c.sousFace]]);
  if (!c.ouvert) P('PLANCHER', [[xg, c.H], [c.xTrem, c.H], [c.xTrem, c.sousFace], [xg, c.sousFace]]);
  if (c.limons) c.limons.forEach(Lm => P('LIMON', Lm.poly));
  else if (c.crem && c.crem.nVide) P('LIMON', c.crem.polyV || c.crem.poly);
  else P('LIMON', c.poly);
  if (c.sabot) P('SABOT', c.sabot.pts);
  c.logements.forEach(L => {
    P('MARCHE', profilMarche(p, c, L));
    ent.push({ type: 'texte', calque: 'TEXTE', p: [(L.pts[0][0] + L.pts[1][0]) / 2, L.pts[0][1] + 25], h: 40, t: String(L.k), align: 'c' });
  });
  if (c.contremarches.length) c.contremarches.forEach(C => P('CONTREMARCHE', C.pts));
  else if (p.ct > 0) for (let k = 1; k <= c.n; k++) P('CONTREMARCHE', [[c.xk(k) - p.ct, (k - 1) * c.h], [c.xk(k), (k - 1) * c.h], [c.xk(k), k * c.h - p.et], [c.xk(k) - p.ct, k * c.h - p.et]]);
  if (p.lux && c.av > 0) {
    const ep = p.ct > 0 ? p.ct : p.et, x0 = -c.av + 20;
    P('MARCHE', nezArrondi([[-c.av, c.h], [0, c.h], [0, c.h - p.et], [-c.av, c.h - p.et]], p.rn));
    P('CONTREMARCHE', [[x0, 0], [x0 + ep, 0], [x0 + ep, c.h - p.et], [x0, c.h - p.et]]);
  }
  if (ra) {
    const poteau = (x, z0, z1, pointeBas) => {
      const a = x - p.ps / 2, b = x + p.ps / 2, t = ra.pt;
      const q = [[a, z1 - t], [x, z1], [b, z1 - t]];
      if (pointeBas) q.push([b, z0 + t], [x, z0], [a, z0 + t]); else q.push([b, z0], [a, z0]);
      P('POTEAU', q);
      if (t > 0) Lg('POTEAU', [a, z1 - t], [b, z1 - t]);
      if (t > 0 && pointeBas) Lg('POTEAU', [a, z0 + t], [b, z0 + t]);
    };
    poteau(ra.xDep, ra.bas.z0, ra.bas.z1, false);
    poteau(ra.xArr, ra.haut.z0, ra.haut.z1, ra.pt > 0);
    if (ra.palier) ra.palier.forEach(q => poteau(q.x, q.z0, q.z1, q.suspendu && ra.pt > 0));
    ra.entailles.forEach(e => P('CACHE_ENTAILLE', e.pts));
    const xa = ra.xDep + p.ps / 2, xb = ra.xArr - p.ps / 2, zN = x => c.pente(x), zL = ra.zPied;
    if (ra.travees) ra.travees.forEach(tv => {
      const a = tv.x0 + p.ps / 2, b = tv.x1 - p.ps / 2;
      for (let i = 0; i < tv.nb; i++) { const x = a + tv.jour + i * (p.bw + tv.jour);
        P('BALUSTRE', [[x, tv.zPied(x)], [x + p.bw, tv.zPied(x + p.bw)], [x + p.bw, tv.zMCb(x + p.bw)], [x, tv.zMCb(x)]]); }
      if (ra.lisse) P('RAMPE', [[a, tv.zLis1(a)], [b, tv.zLis1(b)], [b, tv.zLis0(b)], [a, tv.zLis0(a)]]);
      P('RAMPE', [[a, tv.zMC(a)], [b, tv.zMC(b)], [b, tv.zMCb(b)], [a, tv.zMCb(a)]]);
    });
    else {
    const bande = (coudes, fh, fb) => { const xs = [xa, ...coudes, xb]; return [...xs.map(x => [x, fh(x)]), ...xs.slice().reverse().map(x => [x, fb(x)])]; };
    if (ra.surMarches) ra.surMarches.forEach(b => P('BALUSTRE', [[b.x, b.z0], [b.x + p.bw, b.z0], [b.x + p.bw, zN(b.x + p.bw) + p.hr - p.mch], [b.x, zN(b.x) + p.hr - p.mch]]));
    else for (let i = 0; i < ra.nb; i++) {
      const x = xa + ra.jour + i * (p.bw + ra.jour);
      P('BALUSTRE', [[x, zL(x)], [x + p.bw, zL(x + p.bw)], [x + p.bw, zN(x + p.bw) + p.hr - p.mch], [x, zN(x) + p.hr - p.mch]]);
    }
    if (ra.lisse) P('RAMPE', bande(ra.coudesLisse, ra.zLis1, ra.zLis0));
    P('RAMPE', bande(ra.coudesMC, x => zN(x) + p.hr, x => zN(x) + p.hr - p.mch));
    }
  }
  if (!ra && c.palierPot) c.palierPot.mur.forEach(q => {
    const a = q.x - p.ps / 2, b = q.x + p.ps / 2, t = q.pt, pts = [[a, q.z1 - t], [q.x, q.z1], [b, q.z1 - t]];
    if (q.suspendu && t > 0) pts.push([b, q.z0 + t], [q.x, q.z0], [a, q.z0 + t]); else pts.push([b, q.z0], [a, q.z0]);
    P('POTEAU', pts); if (t > 0) Lg('POTEAU', [a, q.z1 - t], [b, q.z1 - t]);
  });
  const xP0 = ra ? 0 : -c.g;
  if (!c.m) Lg('AXE', [xP0, c.pente(xP0)], [c.xNez, c.H]);
  else ent.push({ type: 'poly', calque: 'AXE', ferme: false, pts: [xP0, ...c.coudesPente, c.xNez].map(x => [x, c.pente(x)]) });
  const C = (a, b, d, o) => ent.push(...DXF.cote(a, b, d, o));
  const x0 = p.lux ? -c.av : 0;
  C([xd, 0], [xd, c.H], -150);
  C([xg, 0], [xg, c.h], 150);
  C([x0, 0], [c.xNez, 0], -150);
  C([0, 0], [c.g, 0], -300);
  C([c.xNez, 0], [c.xBord, 0], -300);
  if (!c.ouvert) {
    C([c.xTrem, c.H], [c.xBord, c.H], 150);
    C([c.xTrem, c.pente(c.xTrem)], [c.xTrem, c.sousFace], -120);
  }
  if (ra && p.nr === 1) ent.push({ type: 'texte', calque: 'TEXTE', p: [0, c.H + 120], h: 50, t: p.rcg ? 'Rampe à gauche en montant : vue au fond, derrière le limon de devant' : 'Rampe à droite en montant : vue devant' });
  if (ra) { const x3 = c.xk(Math.min(3, c.n)); C([x3, c.pente(x3)], [x3, c.pente(x3) + p.hr], 0); }
  if (c.m) C([c.xk(c.m), c.m * c.h], [c.xk(c.m) + c.Lp, c.m * c.h], -(c.h + 120), { t: `palier ${Math.round(c.Lp)}` });
  const deg = c.al * 180 / Math.PI, pc = 100 * c.ta, u = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  const O = [xP0, c.pente(xP0)], rA = 450;
  Lg('COTE', O, [O[0] + rA + 80, O[1]]);
  ent.push({ type: 'arc', calque: 'COTE', c: O, r: rA, a0: 0, a1: deg });
  const am = c.al / 2;
  ent.push({ type: 'texte', calque: 'COTE', p: [O[0] + (rA + 30) * Math.cos(am), O[1] + (rA + 30) * Math.sin(am) - 20], h: 40, t: `${u(deg)}°` });
  const xm = (xP0 + (c.m ? c.xk(c.m) : c.xNez)) / 2;
  ent.push({ type: 'texte', calque: 'COTE', p: [xm + 60 * Math.sin(c.al), c.pente(xm) - 60 * Math.cos(c.al) - 40], h: 45, angle: deg, align: 'c', t: `pente ${u(pc)} % · ${u(deg)}°` });
  return {
    nom: 'Escalier droit, vue de côté', note: `${c.n} hauteurs de ${Math.round(c.h * 10) / 10}, giron ${Math.round(c.g * 10) / 10}, pente ${Math.round(c.ta * 1000) / 10} % (${Math.round(c.al * 1800 / Math.PI) / 10}°), cotes en mm`,
    calques: { SOL: { couleur: 8 }, PLANCHER: { couleur: 8, fond: '#e6dccb' }, LIMON: { couleur: 30, fond: '#c99a52' }, SABOT: { couleur: 200, fond: '#9b7fc4' }, MARCHE: { couleur: 7, fond: '#d9a864' },
      CONTREMARCHE: { couleur: 9, fond: '#f4f0e6' }, POTEAU: { couleur: 32, fond: '#b8843c' }, RAMPE: { couleur: 34, fond: '#a8742c' }, BALUSTRE: { couleur: 42, fond: '#e3c08a' } },
    entites: ent,
  };
}
function pieceDessusQuart(p, c) {
  const q = c.qt, ent = [], Yf = q.Y, ps = p.ps, lt = p.lt, e = p.emm, xm = q.xm, y2 = q.y2, yF = y2 - q.rF, xF = xm + q.rF;
  const tr = ([x, y]) => [x, Yf(y)];
  const P = (calque, pts) => ent.push({ type: 'poly', calque, ferme: true, pts: pts.map(tr) });
  const R = (calque, x0, y0, x1, y1) => P(calque, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const Lg = (calque, a, b) => ent.push({ type: 'ligne', calque, a: tr(a), b: tr(b) });
  const T = (pt, t, h = 45, calque = 'TEXTE', align = 'g') => ent.push({ type: 'texte', calque, p: tr(pt), h, t, align });
  const C = (a, b, d, o) => ent.push(...DXF.cote(tr(a), tr(b), d * q.sy, o));
  Lg('MUR', [-300, -60], [q.xMur + 60, -60]); Lg('MUR', [q.xMur + 60, -60], [q.xMur + 60, q.yFin + 200]);
  q.limons.forEach(L => R('LIMON', ...L.r));
  q.marches.forEach(M => {
    R('MARCHE', ...M.rect);
    if (M.nez === 'y') T([xF + 30, M.rect[1] + 40], String(M.k), 45); else T([M.rect[0] + 30, yF + 30], String(M.k), 45);
    if (M.arriere == null) return;
    if (M.palier || M.nez === 'y') Lg('CACHE_MARCHE', [xm - p.emb, M.arriere], [xm + e + p.emb, M.arriere]);
    else Lg('CACHE_MARCHE', [M.arriere, lt - p.emb], [M.arriere, lt + e + p.emb]);
  });
  const pot = ([x, y]) => { R('POTEAU', x - ps / 2, y - ps / 2, x + ps / 2, y + ps / 2); if (p.pdm) { Lg('POTEAU', [x - ps / 2, y - ps / 2], [x + ps / 2, y + ps / 2]); Lg('POTEAU', [x - ps / 2, y + ps / 2], [x + ps / 2, y - ps / 2]); } };
  pot(q.J); Object.values(q.M).forEach(pot);
  const ra = c.limonsQt ? rampe(p, c) : null;
  if (ra) {
    const yJ = y2 + lt / 2, xJ = q.J[0], yArr = ra.xArr + y2 - c.xk(c.m + 1);
    pot([ra.xDep, yJ]); pot([xJ, yArr]);
    R('RAMPE', ra.xDep + ps / 2, yJ - p.mcl / 2, xJ - ps / 2, yJ + p.mcl / 2);
    R('RAMPE', xJ - p.mcl / 2, q.J[1] + ps / 2, xJ + p.mcl / 2, yArr - ps / 2);
  }
  Lg('AXE', [0, yF], [xm, yF]);
  ent.push({ type: 'arc', calque: 'AXE', c: tr(q.C), r: q.rF, a0: q.sy > 0 ? 270 : 0, a1: q.sy > 0 ? 0 : 90 });
  Lg('AXE', [xF, y2], [xF, q.yFin - 40]);
  ent.push({ type: 'cercle', calque: 'FOULEE', c: tr([40, yF]), r: 15 });
  ent.push({ type: 'poly', calque: 'FOULEE', ferme: false, pts: [[xF - 30, q.yFin - 100], [xF, q.yFin - 40], [xF + 30, q.yFin - 100]].map(tr) });
  T([70, yF - 60], 'montée', 40, 'FOULEE');
  T([xm + e * 0.18, y2 - e * 0.18], `foulée ${Math.round(q.LpFoulee)} (quart de cercle)`, 32, 'FOULEE');
  C([0, 0], [q.xMur, 0], -300);
  C([q.xMur, 0], [q.xMur, q.yFin], -300);
  C([0, lt], [0, lt + e], 200);
  C([0, q.W], [c.g, q.W], 150);
  return {
    nom: `Quart tournant ${q.sy > 0 ? 'à gauche' : 'à droite'}, vue de dessus`, note: `palier carré ${e} × ${e} ; ligne de foulée en quart de cercle de rayon ${Math.round(q.rF)} centré au poteau J ; poteaux côté mur décentrés`,
    calques: { MUR: { couleur: 8 }, LIMON: { couleur: 30, fond: '#c99a52' }, MARCHE: { couleur: 7, fond: '#f3e2c0' }, POTEAU: { couleur: 32, fond: '#b8843c' }, FOULEE: { couleur: 5 }, RAMPE: { couleur: 34, fond: '#a8742c' } },
    entites: ent,
  };
}
function pieceDessusU(p, c) {
  const q = c.qt, ent = [], ps = p.ps, lt = p.lt, e = p.emm, xm = q.xm, yF1 = q.y2 - q.rF, yF2 = q.y3 + q.rF;
  const tr = ([x, y]) => [x, q.Y(y)];
  const P = (calque, pts, ferme = true) => ent.push({ type: 'poly', calque, ferme, pts: pts.map(tr) });
  const R = (calque, x0, y0, x1, y1) => P(calque, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const Lg = (calque, a, b) => ent.push({ type: 'ligne', calque, a: tr(a), b: tr(b) });
  const T = (pt, t, h = 45, calque = 'TEXTE', align = 'g') => ent.push({ type: 'texte', calque, p: tr(pt), h, t, align });
  const C = (a, b, d, o) => ent.push(...DXF.cote(tr(a), tr(b), d * q.sy, o));
  Lg('MUR', [q.x0 - 300, -60], [q.xMur + 60, -60]); Lg('MUR', [q.xMur + 60, -60], [q.xMur + 60, q.W + 60]); Lg('MUR', [q.xMur + 60, q.W + 60], [q.x0 - 300, q.W + 60]);
  q.limons.forEach(L => R('LIMON', ...L.r));
  q.marches.forEach(M => {
    R('MARCHE', ...M.rect);
    if (M.palier) T([xm + 40, (q.y2 + q.y3) / 2], `${M.k} (palier)`, 45);
    else if (M.nez === '-x') T([M.rect[2] - 70, yF2 + 30], String(M.k), 45); else T([M.rect[0] + 30, yF1 + 30], String(M.k), 45);
    if (M.arriere == null) return;
    if (M.palier || M.nez === '-x') Lg('CACHE_MARCHE', [M.arriere, q.y3 - p.emb], [M.arriere, q.y4 + p.emb]);
    else Lg('CACHE_MARCHE', [M.arriere, lt - p.emb], [M.arriere, lt + e + p.emb]);
  });
  const pot = ([x, y]) => { R('POTEAU', x - ps / 2, y - ps / 2, x + ps / 2, y + ps / 2); if (p.pdm) { Lg('POTEAU', [x - ps / 2, y - ps / 2], [x + ps / 2, y + ps / 2]); Lg('POTEAU', [x - ps / 2, y + ps / 2], [x + ps / 2, y - ps / 2]); } };
  q.J.forEach(([x, y, hy]) => { R('POTEAU', x - ps / 2, y - hy, x + ps / 2, y + hy); if (p.pdm) { Lg('POTEAU', [x - ps / 2, y - hy], [x + ps / 2, y + hy]); Lg('POTEAU', [x - ps / 2, y + hy], [x + ps / 2, y - hy]); } });
  Object.values(q.M).forEach(pot);
  P('AXE', q.foulee, false);
  ent.push({ type: 'cercle', calque: 'FOULEE', c: tr([40, yF1]), r: 15 });
  ent.push({ type: 'poly', calque: 'FOULEE', ferme: false, pts: [[q.xFin + 160, yF2 - 30], [q.xFin + 100, yF2], [q.xFin + 160, yF2 + 30]].map(tr) });
  T([70, yF1 - 60], 'montée', 40, 'FOULEE');
  T([xm + e * 0.55, (q.y2 + q.y3) / 2 - 20], `foulée ${Math.round(q.LpFoulee)}`, 32, 'FOULEE');
  C([q.x0, 0], [q.xMur, 0], -300);
  C([q.xMur, 0], [q.xMur, q.W], -300);
  C([0, lt], [0, lt + e], 200);
  C([xm, q.W], [q.xMur - lt, q.W], 150);
  return {
    nom: `Escalier en U à palier ${q.sy > 0 ? 'à gauche' : 'à droite'}, vue de dessus`,
    note: `${c.ju > 0 ? (q.poteauLarge ? `jour de ${Math.round(c.ju)}, un poteau large de ${ps} × ${q.poteauLarge}` : `jour de ${Math.round(c.ju)}, deux poteaux`) : 'rampe sur rampe, un poteau'} ; palier ${Math.round(e)} × ${Math.round(q.W - 2 * lt)} entre limons ; foulée : deux quarts de cercle de rayon ${Math.round(q.rF)} et ${Math.round(q.Jd)} de droite`,
    calques: { MUR: { couleur: 8 }, LIMON: { couleur: 30, fond: '#c99a52' }, MARCHE: { couleur: 7, fond: '#f3e2c0' }, POTEAU: { couleur: 32, fond: '#b8843c' }, FOULEE: { couleur: 5 } },
    entites: ent,
  };
}
function pieceDeveloppeQuart(p, c) {
  const ent = [], P = (calque, pts) => ent.push({ type: 'poly', calque, ferme: true, pts });
  const C = (a, b, d, o) => ent.push(...DXF.cote(a, b, d, o));
  ent.push({ type: 'ligne', calque: 'SOL', a: [-400, 0], b: [c.xNez + 500, 0] });
  c.logements.forEach(L => { P('MARCHE', profilMarche(p, c, L)); ent.push({ type: 'texte', calque: 'TEXTE', p: [(L.pts[0][0] + L.pts[1][0]) / 2, L.pts[0][1] + 25], h: 40, t: String(L.k), align: 'c' }); });
  ent.push({ type: 'poly', calque: 'AXE', ferme: false, pts: [-c.g, ...c.coudesPente, c.xNez].map(x => [x, x < 0 ? x * c.ta + c.h : c.pente(x)]) });
  C([c.xNez + 300, 0], [c.xNez + 300, c.H], -150);
  C([-300, 0], [-300, c.h], 150);
  C([0, 0], [c.g, 0], -150);
  C([c.xk(c.m), c.m * c.h], [c.xk(c.m) + c.Lp, c.m * c.h], -(c.h + 120), { t: `palier, sur la foulée ${Math.round(c.Lp)}` });
  C([0, 0], [c.xNez, 0], -300);
  ent.push({ type: 'texte', calque: 'TEXTE', p: [0, c.H + 250], h: 60, t: `Développé de la ligne de foulée : ${c.qt.U ? 'le demi-tour' : 'le quart de cercle'} du palier est déroulé` });
  const ra = !c.qt.U && c.limonsQt ? rampe(p, c) : null;
  if (ra) {
    const J = ra.J, U = x => J.x1 + (x - J.x2);
    const dz = -(Math.max(J.z1, ra.haut.z1) + 900), M = ([x, z]) => [x, z + dz], V2 = ([x, z]) => [J.x1 + (x - J.x2), z + dz];
    const Q = (calque, pts, f = M) => ent.push({ type: 'poly', calque, ferme: true, pts: pts.map(f) });
    ent.push({ type: 'ligne', calque: 'SOL', a: [-400, dz], b: [U(ra.xArr) + 500, dz] });
    Q('LIMON', c.limonsQt[0].poly); Q('LIMON', c.limonsQt[1].poly, V2);
    c.logements.forEach(L => { if (L.k === c.m) return; const pr = profilMarche(p, c, L);
      Q('MARCHE', L.k > c.m ? clip(pr, -1, 0, -(J.x2 - p.ps / 2)) : clip(pr, 1, 0, J.x1 + p.ps / 2), L.k > c.m ? V2 : M); });
    const potU = (u, z0, z1, pied) => { const a = u - p.ps / 2, b = u + p.ps / 2, t = ra.pt, pts = [[a, z1 - t], [u, z1], [b, z1 - t]];
      if (pied && t > 0) pts.push([b, z0 + t], [u, z0], [a, z0 + t]); else pts.push([b, z0], [a, z0]); ent.push({ type: 'poly', calque: 'POTEAU', ferme: true, pts: pts.map(([x, z]) => [x, z + dz]) }); };
    potU(ra.xDep, ra.bas.z0, ra.bas.z1, false); potU(J.x1, J.z0, J.z1, J.suspendu); potU(U(ra.xArr), ra.haut.z0, ra.haut.z1, true);
    ra.travees.forEach((tv, i) => {
      const f = i ? V2 : M, a = tv.x0 + p.ps / 2, b = tv.x1 - p.ps / 2;
      for (let k = 0; k < tv.nb; k++) { const x = a + tv.jour + k * (p.bw + tv.jour);
        Q('BALUSTRE', [[x, tv.zPied(x)], [x + p.bw, tv.zPied(x + p.bw)], [x + p.bw, tv.zMCb(x + p.bw)], [x, tv.zMCb(x)]], f); }
      if (ra.lisse) Q('RAMPE', [[a, tv.zLis1(a)], [b, tv.zLis1(b)], [b, tv.zLis0(b)], [a, tv.zLis0(a)]], f);
      Q('RAMPE', [[a, tv.zMC(a)], [b, tv.zMC(b)], [b, tv.zMCb(b)], [a, tv.zMCb(a)]], f);
    });
    C([J.x1 - p.ps / 2 - 60, J.zMC1 + dz], [J.x1 - p.ps / 2 - 60, J.zMC2 + dz], 120, { t: `${Math.round(J.ecart)} entre les mains courantes` });
    ent.push({ type: 'texte', calque: 'TEXTE', p: [0, Math.max(J.z1, ra.haut.z1) + dz + 200], h: 60, t: 'Côté jour, vu de l\'intérieur, déplié au poteau J : la rampe en deux travées' });
    ent.push({ type: 'texte', calque: 'TEXTE', p: [J.x1, J.z1 + dz + 60], h: 45, t: 'J', align: 'c' });
    if (J.entailles.length) {
      const k5 = 8, q = c.qt, ox = U(ra.xArr) + 900, oz = dz + 400, Jx0 = q.J[0] - p.ps / 2, Jy0 = q.J[1] - p.ps / 2;
      const v = x => (Math.round(x * 10) / 10).toString().replace('.', ',');
      J.entailles.forEach((E, i) => {
        const o = ox + i * (p.ps * k5 + 160), D = (x, y) => [o + (x - Jx0) * k5, oz + (q.Y(y) - q.Y(Jy0) + (q.sy > 0 ? 0 : p.ps)) * k5];
        const Rd = (calque, x0, y0, x1, y1) => ent.push({ type: 'poly', calque, ferme: true, pts: [D(x0, y0), D(x1, y0), D(x1, y1), D(x0, y1)] });
        Rd('POTEAU', Jx0, Jy0, Jx0 + p.ps, Jy0 + p.ps); Rd('ENTAILLE', ...E.plan);
        ent.push({ type: 'texte', calque: 'TEXTE', p: [o, oz - 70], h: 34, t: `${E.palier ? 'palier' : 'marche ' + E.k} : ${v(E.dx)} × ${v(E.dy)}` });
        ent.push({ type: 'texte', calque: 'TEXTE', p: [o, oz - 120], h: 30, t: `de ${Math.round(E.z0)} à ${Math.round(E.z1)} du sol` });
      });
      ent.push({ type: 'texte', calque: 'TEXTE', p: [ox, oz + p.ps * k5 + 80], h: 45, t: 'Poteau J vu de dessus (× 8), coupé à chaque entaille' });
    }
  }
  return {
    nom: `${c.qt.U ? 'Escalier en U' : 'Quart tournant'}, développé de la ligne de foulée`, note: `${c.n} hauteurs de ${Math.round(c.h * 10) / 10}, giron ${Math.round(c.g * 10) / 10} sur la foulée ; ${c.qt.U ? 'vues de chaque volée et limons à venir' : 'limons dessinés à part ; vues de chaque volée à venir'}`,
    calques: { SOL: { couleur: 8 }, MARCHE: { couleur: 7, fond: '#d9a864' }, LIMON: { couleur: 30, fond: '#c99a52' }, POTEAU: { couleur: 32, fond: '#b8843c' }, RAMPE: { couleur: 34, fond: '#a8742c' }, BALUSTRE: { couleur: 42, fond: '#e3c08a' }, ENTAILLE: { couleur: 1, fond: '#fff' } }, entites: ent,
  };
}
function pieceDessus(p, c) {
  if (c.bal) return BAL.piecePlan(c.bal, c.balP);
  if (c.qt) return c.qt.U ? pieceDessusU(p, c) : pieceDessusQuart(p, c);
  const ent = [], P = (calque, pts) => ent.push({ type: 'poly', calque, ferme: true, pts });
  const R = (calque, x0, y0, x1, y1) => P(calque, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const Lg = (calque, a, b) => ent.push({ type: 'ligne', calque, a, b });
  const T = (pt, t, h = 50, calque = 'TEXTE', align = 'c') => ent.push({ type: 'texte', calque, p: pt, h, t, align });
  const ra = rampe(p, c), lt = p.lt, Wt = 2 * lt + p.emm, yF = lt + p.emm / 2;
  const xs = (c.limons ? c.limons.flatMap(Lm => Lm.poly) : c.poly).map(q => q[0]), xL0 = Math.min(...xs), xL1 = Math.max(...xs);
  if (c.limons) c.limons.forEach(Lm => { const q = Lm.poly.map(v => v[0]), a = Math.min(...q), b = Math.max(...q); R('LIMON', a, 0, b, lt); R('LIMON', a, lt + p.emm, b, Wt); });
  else { R('LIMON', xL0, 0, xL1, lt);
  R('LIMON', xL0, lt + p.emm, xL1, Wt); }
  for (let k = 1; k <= c.n; k++) {
    const x0 = c.xk(k), x1 = k < c.n ? c.xk(k + 1) : c.xNez + LPQ(p);
    if (k === 1 && p.lux && c.av > 0) R('MARCHE', -c.av, -p.dl, x1, Wt + p.dl);
    else R('MARCHE', x0, lt, x1, lt + p.emm);
    T([x0 + 30, yF + 30], String(k), 45, 'TEXTE', 'g');
    if (k < c.n) { const xr = x0 + c.marches[k - 1].giron + c.rec; Lg('CACHE_MARCHE', [xr, lt - p.emb], [xr, lt + p.emm + p.emb]); }
  }
  if (ra) {
    const cotes = p.nr === 2 ? [lt / 2, lt + p.emm + lt / 2] : [p.rcg ? lt + p.emm + lt / 2 : lt / 2];
    cotes.forEach(yc => {
      [ra.xDep, ra.xArr, ...(ra.palier ? ra.palier.map(q => q.x) : [])].forEach(x => {
        const a = x - p.ps / 2, b = x + p.ps / 2, y0 = yc - p.ps / 2, y1 = yc + p.ps / 2;
        R('POTEAU', a, y0, b, y1);
        if (ra.pt > 0) { Lg('POTEAU', [a, y0], [b, y1]); Lg('POTEAU', [a, y1], [b, y0]); }
      });
      if (ra.travees) ra.travees.forEach(tv => R('RAMPE', tv.x0 + p.ps / 2, yc - p.mcl / 2, tv.x1 - p.ps / 2, yc + p.mcl / 2));
      else R('RAMPE', ra.xDep + p.ps / 2, yc - p.mcl / 2, ra.xArr - p.ps / 2, yc + p.mcl / 2);
    });
  }
  if (c.palierPot) c.palierPot.cotesMur.forEach(cote => c.palierPot.mur.forEach(q => {
    const a = q.x - p.ps / 2, b = q.x + p.ps / 2, y0 = cote === 'arrière' ? Wt - p.ps : 0, y1 = cote === 'arrière' ? Wt : p.ps;
    R('POTEAU', a, y0, b, y1); if (q.pt > 0) { Lg('POTEAU', [a, y0], [b, y1]); Lg('POTEAU', [a, y1], [b, y0]); }
  }));
  Lg('PLANCHER', [c.xBord, -300], [c.xBord, Wt + 300]);
  T([c.xBord + 20, Wt + 230], 'bord du plancher', 40, 'TEXTE', 'g');
  if (!c.ouvert) { Lg('CACHE_TREMIE', [c.xTrem, -300], [c.xTrem, Wt + 300]); T([c.xTrem + 20, Wt + 230], 'trémie', 40, 'TEXTE', 'g'); }
  const xa = (p.lux ? -c.av : 0) + 40, xb = c.xNez + 80;
  Lg('AXE', [xa, yF], [xb, yF]);
  ent.push({ type: 'cercle', calque: 'FOULEE', c: [xa, yF], r: 15 });
  ent.push({ type: 'poly', calque: 'FOULEE', ferme: false, pts: [[xb - 60, yF + 30], [xb, yF], [xb - 60, yF - 30]] });
  T([xa + 30, yF - 60], 'montée', 40, 'FOULEE', 'g');
  const C = (a, b, d, o) => ent.push(...DXF.cote(a, b, d, o));
  const xR = Math.max(xL1, c.xNez + LPQ(p)), x0 = p.lux ? -c.av : 0;
  C([xR, lt], [xR, lt + p.emm], -250);
  C([xR, 0], [xR, Wt], -450);
  C([x0, 0], [c.xNez, 0], -(ra ? 250 : 150));
  C([0, 0], [c.g, 0], -(ra ? 450 : 350));
  if (!c.ouvert) C([c.xTrem, Wt], [c.xBord, Wt], 400);
  return {
    nom: 'Escalier droit, vue de dessus', note: `emmarchement ${p.emm} entre limons, largeur hors tout ${Wt}`,
    calques: { LIMON: { couleur: 30, fond: '#c99a52' }, MARCHE: { couleur: 7, fond: '#f3e2c0' }, POTEAU: { couleur: 32, fond: '#b8843c' }, RAMPE: { couleur: 34, fond: '#a8742c' },
      PLANCHER: { couleur: 8 }, FOULEE: { couleur: 5 } },
    entites: ent,
  };
}
function limonsVides(c) {
  const vides = (c.limonsQt || c.limons || []).filter(Lm => Lm.poly.length < 3 || !(Lm.longueur > 0));
  return [...new Set(vides.map(Lm => { const v = Lm.nom.match(/volée (\d)/i); return v ? `volée ${v[1]}` : Lm.nom.toLowerCase(); }))]
    .map(q => `${q} : pas la place d'un limon entre ses poteaux`);
}
const BORNES_LEGER = {
  emm: [700, 1200, 'Largeur des marches', 'tout'], Hbrut: [1000, 4000, 'Hauteur à monter', 'tout'],
  Rtot: [1000, 8000, 'Reculement (A)', 'tout'], dg: [0, 3500, 'Dégagement au pied', 'tout'],
  e: [100, 500, 'Plancher haut, épaisseur', 'tout'], R2: [800, 6000, '2e direction (B)', 'quart', 'vide'],
  cage: [1600, 4000, 'Largeur de la cage', 'U', 'vide'], ju: [0, 600, 'Jour entre les volées', 'U'],
};
function bornesLeger(p) {
  const U = [4, 5, 8, 9].includes(p.pal), quart = U || [2, 3, 6, 7].includes(p.pal), hors = [];
  for (const [id, [mi, ma, nom, formes, vide]] of Object.entries(BORNES_LEGER)) {
    if ((formes === 'quart' && !quart) || (formes === 'U' && !U)) continue;
    const v = p[id];
    if (!isFinite(v) || (id === 'Hbrut' && !(v > 0))) continue;
    if (vide && v === 0) continue;
    if (v < mi || v > ma) hors.push({ id, t: `${nom} : ${Math.round(v).toLocaleString('fr-FR')} mm, hors des valeurs courantes (${mi.toLocaleString('fr-FR')} à ${ma.toLocaleString('fr-FR')}${vide ? ', ou vide' : ''})` });
  }
  return hors;
}
function controles(p, c) {
  const f = x => Math.round(x).toLocaleString('fr-FR'), f1 = x => (Math.round(x * 10) / 10).toLocaleString('fr-FR');
  const o = [], L = (ok, t) => o.push({ ok: !!ok, t }), I = t => o.push({ ok: null, t });
  const placeU = (xA, xB) => {
    L(xA <= c.R + 0.5, `A, du devant de la 1re marche au mur du fond : ${f(xA)} mm occupés, ${f(c.R)} disponibles`);
    if (p.R2 > 0) L(xB <= p.R2 + 0.5, `B, du mur du fond au bord de la trémie : ${f(xB)} mm occupés, ${f(p.R2)} disponibles`); else I(`B, du mur du fond au bord de la trémie : ${f(xB)} mm`);
  };
  const R = t => { o.push({ ok: false, t, refus: true }); return o; };
  if (!(p.Hbrut > 0)) return R(isNaN(p.Hbrut) ? 'hauteur à monter : à saisir (relevé sur place)' : 'hauteur à monter à 0 ou négative : à saisir (relevé sur place)');
  if (!(c.g > 0) || !(c.h > 0) || !isFinite(c.g)) return R('valeurs impossibles : le giron ou la hauteur sortent nuls ou négatifs ; revoir le reculement ou la hauteur');
  L(c.pas >= c.r.mmin && c.pas <= c.r.mmax, `module 2h + g = ${f(c.pas)} mm (${c.r.mmin} à ${c.r.mmax})`);
  L(c.h <= c.r.hmax, `hauteur de marche ${f1(c.h)} mm (${c.r.hmax} au plus)` + (c.h >= 210 ? ' ; à 210 et plus, inconfortable en descente' : ''));
  L(c.g >= c.r.gmin, `giron ${f1(c.g)} mm (${c.r.gmin} au moins)`);
  L(p.emm >= 700, `emmarchement ${f(p.emm)} mm (700 au moins)`);
  L(p.dg >= 600, `dégagement au pied ${f(p.dg)} mm (60 à 80 cm ; à revoir sous 600)`);
  if (c.m) { const v1 = c.m - 1, v2 = c.n - c.m; L(v1 <= 25 && v2 <= 25, `volées de ${v1} et ${v2} marches, plaquette comprise (25 au plus par volée)`); }
  else L(c.n <= 25, `${c.n} marches d'une traite, plaquette comprise (25 au plus sans palier)`);
  if (c.bal) {
    const b = c.bal;
    if (c.balP.forme !== 'U') {
      const xA = b.xO + b.e + p.lt + c.av, yB = b.nez[c.n].F[1] + p.lt + p.nez;
      L(xA <= c.R + 0.5, `A, 1re direction : ${f(xA)} mm occupés, ${f(c.R)} disponibles`);
      if (p.R2 > 0) L(yB <= p.R2 + 0.5, `B, 2e direction : ${f(yB)} mm occupés au bord de la trémie, ${f(p.R2)} disponibles`); else I(`B, 2e direction : ${f(yB)} mm au bord de la trémie`);
    } else placeU(b.xW + p.lt + c.av, b.xW + p.lt - b.nez[c.n].F[0] + p.nez);
    BAL.alertesSansCollet(b).forEach(a => L(false, a));
    L(b.mini.collet >= c.balP.cmin, `plus petit collet ${f(b.mini.collet)} mm (marche ${b.mini.k}), ${f(c.balP.cmin)} au moins`);
    const rsr = BAL.ecartRampeSurRampe(b, c.balP);
    if (rsr != null && rsr < 0) L(false, `rampe sur rampe : les limons du jour se chevauchent de ${f(-rsr)} mm ; balancer autrement, réduire le bois restant, ou prendre un jour`);
    const ei = BAL.essaiImpair(b);
    if (ei) {
      const pourquoi = [ei.voisine ? `la marche ${ei.voisine} bouge de moins de 5 mm` : '',
        ei.decentre ? `le V n'est pas centré sur la marche d'angle ${ei.angle.join(' et ')} (plus petit collet : marche ${ei.fond.join(' et ')})` : ''].filter(Boolean).join(', ');
      const vars = ei.variantes.map(v => v.horsVolee ? `à ${v.nb} : la volée est trop courte`
        : `à ${v.nb} (nez ${v.k1} à ${v.k2}), collets ${v.collets.map(f).join(', ')}${v.mini < c.balP.cmin ? ', trop étroit' : ''}`).join(' ; ');
      L(false, `${ei.nb} marches balancées : ${pourquoi}. Essayer 7 ou 9 marches balancées, la marche d'angle au milieu : ${vars}`);
    }
  } else if (c.qt && !c.qt.U) {
    const q = c.qt, yB = q.yk(c.n) + p.nez;
    L(q.runX <= c.R + 0.5, `A, 1re direction : ${f(q.runX)} mm occupés, ${f(c.R)} disponibles`);
    if (p.R2 > 0) L(yB <= p.R2 + 0.5, `B, 2e direction : ${f(yB)} mm occupés au bord de la trémie, ${f(p.R2)} disponibles`); else I(`B, 2e direction : ${f(yB)} mm au bord de la trémie`);
  } else if (c.qt) {
    placeU(c.qt.xA, c.qt.xB);
    const K = c.cageU;
    if (K && K.trop) L(false, `cage trop étroite : il manque ${f(-K.reste)} mm, même en rampe sur rampe (largeur des marches de ${f(K.emmRsr)} au plus)`);
    else if (K && K.reste > 0.5) L(false, `rampe sur rampe ne remplit pas la cage : il reste ${f(K.reste)} mm ; élargir les marches de ${f(K.reste / 2)} chacune (${f(K.emmRsr)})`);
    if (c.qt.limonCourt) L(false, `petit limon de ${f(c.qt.limonCourt)} mm entre les deux poteaux du jour : très court, revoir le jour`);
  }
  else {
    const rB = c.run + p.nez;
    L(rB <= c.R + 0.5, `reculement : ${f(rB)} mm occupés jusqu'au bord de la trémie, ${f(c.R)} disponibles`);
    if (c.m) L(c.Lp >= c.g, `palier de ${f(c.Lp)} mm, plus long qu'un giron`);
  }
  limonsVides(c).forEach(t => L(false, t));
  if (p.imp && (c.qt || c.bal)) I(`giron calé sur ${p.rcon === 'B' && p.R2 > 0 ? 'B' : 'A'}, la cote prise entre deux murs ; l'autre direction suit`);
  L(p.ech >= 1900, `échappée visée ${f(p.ech)} mm (1 900 au moins)`);
  if (!c.ouvert && !c.bal && !(c.qt)) I(`trémie : ${f(c.Lmin)} mm de long au minimum, depuis son bord`);
  return o;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { REG, nombreAuto, calcul, controles, limonsVides, clip, nezArrondi, profilMarche, rampe, debit, cremaillere, pieceLimon, pieceElevation, pieceDessus };
