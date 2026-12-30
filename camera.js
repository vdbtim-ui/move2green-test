/* Move2Green camera: een hologram op het live camerabeeld toont hoe elke foto genomen moet worden.
   Werkt op inname.html (.slot[data-s]), aflever.html ([data-aroundin]) en bij de wagenfoto's in Beheer (#eFoto).
   De foto gaat via hetzelfde bestandsveld als anders, dus opladen en controles blijven dezelfde. */
(function () {
  'use strict';
  if (window.M2GCam) return;
  const SRC = (document.currentScript && document.currentScript.src) || 'camera.js';
  const kan = () => window.isSecureContext && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && typeof DataTransfer === 'function';
  const gsm = () => matchMedia('(pointer: coarse)').matches;
  const wacht = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const TIP = {
    voor: 'Ga recht voor de wagen. Nummerplaat leesbaar.', achter: 'Ga recht achter de wagen. Nummerplaat leesbaar.',
    links: 'De hele linkerkant binnen de lijnen.', rechts: 'De hele rechterkant binnen de lijnen.',
    driekwart_voor: 'Schuin voor de wagen, op ooghoogte van het dak.', driekwart_achter: 'Schuin achter de wagen.',
    int_voor_bestuurder: 'Deur open: stoel en stuur in beeld.', int_voor_passagier: 'Deur open: passagiersstoel in beeld.',
    int_achter_links: 'Deur open: de achterbank in beeld.', int_achter_rechts: 'Deur open: de achterbank in beeld.',
    koffer: 'Koffer open, alles zichtbaar.', dashboard_km: 'Contact aan: km-stand en batterij scherp.', dashboard: 'Het hele dashboard.',
    kabel_t2: 'De laadkabel met beide stekkers.', kabel_230: 'Kabel, adapter en 230V-stekker.',
    velg: 'Recht voor het wiel, de velg vult de cirkel.', laadpoort: 'Klep open.', detail: 'Dichtbij en scherp.', schade: 'Schade in de cirkel, dichtbij en scherp.'
  };
  const BUITEN = ['voor', 'achter', 'links', 'rechts', 'driekwart_voor', 'driekwart_achter', 'int_voor_bestuurder', 'int_voor_passagier', 'int_achter_links', 'int_achter_rechts', 'koffer', 'dashboard_km', 'dashboard'];
  const INNAME = { voor: 'voor', achter: 'achter', links: 'links', rechts: 'rechts', int_bestuurder_voor: 'int_voor_bestuurder', int_passagier_voor: 'int_voor_passagier', int_bestuurder_achter: 'int_achter_links', int_passagier_achter: 'int_achter_rechts', koffer: 'koffer', dashboard: 'dashboard_km', kabel_t2: 'kabel_t2', kabel_transfo: 'kabel_230', schade: 'schade' };
  const AFLEVER = { voor: 'voor', achter: 'achter', links: 'links', rechts: 'rechts', dashboard: 'dashboard_km', intvoor: 'int_voor_bestuurder', intachter: 'int_achter_links', koffer: 'koffer' };
  /* zelfde volgorde als de categorieën in Beheer (FCAT): de categorie staat in de bestandsnaam */
  const WAGEN = [['driekwart_voor', 'Driekwart voor'], ['voor', 'Voorkant'], ['links', 'Zijkant'], ['driekwart_achter', 'Driekwart achter'], ['achter', 'Achterkant'], ['int_voor_bestuurder', 'Interieur voor'], ['int_achter_links', 'Interieur achter'], ['dashboard', 'Dashboard'], ['koffer', 'Koffer'], ['velg', 'Velg en band'], ['laadpoort', 'Laadpoort'], ['detail', 'Detail']];

  /* ---------- welke foto's vraagt deze pagina ---------- */
  function lijst() {
    if (document.querySelector('.slot[data-s] label.add')) {
      return [...document.querySelectorAll('.slot[data-s]')].map(d => {
        const k = d.dataset.s, t = d.querySelector('.t');
        return { id: k, holo: INNAME[k] || null, naam: 'm2gcam-' + k, label: (t ? t.textContent : k).replace(/\s*\*\s*$/, '').trim(),
          klaar: !!d.querySelector('.th img'), meer: true, extra: k === 'schade' || k === 'extra',
          invoer: () => document.querySelector('.slot[data-s="' + k + '"] label.add input[type=file]') };
      });
    }
    if (document.querySelector('[data-aroundin],[data-around]')) {
      const L = [...document.querySelectorAll('.aslot')].map(d => {
        const i = d.querySelector('[data-aroundin]'), b = d.querySelector('[data-around]'), k = i ? i.dataset.aroundin : b ? b.dataset.around : '';
        if (!(k in AFLEVER)) return null;
        const s = d.querySelector(':scope > span');
        return { id: k, holo: AFLEVER[k], naam: 'm2gcam-' + k, label: ((s && s.firstChild && s.firstChild.textContent) || k).trim(), klaar: !i, meer: false, extra: false,
          invoer: () => document.querySelector('[data-aroundin="' + k + '"]') };
      }).filter(Boolean);
      if (document.querySelector('[data-aextrain]')) L.push({ id: 'extra', holo: null, naam: 'm2gcam-extra', label: 'Extra foto', klaar: false, meer: true, extra: true, invoer: () => document.querySelector('[data-aextrain]') });
      return L;
    }
    if (document.getElementById('eFoto')) {
      return WAGEN.map(([h, l], i) => ({ id: 'w' + i, holo: h, naam: 'm2gcam-' + i, label: l, klaar: false, meer: true, extra: false, invoer: () => document.getElementById('eFoto') }));
    }
    return [];
  }

  /* ---------- opladen: één voor één via het gewone bestandsveld ---------- */
  const rij = []; let bezig = false, mislukt = [];
  async function geef(shot, file) {
    let inp = null;
    for (let i = 0; i < 40 && !(inp = shot.invoer()); i++) await wacht(250);
    if (!inp) throw new Error('geen veld');
    const dt = new DataTransfer(); dt.items.add(file); inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    for (let i = 0; i < 360 && inp.isConnected && inp.files.length; i++) await wacht(250);
  }
  async function verwerk() {
    if (bezig) return;
    bezig = true;
    while (rij.length) {
      toonBezig();
      const { shot, file } = rij[0];
      try { await geef(shot, file); } catch (e) { mislukt.push(shot.label); }
      rij.shift();
    }
    bezig = false; toonBezig();
    if (mislukt.length) { const m = 'Niet bewaard: ' + mislukt.join(', ') + '. Neem die foto opnieuw.'; mislukt = []; if (window.M2G_UI) window.M2G_UI.melding(m); else window.alert(m); }
  }

  /* ---------- het camerascherm ---------- */
  let ov = null, stroom = null, L = [], nu = 0, lijnen = true, foto = null, holoLaad = null, doorlaat = null, vorigScroll = '';
  const q = s => ov.querySelector(s);
  function holoData() {
    if (window.M2G_HOLO) return Promise.resolve();
    if (!holoLaad) holoLaad = new Promise((ok, fout) => { const s = document.createElement('script'); s.src = SRC.replace(/camera\.js.*$/, 'holo.js?v=71f2da132e'); s.onload = ok; s.onerror = () => { holoLaad = null; fout(); }; document.head.appendChild(s); });
    return holoLaad;
  }
  function stijl() {
    if (document.getElementById('mc-stijl')) return;
    const s = document.createElement('style'); s.id = 'mc-stijl';
    s.textContent = `
.m2gcam{position:fixed;inset:0;z-index:2147483000;background:#000;color:#fff;display:flex;flex-direction:column;font:15px/1.35 Inter,system-ui,-apple-system,sans-serif;touch-action:manipulation;-webkit-user-select:none;user-select:none}
.m2gcam button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.m2gcam [hidden]{display:none!important}
.mc-top{display:flex;align-items:center;gap:10px;padding:max(10px,env(safe-area-inset-top)) 12px 10px}
.mc-titel{flex:1;min-width:0;text-align:center}.mc-titel b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:16px;overflow:hidden}.mc-titel span{display:block;font-size:12px;color:#B8B4AF}
.mc-rond{width:44px;height:44px;flex:0 0 44px;border-radius:50%;border:0;background:rgba(255,255,255,.14);font-size:20px;display:flex;align-items:center;justify-content:center;padding:0}
.mc-lijn{min-width:64px;height:40px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:transparent;font-size:13px;padding:0 10px}
.mc-lijn[aria-pressed=true]{background:#37B63F;border-color:#37B63F;color:#062b0a;font-weight:700}
.mc-beeld{position:relative;flex:1;min-height:0;overflow:hidden}
.mc-beeld video,.mc-beeld .mc-stil{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}
.mc-holo{position:absolute;pointer-events:none;color:#5CFF7A;filter:drop-shadow(0 0 1px rgba(0,0,0,.9)) drop-shadow(0 0 6px rgba(55,182,63,.75));animation:mc-puls 2.4s ease-in-out infinite}
.mc-holo svg{width:100%;height:100%;display:block}
@keyframes mc-puls{50%{opacity:.62}}
@media (prefers-reduced-motion:reduce){.mc-holo{animation:none}}
.mc-tip{position:absolute;left:12px;right:12px;bottom:10px;text-align:center;pointer-events:none}
.mc-tip span{display:inline-block;background:rgba(0,0,0,.6);border-radius:999px;padding:6px 12px;font-size:13px}
.mc-draai{position:absolute;left:50%;top:10px;transform:translateX(-50%);background:#FBC719;color:#110F0D;font-weight:700;font-size:13px;border-radius:999px;padding:6px 12px;white-space:nowrap;pointer-events:none}
.mc-al{position:absolute;right:10px;top:10px;background:#37B63F;color:#062b0a;font-weight:700;font-size:12px;border-radius:999px;padding:4px 10px}
.mc-fout{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center}
.mc-onder{padding:12px 12px max(12px,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:8px}
.mc-knoppen{display:flex;align-items:center;justify-content:center;gap:34px;width:100%}
.mc-knip{width:74px;height:74px;border-radius:50%;border:4px solid #fff;background:transparent;padding:4px}
.mc-knip::after{content:'';display:block;width:100%;height:100%;border-radius:50%;background:#fff}
.mc-knip:active::after{transform:scale(.9)}
.mc-knip:disabled{opacity:.3}
.mc-kies{background:none;border:0;text-decoration:underline;color:#B8B4AF;font-size:14px;min-height:36px}
.mc-groot{min-height:50px;border-radius:999px;border:1px solid rgba(255,255,255,.4);background:transparent;padding:0 22px;font-weight:700}
.mc-groot.go{background:#37B63F;border-color:#37B63F;color:#062b0a}
.mc-bezig{font-size:12px;color:#B8B4AF;min-height:16px}
@media (orientation:landscape){
 .m2gcam{display:grid;grid-template-columns:minmax(0,1fr) calc(150px + env(safe-area-inset-right));grid-template-rows:minmax(0,1fr)}
 .mc-top{position:absolute;left:0;right:calc(150px + env(safe-area-inset-right));top:0;z-index:2;background:linear-gradient(rgba(0,0,0,.72),rgba(0,0,0,0));padding:max(6px,env(safe-area-inset-top)) 10px 16px max(10px,env(safe-area-inset-left))}
 .mc-beeld{grid-column:1;grid-row:1;margin-left:env(safe-area-inset-left)}
 .mc-al{top:62px}
 .mc-onder{grid-column:2;grid-row:1;justify-content:center;padding:6px max(8px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom)) 8px}
 .mc-knoppen.mc-nemen{display:grid;grid-template-columns:1fr 1fr;gap:10px;justify-items:center}
 .mc-nemen .mc-knip{grid-column:1/-1;grid-row:1}
 .mc-knoppen.mc-kijk{flex-direction:column;gap:10px}
 .mc-kies{text-align:center}
}
.mc-ronde{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:10px 0;min-height:48px;border-radius:999px;border:0;background:#37B63F;color:#062b0a;font:700 15px/1 Inter,system-ui,sans-serif;cursor:pointer}
.mc-ronde.klein{width:auto;margin:0;padding:0 18px;min-height:44px}
.mc-ronde svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}`;
    document.head.appendChild(s);
  }

  function bouw() {
    stijl();
    ov = document.createElement('div');
    ov.className = 'm2gcam'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Camera met hulplijnen');
    ov.innerHTML = `<div class="mc-top"><button type="button" class="mc-rond mc-x" aria-label="Camera sluiten">✕</button><div class="mc-titel"><b></b><span></span></div><button type="button" class="mc-lijn" aria-pressed="true">Lijnen</button></div>
<div class="mc-beeld"><video playsinline muted autoplay></video><img class="mc-stil" alt="Genomen foto" hidden><div class="mc-holo"></div><div class="mc-draai" hidden>Draai je gsm dwars</div><div class="mc-al" hidden>✓ toegevoegd</div><div class="mc-tip"><span></span></div><div class="mc-fout" hidden></div></div>
<div class="mc-onder"><div class="mc-knoppen mc-nemen"><button type="button" class="mc-rond mc-vorige" aria-label="Vorige foto">‹</button><button type="button" class="mc-knip" aria-label="Foto nemen"></button><button type="button" class="mc-rond mc-volgende" aria-label="Volgende foto">›</button></div>
<div class="mc-knoppen mc-kijk" hidden><button type="button" class="mc-groot mc-opnieuw">Opnieuw</button><button type="button" class="mc-groot go mc-gebruik">Gebruiken</button></div>
<button type="button" class="mc-kies">Kies uit je foto's</button><div class="mc-bezig" aria-live="polite"></div></div>`;
    document.body.appendChild(ov);
    q('.mc-x').onclick = sluit;
    q('.mc-lijn').onclick = e => { lijnen = !lijnen; e.currentTarget.setAttribute('aria-pressed', String(lijnen)); q('.mc-holo').hidden = !lijnen || !!foto; };
    q('.mc-vorige').onclick = () => ga(nu - 1);
    q('.mc-volgende').onclick = () => ga(nu + 1);
    q('.mc-knip').onclick = knip;
    q('.mc-opnieuw').onclick = () => { wisFoto(); toon(); };
    q('.mc-gebruik').onclick = gebruik;
    q('.mc-kies').onclick = kies;
    const v = q('video');
    v.addEventListener('loadedmetadata', plaats); v.addEventListener('resize', plaats);
  }

  function ga(i) { nu = (i + L.length) % L.length; wisFoto(); toon(); }
  function wisFoto() { if (foto) { URL.revokeObjectURL(foto.url); foto = null; } }
  function toon() {
    if (!ov) return;
    const s = L[nu];
    q('.mc-titel b').textContent = s.label;
    q('.mc-titel span').textContent = (nu + 1) + ' van ' + L.length;
    const h = q('.mc-holo'), svg = s.holo && window.M2G_HOLO && window.M2G_HOLO[s.holo], sleutel = s.holo + (svg ? '' : ' leeg');
    if (h.dataset.k !== sleutel) { h.innerHTML = svg || ''; h.dataset.k = sleutel; }
    h.hidden = !lijnen || !!foto || !svg;
    q('.mc-lijn').hidden = !s.holo;
    const tip = foto ? 'Scherp en helemaal in beeld?' : (TIP[s.holo] || '');
    q('.mc-tip').hidden = !tip; q('.mc-tip span').textContent = tip;
    q('.mc-al').hidden = !!foto || !s.klaar;
    q('.mc-stil').hidden = !foto; if (foto) q('.mc-stil').src = foto.url;
    q('.mc-nemen').hidden = !!foto; q('.mc-kijk').hidden = !foto; q('.mc-kies').hidden = !!foto;
    const kanNemen = s.meer || !s.klaar;   /* een vak met één foto vervang je in het formulier zelf */
    q('.mc-knip').disabled = !stroom || !kanNemen;
    q('.mc-vorige').disabled = q('.mc-volgende').disabled = L.length < 2;
    plaats();
    toonBezig();
  }
  /* het hologram ligt precies over het camerabeeld (niet over de zwarte randen) */
  function plaats() {
    if (!ov) return;
    const b = q('.mc-beeld'), v = q('video'), W = b.clientWidth, H = b.clientHeight, vw = v.videoWidth || 4, vh = v.videoHeight || 3;
    const f = Math.min(W / vw, H / vh), w = vw * f, h = vh * f, el = q('.mc-holo');
    el.style.left = (W - w) / 2 + 'px'; el.style.top = (H - h) / 2 + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px';
    const s = L[nu];
    q('.mc-draai').hidden = !!foto || !stroom || !(vh > vw) || !s || !BUITEN.includes(s.holo);
  }
  function toonBezig() {
    if (!ov) return;
    q('.mc-bezig').textContent = rij.length ? (rij.length === 1 ? 'Foto wordt bewaard…' : rij.length + " foto's worden bewaard…") : '';
  }
  async function start() {
    stop();
    const f = q('.mc-fout'); f.hidden = true;
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2048 }, height: { ideal: 1536 } } });
      if (!ov) { st.getTracks().forEach(t => t.stop()); return; }
      stroom = st;
      const v = q('video'); v.srcObject = st; await v.play().catch(() => {});
      toon();
    } catch (e) {
      if (!ov) return;
      const geweigerd = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      f.innerHTML = '<p>' + (geweigerd ? 'De camera is geblokkeerd. Sta de camera toe in je browser, of kies je foto.' : 'De camera start hier niet. Kies je foto.') + '</p><button type="button" class="mc-groot go">Kies een foto</button>';
      f.hidden = false;
      f.querySelector('button').onclick = () => kies(true);
      q('.mc-knip').disabled = true;
    }
  }
  function stop() { if (stroom) { stroom.getTracks().forEach(t => t.stop()); stroom = null; } }
  function knip() {
    const v = q('video'), vw = v.videoWidth, vh = v.videoHeight;
    if (!vw || !stroom) return;
    const f = Math.min(1, 2048 / Math.max(vw, vh)), c = document.createElement('canvas');
    c.width = Math.round(vw * f); c.height = Math.round(vh * f);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    const s = L[nu];
    c.toBlob(b => {
      if (!b || !ov || L[nu] !== s) return;
      wisFoto();
      foto = { url: URL.createObjectURL(b), file: new File([b], s.naam + '.jpg', { type: 'image/jpeg', lastModified: Date.now() }) };
      if (navigator.vibrate) navigator.vibrate(20);
      toon();
    }, 'image/jpeg', 0.9);
  }
  function gebruik() {
    const s = L[nu];
    if (!foto) return;
    rij.push({ shot: s, file: foto.file });
    s.klaar = true;
    wisFoto();
    verwerk();
    /* volgende die nog ontbreekt; schade en extra foto's zijn niet verplicht */
    for (let i = 1; i <= L.length; i++) { const j = (nu + i) % L.length; if (!L[j].klaar && !L[j].extra) { nu = j; toon(); return; } }
    sluit();
  }
  /* kiezen uit de fotobibliotheek: zelfde bestandsveld, zonder 'capture' */
  function kies(metCamera) {
    const s = L[nu], inp = s && s.invoer();
    sluit();
    if (!inp) return;
    const cap = inp.getAttribute('capture');
    if (metCamera !== true && cap !== null) { inp.removeAttribute('capture'); setTimeout(() => inp.setAttribute('capture', cap), 1500); }
    doorlaat = inp;
    try { inp.click(); } finally { doorlaat = null; }
  }

  function open(id) {
    if (ov) return;
    L = lijst();
    if (!L.length) return;
    let i = id == null ? -1 : L.findIndex(s => s.id === id);
    if (i < 0) i = L.findIndex(s => !s.klaar && !s.extra);
    nu = Math.max(0, i);
    vorigScroll = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    bouw(); toon();
    holoData().then(toon, () => {});
    start();
  }
  function sluit() {
    if (!ov) return;
    stop(); wisFoto();
    ov.remove(); ov = null;
    document.documentElement.style.overflow = vorigScroll;
  }
  addEventListener('resize', () => { plaats(); });
  addEventListener('keydown', e => { if (ov && e.key === 'Escape') { e.stopPropagation(); sluit(); } }, true);
  document.addEventListener('visibilitychange', () => { if (!ov) return; if (document.hidden) stop(); else start(); });

  /* ---------- tik op een fotovak = onze camera ---------- */
  document.addEventListener('click', e => {
    if (!kan() || !gsm() || !e.target.closest || e.target === doorlaat) return;
    let id = null;
    const inn = e.target.closest('.slot[data-s] label.add');
    if (inn) id = inn.closest('[data-s]').dataset.s;
    const afl = !id && e.target.closest('.aslot label');
    if (afl) { const i = afl.querySelector('[data-aroundin],[data-aextrain]'); if (i) id = i.dataset.aroundin || 'extra'; }
    if (!id) return;
    e.preventDefault(); e.stopPropagation();
    open(id);
  }, true);

  /* ---------- knop 'alle foto's met hulplijnen' waar de pagina foto's vraagt ---------- */
  const ICOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2.4h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/></svg>';
  function maakKnop(klein) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mc-ronde' + (klein ? ' klein' : '');
    b.innerHTML = ICOON + (klein ? 'Foto\'s nemen met hulplijnen' : 'Alle foto\'s met hulplijnen');
    b.onclick = e => { e.preventDefault(); open(null); };
    return b;
  }
  function knoppen() {
    if (!kan() || !gsm()) return;
    const s = document.getElementById('slots');
    if (s && s.querySelector('.slot[data-s] label.add') && !(s.previousElementSibling && s.previousElementSibling.classList.contains('mc-ronde'))) { stijl(); s.before(maakKnop()); }
    const a = document.getElementById('around');
    if (a) {
      const k = a.previousElementSibling && a.previousElementSibling.classList.contains('mc-ronde') ? a.previousElementSibling : null;
      if (a.querySelector('[data-aroundin]')) { if (!k) { stijl(); a.before(maakKnop()); } } else if (k) k.remove();
    }
    const l = document.querySelector('label[for=eFoto]');
    if (l && !(l.nextElementSibling && l.nextElementSibling.classList.contains('mc-ronde'))) { stijl(); l.after(maakKnop(true)); }
  }
  let t = 0;
  new MutationObserver(() => { if (!t) t = setTimeout(() => { t = 0; knoppen(); }, 120); }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== 'loading') knoppen(); else addEventListener('DOMContentLoaded', knoppen);

  window.M2GCam = { open, sluit, kan };
})();
