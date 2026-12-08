// balancement.js : marches balancées des quarts tournants et des U (version légère).
// © 2026 Daniel Requejo. Sous licence EUPL (voir LICENCE).
(function (racine) {
  'use strict';
  const DXF = racine.DXF || (typeof require !== 'undefined' ? require('./dxf.js') : null);
  function jourDeCage(cage, e, lt, ps, pmx) {
    pmx = pmx > 0 ? pmx : 2 * ps;
    const brut = cage - 4 * lt - 2 * e;
    const res = { jour: Math.max(0, brut), reste: 0, trop: false,
      emmRsr: (cage - 3 * lt) / 2,
      emmUn: (cage - 4 * lt - (pmx - ps - lt)) / 2,
      emmDeux: (cage - 4 * lt - (2 * ps - lt)) / 2 };
    if (brut < 0) { res.jour = 0; res.reste = cage - 3 * lt - 2 * e; res.trop = res.reste < 0; }
    return res;
  }
  const unPoteauAuJour = (Jd, ps, lt, pmx) => Jd + ps - lt <= (pmx > 0 ? pmx : 2 * ps);
  const SIN_MINI = 0.05;
  function balancer(o) {
    const n = o.n, g = o.g, h = o.h, e = o.e, U = o.forme === 'U';
    const r = e <= 1200 ? e / 2 : 600, yF = e - r, Larc = Math.PI * r / 2;
    const pm = Math.min(n - 1, Math.max(2, Math.round(o.pm)));
    const alertes = [];
    const lt = o.lt || 45, ps = o.ps || 80, d = Math.max(0, (ps - lt) / 2);
    if ((o.pj || o.pe) && ps < lt) alertes.push(`poteau de ${ps} plus fin que le limon de ${lt}`);
    const cageU = U && o.cage > 0 ? jourDeCage(o.cage, e, lt, ps, o.pmx) : null;
    if (cageU && cageU.reste < 0) alertes.push(`cage trop étroite : il manque ${Math.round(-cageU.reste)} mm, même en rampe sur rampe`);
    const jour = U ? (cageU ? cageU.jour : Math.max(0, o.jour || 0)) : 0, Jd = U ? (jour > 0 ? 2 * lt + jour : lt) : 0;
    const Lv = U ? 2 * Larc + Jd : Larc;
    const surNez = o.mil === 'nez', sMil = (pm - 1) * g + (surNez ? 0 : g / 2), xO = sMil - Lv / 2, xW = xO + e;
    const G = 1e5, xa = xO - lt / 2 - ps / 2, xc = xO + d;
    const CJ1 = o.pj ? [xc, e - d] : [xO, e], CJ2 = U ? (o.pj ? [xc, e + Jd + d] : [xO, e + Jd]) : null;
    const foulee = s => {
      if (s <= xO) return { x: s, y: yF, zone: 1, dir: [0, 1] };
      if (s < xO + Larc) { const a = -Math.PI / 2 + (s - xO) / r, x = xO + r * Math.cos(a), y = e + r * Math.sin(a); return { x, y, zone: 0, dir: [CJ1[0] - x, CJ1[1] - y] }; }
      if (!U) return { x: xO + r, y: e + (s - xO - Larc), zone: 2, dir: [-1, 0] };
      const s2 = xO + Larc + Jd;
      if (s < s2) return { x: xO + r, y: e + (s - xO - Larc), zone: 0, dir: [-1, 0] };
      if (s < s2 + Larc) { const a = (s - s2) / r, x = xO + r * Math.cos(a), y = e + Jd + r * Math.sin(a); return { x, y, zone: 0, dir: [CJ2[0] - x, CJ2[1] - y] }; }
      return { x: xO - (s - s2 - Larc), y: e + Jd + r, zone: 2, dir: [0, -1] };
    };
    const ligne = pts => { const sv = [-G]; for (let i = 1; i < pts.length; i++) sv.push(sv[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, s: sv }; };
    const poteaux = [], jourPts = [[-G, e]];
    let trousJ = [], ptsTrous = [];
    if (!U) {
      const yb = e + lt / 2 + ps / 2;
      if (o.pj) { jourPts.push([xa, e], [xa, e - d], [xc, e - d], [xc, yb], [xO, yb]); poteaux.push([xO - lt / 2, e + lt / 2]); ptsTrous.push([[xa, e], [xO, yb]]); }
      else { jourPts.push([xO, e]); ptsTrous.push([[xO, e], [xO, e]]); }
      jourPts.push([xO, G]);
    } else if (!o.pj) {
      jourPts.push([xO, e], [xO, e + Jd], [-G, e + Jd]); ptsTrous.push([[xO, e], [xO, e]], [[xO, e + Jd], [xO, e + Jd]]);
    } else if (jour === 0 || unPoteauAuJour(Jd, ps, lt, o.pmx)) {
      jourPts.push([xa, e], [xa, e - d], [xc, e - d], [xc, e + Jd + d], [xa, e + Jd + d], [xa, e + Jd], [-G, e + Jd]);
      poteaux.push([xO - lt / 2, e + Jd / 2, Jd / 2 + d]); ptsTrous.push([[xa, e], [xa, e + Jd]]);
    } else {
      const yb1 = e + lt / 2 + ps / 2, yb2 = e + Jd - lt / 2 - ps / 2;
      if (yb2 - yb1 < ps) alertes.push(`petit limon de ${Math.round(yb2 - yb1)} entre les deux poteaux du jour : très court, revoir le jour`);
      jourPts.push([xa, e], [xa, e - d], [xc, e - d], [xc, yb1], [xO, yb1], [xO, yb2], [xc, yb2], [xc, e + Jd + d], [xa, e + Jd + d], [xa, e + Jd], [-G, e + Jd]);
      poteaux.push([xO - lt / 2, e + lt / 2], [xO - lt / 2, e + Jd - lt / 2]); ptsTrous.push([[xa, e], [xO, yb1]], [[xO, yb2], [xa, e + Jd]]);
    }
    const LJ = ligne(jourPts);
    const Y2 = 2 * e + Jd, extPts = [[-G, 0]], ptsTrousW = [];
    const dE = o.peMur ? ps - lt : d, cE = o.peMur ? lt - ps / 2 : lt / 2;
    if (o.pe) { extPts.push([xW - dE, 0], [xW - dE, dE], [xW, dE]); ptsTrousW.push([[xW - dE, 0], [xW, dE]]); poteaux.push([xW + cE, -cE]); }
    else { extPts.push([xW, 0]); ptsTrousW.push([[xW, 0], [xW, 0]]); }
    if (!U) extPts.push([xW, G]);
    else if (o.pe) { extPts.push([xW, Y2 - dE], [xW - dE, Y2 - dE], [xW - dE, Y2], [-G, Y2]); ptsTrousW.push([[xW, Y2 - dE], [xW - dE, Y2]]); poteaux.push([xW + cE, Y2 + cE]); }
    else { extPts.push([xW, Y2], [-G, Y2]); ptsTrousW.push([[xW, Y2], [xW, Y2]]); }
    const LW = ligne(extPts);
    const auPoint = (L, v) => { for (let i = 0; i < L.pts.length - 1; i++) if (v <= L.s[i + 1] || i === L.pts.length - 2) {
      const t = (v - L.s[i]) / (L.s[i + 1] - L.s[i]), P = L.pts[i], Q = L.pts[i + 1]; return [P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]; } };
    const sDe = (L, X) => { for (let i = 0; i < L.pts.length - 1; i++) { const P = L.pts[i], Q = L.pts[i + 1], dx = Q[0] - P[0], dy = Q[1] - P[1], L2 = dx * dx + dy * dy;
      if (L2 < 1e-12) continue;
      const t = ((X[0] - P[0]) * dx + (X[1] - P[1]) * dy) / L2; if (t >= -1e-9 && t <= 1 + 1e-9 && Math.abs((X[0] - P[0]) * dy - (X[1] - P[1]) * dx) / Math.sqrt(L2) < 1e-6) return L.s[i] + t * Math.sqrt(L2); } return null; };
    const rayon = (L, A, dv) => { let best = null;
      for (let i = 0; i < L.pts.length - 1; i++) { const P = L.pts[i], Q = L.pts[i + 1], ex = Q[0] - P[0], ey = Q[1] - P[1], den = dv[0] * ey - dv[1] * ex;
        if (Math.abs(den) < 1e-12) continue;
        const t = ((P[0] - A[0]) * ey - (P[1] - A[1]) * ex) / den, v = ((P[0] - A[0]) * dv[1] - (P[1] - A[1]) * dv[0]) / den;
        if (t > 1e-9 && v >= -1e-9 && v <= 1 + 1e-9 && (!best || t < best.t)) best = { t, pt: [A[0] + t * dv[0], A[1] + t * dv[1]], s: L.s[i] + v * Math.hypot(ex, ey) }; }
      return best; };
    const J = v => auPoint(LJ, v), Wp = v => auPoint(LW, v);
    trousJ = ptsTrous.map(([A, B]) => [sDe(LJ, A), sDe(LJ, B)]);
    const trousW = ptsTrousW.map(([A, B]) => [sDe(LW, A), sDe(LW, B)]);
    const fm = foulee(sMil), qm = rayon(LJ, [fm.x, fm.y], fm.dir), sAng = qm ? qm.s : trousJ[0][0];
    const F = [], u = [];
    for (let k = 1; k <= n; k++) {
      const f = foulee((k - 1) * g); F[k] = f;
      const q = rayon(LJ, [f.x, f.y], f.dir); u[k] = q ? q.s : sAng;
    }
    let kc1 = o.k1, kc2 = o.k2;
    if (o.cercle) {
      const coins = U ? [[xO, e], [xO, e + Jd]] : [[xO, e]], dedans = [];
      for (let k = 2; k <= n - 1; k++) if (coins.some(([cx, cy]) => Math.hypot(F[k].x - cx, F[k].y - cy) < e)) dedans.push(k);
      if (dedans.length) { kc1 = Math.min(...dedans); kc2 = Math.max(...dedans); }
    }
    const k1 = Math.max(2, Math.min(pm, Math.round(kc1))), k2 = Math.min(n - 1, Math.max(pm, Math.round(kc2)));
    if (F[k1 - 1].zone === 0 || F[k2 + 1].zone === 0) alertes.push(`la marche ${F[k1 - 1].zone === 0 ? k1 - 1 : k2 + 1} est encore dans le tournant : balancer plus de marches`);
    let ka = null, cA = null;
    if (o.methode === 'oeil') {
      ka = Math.max(k1, Math.min(k2 - 1, Math.round(o.ka || pm)));
      cA = o.cA; const part = o.part == null ? 0.5 : o.part;
      u[ka] = sAng - part * cA; u[ka + 1] = u[ka] + cA;
      const cote = (nb, L) => { if (nb < 2) return () => L;
        const S1 = nb * (nb + 1) / 2, S2 = nb * (nb + 1) * (2 * nb + 1) / 6, m = nb + 1;
        const det = S1 * m * m - S2 * m, A = ((L - nb * g) * m * m - S2 * (cA - g)) / det, B = (S1 * (cA - g) - m * (L - nb * g)) / det;
        return i => g + A * i + B * i * i; };
      const n1 = ka - k1 + 1, c1 = cote(n1, u[ka] - u[k1 - 1]);
      for (let i = 1; i < n1; i++) u[k1 - 1 + i] = u[k1 - 2 + i] + c1(i);
      const n2 = k2 - ka, c2 = cote(n2, u[k2 + 1] - u[ka + 1]);
      for (let i = 1; i < n2; i++) u[k2 + 1 - i] = u[k2 + 2 - i] - c2(i);
      if (k2 - k1 < 1) alertes.push('à l\'œil : il faut au moins deux marches balancées');
      if (n1 !== n2 + 1 && n1 !== n2) alertes.push(`à l'œil : ${n1 - 1} marches balancées avant la marche d'angle ${ka}, ${n2 - 1} après ; égaliser pour une courbe symétrique`);
    } else if (o.fa > 0 && o.fa < 1) {
      const fa = o.fa;
      ka = Math.max(k1, Math.min(k2, Math.round(o.ka || pm)));
      const n1 = ka - k1 + 1, n2 = k2 - ka, L1 = sAng - u[k1 - 1], L2 = u[k2 + 1] - sAng;
      const r1 = ((n1 + fa) * g - L1) / (n1 * (n1 + 1) / 2 + fa * (n1 + 1));
      const r2 = ((n2 + 1 - fa) * g - L2) / (n2 * (n2 + 1) / 2 + (1 - fa) * (n2 + 1));
      for (let i = 1; i <= n1; i++) u[k1 - 1 + i] = u[k1 - 2 + i] + g - i * r1;
      for (let i = 1; i <= n2; i++) u[k2 + 1 - i] = u[k2 + 2 - i] - (g - i * r2);
      cA = u[ka + 1] - u[ka];
      if (r1 < 0 || r2 < 0) alertes.push(`fraction à l'axe ${Math.round(fa * 100) / 100} : un côté s'élargit au lieu de se resserrer (pas de ${Math.round(Math.min(r1, r2) * 10) / 10}) ; revoir la marche d'angle ou la fraction`);
    } else {
      const N = k2 - k1 + 2, S = u[k2 + 1] - u[k1 - 1], jc = (N - 1) / 2;
      let somme = 0; for (let j = 0; j < N; j++) somme += Math.abs(j - jc);
      const s = (N * g - S) / (N * (N + 1) / 2 - somme), cmin = g - s * (N + 1) / 2;
      for (let j = 0; j < N - 1; j++) u[k1 + j] = u[k1 - 1 + j] + cmin + s * Math.abs(j - jc);
    }
    const w = [], nez = [];
    for (let k = 1; k <= n; k++) {
      const A = J(u[k]), dv = [F[k].x - A[0], F[k].y - A[1]], q = rayon(LW, A, dv);
      if (!q) alertes.push(`nez ${k} : ne rejoint pas le côté extérieur`);
      w[k] = q ? q.s : 0; nez[k] = { k, J: A, W: q ? q.pt : A, F: [F[k].x, F[k].y], balancee: k >= k1 && k <= k2,
        angle: Math.atan2(dv[1], dv[0]) * 180 / Math.PI };
    }
    const tangente = (L, v) => { for (let i = 0; i < L.pts.length - 1; i++) { const P = L.pts[i], Q = L.pts[i + 1], l = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
      if (l > 1e-9 && v <= L.s[i + 1] + 1e-9) return [(Q[0] - P[0]) / l, (Q[1] - P[1]) / l]; } return [1, 0]; };
    const angleFace = (L, v, A, cote) => { const t = tangente(L, v), nn = cote === 'jour' ? [t[1], -t[0]] : [-t[1], t[0]];
      const d = [nez[k_].F[0] - A[0], nez[k_].F[1] - A[1]], l = Math.hypot(d[0], d[1]) || 1, dt = (d[0] * t[0] + d[1] * t[1]) / l, dn = (d[0] * nn[0] + d[1] * nn[1]) / l;
      return { cot: dn > 1e-9 ? dt / dn : 0, sin: Math.max(1e-6, dn), dn }; };
    let k_ = 1;
    for (k_ = 1; k_ <= n; k_++) { nez[k_].faceJ = angleFace(LJ, u[k_], nez[k_].J, 'jour'); nez[k_].faceW = angleFace(LW, w[k_], nez[k_].W, 'ext'); }
    const dansTrouB = (T, v) => T.some(([a, c]) => v >= a - 1e-6 && v <= c + 1e-6);
    for (let k = 1; k <= n; k++) [['faceJ', trousJ, u[k], 'côté jour'], ['faceW', trousW, w[k], 'côté extérieur']].forEach(([cle, T, v, nom]) => {
      const fc = nez[k][cle]; fc.rasant = !dansTrouB(T, v) && !(fc.dn >= SIN_MINI);
      if (fc.rasant) alertes.push(`nez ${k} : arrive le long de la face ${nom}, ou par derrière ; la marche ne peut pas s'y loger : revoir la marche d'angle, le poteau à l'angle ou le nombre de marches balancées`); });
    if (U && !o.pj && Jd <= lt + 1e-6) alertes.push(`U sans poteau à l'angle côté jour, en rampe sur rampe : l'assemblage des deux limons du jour n'est pas calculé ; mettre le poteau à l'angle ou prendre un jour`);
    const marches = [];
    for (let k = 1; k < n; k++) marches.push({ k, collet: u[k + 1] - u[k], mur: w[k + 1] - w[k], balancee: k >= k1 && k <= k2 });
    const cmin = o.cmin || 70;
    const mini = marches.reduce((a, m) => m.collet < a.collet ? m : a);
    const alerteCollet = mini.collet < cmin ? `collet de la marche ${mini.k} : ${Math.round(mini.collet)} mm, moins de ${cmin}` : null;
    if (alerteCollet) alertes.push(alerteCollet);
    marches.forEach(m => { if (m.collet <= 0) alertes.push(`marche ${m.k} : les nez se croisent côté jour`); if (m.mur <= 0) alertes.push(`marche ${m.k} : les nez se croisent côté mur`); });
    const auCoin = i => [i - 2, i - 1, i].some(j => j >= 0 && trousW.some(([a, c]) => w[j + 1] <= c + 1e-6 && w[j + 2] >= a - 1e-6));
    const jarret = cle => { let pire = { k: 0, v: 0 };
      for (let i = Math.max(1, k1 - 2); i <= Math.min(marches.length - 2, k2 + 1); i++) {
        if (cle === 'mur' && auCoin(i)) continue;
        const v = marches[i][cle] - 2 * marches[i - 1][cle] + (i >= 2 ? marches[i - 2][cle] : g);
        if (Math.abs(v) > Math.abs(pire.v)) pire = { k: i, v }; }
      return pire; };
    const jJ = jarret('collet'), jM = jarret('mur');
    const ref = o.methode === 'oeil' ? balancer(Object.assign({}, o, { methode: 'prop' })) : null;
    return { o, U, jour, cageU, Jd, Y2, foulee, poteaux, surNez, n, g, h, e, r, yF, Larc, xO, xW, pm, k1, k2, ka, cA, u, w, nez, marches, mini, jarretJour: jJ, jarretMur: jM, refJour: ref ? ref.jarretJour : jJ, refMur: ref ? ref.jarretMur : jM, alertes, alerteCollet,
      cercle: !!o.cercle, distinctes: k2 - k1 + 1, J, Wp, LJ, LW, sAng, trousJ, trousW, d, ps, lt, pj: !!o.pj, pe: !!o.pe };
  }
  function catmull(P, pas) {
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let j = 0; j < pas; j++) { const t = j / pas, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3))); }
    }
    out.push(P[P.length - 1]);
    return out;
  }
  function distSigne(C, P) {
    let best = Infinity, sg = 1;
    for (let i = 0; i < C.length - 1; i++) {
      const a = C[i], b = C[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((P[0] - a[0]) * dx + (P[1] - a[1]) * dz) / L2));
      const qx = a[0] + t * dx, qz = a[1] + t * dz, d = Math.hypot(P[0] - qx, P[1] - qz);
      if (d < best) { best = d; sg = (dx * (P[1] - a[1]) - dz * (P[0] - a[0])) >= 0 ? 1 : -1; }
    }
    return best * sg;
  }
  function developpe(b, cote, p) {
    const X = cote === 'jour' ? b.u : b.w, n = b.n, h = b.h, trous = (cote === 'jour' ? b.trousJ : b.trousW).slice().sort((a, c) => a[0] - c[0]);
    const nezP = []; for (let k = 1; k <= n; k++) nezP.push([X[k], k * h]);
    const t0 = [X[2] - X[1], h], t1 = [X[n] - X[n - 1], h];
    const P = [[X[1] - t0[0], 0], ...nezP, [X[n] + t1[0], (n + 1) * h]];
    const C = catmull(P, 12);
    const dansTrou = x => trous.some(([a, c]) => x >= a - 1e-6 && x <= c + 1e-6);
    const fa = k => { const fc = cote === 'jour' ? b.nez[k].faceJ : b.nez[k].faceW; return dansTrou(X[k]) || fc.rasant ? { sin: 1, cot: 0 } : fc; };
    const logements = [];
    for (let k = 1; k < n; k++) { const x0 = X[k], x1 = X[k + 1] + p.rec / fa(k + 1).sin, z1 = k * h, z0 = z1 - p.et;
      const f0 = x0 - p.emb * fa(k).cot, f1 = x1 - p.emb * fa(k + 1).cot;
      logements.push({ k, pts: [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], fond: [[f0, z1], [f1, z1], [f1, z0], [f0, z0]] }); }
    let dH = 0, dB = 0;
    logements.forEach(L => L.pts.forEach(q => { const d = distSigne(C, q); dH = Math.max(dH, d); dB = Math.min(dB, d); }));
    const T = dH + p.bd, B = dB - p.bb;
    const normale = i => { const a = C[Math.max(0, i - 1)], c = C[Math.min(C.length - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz); return [-dz / L, dx / L]; };
    const haut = C.map((q, i) => { const nn = normale(i); return [q[0] + nn[0] * T, q[1] + nn[1] * T]; });
    const bas = C.map((q, i) => { const nn = normale(i); return [q[0] + nn[0] * B, q[1] + nn[1] * B]; });
    const bornes = [[-Infinity, null]]; trous.forEach(([a, c]) => { bornes[bornes.length - 1][1] = a; bornes.push([c, null]); }); bornes[bornes.length - 1][1] = Infinity;
    const morceaux = bornes.map(([a, c]) => {
      const pts = haut.concat(bas).filter(q => q[0] >= a && q[0] <= c);
      const cs = C.filter(q => q[0] >= a && q[0] <= c);
      if (cs.length < 2 || pts.length < 2) return null;
      const A = cs[0], Z = cs[cs.length - 1], dx = Z[0] - A[0], dz = Z[1] - A[1], L = Math.hypot(dx, dz);
      const d = pts.map(q => (-(q[0] - A[0]) * dz + (q[1] - A[1]) * dx) / L), s = pts.map(q => ((q[0] - A[0]) * dx + (q[1] - A[1]) * dz) / L);
      return { largeur: Math.max(...d) - Math.min(...d), longueur: Math.max(...s) - Math.min(...s) };
    });
    return { cote, X, C, haut, bas, T, B, largeurBande: T - B, logements, trous, morceaux, nezP };
  }
  function ecartRampeSurRampe(b, p) {
    if (!b.U || !b.pj || b.trousJ.length !== 1 || b.Jd > b.lt + 1e-6) return null;
    const D = developpe(b, 'jour', p), [t0, t1] = b.trousJ[0], xa = b.LJ.pts[1][0];
    const bas = D.haut.filter(q => q[0] <= t0).map(q => [q[0], q[1]]).sort((a, c) => a[0] - c[0]);
    const haut = D.bas.filter(q => q[0] >= t1).map(q => [xa - (q[0] - t1), q[1]]).sort((a, c) => a[0] - c[0]);
    const z = (L, x) => { for (let i = 0; i < L.length - 1; i++) if (x >= L[i][0] && x <= L[i + 1][0]) { const t = (x - L[i][0]) / (L[i + 1][0] - L[i][0]); return L[i][1] + t * (L[i + 1][1] - L[i][1]); } return null; };
    if (bas.length < 2 || haut.length < 2) return null;
    const x0 = Math.max(bas[0][0], haut[0][0]), x1 = Math.min(bas[bas.length - 1][0], haut[haut.length - 1][0]);
    let mini = Infinity;
    for (let x = x0; x <= x1; x += 5) { const a = z(bas, x), c = z(haut, x); if (a != null && c != null) mini = Math.min(mini, c - a); }
    return isFinite(mini) ? mini : null;
  }
  function piecePlan(b, p) {
    const ent = [], sy = p.sens === 'droite' ? -1 : 1, tr = q => [q[0], sy * q[1]];
    const P = (calque, pts, ferme = true) => ent.push({ type: 'poly', calque, ferme, pts: pts.map(tr) });
    const Lg = (calque, a, c) => ent.push({ type: 'ligne', calque, a: tr(a), b: tr(c) });
    const T = (q, t, hh = 40, calque = 'TEXTE', align = 'c') => ent.push({ type: 'texte', calque, p: tr(q), h: hh, t, align });
    const { e, xO, xW, n, u, w, nez } = b, lt = p.lt;
    const xs = nez.slice(1).flatMap(q => [q.J[0], q.W[0]]), ys = nez.slice(1).flatMap(q => [q.J[1], q.W[1]]);
    const X0 = Math.min(-b.g * 0.6, Math.min(...xs) - 150), Y1 = Math.max(...ys) + 150;
    const borne = q => [Math.max(X0, q[0]), Math.min(Y1, q[1])];
    const bandes = (L, trous, cote) => { for (let i = 0; i < L.pts.length - 1; i++) {
      const sm = (L.s[i] + L.s[i + 1]) / 2, P = borne(L.pts[i]), Q = borne(L.pts[i + 1]), dx = Q[0] - P[0], dy = Q[1] - P[1], Lg2 = Math.hypot(dx, dy);
      if (Lg2 < 1 || trous.some(([a, c]) => sm > a && sm < c)) continue;
      const nx = -dy / Lg2 * cote * lt, ny = dx / Lg2 * cote * lt;
      P2('LIMON', [P, Q, [Q[0] + nx, Q[1] + ny], [P[0] + nx, P[1] + ny]]); } };
    const P2 = P;
    bandes(b.LJ, b.trousJ, 1); bandes(b.LW, b.trousW, -1);
    for (let k = 1; k < n; k++) {
      const A = nez[k], Bn = nez[k + 1], pts = [A.J, A.W];
      b.LW.pts.forEach((q, i) => { if (b.LW.s[i] > w[k] + 1e-6 && b.LW.s[i] < w[k + 1] - 1e-6) pts.push(q); });
      pts.push(Bn.W, Bn.J);
      b.LJ.pts.map((q, i) => [q, b.LJ.s[i]]).reverse().forEach(([q, sv]) => { if (sv > u[k] + 1e-6 && sv < u[k + 1] - 1e-6) pts.push(q); });
      P(A.balancee ? 'BALANCEE' : 'MARCHE', pts);
      const f = A.F, g2 = Bn.F; T([(f[0] + g2[0]) / 2, (f[1] + g2[1]) / 2 - 15], String(k), 40);
    }
    Lg('MARCHE', nez[n].J, nez[n].W); T([nez[n].F[0] + 60, nez[n].F[1] + 50], String(n) + ' (plaquette)', 34, 'TEXTE', 'g');
    b.poteaux.forEach(([cx, cy, hy]) => { const a = p.ps / 2, bb = hy || a; P('POTEAU', [[cx - a, cy - bb], [cx + a, cy - bb], [cx + a, cy + bb], [cx - a, cy + bb]]);
      Lg('POTEAU', [cx - a, cy - bb], [cx + a, cy + bb]); Lg('POTEAU', [cx - a, cy + bb], [cx + a, cy - bb]); });
    const sFin = (n - 1) * b.g + 150, pf = []; for (let sv = -b.g * 0.6; sv <= sFin; sv += 10) { const f = b.foulee(sv); pf.push([f.x, f.y]); }
    P('AXE', pf, false);
    for (let k = 1; k <= n; k++) ent.push({ type: 'cercle', calque: 'FOULEE', c: tr(nez[k].F), r: 8 });
    b.marches.forEach(m => { if (!m.balancee && Math.abs(m.collet - b.g) < 0.5) return;
      const sm = (u[m.k] + u[m.k + 1]) / 2, A = b.J(sm - 1), B = b.J(sm + 1), dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1;
      const mid = b.J(sm), off = lt + 45; T([mid[0] - dy / L * off, mid[1] + dx / L * off - 10], String(Math.round(m.collet)), 30, 'COLLET', 'c'); });
    return { nom: `${b.U ? 'Escalier en U balancé' + (b.jour > 0 ? ', avec un jour' : ', rampe sur rampe') : 'Quart tournant balancé'} ${sy > 0 ? 'à gauche' : 'à droite'}, vue de dessus`,
      note: `marches ${b.k1} à ${b.k2} balancées (${p.methode === 'oeil' ? 'à l\'œil' : 'proportionnelle'}), giron ${Math.round(b.g * 10) / 10} sur la foulée ; collets côté jour en mm`,
      calques: { LIMON: { couleur: 30, fond: '#c99a52' }, MARCHE: { couleur: 7, fond: '#f3e2c0' }, BALANCEE: { couleur: 7, fond: '#f7d9a0' },
        FOULEE: { couleur: 5 }, COLLET: { couleur: 1 }, POTEAU: { couleur: 32, fond: '#b8843c' } }, entites: ent };
  }
  function pieceDeveloppe(b, p, cote) {
    const D = developpe(b, cote, p), ent = [];
    const xs = D.C.map(q => q[0]), xa = Math.min(...xs) - 100, xb = Math.max(...xs) + 100;
    ent.push({ type: 'ligne', calque: 'SOL', a: [xa, 0], b: [xb, 0] });
    ent.push({ type: 'poly', calque: 'LIMON', ferme: true, pts: D.haut.concat(D.bas.slice().reverse()) });
    D.logements.forEach(L => { ent.push({ type: 'poly', calque: 'POCHE_' + p.emb, ferme: true, pts: L.pts });
      if (Math.abs(L.fond[0][0] - L.pts[0][0]) + Math.abs(L.fond[1][0] - L.pts[1][0]) > 0.5) ent.push({ type: 'poly', calque: 'FOND_RAINURE', ferme: true, pts: L.fond }); });
    ent.push({ type: 'poly', calque: 'AXE', ferme: false, pts: D.C });
    D.nezP.forEach(([x, z], i) => { ent.push({ type: 'cercle', calque: 'REPERE', c: [x, z], r: 6 });
      ent.push({ type: 'texte', calque: 'REPERE', p: [x, z + D.T + 20], h: 26, t: String(i + 1), align: 'c' }); });
    const zs = D.haut.map(q => q[1]);
    D.trous.forEach(([a, c]) => {
      if (c > a + 1e-6) { ent.push({ type: 'poly', calque: 'POTEAU', ferme: true, pts: [[a, -60], [c, -60], [c, Math.max(...zs) + 60], [a, Math.max(...zs) + 60]] });
        ent.push({ type: 'texte', calque: 'POTEAU', p: [(a + c) / 2, -110], h: 30, t: 'poteau', align: 'c' }); }
      else { ent.push({ type: 'ligne', calque: 'ANGLE', a: [a, -60], b: [a, Math.max(...zs) + 60] });
        ent.push({ type: 'texte', calque: 'ANGLE', p: [a + 15, -50], h: 30, t: 'angle', align: 'g' }); } });
    ent.push({ type: 'texte', calque: 'TEXTE', p: [xa, Math.max(...zs) + 140], h: 50,
      t: `Limon côté ${cote === 'mur' ? 'extérieur' : cote}, développé : ${D.morceaux.filter(Boolean).map((m, i) => `morceau ${i + 1} ${Math.round(m.longueur)} × ${Math.round(m.largeur)}`).join(', ')}` });
    return { nom: `Limon côté ${cote === 'mur' ? 'extérieur' : cote}, développé`, D,
      calques: { SOL: { couleur: 8 }, LIMON: { couleur: 30, fond: '#c99a52' }, ['POCHE_' + p.emb]: { couleur: 1, fond: '#fff' }, ANGLE: { couleur: 6 }, POTEAU: { couleur: 32, fond: '#b8843c' }, FOND_RAINURE: { couleur: 6 } },
      entites: ent };
  }
  const alertesSansCollet = b => b.alertes.filter(a => a !== b.alerteCollet);
  function essaiImpair(b) {
    const g = b.g, bal = b.marches.filter(m => Math.abs(m.collet - g) > 0.5);
    if (!bal.length || bal.length % 2) return null;
    const voisine = [bal[0], bal[bal.length - 1]].find(m => Math.abs(m.collet - g) < 5) || null;
    const cmin = Math.min(...bal.map(m => m.collet)), fond = bal.filter(m => m.collet - cmin < 1).map(m => m.k);
    const angle = b.ka != null ? [b.ka] : b.surNez ? [b.pm - 1, b.pm] : [b.pm];
    const decentre = fond.length !== angle.length || fond.some(k => !angle.includes(k));
    if (!voisine && !decentre) return null;
    const variantes = [7, 9].map(nb => {
      const a = (nb - 1) / 2, k1 = b.pm - a + 1, k2 = b.pm + a;
      if (k1 < 2 || k2 > b.n - 1) return { nb, horsVolee: true };
      const v = balancer(Object.assign({}, b.o, { k1, k2, cercle: false, methode: 'prop', fa: 0, mil: 'marche' }));
      return { nb, k1, k2, collets: v.marches.filter(m => m.k >= k1 - 1 && m.k <= k2).map(m => m.collet), mini: v.mini.collet };
    });
    return { nb: bal.length, voisine: voisine && voisine.k, decentre, fond, angle, variantes };
  }
  const BAL = { alertesSansCollet, balancer, essaiImpair, developpe, piecePlan, pieceDeveloppe, ecartRampeSurRampe, jourDeCage, unPoteauAuJour };
  racine.BAL = BAL;
  if (typeof module !== 'undefined' && module.exports) module.exports = BAL;
})(typeof window !== 'undefined' ? window : globalThis);
