/* Voorbeeldbeeld van de Tesla: een vrije Unsplash-foto van de nieuwe generatie, waarvan enkel de lak digitaal
   wordt ingekleurd. Foto's: Model 3 door Hombre, Model Y door Maxim (Unsplash-licentie). */
(function () {
  const HEX = { PPSW: '#e9ebee', PN01: '#4b4f55', PX02: '#111215', PB02: '#132a5e', PB03: '#2e5f96', PR01: '#870a1c', PN00: '#a4a9b0' };
  const WIT = '#e9ebee';
  const FOTO = {
    m3: { id: '1720802151165-a0e3faf2db05', door: 'Hombre', basis: 'PPSW', uit: [85, 165, 890, 556], lw: 208, dk: 38, dr: 28, g: 0.35, hl: 0.75,
      vorm: [[338,244],[370,243],[402,245],[446,248],[495,256],[535,265],[575,274],[614,289],[654,309],[684,327],[704,340],[713,351],[750,357],[795,364],[835,377],[865,392],[890,404],[905,418],[921,440],[926,449],[926,496],[925,550],[924,567],[896,574],[856,583],[817,591],[777,599],[737,605],[698,611],[658,613],[619,615],[579,615],[539,613],[521,607],[519,584],[515,552],[512,520],[504,496],[492,461],[485,433],[476,425],[467,417],[444,415],[420,424],[402,438],[397,461],[393,489],[393,531],[392,562],[342,550],[302,537],[249,522],[208,510],[193,504],[184,484],[175,455],[167,419],[160,397],[149,390],[138,393],[133,404],[131,419],[133,386],[136,368],[142,350],[153,339],[171,335],[189,324],[196,308],[211,292],[229,277],[247,266],[265,259],[283,252],[309,246]],
      weg: [[[198,317],[204,299],[218,284],[240,270],[265,261],[291,257],[316,259],[338,270],[356,288],[374,317],[387,343],[389,355],[356,354],[283,343],[229,337],[204,326]],
        [[351,251],[402,249],[504,258],[596,281],[666,309],[702,346],[707,351],[642,349],[550,348],[481,349],[434,348],[416,341],[393,313],[365,272],[349,252]],
        [[515,409],[559,412],[596,418],[646,427],[684,440],[719,459],[689,460],[650,455],[599,449],[563,445],[539,429],[515,412]],
        [[893,408],[908,414],[920,430],[927,447],[917,449],[903,436],[895,420]],
        [[786,503],[904,493],[908,531],[900,541],[841,551],[797,554],[784,546],[783,520]],
        [[680,586],[737,564],[797,558],[856,548],[920,535],[920,546],[892,558],[817,574],[737,584],[682,587]]],
      bij: [[[283,339],[291,323],[305,317],[334,314],[345,319],[353,339],[354,344],[323,343],[294,341]]],
      plaat: [[785,505],[905,494],[908,531],[786,546]] },
    my: { id: '1740170512928-38f2c40a12c8', door: 'Maxim', basis: '', uit: [192, 170, 760, 475], lw: 136, dk: 30, dr: 24, g: 0.62, hl: 0.55,
      vorm: [[457,322],[480,300],[516,268],[554,248],[600,240],[648,236],[683,231],[718,228],[748,229],[778,233],[802,242],[822,257],[837,272],[846,282],[855,292],[866,303],[879,316],[883,329],[885,345],[888,367],[874,364],[863,377],[855,401],[853,423],[833,431],[741,481],[739,459],[734,437],[722,420],[702,412],[672,433],[659,448],[642,489],[632,541],[621,587],[597,594],[545,603],[493,598],[458,567],[406,556],[337,536],[256,515],[255,491],[257,453],[264,415],[279,392],[318,365],[364,346],[423,324]],
      weg: [[[457,323],[480,300],[516,268],[554,250],[600,243],[660,245],[727,248],[733,253],[720,283],[706,314],[690,334],[660,334],[600,327],[540,321],[480,322]],
        [[723,338],[730,311],[745,281],[763,256],[784,246],[799,247],[816,255],[833,270],[842,284],[843,295],[830,307],[799,321],[766,336],[733,339]],
        [[266,413],[280,420],[345,441],[420,454],[468,456],[474,454],[540,447],[600,437],[623,428],[618,441],[600,456],[560,463],[516,466],[474,467],[460,466],[364,453],[300,437],[269,426]],
        [[497,498],[516,490],[607,488],[604,508],[578,515],[516,512]],
        [[289,476],[397,497],[395,539],[289,513]]],
      bij: [[[750,338],[755,317],[763,311],[784,312],[794,316],[798,328],[799,338],[790,341],[769,339]],[[447,314],[455,301],[468,297],[463,312]]],
      plaat: [[290,477],[396,497],[394,538],[290,512]] }
  };
  const url = F => `https://images.unsplash.com/photo-${F.id}?w=1200&q=80&fm=jpg&fit=max`;
  const laden = {};
  function foto(m) {
    return laden[m] || (laden[m] = new Promise((ok, nee) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => { delete laden[m]; nee(new Error('foto')); }; i.src = url(FOTO[m]); }));
  }
  // zachte rand zonder canvas-filter (werkt ook op oudere iPhones)
  function vaag(a, W, H, keer) {
    const b = new Float32Array(a.length);
    for (let k = 0; k < keer; k++) {
      for (let y = 0; y < H; y++) { const r = y * W; for (let x = 0; x < W; x++) { const i = r + x; b[i] = (a[x ? i - 1 : i] + a[i] + a[x < W - 1 ? i + 1 : i]) / 3; } }
      for (let y = 0; y < H; y++) { const r = y * W; for (let x = 0; x < W; x++) { const i = r + x; a[i] = (b[y ? i - W : i] + b[i] + b[y < H - 1 ? i + W : i]) / 3; } }
    }
    return a;
  }
  const bewaard = {};
  // per wagen één keer: waar zit de lak (masker) en hoe licht is elk punt
  function voorbereid(m, im) {
    if (bewaard[m]) return bewaard[m];
    const F = FOTO[m], W = im.naturalWidth, H = im.naturalHeight, s = W / 1200;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
    const pad = P => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)); g.closePath(); g.fill(); };
    g.fillStyle = '#fff'; pad(F.vorm); g.globalCompositeOperation = 'destination-out'; F.weg.forEach(pad); g.globalCompositeOperation = 'source-over'; F.bij.forEach(pad);
    const vorm = g.getImageData(0, 0, W, H).data, masker = new Float32Array(W * H);
    for (let i = 0; i < masker.length; i++) masker[i] = vorm[i * 4 + 3] / 255;
    g.clearRect(0, 0, W, H); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, W, H), p = d.data, licht = new Float32Array(W * H);
    for (let i = 0; i < licht.length; i++) licht[i] = p[i * 4] * 0.2126 + p[i * 4 + 1] * 0.7152 + p[i * 4 + 2] * 0.0722;
    vaag(masker, W, H, 1);
    const zacht = vaag(licht.slice(), W, H, 2), idx = [], sterkte = [];
    for (let i = 0; i < masker.length; i++) {
      if (!masker[i]) continue;
      const t = Math.min(1, Math.max(0, (zacht[i] - F.dk) / F.dr)), a = masker[i] * t * t * (3 - 2 * t);
      if (a > 0.004) { idx.push(i); sterkte.push(a); }
    }
    return (bewaard[m] = { W, H, s, pixels: d, licht, idx: Int32Array.from(idx), sterkte: Float32Array.from(sterkte), kleur: {} });
  }
  function ingekleurd(m, lak) {
    const F = FOTO[m], V = bewaard[m], hex = lak === F.basis ? '' : (HEX[lak] || (lak ? WIT : ''));
    if (V.kleur[hex]) return V.kleur[hex];
    const c = document.createElement('canvas'); c.width = V.W; c.height = V.H; const g = c.getContext('2d');
    const d = g.createImageData(V.W, V.H); d.data.set(V.pixels.data);
    if (hex) {
      const p = d.data, t = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), tl = (t[0] * 0.2126 + t[1] * 0.7152 + t[2] * 0.0722) / 255;
      const vloer = 0.18 * (1 - tl), macht = 1 - F.g * tl * tl;
      for (let n = 0; n < V.idx.length; n++) {
        const i = V.idx[n], o4 = i * 4, a = V.sterkte[n], k = Math.pow(V.licht[i] / F.lw, macht);
        const glans = Math.max(0, k - 0.88) * 48 * (1 - tl) * (1 - tl) * F.hl + Math.max(0, k - 0.55) * 34 * Math.pow(1 - tl, 6) * F.hl;
        for (let j = 0; j < 3; j++) {
          let o = k <= 1 ? t[j] * (vloer + k * (1 - vloer)) : t[j] + (255 - t[j]) * Math.min(1, (k - 1) * (1.1 + 1.2 * (1 - tl)) * F.hl);
          p[o4 + j] = p[o4 + j] * (1 - a) + Math.min(255, o + glans) * a;
        }
      }
    }
    g.putImageData(d, 0, 0);
    plaat(g, F.plaat, V.s);
    const sleutels = Object.keys(V.kleur); if (sleutels.length > 6) delete V.kleur[sleutels[0]];
    return (V.kleur[hex] = c);
  }
  // onze eigen nummerplaat over die van de foto
  function plaat(g, P, s) {
    const [lb, rb, ro, lo] = P.map(p => [p[0] * s, p[1] * s]);
    g.save();
    g.beginPath(); g.moveTo(lb[0], lb[1]); g.lineTo(rb[0], rb[1]); g.lineTo(ro[0], ro[1]); g.lineTo(lo[0], lo[1]); g.closePath();
    g.fillStyle = '#f7f7f4'; g.fill(); g.lineWidth = 2 * s; g.strokeStyle = '#1d1d1b'; g.stroke();
    const mx = (lb[0] + rb[0] + ro[0] + lo[0]) / 4, my = (lb[1] + rb[1] + ro[1] + lo[1]) / 4;
    const hoek = Math.atan2(rb[1] - lb[1] + ro[1] - lo[1], rb[0] - lb[0] + ro[0] - lo[0]);
    const breed = Math.hypot(rb[0] - lb[0], rb[1] - lb[1]), hoog = Math.hypot(lo[0] - lb[0], lo[1] - lb[1]);
    g.translate(mx, my); g.rotate(hoek); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1F7A27';
    let f = hoog * 0.56; g.font = `800 ${f}px Inter, Arial, sans-serif`;
    const w = g.measureText('Move2Green').width; if (w > breed * 0.86) { f *= breed * 0.86 / w; g.font = `800 ${f}px Inter, Arial, sans-serif`; }
    g.fillText('Move2Green', 0, hoog * 0.03);
    g.restore();
  }
  // tekent de wagen in de gevraagde lakkleur op het canvas; de laatste vraag wint
  async function teken(canvas, m, lak) {
    if (!FOTO[m]) return false;
    const beurt = (canvas._beurt = (canvas._beurt || 0) + 1);
    const im = await foto(m); if (canvas._beurt !== beurt) return false;
    voorbereid(m, im);
    const bron = ingekleurd(m, lak), [x, y, w, h] = FOTO[m].uit.map(v => v * bewaard[m].s);
    const g = canvas.getContext('2d');
    if (canvas.width !== 1200 || canvas.height !== Math.round(1200 * h / w)) { canvas.width = 1200; canvas.height = Math.round(1200 * h / w); }
    g.imageSmoothingQuality = 'high'; g.drawImage(bron, x, y, w, h, 0, 0, canvas.width, canvas.height);
    return true;
  }
  window.M2G_TBEELD = { HEX, teken, door: m => FOTO[m] && FOTO[m].door, heeft: m => !!FOTO[m], voorladen: m => FOTO[m] && foto(m).catch(() => {}) };
})();
