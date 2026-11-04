// dxf.js : écriture DXF R12 et rendu SVG de pièces décrites de façon générique.
// © 2026 Daniel Requejo. Sous licence EUPL (voir LICENCE).
(function (racine) {
  'use strict';
  const CALQUES = {
    CONTOUR:  { couleur: 7, trait: 'CONTINUOUS' },
    POCHE:    { couleur: 1, trait: 'CONTINUOUS' },
    PERCAGE:  { couleur: 5, trait: 'CONTINUOUS' },
    CACHE:    { couleur: 6, trait: 'CONTINUOUS' },
    AXE:      { couleur: 4, trait: 'CENTER' },
    REPERE:   { couleur: 3, trait: 'CONTINUOUS' },
    TEXTE:    { couleur: 2, trait: 'CONTINUOUS' },
    COTE:     { couleur: 140, trait: 'CONTINUOUS' },
    ARASE:    { couleur: 7, trait: 'CONTINUOUS' },
    TEMOIN:   { couleur: 7, trait: 'CONTINUOUS' },
  };
  const TRAITS = {
    CONTINUOUS: { desc: 'Continu', motif: [] },
    DASHED:     { desc: 'Interrompu __ __', motif: [6, -3] },
    CENTER:     { desc: 'Mixte ____ _ ____', motif: [24, -3, 3, -3] },
  };
  const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
  const echappe = t => String(t).replace(/[^\x20-\x7e\u00a0-\u00ff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g,
    ch => '\\U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
  function octets(texte) {
    const o = new Uint8Array(texte.length);
    for (let i = 0; i < texte.length; i++) {
      const u = texte.charCodeAt(i), j = CP1252.indexOf(texte[i]);
      o[i] = u < 0x80 || (u >= 0xa0 && u <= 0xff) ? u : j >= 0 ? 0x80 + j : 0x3f;
    }
    return o;
  }
  const nb = x => { if (!Number.isFinite(x)) throw new RangeError(`valeur non finie (${x})`);
    const v = Math.round(x * 1e4) / 1e4; return Object.is(v, -0) ? '0' : String(v); };
  function styleDe(nom, perso) {
    if (perso && perso[nom]) return Object.assign({ couleur: 7, trait: 'CONTINUOUS' }, perso[nom]);
    if (CALQUES[nom]) return CALQUES[nom];
    const fam = nom.split('_')[0];
    return CALQUES[fam] || { couleur: 7, trait: 'CONTINUOUS' };
  }
  function boite(piece) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const P = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const e of piece.entites) {
      if (e.type === 'poly') e.pts.forEach(q => P(q[0], q[1]));
      else if (e.type === 'ligne') { P(...e.a); P(...e.b); }
      else if (e.type === 'cercle' || e.type === 'arc') { P(e.c[0] - e.r, e.c[1] - e.r); P(e.c[0] + e.r, e.c[1] + e.r); }
      else if (e.type === 'texte') { P(...e.p); P(e.p[0], e.p[1] + (e.h || 10)); }
      else if (e.type === 'solide') e.pts.forEach(q => P(q[0], q[1]));
    }
    return { x0, y0, x1, y1 };
  }
  function ecrire(pieces, opt) {
    if (!Array.isArray(pieces)) pieces = [pieces];
    opt = Object.assign({ espace: 100, etiquettes: true, hTexte: 20, temoin: false }, opt || {});
    if (opt.temoin) {
      const T = 100, pc = { entites: [
        { type: 'poly', calque: 'TEMOIN', ferme: true, pts: [[0, 0], [T, 0], [T, T], [0, T]] },
        { type: 'ligne', calque: 'TEMOIN', a: [0, 0], b: [T, T] }, { type: 'ligne', calque: 'TEMOIN', a: [0, T], b: [T, 0] },
        { type: 'texte', calque: 'TEMOIN', p: [T + 10, T - 12], h: 10, t: 'TEMOIN 100 x 100 mm' },
        { type: 'texte', calque: 'TEMOIN', p: [T + 10, T - 30], h: 8, t: 'à mesurer au mètre après impression :' },
        { type: 'texte', calque: 'TEMOIN', p: [T + 10, T - 44], h: 8, t: 'imprimer à l\'échelle 1:1, sans ajuster à la page' } ] };
      pieces = [pc, ...pieces];
    }
    const L = [];
    const g = (code, val) => { L.push(String(code)); L.push(String(val)); };
    let y = 0;
    const places = pieces.map(pc => {
      const b = boite(pc);
      const dx = pc.ou ? pc.ou[0] : -b.x0, dy = pc.ou ? pc.ou[1] : y - b.y0;
      if (!pc.ou) y += (b.y1 - b.y0) + opt.espace + (opt.etiquettes ? 3 * opt.hTexte : 0);
      return { pc, b, dx, dy };
    });
    const ents = [];
    const calquesVus = new Set(['0']);
    const perso = {};
    places.forEach(({ pc, b, dx, dy }) => {
      Object.assign(perso, pc.calques || {});
      pc.entites.forEach(e => ents.push({ e, dx, dy }));
      if (opt.etiquettes && pc.nom) {
        const t = [pc.nom, pc.quantite ? `× ${pc.quantite}` : '', pc.matiere || '', pc.epaisseur ? `ép. ${pc.epaisseur}` : ''].filter(Boolean).join('  ');
        ents.push({ e: { type: 'texte', calque: 'TEXTE', p: [b.x0, b.y1 + opt.hTexte * 0.8], h: opt.hTexte, t }, dx, dy });
        if (pc.note) ents.push({ e: { type: 'texte', calque: 'TEXTE', p: [b.x0, b.y1 + opt.hTexte * 2.1], h: opt.hTexte * 0.7, t: pc.note }, dx, dy });
      }
    });
    ents.forEach(({ e }) => calquesVus.add(e.calque || '0'));
    let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
    places.forEach(({ b, dx, dy }) => { X0 = Math.min(X0, b.x0 + dx); Y0 = Math.min(Y0, b.y0 + dy); X1 = Math.max(X1, b.x1 + dx); Y1 = Math.max(Y1, b.y1 + dy); });
    if (![X0, Y0, X1, Y1].every(isFinite)) { X0 = Y0 = 0; X1 = Y1 = 100; }
    g(0, 'SECTION'); g(2, 'HEADER');
    g(9, '$ACADVER'); g(1, 'AC1009');
    g(9, '$DWGCODEPAGE'); g(3, 'ANSI_1252');
    g(9, '$INSBASE'); g(10, 0); g(20, 0); g(30, 0);
    g(9, '$EXTMIN'); g(10, nb(X0)); g(20, nb(Y0)); g(30, 0);
    g(9, '$EXTMAX'); g(10, nb(X1)); g(20, nb(Y1)); g(30, 0);
    g(9, '$LIMMIN'); g(10, nb(X0)); g(20, nb(Y0));
    g(9, '$LIMMAX'); g(10, nb(X1)); g(20, nb(Y1));
    g(9, '$LTSCALE'); g(40, 1);
    g(9, '$MEASUREMENT'); g(70, 1);
    g(9, '$INSUNITS'); g(70, 4);
    g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'TABLES');
    g(0, 'TABLE'); g(2, 'LTYPE'); g(70, Object.keys(TRAITS).length);
    for (const [nom, t] of Object.entries(TRAITS)) {
      g(0, 'LTYPE'); g(2, nom); g(70, 0); g(3, t.desc); g(72, 65); g(73, t.motif.length);
      g(40, nb(t.motif.reduce((a, v) => a + Math.abs(v), 0)));
      t.motif.forEach(v => g(49, nb(v)));
    }
    g(0, 'ENDTAB');
    g(0, 'TABLE'); g(2, 'LAYER'); g(70, calquesVus.size);
    for (const nom of calquesVus) {
      const s = nom === '0' ? { couleur: 7, trait: 'CONTINUOUS' } : styleDe(nom, perso);
      g(0, 'LAYER'); g(2, nom); g(70, 0); g(62, s.couleur); g(6, s.trait);
    }
    g(0, 'ENDTAB');
    g(0, 'TABLE'); g(2, 'STYLE'); g(70, 1);
    g(0, 'STYLE'); g(2, 'STANDARD'); g(70, 0); g(40, 0); g(41, 1); g(50, 0); g(71, 0); g(42, 2.5); g(3, 'txt'); g(4, '');
    g(0, 'ENDTAB');
    g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'ENTITIES');
    for (const { e, dx, dy } of ents) try {
      const cq = e.calque || '0';
      const X = v => nb(v + dx), Y = v => nb(v + dy);
      if (e.type === 'ligne') {
        g(0, 'LINE'); g(8, cq); g(10, X(e.a[0])); g(20, Y(e.a[1])); g(30, 0); g(11, X(e.b[0])); g(21, Y(e.b[1])); g(31, 0);
      } else if (e.type === 'poly') {
        g(0, 'POLYLINE'); g(8, cq); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, e.ferme ? 1 : 0);
        for (const q of e.pts) { g(0, 'VERTEX'); g(8, cq); g(10, X(q[0])); g(20, Y(q[1])); g(30, 0); if (q[2]) g(42, nb(q[2])); }
        g(0, 'SEQEND'); g(8, cq);
      } else if (e.type === 'cercle') {
        g(0, 'CIRCLE'); g(8, cq); g(10, X(e.c[0])); g(20, Y(e.c[1])); g(30, 0); g(40, nb(e.r));
      } else if (e.type === 'arc') {
        g(0, 'ARC'); g(8, cq); g(10, X(e.c[0])); g(20, Y(e.c[1])); g(30, 0); g(40, nb(e.r)); g(50, nb(e.a0)); g(51, nb(e.a1));
      } else if (e.type === 'texte') {
        const al = { g: 0, c: 1, d: 2 }[e.align || 'g'];
        g(0, 'TEXT'); g(8, cq); g(10, X(e.p[0])); g(20, Y(e.p[1])); g(30, 0); g(40, nb(e.h || 10)); g(1, echappe(e.t));
        if (e.angle) g(50, nb(e.angle));
        if (al) { g(72, al); g(11, X(e.p[0])); g(21, Y(e.p[1])); g(31, 0); }
      } else if (e.type === 'solide') {
        const q = e.pts.length === 3 ? [e.pts[0], e.pts[1], e.pts[2], e.pts[2]] : [e.pts[0], e.pts[1], e.pts[3], e.pts[2]];
        g(0, 'SOLID'); g(8, cq); q.forEach((v, i) => { g(10 + i, X(v[0])); g(20 + i, Y(v[1])); g(30 + i, 0); });
      } else throw new Error(`dxf.js : type d'entité inconnu « ${e.type} »`);
    } catch (x) {
      if (!(x instanceof RangeError)) throw x;
      throw new Error(`dxf.js : coordonnée non finie sur le calque ${e.calque || '0'} (${e.type}) : le calcul n'a pas abouti, aucun DXF écrit`);
    }
    g(0, 'ENDSEC');
    g(0, 'EOF');
    return L.join('\r\n') + '\r\n';
  }
  const ACI = { 1: '#c0392b', 2: '#5c4300', 3: '#2e7d32', 4: '#1f8a99', 5: '#1f5fbf', 6: '#8e44ad', 7: '#222', 8: '#888', 9: '#aaa',
    30: '#c97a1c', 32: '#8b5a2b', 34: '#7a5c1e', 42: '#b8913a', 140: '#0a7d6f' };
  function svg(piece, opt) {
    opt = Object.assign({ marge: 40, trait: 1.3, fond: '#fff', texteMin: 0 }, opt || {});
    const b = boite(piece), m = opt.marge;
    const W = b.x1 - b.x0 + 2 * m, H = b.y1 - b.y0 + 2 * m, k = Math.max(W, H) / 400;
    const hMin = opt.texteMin * Math.max(W, H);
    const X = x => (x - b.x0 + m).toFixed(1), Y = y => (b.y1 + m - y).toFixed(1);
    const o = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" font-family="system-ui,sans-serif">`,
      `<rect width="100%" height="100%" fill="${opt.fond}"/>`];
    for (const e of piece.entites) {
      const s = styleDe(e.calque || '0', piece.calques), col = ACI[s.couleur] || '#555';
      const motif = (TRAITS[s.trait] || TRAITS.CONTINUOUS).motif;
      const dash = motif.length ? ` stroke-dasharray="${motif.map(v => (Math.abs(v) * k / 3).toFixed(1)).join(' ')}"` : '';
      const plein = e.type === 'poly' && e.ferme && s.fond ? s.fond : 'none';
      const st = `fill="${plein}" stroke="${col}" stroke-width="${opt.trait}" vector-effect="non-scaling-stroke"${dash}`;
      if (e.type === 'poly') o.push(`<${e.ferme ? 'polygon' : 'polyline'} points="${e.pts.map(q => X(q[0]) + ',' + Y(q[1])).join(' ')}" ${st}/>`);
      else if (e.type === 'solide') o.push(`<polygon points="${e.pts.map(q => X(q[0]) + ',' + Y(q[1])).join(' ')}" fill="${col}" stroke="none"/>`);
      else if (e.type === 'ligne') o.push(`<line x1="${X(e.a[0])}" y1="${Y(e.a[1])}" x2="${X(e.b[0])}" y2="${Y(e.b[1])}" ${st}/>`);
      else if (e.type === 'cercle') o.push(`<circle cx="${X(e.c[0])}" cy="${Y(e.c[1])}" r="${e.r}" ${st}/>`);
      else if (e.type === 'arc') {
        const P = a => [e.c[0] + e.r * Math.cos(a * Math.PI / 180), e.c[1] + e.r * Math.sin(a * Math.PI / 180)];
        const [a0, a1] = [P(e.a0), P(e.a1)], grand = ((e.a1 - e.a0 + 360) % 360) > 180 ? 1 : 0;
        o.push(`<path d="M${X(a0[0])},${Y(a0[1])} A${e.r},${e.r} 0 ${grand} 0 ${X(a1[0])},${Y(a1[1])}" ${st}/>`);
      } else if (e.type === 'texte') {
        const anc = { g: 'start', c: 'middle', d: 'end' }[e.align || 'g'];
        const rot = e.angle ? ` transform="rotate(${-e.angle} ${X(e.p[0])} ${Y(e.p[1])})"` : '';
        o.push(`<text x="${X(e.p[0])}" y="${Y(e.p[1])}" font-size="${Math.max(e.h || 10, hMin).toFixed(1)}" text-anchor="${anc}" fill="${col}"${rot}>${String(e.t).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`);
      }
    }
    o.push('</svg>');
    return o.join('');
  }
  const fr = v => (Math.round(v * 10) / 10).toLocaleString('fr-FR').replace(/ | /g, ' ');
  function cote(a, b, d, o) {
    o = Object.assign({ h: 40, fl: 30, ext: 15, jeu: 8, calque: 'COTE', t: null }, o || {});
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    if (L < 1e-6) return [];
    const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, s = Math.sign(d) || 1;
    const A = [a[0] + nx * d, a[1] + ny * d], B = [b[0] + nx * d, b[1] + ny * d];
    const e = [], cq = o.calque, l = Math.min(o.fl, L / 3), w = l / 3.5;
    e.push({ type: 'ligne', calque: cq, a: [a[0] + nx * s * o.jeu, a[1] + ny * s * o.jeu], b: [A[0] + nx * s * o.ext, A[1] + ny * s * o.ext] });
    e.push({ type: 'ligne', calque: cq, a: [b[0] + nx * s * o.jeu, b[1] + ny * s * o.jeu], b: [B[0] + nx * s * o.ext, B[1] + ny * s * o.ext] });
    e.push({ type: 'ligne', calque: cq, a: A, b: B });
    e.push({ type: 'solide', calque: cq, pts: [A, [A[0] + ux * l + nx * w, A[1] + uy * l + ny * w], [A[0] + ux * l - nx * w, A[1] + uy * l - ny * w]] });
    e.push({ type: 'solide', calque: cq, pts: [B, [B[0] - ux * l + nx * w, B[1] - uy * l + ny * w], [B[0] - ux * l - nx * w, B[1] - uy * l - ny * w]] });
    let ang = Math.atan2(uy, ux) * 180 / Math.PI;
    if (ang > 90.01 || ang <= -89.99) ang += ang > 0 ? -180 : 180;
    const r = ang * Math.PI / 180, up = [-Math.sin(r), Math.cos(r)];
    const M = [(A[0] + B[0]) / 2 + up[0] * o.h * 0.35, (A[1] + B[1]) / 2 + up[1] * o.h * 0.35];
    e.push({ type: 'texte', calque: cq, p: M, h: o.h, t: o.t != null ? o.t : fr(L), angle: ang, align: 'c' });
    return e;
  }
  function deplacerEntite(e, dx, dy) {
    const m = q => q.length > 2 ? [q[0] + dx, q[1] + dy, q[2]] : [q[0] + dx, q[1] + dy];
    const r = Object.assign({}, e);
    if (e.pts) r.pts = e.pts.map(m);
    if (e.a) r.a = m(e.a); if (e.b) r.b = m(e.b); if (e.c) r.c = m(e.c); if (e.p) r.p = m(e.p);
    return r;
  }
  function assembler(pieces, nom) {
    const out = { nom, calques: {}, entites: [] };
    pieces.forEach(pc => { Object.assign(out.calques, pc.calques || {}); const [dx, dy] = pc.ou || [0, 0];
      pc.entites.forEach(e => out.entites.push(deplacerEntite(e, dx, dy))); });
    return out;
  }
  function telecharger(texte, nomFichier) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([octets(texte)], { type: 'application/dxf' }));
    a.download = nomFichier; document.body.appendChild(a); a.click(); a.remove();
  }
  const DXF = { ecrire, octets, svg, cote, assembler, boite, telecharger, CALQUES, TRAITS };
  racine.DXF = DXF;
  if (typeof module !== 'undefined' && module.exports) module.exports = DXF;
})(typeof window !== 'undefined' ? window : globalThis);
