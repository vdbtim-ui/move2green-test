/* Taalkeuze op de publieke website: Nederlands, Français, English.
   De pagina wordt in het Nederlands opgebouwd; dit script vervangt daarna alleen wat op het scherm staat.
   Gegevens, keuzes en berichten blijven Nederlands. Cijfers staan in de woordenlijst als #,
   zodat prijzen en datums meegaan. Beheer, personeel en documenten blijven altijd Nederlands. */
(() => {
  if (window.M2G_TAAL) return;
  const SLEUTEL = 'm2gTaal', NAMEN = { nl: 'Nederlands', fr: 'Français', en: 'English' };
  const PUBLIEK = /^(?:$|aanbod|formules|wagen-|aanvragen$|klantzone|huurkorting|buy2rent|hk-|verkoop$|dealer$|dealer-uitnodiging-|laadpas$|batterijtest$|wij-zijn-move2green$|bescherming$|proefritvoorwaarden$|hulp|verzekering)/;
  const ik = document.currentScript;
  const woordenUrl = ik ? new URL(ik.dataset.woorden || 'taal-woorden.js', ik.src).href : 'taal-woorden.js';
  const altijd = !!(ik && ik.dataset.altijd !== undefined); // losse publieke pagina's zonder routes
  const veilig = f => { try { return f(); } catch (e) { return null; } };
  const geldig = t => (t && Object.prototype.hasOwnProperty.call(NAMEN, t) ? t : null);
  const uitAdres = geldig(veilig(() => new URLSearchParams(location.search).get('taal')));
  let taal = uitAdres || geldig(veilig(() => localStorage.getItem(SLEUTEL))) || 'nl';
  if (uitAdres) veilig(() => localStorage.setItem(SLEUTEL, uitAdres));

  const personeel = () => !!((window.M2G_WEB && window.M2G_WEB.st && window.M2G_WEB.st.rol) || (window.M2G_S && window.M2G_S.owner));
  const publiek = () => altijd || (PUBLIEK.test(location.hash.slice(1)) && !personeel());
  let D = null; // woordenlijst: { 'Nederlandse zin met #': [frans, engels] }
  const aan = () => taal !== 'nl' && !!D && publiek();
  const kol = () => (taal === 'fr' ? 0 : 1);

  /* ---------- een zin vertalen ---------- */
  const CIJFERS = /\d+(?:[.,\u00a0\u202f ]\d+)*/g;
  function zin(s) {
    const nr = [], k = s.replace(CIJFERS, m => { nr.push(m); return '#'; });
    if (!Object.prototype.hasOwnProperty.call(D, k)) return null;
    let i = 0;
    return D[k][kol()].replace(/#/g, m => (i < nr.length ? nr[i++] : m));
  }
  const DAG = {
    maandag: ['lundi', 'Monday'], dinsdag: ['mardi', 'Tuesday'], woensdag: ['mercredi', 'Wednesday'], donderdag: ['jeudi', 'Thursday'], vrijdag: ['vendredi', 'Friday'], zaterdag: ['samedi', 'Saturday'], zondag: ['dimanche', 'Sunday'],
    januari: ['janvier', 'January'], februari: ['février', 'February'], maart: ['mars', 'March'], april: ['avril', 'April'], mei: ['mai', 'May'], juni: ['juin', 'June'], juli: ['juillet', 'July'], augustus: ['août', 'August'], september: ['septembre', 'September'], oktober: ['octobre', 'October'], november: ['novembre', 'November'], december: ['décembre', 'December'],
    jan: ['janv.', 'Jan'], feb: ['févr.', 'Feb'], mrt: ['mars', 'Mar'], apr: ['avr.', 'Apr'], jun: ['juin', 'Jun'], jul: ['juil.', 'Jul'], aug: ['août', 'Aug'], sep: ['sept.', 'Sep'], sept: ['sept.', 'Sep'], okt: ['oct.', 'Oct'], nov: ['nov.', 'Nov'], dec: ['déc.', 'Dec'],
    ma: ['lun.', 'Mon'], di: ['mar.', 'Tue'], wo: ['mer.', 'Wed'], do: ['jeu.', 'Thu'], vr: ['ven.', 'Fri'], za: ['sam.', 'Sat'], zo: ['dim.', 'Sun']
  };
  const VOEG = { om: ['à', 'at'], tot: ['au', 'to'], van: ['du', 'from'], en: ['et', 'and'], u: ['h', 'h'], tm: ['au', 'to'], vanaf: ['à partir du', 'from'] };
  // enkel een stuk tekst dat helemaal uit datumwoorden en cijfers bestaat, bv. "woensdag 6 januari om 09:00"
  function datum(s) {
    if (!/\d/.test(s)) return null;
    let echt = false, vreemd = false;
    const metDatum = /\d{1,2}\/\d{1,2}\/\d{4}/.test(s);
    const r = s.replace(/tot en met|t\/m/g, 'tm').replace(/[A-Za-zÀ-ÿ]+\.?/g, w => {
      const k = w.toLowerCase().replace(/\.$/, '');
      const v = DAG[k] || VOEG[k];
      if (!v) { vreemd = true; return w; }
      if (DAG[k] || metDatum) echt = true;
      const x = v[kol()];
      return w[0] !== w[0].toLowerCase() ? x.charAt(0).toUpperCase() + x.slice(1) : x;
    });
    return echt && !vreemd ? r : null;
  }
  // "Nog in te vullen: naam, adres" en gelijkaardige opsommingen
  const KOP = { 'Nog in te vullen': ['Encore à compléter', 'Still to fill in'], 'Nog nodig': ['Il manque encore', 'Still needed'], 'Bewaard. Nog nodig': ['Enregistré. Il manque encore', 'Saved. Still needed'] };
  function opsomming(s) {
    const m = /^(Nog in te vullen|Bewaard\. Nog nodig|Nog nodig): (.+?)(\.?)$/.exec(s);
    if (!m) return null;
    const delen = m[2].split(/, (?![^()]*\))/).map(x => { const t = vertaal(x); return t === null ? x : t; });
    return KOP[m[1]][kol()] + (taal === 'fr' ? ' : ' : ': ') + delen.join(', ') + m[3];
  }
  // scanner en documentcontrole: vaste zinnen met een naam, datum of aantal erin
  const STUK = {
    'een identiteitskaart': ["une carte d'identité", 'an identity card'], 'een paspoort': ['un passeport', 'a passport'], 'een verblijfskaart': ['une carte de séjour', 'a residence card'], 'een rijbewijs': ['un permis de conduire', 'a driving licence'],
    'rijbewijs': ['de permis de conduire', 'a driving licence'], 'identiteitskaart of paspoort': ["de carte d'identité ni de passeport", 'an identity card or passport'],
    'voorkant': ['recto', 'front'], 'achterkant': ['verso', 'back'],
    'je rijbewijs': ['de votre permis de conduire', 'of your driving licence'], 'je identiteitskaart': ["de votre carte d'identité", 'of your identity card'], 'je identiteitskaart of paspoort': ["de votre carte d'identité ou de votre passeport", 'of your identity card or passport'],
    'Identiteitskaart': ["Carte d'identité", 'Identity card'], 'Rijbewijs': ['Permis de conduire', 'Driving licence']
  };
  const aantal = (n, een, meer) => n + ' ' + (n === '1' ? een : meer);
  const stuk = x => { const t = vertaal(x); return t === null ? x : t; };
  const slot = r => { const t = String(r || '').trim(); if (!t) return ''; const v = vertaal(t); return ' ' + (v === null ? t : v); };
  const HOORT = ' Hier hoort de (voorkant|achterkant) van (je rijbewijs|je identiteitskaart of paspoort|je identiteitskaart)\\.(.*)$';
  const REGELS = [
    [new RegExp('^Dit is (een identiteitskaart|een paspoort|een verblijfskaart|een rijbewijs)\\.' + HOORT), [
      (m, d, z, w, r) => `C'est ${STUK[d][0]}. Il faut ici le ${STUK[z][0]} ${STUK[w][0]}.` + slot(r),
      (m, d, z, w, r) => `This is ${STUK[d][1]}. We need the ${STUK[z][1]} ${STUK[w][1]} here.` + slot(r)]],
    [new RegExp('^Dit is de (voorkant|achterkant)\\.' + HOORT), [
      (m, a, z, w, r) => `C'est le ${STUK[a][0]}. Il faut ici le ${STUK[z][0]} ${STUK[w][0]}.` + slot(r),
      (m, a, z, w, r) => `This is the ${STUK[a][1]}. We need the ${STUK[z][1]} ${STUK[w][1]} here.` + slot(r)]],
    [new RegExp('^We herkennen hier geen (rijbewijs|identiteitskaart of paspoort)\\.' + HOORT), [
      (m, d, z, w, r) => `Nous ne reconnaissons pas ${STUK[d][0]} ici. Il faut ici le ${STUK[z][0]} ${STUK[w][0]}.` + slot(r),
      (m, d, z, w, r) => `We don't recognise ${STUK[d][1]} here. We need the ${STUK[z][1]} ${STUK[w][1]} here.` + slot(r)]],
    [/^Identiteitskaart en rijbewijs staan op dezelfde naam: (.+)$/, ["La carte d'identité et le permis sont au même nom : $1", 'ID card and driving licence are in the same name: $1']],
    [/^De naam verschilt: identiteitskaart ‘(.*)’, rijbewijs ‘(.*)’$/, ["Les noms diffèrent : carte d'identité « $1 », permis « $2 »", 'The names differ: ID card ‘$1’, driving licence ‘$2’']],
    [/^De geboortedatum verschilt: (.+) op de identiteitskaart, (.+) op het rijbewijs$/, ["Les dates de naissance diffèrent : $1 sur la carte d'identité, $2 sur le permis", 'The dates of birth differ: $1 on the ID card, $2 on the driving licence']],
    [/^Ingevuld staat ‘(.*)’, op het document ‘(.*)’$/, ['Vous avez saisi « $1 », le document indique « $2 »', 'You entered ‘$1’, the document says ‘$2’']],
    [/^De ingevulde geboortedatum \((.+)\) komt niet overeen met het document \((.+)\)$/, ['La date de naissance saisie ($1) ne correspond pas au document ($2)', 'The date of birth you entered ($1) doesn’t match the document ($2)']],
    [/^Leeftijd bij de start: (\d+) jaar(?: \(minstens (\d+)\))?$/, [
      (m, j, min) => `Âge au début : ${j} ans` + (min ? ` (minimum ${min})` : ''),
      (m, j, min) => `Age at the start: ${j}` + (min ? ` (minimum ${min})` : '')]],
    [/^Rijbewijs B sinds (.+?): (\d+) jaar(?: en (\d+) maand(?:en)?)? in bezit(?: \(minstens (\d+) jaar\))?$/, [
      (m, d, j, mnd, min) => `Permis B depuis le ${d} : détenu depuis ${aantal(j, 'an', 'ans')}` + (mnd ? ` et ${mnd} mois` : '') + (min ? ` (minimum ${min} ans)` : ''),
      (m, d, j, mnd, min) => `Licence B since ${d}: held for ${aantal(j, 'year', 'years')}` + (mnd ? ` and ${aantal(mnd, 'month', 'months')}` : '') + (min ? ` (minimum ${min} years)` : '')]],
    [/^Ingevuld ‘B behaald op’ (.+), op het rijbewijs (.+)$/, ['Date « B obtenu le » saisie : $1, sur le permis : $2', 'You entered ‘B obtained on’ $1, the licence says $2']],
    [/^(Identiteitskaart|Rijbewijs) geldig tot (.+)$/, [(m, w, d) => `${STUK[w][0]} valable jusqu'au ${d}`, (m, w, d) => `${STUK[w][1]} valid until ${d}`]],
    [/^(Identiteitskaart|Rijbewijs) is niet meer geldig op de startdatum \((.+)\)$/, [(m, w, d) => `${STUK[w][0]} n'est plus valable à la date de début (${d})`, (m, w, d) => `${STUK[w][1]} is no longer valid on the start date (${d})`]],
    [/^een andere startdatum: de wagen is dan al geboekt \(eerstvolgende vrije startdatum (.+)\)$/, ['une autre date de début : la voiture est déjà réservée à ce moment (première date libre : $1)', 'another start date: the car is already booked then (next free start date $1)']],
    // klantzone en samenvatting
    [/^Welkom terug, (.+)$/, ['Bon retour, $1', 'Welcome back, $1']],
    [/^Aanvraag (\S+) ontvangen$/, ['Demande $1 reçue', 'Request $1 received']],
    [/^Bedankt(, .+?)?\. Je aanvraag voor de$/, [(m, n) => `Merci${n || ''}. Votre demande pour la`, (m, n) => `Thank you${n || ''}. Your request for the`]],
    [/^Wijziging in je aanvraag ?(.*)$/, ['Modification de votre demande $1', 'Change to your request $1']],
    [/^We leveren je wagen (.+?)\. (.+)$/, [(m, d, r) => `Nous livrons votre voiture ${stuk(d)}.${slot(r)}`, (m, d, r) => `We'll deliver your car ${stuk(d)}.${slot(r)}`]],
    [/^Je kan je wagen ophalen op (.+?), Hooistraat (\d+) in Destelbergen\. (.+)$/, [(m, d, n, r) => `Vous pouvez venir chercher votre voiture ${stuk(d)}, Hooistraat ${n} à Destelbergen.${slot(r)}`, (m, d, n, r) => `You can pick up your car ${stuk(d)}, Hooistraat ${n} in Destelbergen.${slot(r)}`]],
    [/^Veel rijplezier! Breng de wagen terug op (.+)\.$/, ['Bonne route ! Ramenez la voiture le $1.', 'Enjoy the drive! Bring the car back on $1.']],
    [/^Aan huis: (.+)$/, ['À domicile : $1', 'At your address: $1']],
    [/^per schadegeval \((.+)\)(\.?)$/, ['par sinistre ($1)$2', 'per claim ($1)$2']],
    [/^De naam op het document \((.+)\) is niet die van je account\. Vul hieronder de gegevens van de bestuurder in, met zijn e-mailadres\.$/, ['Le nom sur le document ($1) n’est pas celui de votre compte. Indiquez ci-dessous les données du conducteur, avec son adresse e-mail.', 'The name on the document ($1) isn’t the one on your account. Fill in the driver’s details below, including their email address.']],
    [/^Bij RentRight verlaagt een hoger voorschot je startprijs \(vanaf (\d+)%: (.+?), vanaf (\d+)%: (.+?)\) en spreidt het je prijs beter over de jaren\. We berekenen alles opnieuw bij het voorstel\.$/, [
      (m, a, x, b, y) => `Avec RentRight, un acompte plus élevé baisse votre prix de départ (à partir de ${a} % : ${stuk(x)}, à partir de ${b} % : ${stuk(y)}) et répartit mieux le prix sur les années. Nous recalculons tout avec la proposition.`,
      (m, a, x, b, y) => `With RentRight a higher down payment lowers your starting price (from ${a}%: ${stuk(x)}, from ${b}%: ${stuk(y)}) and spreads the price better over the years. We recalculate everything with the proposal.`]],
    [/^Lees wat (.+) over ons schreef\.$/, ['Lire l’avis de $1', 'Read what $1 wrote about us']],
    [/^(?:Dat lukte niet|Opzoeken lukte niet): (.+)$/, ['Cela n’a pas réussi : $1', 'That didn’t work: $1']]
  ];
  // een foutmelding of antwoord met een vaste slotzin erachter
  const SLOT = /^(.+?[.!?]) ((?:Probeer het nog eens, of stuur ons een WhatsApp: |De prijs voor jouw keuze zie je op ).+)$/;
  function vertaal(s) {
    let r = zin(s);
    if (r !== null) return r;
    const sl = SLOT.exec(s);
    if (sl && (r = zin(sl[2])) !== null) { const kop = vertaal(sl[1]); return (kop === null ? sl[1] : kop) + ' ' + r; }
    for (const [re, v] of REGELS) if (re.test(s)) return s.replace(re, v[kol()]);
    r = opsomming(s);
    if (r === null) r = datum(s);
    if (r !== null) return r;
    let m = /^([✓✔⚠→←›‹•·+*]\uFE0F?\s*)(.+)$/.exec(s);
    if (m) { r = vertaal(m[2]); if (r !== null) return m[1] + r; }
    m = /^(.+?)(\s*[→←›‹*]|\s*:|\s+[+·])$/.exec(s);
    if (m) { r = vertaal(m[1]); if (r !== null) return r + (m[2] === ':' && taal === 'fr' ? ' :' : m[2]); }
    if (s.includes(' · ')) {
      let raak = false;
      const d = s.split(' · ').map(x => { const t = vertaal(x); if (t !== null) raak = true; return t === null ? x : t; });
      if (raak) return d.join(' · ');
    }
    return null;
  }

  /* ---------- de pagina ---------- */
  // in de smalle balk onderaan op de gsm passen enkel korte woorden
  const KORT = { 'Mijn zone': ['Compte', 'Account'], 'Laadpas': ['Recharge', 'Charging'] };
  // en de uitlogknop in de kop van een smalle gsm
  const KORT_KOP = { 'Afmelden': ['Quitter', 'Sign out'] }, smal = matchMedia('(max-width: 450px)');
  const OVERSLAAN = 'script,style,noscript,textarea,title,[translate="no"],[data-eigen],[contenteditable="true"]';
  const KENMERKEN = ['placeholder', 'aria-label', 'title', 'alt'];
  const druk = new WeakMap();
  // beveiliging: herschrijft iets op de pagina dezelfde plek eindeloos, dan laten we die met rust
  function teVaak(el) { const nu = Date.now(); let t = druk.get(el); if (!t || nu - t.van > 1000) druk.set(el, t = { van: nu, n: 0 }); return ++t.n > 40; }
  function tekst(n) {
    const eigen = n.__m !== undefined && n.nodeValue === n.__m;
    if (eigen && n.__taal === taal && aan()) return;
    const nl = eigen ? n.__nl : n.nodeValue, p = n.parentElement;
    let nieuw = nl;
    if (aan() && p && /[A-Za-zÀ-ÿ]/.test(nl) && !p.closest(OVERSLAAN)) {
      const kern = nl.replace(/\s+/g, ' ').trim(), v = !kern ? null : KORT[kern] && p.closest('#o-tab') ? KORT[kern][kol()] : kern === 'Vorige' && p.closest('.kz2-tabs,.kz-tabs') ? ['Anciens', 'Past'][kol()] : kern === 'Gegevens' && p.closest('.mb-stappen') ? ['Données', 'Details'][kol()] : KORT_KOP[kern] && smal.matches && p.closest('#o-ik') ? KORT_KOP[kern][kol()] : vertaal(kern);
      if (v !== null && v !== kern) {
        // een keuze in een lijst houdt haar Nederlandse waarde
        if (p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.textContent);
        nieuw = nl.match(/^\s*/)[0] + v + nl.match(/\s*$/)[0];
      }
    }
    if (nieuw !== nl) { n.__nl = nl; n.__m = nieuw; n.__taal = taal; }
    else if (n.__m !== undefined) { delete n.__m; delete n.__nl; delete n.__taal; }
    if (n.nodeValue !== nieuw && !(p && teVaak(p))) n.nodeValue = nieuw;
  }
  function kenmerken(el) {
    if (el.closest('[translate="no"]')) return;
    for (const a of KENMERKEN) {
      if (!el.hasAttribute(a)) continue;
      const nu = el.getAttribute(a), oud = el.__a && el.__a[a], eigen = !!oud && oud.m === nu;
      if (eigen && oud.taal === taal && aan()) continue;
      const nl = eigen ? oud.nl : nu;
      let nieuw = nl;
      if (aan() && nl !== 'Hoofdmenu') { // op 'Hoofdmenu' zoekt de opmaak zelf
        const kern = nl.replace(/\s+/g, ' ').trim(), v = kern ? vertaal(kern) : null;
        if (v !== null) nieuw = v;
      }
      if (nieuw !== nl) (el.__a || (el.__a = {}))[a] = { nl, m: nieuw, taal };
      else if (el.__a) delete el.__a[a];
      if (nu !== nieuw && !teVaak(el)) el.setAttribute(a, nieuw);
    }
  }
  function boom(wortel) {
    if (wortel.nodeType === 3) return tekst(wortel);
    if (wortel.nodeType !== 1) return;
    const w = document.createTreeWalker(wortel, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n = wortel;
    do { if (n.nodeType === 3) tekst(n); else kenmerken(n); } while ((n = w.nextNode()));
  }
  let titelNl = '', titelM = null;
  function titel() {
    if (document.title !== titelM) titelNl = document.title;
    const v = aan() ? vertaal(titelNl) : null;
    titelM = v;
    const nieuw = v === null ? titelNl : v;
    if (document.title !== nieuw) document.title = nieuw;
  }
  const kijker = new MutationObserver(lijst => {
    for (const m of lijst) {
      if (m.type === 'characterData') tekst(m.target);
      else if (m.type === 'attributes') kenmerken(m.target);
      else for (const n of m.addedNodes) boom(n);
    }
    titel();
    kijker.takeRecords();
  });
  function alles() {
    const l = aan() ? taal : 'nl';
    if (document.documentElement.lang !== l) document.documentElement.lang = l;
    if (!D) return;
    boom(document.documentElement);
    titel();
    kijker.takeRecords();
  }
  let laden = false;
  window.M2G_WOORDEN = d => {
    D = d;
    const wat = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: KENMERKEN };
    kijker.observe(document.documentElement, wat); // ook wat naast de body hangt, zoals het rondje 'Bezig…'
    alles();
  };
  function laad() {
    if (D || laden) return;
    laden = true;
    const s = document.createElement('script');
    s.src = woordenUrl;
    s.onerror = () => { laden = false; };
    document.head.appendChild(s);
  }
  function zet(t) {
    if (!geldig(t)) return;
    taal = t;
    veilig(() => localStorage.setItem(SLEUTEL, t));
    if (t !== 'nl') laad();
    alles();
    toonKnop();
  }
  // andere code die een knop op haar Nederlandse tekst herkent, vraagt die hier op
  window.M2G_NL = el => {
    if (!el) return '';
    const stuk = n => (n.__m !== undefined && n.nodeValue === n.__m ? n.__nl : n.nodeValue);
    if (el.nodeType === 3) return stuk(el);
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let s = '', n;
    while ((n = w.nextNode())) s += stuk(n);
    return s;
  };
  window.M2G_TAAL = { zet, get taal() { return taal; } };

  /* ---------- de knop NL · FR · EN bovenaan ---------- */
  const dicht = () => document.querySelectorAll('.m2g-taal').forEach(g => {
    g.querySelector('.m2g-taal-menu').hidden = true;
    g.querySelector('.m2g-taal-knop').setAttribute('aria-expanded', 'false');
  });
  function maak(id) {
    const g = document.createElement('div'); g.id = id; g.className = 'm2g-taal'; g.setAttribute('translate', 'no');
    const k = document.createElement('button'); k.type = 'button'; k.className = 'm2g-taal-knop'; k.dataset.ic = '1';
    k.setAttribute('aria-haspopup', 'true'); k.setAttribute('aria-expanded', 'false'); k.setAttribute('aria-label', 'Taal · Langue · Language');
    const m = document.createElement('div'); m.className = 'm2g-taal-menu'; m.hidden = true;
    for (const [code, naam] of Object.entries(NAMEN)) {
      const b = document.createElement('button'); b.type = 'button'; b.lang = code; b.dataset.taal = code; b.dataset.ic = '1'; b.textContent = naam;
      b.onclick = () => { dicht(); zet(code); };
      m.appendChild(b);
    }
    k.onclick = () => { const open = m.hidden; dicht(); m.hidden = !open; k.setAttribute('aria-expanded', String(open)); };
    g.append(k, m);
    return g;
  }
  function toonKnop() {
    const toon = publiek();
    document.querySelectorAll('.m2g-taal').forEach(g => {
      if (g.hidden === toon) g.hidden = !toon;
      const k = g.querySelector('.m2g-taal-knop'), code = taal.toUpperCase();
      if (k.textContent !== code) k.textContent = code;
      g.querySelectorAll('[data-taal]').forEach(b => b.setAttribute('aria-current', String(b.dataset.taal === taal)));
    });
  }
  function plaats() {
    let nieuw = false;
    const top = document.getElementById('m2gTop'), kop = document.querySelector('header.top .in');
    if (top && !document.getElementById('m2gTaalKies')) { top.insertBefore(maak('m2gTaalKies'), document.getElementById('m2gVernieuw') || document.getElementById('m2gIk')); nieuw = true; }
    if (kop && !document.getElementById('m2gTaalKiesK')) { const th = document.getElementById('m2gThemaK'); kop.insertBefore(maak('m2gTaalKiesK'), th ? th.nextSibling : kop.querySelector('nav')); nieuw = true; }
    if (nieuw) toonKnop();
  }
  const stijl = document.createElement('style');
  stijl.textContent = '.m2g-taal{position:relative;display:inline-flex;flex:none}.m2g-taal[hidden]{display:none}'
    + '.m2g-taal-knop{display:inline-flex!important;align-items:center;justify-content:center;width:auto!important;height:38px!important;min-width:42px;min-height:0!important;padding:0 10px!important;margin:0;border:1px solid var(--line)!important;border-radius:999px!important;background:var(--soft);color:var(--ink);font:700 12.5px/1 Inter,system-ui,sans-serif;letter-spacing:.03em;cursor:pointer}'
    + '.m2g-taal-knop:focus-visible,.m2g-taal-menu button:focus-visible{outline:2px solid #37B63F;outline-offset:1px}'
    + '.m2g-taal-menu{position:absolute;top:calc(100% + 6px);right:0;z-index:2147482000;display:flex;flex-direction:column;gap:2px;min-width:160px;padding:6px;border:1px solid var(--line);border-radius:14px;background:var(--card);box-shadow:0 14px 34px rgba(0,0,0,.28)}.m2g-taal-menu[hidden]{display:none}'
    + '.m2g-taal-menu button{display:block!important;width:100%!important;height:auto!important;min-width:0;min-height:40px!important;padding:0 12px!important;margin:0;border:0!important;border-radius:10px!important;background:transparent;color:var(--ink);font:600 14px Inter,system-ui,sans-serif;text-align:left;cursor:pointer}'
    + '.m2g-taal-menu button[aria-current="true"]{background:var(--soft);font-weight:800}'
    + 'header.top .in #m2gTaalKiesK{margin-right:8px}.m2g-shell #m2gTaalKiesK{display:none}'
    + '@media(max-width:760px){.m2g-taal-knop{width:40px!important;height:40px!important;min-width:40px;padding:0!important;border-radius:12px!important;background:var(--card)}}'
    + '@media(max-width:450px){header.top .in #m2gTaalKiesK{margin-right:0}}';
  document.head.appendChild(stijl);
  document.addEventListener('click', e => { if (!(e.target.closest && e.target.closest('.m2g-taal'))) dicht(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') dicht(); });
  new MutationObserver(plaats).observe(document.documentElement, { childList: true, subtree: true });
  plaats();

  const opnieuw = () => { alles(); toonKnop(); };
  addEventListener('hashchange', () => { dicht(); opnieuw(); });
  addEventListener('storage', e => { if (e.key === SLEUTEL && geldig(e.newValue) && e.newValue !== taal) zet(e.newValue); });
  if (window.M2G_WEB && window.M2G_WEB.ready) window.M2G_WEB.ready.then(opnieuw);
  if (taal !== 'nl') laad();
})();
