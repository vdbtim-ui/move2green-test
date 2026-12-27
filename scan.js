/* Move2Green – documenten scannen (identiteitskaart, rijbewijs, groene kaart, …).
   Camera met een kader dat je zelf kan verkleinen of vergroten, de kaart wordt herkend en rechtgetrokken,
   de scherpte en schittering worden nagekeken, en jij sluit af met "Gelukt" of "Opnieuw".
   Gebruik: const bestand = await M2GScan.scan({ titel, naam, verhouding, bron, hulp });  (null = geannuleerd) */
(function () {
  'use strict';
  const KAART = 85.6 / 54, PASPOORT = 125 / 88;
  const MAXBRON = 2400;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const doek = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const maat = s => ({ w: s.videoWidth || s.naturalWidth || s.width, h: s.videoHeight || s.naturalHeight || s.height });

  /* ---------- beeld ---------- */
  function grijs(ctx, w, h) {
    const d = ctx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = .299 * d[j] + .587 * d[j + 1] + .114 * d[j + 2];
    return g;
  }
  function vaag(g, w, h) {
    const t = new Float32Array(g.length), u = new Float32Array(g.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; t[i] = (g[i] + (x ? g[i - 1] : g[i]) + (x < w - 1 ? g[i + 1] : g[i])) / 3; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; u[i] = (t[i] + (y ? t[i - w] : t[i]) + (y < h - 1 ? t[i + w] : t[i])) / 3; }
    return u;
  }
  /* scherpte: spreiding van de laplaciaan in het middendeel */
  function scherpte(bron, gebied) {
    const m = maat(bron), r = gebied || { x: 0, y: 0, w: m.w, h: m.h };
    const w = 480, h = Math.max(60, Math.round(480 * r.h / r.w)), c = doek(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(bron, r.x, r.y, r.w, r.h, 0, 0, w, h);
    const g = grijs(x, w, h); let n = 0, som = 0, kw = 0, wit = 0, licht = 0;
    for (let j = Math.round(h * .08); j < h * .92; j++) for (let i = Math.round(w * .08); i < w * .92; i++) {
      const p = j * w + i, l = 4 * g[p] - g[p - 1] - g[p + 1] - g[p - w] - g[p + w];
      n++; som += l; kw += l * l; if (g[p] > 250) wit++; licht += g[p];
    }
    return { s: kw / n - (som / n) ** 2, wit: wit / n, licht: licht / n };
  }
  /* klein grijs schetsje van een gebied, om te zien of het beeld stil is */
  function schets(bron, r) {
    const c = doek(40, 26), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(bron, r.x, r.y, r.w, r.h, 0, 0, 40, 26);
    return grijs(x, 40, 26);
  }
  const verschil = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
  /* de vier randen van de kaart zoeken in de buurt van het kader */
  function zoekKader(bron, R, verh, inKader) {
    const m = maat(bron);
    const x0 = Math.max(0, R.x - R.w * .22), y0 = Math.max(0, R.y - R.h * .22), x1 = Math.min(m.w, R.x + R.w * 1.22), y1 = Math.min(m.h, R.y + R.h * 1.22);
    const s = Math.min(1, 380 / (x1 - x0)), w = Math.max(40, Math.round((x1 - x0) * s)), h = Math.max(40, Math.round((y1 - y0) * s));
    const c = doek(w, h), cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(bron, x0, y0, x1 - x0, y1 - y0, 0, 0, w, h);
    /* per kleur: een rode of roze kaart op hout heeft in grijs bijna geen rand */
    const beeld = cx.getImageData(0, 0, w, h).data, gx = new Float32Array(w * h), gy = new Float32Array(w * h), vlak = new Float32Array(w * h);
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < vlak.length; i++) vlak[i] = beeld[i * 4 + k];
      const g = vaag(vlak, w, h);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const vx = g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1];
        const vy = g[i + w - 1] + 2 * g[i + w] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - w] - g[i - w + 1];
        if (Math.abs(vx) > Math.abs(gx[i])) gx[i] = vx;
        if (Math.abs(vy) > Math.abs(gy[i])) gy[i] = vy;
      }
    }
    const L = (R.x - x0) * s, T = (R.y - y0) * s, W = R.w * s, H = R.h * s;
    let toeval = 7;
    const rnd = () => (toeval = (toeval * 16807) % 2147483647) / 2147483647;
    function kant(hor, pos, van, tot, band, schuin) {
      const lim = (hor ? h : w) - 2, kol = [], sterkte = (u, t) => Math.abs(hor ? gy[u * w + t] : gx[t * w + u]);
      for (let t = Math.max(1, Math.round(van)); t < Math.min((hor ? w : h) - 1, tot); t++) {
        /* per kolom de sterkste randjes rond het kader (tekst en stroken op de kaart zijn ook randen) */
        const c = [], mid = pos + (schuin || 0) * (t - (van + tot) / 2);
        for (let u = Math.max(2, Math.round(mid - band)); u <= Math.min(lim - 1, mid + band); u++) {
          const v = sterkte(u, t);
          if (v > 30 && v >= sterkte(u - 1, t) && v > sterkte(u + 1, t)) c.push([u, v]);
        }
        c.sort((a, b) => b[1] - a[1]); if (c.length) kol.push([t, c.slice(0, 5)]);
      }
      const lengte = tot - van;
      if (kol.length < lengte * .35) return null;
      const dicht = (c, u) => { let b = null, d = 1.7; for (const z of c) { const e = Math.abs(z[0] - u); if (e < d) { d = e; b = z; } } return b; };
      let top = null;
      for (let it = 0; it < 260; it++) {
        const i = kol[(rnd() * kol.length) | 0], j = kol[(rnd() * kol.length) | 0];
        if (Math.abs(i[0] - j[0]) < lengte * .25) continue;
        const p = i[1][(rnd() * i[1].length) | 0], q = j[1][(rnd() * j[1].length) | 0];
        const a = (q[0] - p[0]) / (j[0] - i[0]); if (Math.abs(a) > .3) continue;
        const b = p[0] - a * i[0]; let n = 0, som = 0;
        for (const [t, c] of kol) { const z = dicht(c, a * t + b); if (z) { n++; som += Math.min(z[1], 200); } }
        if (n < lengte * .45) continue;
        /* lange, rechte rand dicht bij het kader wint */
        const score = (n / lengte) ** 4 * Math.sqrt(som / n) * (1 - .35 * Math.min(1, Math.abs(a * (van + tot) / 2 + b - pos) / (band + 1)));
        if (!top || score > top.score) top = { a, b, score };
      }
      if (!top) return null;
      let n = 0, st = 0, su = 0, stt = 0, stu = 0;
      for (const [t, c] of kol) { const z = dicht(c, top.a * t + top.b); if (z) { const u = z[0]; n++; st += t; su += u; stt += t * t; stu += t * u; } }
      const d = n * stt - st * st; if (!d) return null;
      const a = (n * stu - st * su) / d; return { a, b: (su - a * st) / n, dek: n / lengte };
    }
    const bx = W * .2, by = H * .2, dek = [];
    let bov = kant(true, T, L + W * .1, L + W * .9, by), ond = kant(true, T + H, L + W * .1, L + W * .9, by);
    let lin = kant(false, L, T + H * .12, T + H * .88, bx), rec = kant(false, L + W, T + H * .12, T + H * .88, bx);
    const gevonden = [bov, ond, lin, rec].filter(Boolean).length, beide = !!((bov || ond) && (lin || rec)), paar = !!((bov && ond) || (lin && rec));
    for (const z of [bov, ond, lin, rec]) dek.push(z ? z.dek : 0);
    bov = bov || { a: 0, b: T }; ond = ond || { a: 0, b: T + H }; lin = lin || { a: 0, b: L }; rec = rec || { a: 0, b: L + W };
    /* de verhouding van een kaart ligt vast: is het gevonden vlak te plat of te smal, dan koos een rand een regel tekst
       of een lijn op de kaart. Zoek die kant opnieuw op de juiste plaats (even schuin als de overkant), anders ruimer
       nemen: nooit iets afsnijden. Enkel als de twee randen in de andere richting echt gezien zijn. */
    if (verh) {
      const yy = l => l.a * (L + W / 2) + l.b, xx = l => l.a * (T + H / 2) + l.b;
      const breedte = xx(rec) - xx(lin), hoogte = yy(ond) - yy(bov);
      const past = (z, over) => z && Math.abs(z.a - over.a) < .05 ? z : null;
      if (gevonden === 4 && breedte / hoogte > verh * 1.035) {
        const nodig = breedte / verh;
        const p = past(kant(true, yy(ond) - nodig, L + W * .1, L + W * .9, H * .03, ond.a), ond), q = past(kant(true, yy(bov) + nodig, L + W * .1, L + W * .9, H * .03, bov.a), bov);
        if (p && (!q || p.dek >= q.dek)) bov = p; else if (q) ond = q; else { const d = (nodig - hoogte) / 2; bov = { a: bov.a, b: bov.b - d }; ond = { a: ond.a, b: ond.b + d }; }
      } else if (gevonden === 4 && breedte / hoogte < verh / 1.035) {
        const nodig = hoogte * verh;
        const p = past(kant(false, xx(rec) - nodig, T + H * .12, T + H * .88, W * .03, rec.a), rec), q = past(kant(false, xx(lin) + nodig, T + H * .12, T + H * .88, W * .03, lin.a), lin);
        if (p && (!q || p.dek >= q.dek)) lin = p; else if (q) rec = q; else { const d = (nodig - breedte) / 2; lin = { a: lin.a, b: lin.b - d }; rec = { a: rec.a, b: rec.b + d }; }
      }
    }
    /* een rand die niet of maar half gezien is (duimen op de kaart): daar minstens tot aan het kader, zo valt er niets weg.
       Zijn niet alle vier de randen gezien, dan geldt dat voor alle kanten. */
    if (verh && inKader) {
      const zwak = i => gevonden < 4 || dek[i] < .7;
      if (zwak(0) && bov.a * (L + W / 2) + bov.b > T) bov = { a: 0, b: T }; if (zwak(1) && ond.a * (L + W / 2) + ond.b < T + H) ond = { a: 0, b: T + H };
      if (zwak(2) && lin.a * (T + H / 2) + lin.b > L) lin = { a: 0, b: L }; if (zwak(3) && rec.a * (T + H / 2) + rec.b < L + W) rec = { a: 0, b: L + W };
    }
    const snij = (hz, vt) => { const x = (vt.a * hz.b + vt.b) / (1 - vt.a * hz.a); return { x: x0 + x / s, y: y0 + (hz.a * x + hz.b) / s }; };
    const q = [snij(bov, lin), snij(bov, rec), snij(ond, rec), snij(ond, lin)];
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const breed = (d(q[0], q[1]) + d(q[3], q[2])) / 2, hoog = (d(q[0], q[3]) + d(q[1], q[2])) / 2;
    if (breed < R.w * .55 || breed > R.w * 1.45 || hoog < R.h * .55 || hoog > R.h * 1.45) return { quad: hoeken(R), zijden: 0 };
    return { quad: q, zijden: gevonden, beide, paar, dek };
  }
  const hoeken = R => [{ x: R.x, y: R.y }, { x: R.x + R.w, y: R.y }, { x: R.x + R.w, y: R.y + R.h }, { x: R.x, y: R.y + R.h }];

  /* perspectief rechttrekken: van de vier hoeken naar een rechthoek */
  function homografie(van, naar) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const { x, y } = van[i], { x: u, y: v } = naar[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    for (let k = 0; k < 8; k++) {
      let p = k; for (let i = k + 1; i < 8; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
      [A[k], A[p]] = [A[p], A[k]]; [b[k], b[p]] = [b[p], b[k]];
      for (let i = k + 1; i < 8; i++) { const f = A[i][k] / A[k][k]; for (let j = k; j < 8; j++) A[i][j] -= f * A[k][j]; b[i] -= f * b[k]; }
    }
    const h = new Array(8);
    for (let k = 7; k >= 0; k--) { let s = b[k]; for (let j = k + 1; j < 8; j++) s -= A[k][j] * h[j]; h[k] = s / A[k][k]; }
    return h;
  }
  function rechttrek(bron, q, verhouding) {
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const breed = Math.max(d(q[0], q[1]), d(q[3], q[2])), hoog = Math.max(d(q[0], q[3]), d(q[1], q[2]));
    let v = breed / hoog;
    if (verhouding) { if (Math.abs(v - verhouding) / verhouding < .14) v = verhouding; else if (Math.abs(v - 1 / verhouding) * verhouding < .14) v = 1 / verhouding; }
    let W = Math.round(Math.min(1600, Math.max(700, breed))), H = Math.round(W / v);
    if (H > 2000) { H = 2000; W = Math.round(H * v); }
    const m = maat(bron), src = doek(m.w, m.h), sx = src.getContext('2d', { willReadFrequently: true }); sx.drawImage(bron, 0, 0, m.w, m.h);
    const S = sx.getImageData(0, 0, m.w, m.h).data, uit = doek(W, H), ux = uit.getContext('2d'), D = ux.createImageData(W, H), P = D.data;
    const h = homografie([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }], q);
    let k = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++, k += 4) {
      const n = h[6] * (x + .5) + h[7] * (y + .5) + 1;
      let u = (h[0] * (x + .5) + h[1] * (y + .5) + h[2]) / n - .5, t = (h[3] * (x + .5) + h[4] * (y + .5) + h[5]) / n - .5;
      u = u < 0 ? 0 : u > m.w - 1.001 ? m.w - 1.001 : u; t = t < 0 ? 0 : t > m.h - 1.001 ? m.h - 1.001 : t;
      const i = u | 0, j = t | 0, fx = u - i, fy = t - j, o = (j * m.w + i) * 4, o2 = o + m.w * 4;
      for (let c = 0; c < 3; c++) P[k + c] = (S[o + c] * (1 - fx) + S[o + 4 + c] * fx) * (1 - fy) + (S[o2 + c] * (1 - fx) + S[o2 + 4 + c] * fx) * fy;
      P[k + 3] = 255;
    }
    ux.putImageData(D, 0, 0);
    return uit;
  }
  function beoordeel(c) {
    const q = scherpte(c), uit = [];
    if (q.s < 45) uit.push('De foto lijkt onscherp.');
    if (q.wit > .06) uit.push('Er is schittering op de kaart.');
    if (q.licht < 60) uit.push('De foto is donker.');
    return uit;
  }
  const naarBestand = (c, naam) => new Promise(r => c.toBlob(b => r(new File([b], (naam || 'document') + '.jpg', { type: 'image/jpeg' })), 'image/jpeg', .9));
  async function laad(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { bmp = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); }); }
    const m = maat(bmp), s = Math.min(1, MAXBRON / Math.max(m.w, m.h)), c = doek(Math.round(m.w * s), Math.round(m.h * s));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  }

  /* ---------- scherm ---------- */
  const CSS = `.m2gs{position:fixed;inset:0;z-index:2147483600;background:#0E0D0C;color:#F3F1EE;display:flex;flex-direction:column;font:15px/1.4 Inter,system-ui,Arial,sans-serif;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.m2gs *{box-sizing:border-box}.m2gs-kop{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px}.m2gs-kop h3{margin:0;font-size:17px;line-height:1.25;color:#fff}
.m2gs-x{width:40px;height:40px;border-radius:50%;border:1px solid #4a463f;background:transparent;color:#fff;font-size:18px;cursor:pointer;flex:none}
.m2gs-beeld{position:relative;flex:1;min-height:0;overflow:hidden;background:#000;touch-action:none}
.m2gs-beeld video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.m2gs-kader{position:absolute;border:2.5px solid rgba(255,255,255,.9);border-radius:12px;box-shadow:0 0 0 4000px rgba(0,0,0,.45)}
.m2gs-kader.goed{border-color:#37B63F}.m2gs-kader i{position:absolute;width:34px;height:34px;border:4px solid #fff;border-radius:6px;cursor:grab}
.m2gs-kader.goed i{border-color:#37B63F}
.m2gs-kader i[data-h=lb]{left:-6px;top:-6px;border-right:0;border-bottom:0}.m2gs-kader i[data-h=rb]{right:-6px;top:-6px;border-left:0;border-bottom:0}
.m2gs-kader i[data-h=lo]{left:-6px;bottom:-6px;border-right:0;border-top:0}.m2gs-kader i[data-h=ro]{right:-6px;bottom:-6px;border-left:0;border-top:0}
.m2gs-status{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);margin:0;background:rgba(0,0,0,.7);border-radius:999px;padding:8px 14px;font-size:14px;white-space:nowrap;max-width:94%;overflow:hidden;text-overflow:ellipsis}
.m2gs-soort{display:flex;justify-content:center;gap:8px;padding:0 14px 10px}.m2gs-soort button{min-height:40px;padding:0 16px;margin:0;width:auto;border-radius:999px;border:1px solid #5a554d;background:transparent;color:#F3F1EE;font:600 14px Inter,system-ui,Arial,sans-serif;cursor:pointer}.m2gs-soort button[aria-pressed=true]{background:#F3F1EE;border-color:#F3F1EE;color:#0E0D0C}
.m2gs-uit{padding:8px 14px 0;font-size:13px;color:#B3AEA8;text-align:center}
.m2gs-voet{display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;padding:12px 14px 16px}
.m2gs-b1,.m2gs-b2{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 20px;border-radius:999px;font:700 15px Inter,system-ui,Arial,sans-serif;cursor:pointer;margin:0;width:auto}
.m2gs-b1{background:#37B63F;border:1px solid #37B63F;color:#0E0D0C}.m2gs-b2{background:transparent;border:1px solid #5a554d;color:#F3F1EE}
.m2gs-b1 input,.m2gs-b2 input{display:none}
.m2gs-foto{position:absolute;inset:0;overflow:auto;display:flex;align-items:center;justify-content:center;padding:10px}
.m2gs-foto img{max-width:100%;max-height:100%;border-radius:10px;cursor:zoom-in}
.m2gs-foto.zoom{display:block}.m2gs-foto.zoom img{max-width:none;max-height:none;width:240%;cursor:zoom-out}
.m2gs-vraag{margin:0;padding:10px 14px 0;text-align:center;font-weight:700}.m2gs-let{margin:4px 0 0;padding:0 14px;text-align:center;color:#FBC719;font-size:14px}
.m2gs-svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible}
.m2gs-fout{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center}
.m2gs-kaart{background:var(--card,#fff);color:var(--ink,#110F0D);border-radius:16px;padding:14px 16px;max-width:520px;max-height:100%;overflow:auto;text-align:left}`;
  function stijl() { if (!document.getElementById('m2gsCss')) { const s = document.createElement('style'); s.id = 'm2gsCss'; s.textContent = CSS; document.head.appendChild(s); } }

  function scan(o) {
    o = o || {};
    stijl();
    let verh = o.verhouding === undefined ? KAART : o.verhouding;
    const wat = () => verh === PASPOORT ? 'je paspoort' : 'de kaart';
    const uitleg = () => verh ? 'Leg ' + wat() + ' plat in het kader: <b>de foto wordt vanzelf genomen</b>. Je kan een hoek van het kader verslepen.' : 'Zet het hele document in het kader en tik op ‘Foto nemen’.';
    /* bij een identiteitsbewijs kies je kaart of paspoort: een paspoort is hoger, anders valt onderaan een stuk weg */
    const soortKeuze = () => !o.paspoort || !verh ? '' : `<div class="m2gs-soort" role="group" aria-label="Soort document">${[['kaart', 'Identiteitskaart', KAART], ['paspoort', 'Paspoort', PASPOORT]].map(([s, t, v]) => `<button type="button" data-s="${s}" aria-pressed="${verh === v}">${t}</button>`).join('')}</div>`;
    return new Promise(klaar => {
      const D = document.createElement('div');
      D.className = 'm2gs'; D.setAttribute('role', 'dialog'); D.setAttribute('aria-modal', 'true'); D.setAttribute('aria-label', 'Document scannen');
      document.body.appendChild(D);
      const vorigeOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
      let stream = null, tik = null, foto = null, quad = null, resultaat = null, gedaan = false, herkansing = 0, kader0 = null, uitCamera = false;
      const stopCamera = () => { clearInterval(tik); tik = null; if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } };
      const einde = uit => { if (gedaan) return; gedaan = true; stopCamera(); document.removeEventListener('keydown', toets, true); D.remove(); document.documentElement.style.overflow = vorigeOverflow; klaar(uit); };
      const toets = e => { if (e.key === 'Escape') { e.stopPropagation(); einde(null); } };
      document.addEventListener('keydown', toets, true);
      const kop = t => `<div class="m2gs-kop"><h3>${esc(t || o.titel || 'Document scannen')}</h3><button type="button" class="m2gs-x" data-s="dicht" aria-label="Sluiten">✕</button></div>`;
      const kies = (tekst, klasse) => `<label class="${klasse || 'm2gs-b2'}">${tekst}<input type="file" accept="image/*${o.pdf ? ',application/pdf' : ''}"${klasse === 'm2gs-b1' ? ' capture="environment"' : ''}></label>`;

      async function uitBestand(f) {
        if (!f) return;
        if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name || '')) return einde(f);
        D.innerHTML = kop() + '<div class="m2gs-beeld"><div class="m2gs-fout">Foto verwerken…</div></div>';
        stopCamera();
        try { foto = await laad(f); } catch (e) { return fout('<p>Deze foto kan niet gelezen worden. Kies een andere.</p>'); }
        const m = maat(foto), v = verh || m.w / m.h;
        /* het uitgangskader: zo groot mogelijk in het midden van de foto */
        let bw = m.w * .9, bh = bw / v; if (bh > m.h * .9) { bh = m.h * .9; bw = bh * v; }
        const R = { x: (m.w - bw) / 2, y: (m.h - bh) / 2, w: bw, h: bh };
        kader0 = R; uitCamera = false;
        const z = verh ? zoekKader(foto, R, v) : { zijden: 0 };
        quad = z.zijden >= 3 ? z.quad : hoeken({ x: m.w * .02, y: m.h * .02, w: m.w * .96, h: m.h * .96 });
        if (z.zijden >= 3) nakijken(); else aanpassen(true);
      }

      function fout(html) {
        stopCamera();
        D.innerHTML = kop() + `<div class="m2gs-beeld"><div class="m2gs-fout"><div class="m2gs-kaart">${html}</div></div></div><div class="m2gs-voet">${kies('Foto nemen of kiezen', 'm2gs-b1')}</div>`;
      }

      async function camera() {
        stopCamera();
        D.innerHTML = kop() + soortKeuze() + `<div class="m2gs-beeld"><video autoplay playsinline muted></video><div class="m2gs-kader" hidden><i data-h="lb"></i><i data-h="rb"></i><i data-h="lo"></i><i data-h="ro"></i></div><p class="m2gs-status">Camera starten…</p></div>
<div class="m2gs-uit">${uitleg()}</div>
<div class="m2gs-voet">${kies('Foto kiezen')}<button type="button" class="${verh ? 'm2gs-b2' : 'm2gs-b1'}" data-s="klik">${verh ? 'Zelf foto nemen' : 'Foto nemen'}</button></div>`;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fout(o.hulp ? o.hulp('geen') : '<p>Op dit toestel kunnen we de camera niet rechtstreeks openen.</p>');
        const t0 = Date.now();
        try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); }
        catch (e) {
          const n = e && e.name, reden = n === 'NotAllowedError' || n === 'SecurityError' ? (n === 'SecurityError' || Date.now() - t0 < 400 ? 'beleid' : 'geweigerd') : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'geencamera' : n === 'NotReadableError' ? 'bezet' : 'geen';
          return fout(o.hulp ? o.hulp(reden) : '<p>De camera kon niet starten. Neem de foto met de knop hieronder.</p>');
        }
        if (gedaan) return stopCamera();
        const vid = D.querySelector('video'); if (!vid) return stopCamera();
        vid.srcObject = stream; vid.play && vid.play().catch(() => { });
        /* doorlopend scherpstellen (Android); op een iPhone doet de camera dat zelf */
        try { const tr = stream.getVideoTracks()[0], kan = tr.getCapabilities ? tr.getCapabilities() : {}; if ((kan.focusMode || []).includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => { }); } catch (e) { }
        const vak = D.querySelector('.m2gs-beeld'), kader = D.querySelector('.m2gs-kader'), status = D.querySelector('.m2gs-status');
        let K = null, vorig = null;
        const zet = () => { kader.style.left = K.x + 'px'; kader.style.top = K.y + 'px'; kader.style.width = K.w + 'px'; kader.style.height = K.h + 'px'; kader.hidden = false; };
        const begin = () => {
          const W = vak.clientWidth, H = vak.clientHeight; if (!W || !H) return;
          let w = W * .9, h = w / (verh || 1.4); if (h > H * .72) { h = H * .72; w = h * (verh || 1.4); }
          K = { x: (W - w) / 2, y: (H - h) / 2, w, h }; zet();
        };
        /* van schermcoördinaten naar het videobeeld (object-fit: cover) */
        const inVideo = () => {
          const W = vid.videoWidth, H = vid.videoHeight, bw = vak.clientWidth, bh = vak.clientHeight, sc = Math.max(bw / W, bh / H), ox = (bw - W * sc) / 2, oy = (bh - H * sc) / 2;
          return { x: (K.x - ox) / sc, y: (K.y - oy) / sc, w: K.w / sc, h: K.h / sc };
        };
        vid.addEventListener('loadedmetadata', () => { begin(); status.textContent = verh ? 'Leg ' + wat() + ' in het kader' : 'Zet het document in het kader'; }, { once: true });
        if (vid.videoWidth) begin();
        /* hoek slepen: het kader verandert rond zijn midden */
        let sleep = null;
        kader.addEventListener('pointerdown', e => { const h = e.target.closest('[data-h]'); if (!h) return; e.preventDefault(); sleep = { cx: K.x + K.w / 2, cy: K.y + K.h / 2 }; h.setPointerCapture(e.pointerId); });
        kader.addEventListener('pointermove', e => {
          if (!sleep) return; const r = vak.getBoundingClientRect(), W = vak.clientWidth, H = vak.clientHeight;
          const w = Math.min(W - 8, Math.max(120, Math.abs(e.clientX - r.left - sleep.cx) * 2)), h = Math.min(H - 8, Math.max(80, Math.abs(e.clientY - r.top - sleep.cy) * 2));
          K = { x: sleep.cx - w / 2, y: sleep.cy - h / 2, w, h }; zet(); vorig = null;
        });
        kader.addEventListener('pointerup', () => sleep = null); kader.addEventListener('pointercancel', () => sleep = null);

        let bezig = false;
        const gebiedVan = R => ({ x: Math.max(0, R.x), y: Math.max(0, R.y), w: Math.min(vid.videoWidth - Math.max(0, R.x), R.w), h: Math.min(vid.videoHeight - Math.max(0, R.y), R.h) });
        const neem = async () => {
          if (bezig || !vid.videoWidth || !K) return;
          bezig = true; status.textContent = 'Foto nemen…';
          const R = inVideo(), G = gebiedVan(R);
          let beste = null, top = -1;
          for (let i = 0; i < 3; i++) {
            if (gedaan || !stream) return;
            const f = doek(vid.videoWidth, vid.videoHeight); f.getContext('2d').drawImage(vid, 0, 0);
            const sc = scherpte(f, G).s; if (sc > top) { top = sc; beste = f; }
            if (i < 2) await new Promise(r => setTimeout(r, 90));
          }
          if (gedaan || !stream) return;
          foto = beste;
          kader0 = R; uitCamera = true;
          const z = verh ? zoekKader(foto, R, verh, true) : { zijden: 0 };
          quad = z.zijden >= 3 || z.paar ? z.quad : hoeken(G);
          stopCamera(); if (navigator.vibrate) navigator.vibrate(30); nakijken();
        };
        D._neem = neem;
        /* vanzelf een foto zodra het document scherp en stil in het kader staat:
           alle vier de randen gezien: na een halve seconde. Niet alle vier (duimen op de kaart, weinig contrast): na 2 s.
           Blijft er schittering: toch na 4,5 s, je ziet daarna zelf of het leesbaar is. Een kort schokje zet de teller niet op nul. */
        let punten = 0, vorigSchets = null;
        D._soort = () => { punten = 0; vorig = null; begin(); };
        /* een gewoon document (geen vaste maat) neemt de klant zelf */
        if (verh) tik = setInterval(() => {
          if (!vid.videoWidth || !K || sleep || bezig) return;
          const R = inVideo(), G = gebiedVan(R), z = zoekKader(vid, R, verh, true);
          const q = scherpte(vid, G), nu = schets(vid, G);
          const beweging = vorigSchets ? verschil(nu, vorigSchets) : 99; vorigSchets = nu;
          const volledig = z.zijden === 4;
          const aanwezig = volledig || (z.zijden === 3 && z.paar) || (!!z.dek && z.dek[0] >= .75 && z.dek[1] >= .75);
          const stil = beweging < 22 && (!volledig || (!!vorig && vorig.every((p, i) => Math.hypot(p.x - z.quad[i].x, p.y - z.quad[i].y) < R.w * .05)));
          vorig = z.quad;
          let tekst, klaar = false;
          if (q.licht < 45) tekst = 'Meer licht nodig';
          else if (!aanwezig) tekst = z.zijden >= 3 ? 'Bijna: ' + wat() + ' helemaal in het kader' : 'Leg ' + wat() + ' in het kader';
          else if (q.s < (volledig ? 45 : 80)) tekst = 'Scherpstellen…';
          else if (!stil) tekst = 'Gezien, hou even stil';
          else klaar = true;
          punten = klaar ? punten + 1 : Math.max(0, punten - (aanwezig ? 1 : 3));
          if (klaar) {
            const nodig = q.wit > .06 ? 15 : volledig ? 2 : 6 * (1 + herkansing);
            tekst = q.wit > .06 ? 'Schittering: kantel ' + wat() + ' wat' : 'Hou stil, ik neem de foto…';
            if (punten >= nodig) neem();
          }
          kader.classList.toggle('goed', klaar); status.textContent = bezig ? 'Foto nemen…' : tekst;
        }, 300);
      }

      /* na de foto toch kaart of paspoort kiezen: dezelfde foto opnieuw uitsnijden, met een kader van die vorm */
      function herknip(v) {
        if (!foto || !kader0 || v === verh) return;
        const h = kader0.w / v, R = { x: kader0.x, y: kader0.y + kader0.h / 2 - h / 2, w: kader0.w, h };
        verh = v; kader0 = R;
        const z = zoekKader(foto, R, v, uitCamera), m = maat(foto);
        const x = Math.max(0, R.x), y = Math.max(0, R.y);
        quad = z.zijden >= 3 || (uitCamera && z.paar) ? z.quad : hoeken({ x, y, w: Math.min(m.w - x, R.w), h: Math.min(m.h - y, R.h) });
        nakijken();
      }

      /* keuze identiteitskaart of paspoort, ook al terwijl de camera nog start */
      function kiesSoort(v) {
        if (D.querySelector('.m2gs-foto')) return herknip(v);
        verh = v;
        D.querySelectorAll('.m2gs-soort button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.s === 'paspoort') === (v === PASPOORT))));
        const u = D.querySelector('.m2gs-uit'); if (u) u.innerHTML = uitleg();
        D._soort && D._soort();
      }

      /* na de foto: rechtgetrokken tonen en laten beoordelen */
      function nakijken() {
        D.innerHTML = kop('Is alles goed te lezen?') + '<div class="m2gs-beeld"><div class="m2gs-fout">Foto bijsnijden…</div></div>';
        setTimeout(() => {
          resultaat = rechttrek(foto, quad, verh);
          const fouten = beoordeel(resultaat);
          D.innerHTML = kop('Is alles goed te lezen?') + soortKeuze() + `<div class="m2gs-beeld"><div class="m2gs-foto"><img alt="Genomen foto" src="${resultaat.toDataURL('image/jpeg', .9)}"></div></div>
<p class="m2gs-vraag">Tik op de foto om in te zoomen.</p>${fouten.length ? `<p class="m2gs-let">${fouten.map(esc).join(' ')} Liever opnieuw.</p>` : ''}
<div class="m2gs-voet"><button type="button" class="m2gs-b2" data-s="opnieuw">Opnieuw</button><button type="button" class="m2gs-b2" data-s="kader">Kader aanpassen</button><button type="button" class="m2gs-b1" data-s="ok">Gelukt ✓</button></div>`;
        }, 30);
      }

      /* zelf de vier hoeken op de kaart zetten */
      function aanpassen(eerst) {
        D.innerHTML = kop('Zet de 4 punten op de hoeken') + `<div class="m2gs-beeld"><svg class="m2gs-svg"></svg></div>
<div class="m2gs-uit">${eerst ? 'We konden de randen niet zelf vinden. ' : ''}Sleep elk punt naar een hoek van de kaart.</div>
<div class="m2gs-voet"><button type="button" class="m2gs-b2" data-s="opnieuw">Opnieuw</button><button type="button" class="m2gs-b1" data-s="snij">Klaar</button></div>`;
        const vak = D.querySelector('.m2gs-beeld'), svg = D.querySelector('svg');
        const url = foto.toDataURL('image/jpeg', .85);
        let sleep = -1;
        const teken = () => {
          const W = vak.clientWidth, H = vak.clientHeight, s = Math.min((W - 40) / foto.width, (H - 40) / foto.height), ox = (W - foto.width * s) / 2, oy = (H - foto.height * s) / 2;
          const P = quad.map(p => [ox + p.x * s, oy + p.y * s]);
          svg.innerHTML = `<image href="${url}" x="${ox}" y="${oy}" width="${foto.width * s}" height="${foto.height * s}"/><polygon points="${P.map(p => p.join(',')).join(' ')}" fill="rgba(55,182,63,.14)" stroke="#37B63F" stroke-width="2"/>` +
            P.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="16" fill="rgba(55,182,63,.35)" stroke="#fff" stroke-width="2.5" data-i="${i}"/>`).join('');
          return { s, ox, oy };
        };
        let T = teken();
        svg.addEventListener('pointerdown', e => {
          const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
          let beste = -1, d = 60;
          quad.forEach((p, i) => { const a = Math.hypot(T.ox + p.x * T.s - px, T.oy + p.y * T.s - py); if (a < d) { d = a; beste = i; } });
          if (beste < 0) return; e.preventDefault(); sleep = beste; svg.setPointerCapture(e.pointerId);
        });
        svg.addEventListener('pointermove', e => {
          if (sleep < 0) return; const r = svg.getBoundingClientRect();
          quad[sleep] = { x: Math.max(0, Math.min(foto.width, (e.clientX - r.left - T.ox) / T.s)), y: Math.max(0, Math.min(foto.height, (e.clientY - r.top - T.oy) / T.s)) };
          T = teken();
        });
        svg.addEventListener('pointerup', () => sleep = -1); svg.addEventListener('pointercancel', () => sleep = -1);
      }

      D.addEventListener('change', e => { const i = e.target.closest('input[type=file]'); if (i && i.files && i.files[0]) uitBestand(i.files[0]); });
      D.addEventListener('click', async e => {
        const img = e.target.closest('.m2gs-foto img');
        if (img) { const v = img.parentNode, r = img.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; v.classList.toggle('zoom'); if (v.classList.contains('zoom')) setTimeout(() => { v.scrollLeft = img.offsetWidth * fx - v.clientWidth / 2; v.scrollTop = img.offsetHeight * fy - v.clientHeight / 2; }, 0); return; }
        const b = e.target.closest('[data-s]'); if (!b) return;
        const s = b.dataset.s;
        if (s === 'dicht') einde(null);
        else if (s === 'klik') D._neem && D._neem();
        else if (s === 'kaart' || s === 'paspoort') kiesSoort(s === 'paspoort' ? PASPOORT : KAART);
        else if (s === 'opnieuw') { herkansing++; camera(); }
        else if (s === 'kader') aanpassen(false);
        else if (s === 'snij') nakijken();
        else if (s === 'ok') { b.disabled = true; const f = await naarBestand(resultaat, o.naam); if (o.paspoort) f.soort = verh === PASPOORT ? 'paspoort' : 'kaart'; einde(f); }
      });
      if (o.bron instanceof Blob) uitBestand(o.bron); else camera();
    });
  }
  /* ---------- controle: staan identiteitskaart en rijbewijs op dezelfde naam, en hoe lang al rijbewijs ---------- */
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
  const eerste = s => norm(String(s || '').trim().split(/[\s,]+/)[0]);
  const datum = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s.slice(8) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : (s || '');
  const vandaag = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function duur(van, tot) {
    const a = String(van || '').split('-').map(Number), b = String(tot || vandaag()).split('-').map(Number);
    if (!a[0] || !b[0]) return null;
    let m = (b[0] - a[0]) * 12 + (b[1] - a[1]) - (b[2] < a[2] ? 1 : 0);
    if (m < 0) return null;
    const jaar = Math.floor(m / 12), maand = m % 12;
    return { jaar, maand, tekst: jaar + ' jaar' + (maand ? ' en ' + maand + (maand === 1 ? ' maand' : ' maanden') : '') };
  }
  const naam = x => [x.voornaam, x.naam].filter(Boolean).join(' ').trim();
  const zelfde = (a, b) => norm(a.naam) === norm(b.naam) && (!a.voornaam || !b.voornaam || eerste(a.voornaam) === eerste(b.voornaam));
  /* o = { id, rb (uitgelezen), klant (ingevuld), start, leeftijd: minimum, jaren: minimum } → [{ok, t}] */
  function controle(o) {
    const L = [], id = o.id || {}, rb = o.rb || {}, k = o.klant || {}, op = o.start && o.start > vandaag() ? o.start : vandaag();
    const min = o.leeftijd == null ? 21 : o.leeftijd, mj = o.jaren == null ? 2 : o.jaren;
    if (id.naam && rb.naam) L.push(zelfde(id, rb) ? { ok: true, t: 'Identiteitskaart en rijbewijs staan op dezelfde naam: ' + naam(rb) } : { ok: false, t: 'De naam verschilt: identiteitskaart ‘' + naam(id) + '’, rijbewijs ‘' + naam(rb) + '’' });
    if (id.geboorte && rb.geboorte) L.push(id.geboorte === rb.geboorte ? { ok: true, t: 'Dezelfde geboortedatum op beide documenten' } : { ok: false, t: 'De geboortedatum verschilt: ' + datum(id.geboorte) + ' op de identiteitskaart, ' + datum(rb.geboorte) + ' op het rijbewijs' });
    const doc = id.naam ? id : rb;
    if (doc.naam && k.naam && !zelfde(doc, k)) L.push({ ok: false, t: 'Ingevuld staat ‘' + naam(k) + '’, op het document ‘' + naam(doc) + '’' });
    const dg = id.geboorte || rb.geboorte;
    if (k.geboorte && dg && k.geboorte !== dg) L.push({ ok: false, t: 'De ingevulde geboortedatum (' + datum(k.geboorte) + ') komt niet overeen met het document (' + datum(dg) + ')' });
    const geb = k.geboorte || dg;
    if (geb && min) { const a = duur(geb, op); if (a) L.push({ ok: a.jaar >= min, t: 'Leeftijd bij de start: ' + a.jaar + ' jaar' + (a.jaar >= min ? '' : ' (minstens ' + min + ')') }); }
    const sinds = k.rbsinds || rb.sinds;
    if (sinds) { const a = duur(sinds, op); if (a) L.push({ ok: a.jaar >= mj, t: 'Rijbewijs B sinds ' + datum(sinds) + ': ' + a.tekst + ' in bezit' + (a.jaar >= mj ? '' : ' (minstens ' + mj + ' jaar)') }); }
    if (k.rbsinds && rb.sinds && k.rbsinds !== rb.sinds) L.push({ ok: false, t: 'Ingevuld ‘B behaald op’ ' + datum(k.rbsinds) + ', op het rijbewijs ' + datum(rb.sinds) });
    for (const [g, wat] of [[k.idgeldig || id.geldig, 'Identiteitskaart'], [k.rbgeldig || rb.geldig, 'Rijbewijs']]) if (g) L.push(g >= op ? { ok: true, t: wat + ' geldig tot ' + datum(g) } : { ok: false, t: wat + ' is niet meer geldig op de startdatum (' + datum(g) + ')' });
    return L;
  }
  /* wat het uitlezen op de foto zag (j.document, j.zijde), tegenover het vak waarin ze komt: soort 'id' of 'rb', zijde 'voorkant' of 'achterkant'.
     Geen duidelijk oordeel = geen fout. Geeft null, of { soort: 'document' | 'zijde' | 'anders', tekst }. */
  const DOC_NAAM = { identiteitskaart: 'een identiteitskaart', paspoort: 'een paspoort', verblijfskaart: 'een verblijfskaart', rijbewijs: 'een rijbewijs' };
  function foutDoc(j, soort, zijde) {
    const doc = String((j && j.document) || '').toLowerCase().trim(), z = String((j && j.zijde) || '').toLowerCase().trim();
    const rb = soort === 'rb', gevraagd = zijde === 'achterkant' ? 'achterkant' : 'voorkant';
    const hoort = 'de ' + gevraagd + ' van ' + (rb ? 'je rijbewijs' : 'je identiteitskaart' + (gevraagd === 'voorkant' ? ' of paspoort' : ''));
    if (rb ? ['identiteitskaart', 'paspoort', 'verblijfskaart'].includes(doc) : doc === 'rijbewijs') return { soort: 'document', tekst: 'Dit is ' + DOC_NAAM[doc] + '. Hier hoort ' + hoort + '.' };
    if (doc === 'iets anders') return { soort: 'anders', tekst: 'We herkennen hier geen ' + (rb ? 'rijbewijs' : 'identiteitskaart of paspoort') + '. Hier hoort ' + hoort + '.' };
    if (DOC_NAAM[doc] && doc !== 'paspoort' && (z === 'voorkant' || z === 'achterkant') && z !== gevraagd) return { soort: 'zijde', tekst: 'Dit is de ' + z + '. Hier hoort ' + hoort + '.' };
    return null;
  }
  window.M2GScan = { scan, controle, duur, datum, KAART, PASPOORT, foutDoc, _zoekKader: zoekKader, _rechttrek: rechttrek, _scherpte: scherpte };
})();
