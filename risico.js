/* Move2Green kredietrisico: eigen score op 100, fraudesignalen apart, blootstelling per wagen.
   Grenzen en waarborgen zijn een voorstel (31/12/2026) en nog niet getest tegen echte wanbetalers.
   Ontbrekende cijfers tellen nooit als nul: zo'n onderdeel telt niet mee en verlaagt de betrouwbaarheid.
   Niets wordt automatisch op een contract gezet: het is advies voor wie beslist. */
(function (root) {
  'use strict';
  const G = v => typeof v === 'number' && isFinite(v);
  const nl = (v, d) => v.toLocaleString('nl-BE', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  const eur = v => (v < 0 ? '−€ ' : '€ ') + nl(Math.abs(Math.round(v)));
  const pct = (v, d) => nl(v * 100, d || 0) + ' %';
  const verh = v => v === Infinity ? 'geen korte schulden' : nl(v, 2);

  const KLASSEN = [
    [85, 'A+', 'Standaard goedkeuring'],
    [70, 'A', 'Standaard € 1.500 waarborg'],
    [55, 'B', '€ 3.000 waarborg overwegen'],
    [40, 'C', 'Hogere waarborg, vooruitbetaling en manuele controle'],
    [25, 'D', 'Enkel met goedkeuring van de directie en extra zekerheid'],
    [0, 'E', 'Advies: weigeren']
  ];
  const DREMPEL = 60;   // minder dan 60 van de 100 punten gekend: geen eindscore

  const SIGNALEN = [   // [sleutel, tekst, actie, ernst]
    ['idfout', 'Identiteitsdocumenten komen niet overeen', 'Aflevering blokkeren', 'blok'],
    ['vals', 'Vervalste documenten', 'Aflevering blokkeren', 'blok'],
    ['onbevoegd', 'Ondertekenaar is niet bevoegd', 'Aflevering blokkeren', 'blok'],
    ['weigert', 'Weigert een noodzakelijke controle', 'Geen aflevering', 'blok'],
    ['incident', 'Ernstig onopgelost incident bij Move2Green', 'Enkel met goedkeuring', 'blok'],
    ['omzeilen', 'Probeert eerdere beperkingen te omzeilen', 'Geen aflevering', 'blok'],
    ['derde', 'Betaling door een onbekende derde', 'Aflevering opschorten', 'hoog'],
    ['bestuurswissel', 'Bestuurder gewisseld in de laatste 12 maanden', 'Extra onderzoek', 'let'],
    ['wijziging', 'Naam, zetel of eigenaar recent gewijzigd', 'Extra onderzoek', 'let'],
    ['onmiddellijk', 'Wil onmiddellijk een wagen meenemen', 'Extra verificatie', 'let'],
    ['afwijking', 'Onverklaarbare afwijkingen in de gegevens', 'Extra onderzoek', 'let']
  ];
  const CONTROLES = [
    ['tel', 'Teruggebeld op een zelf opgezocht nummer'],
    ['bevoegd', 'Tekenbevoegdheid nagekeken'],
    ['identiteit', 'Identiteit en rijbewijs nagekeken']
  ];

  const jaarLijst = jaren => Object.keys(jaren || {}).map(Number)
    .filter(j => jaren[j] && Object.values(jaren[j]).some(G)).sort((a, b) => b - a);

  function bereken(o) {
    const jaren = o.jaren || {}, J = jaarLijst(jaren);
    const c = J.length ? jaren[J[0]] : {}, v = J.length > 1 ? jaren[J[1]] : null;
    const sig = o.signalen || {}, nu = o.vandaag || new Date();
    const huur = o.huur || {}, wagens = G(huur.wagens) && huur.wagens > 0 ? huur.wagens : 1;
    const nieuweHuur = G(huur.maand) && huur.maand > 0 ? huur.maand * wagens : null;
    const lopend = G(huur.lopend) && huur.lopend > 0 ? huur.lopend : 0;     // huur die al bij ons loopt
    const maand = nieuweHuur == null ? null : nieuweHuur + lopend;
    const leeftijd = G(o.opgericht) ? nu.getFullYear() - o.opgericht : null;

    /* kengetallen */
    const totaalGekend = G(c.totaal) && c.totaal > 0;
    const kortGekend = G(c.kort), vlotGekend = G(c.vlottend);
    const cr = kortGekend && vlotGekend ? (c.kort > 0 ? c.vlottend / c.kort : Infinity) : null;
    // in een csv van de Nationale Bank staat een lege rubriek niet vermeld: dan is er geen voorraad
    const voorraad = G(c.voorraad) ? c.voorraad : (o.csv && vlotGekend ? 0 : null);
    const qr = kortGekend && vlotGekend && voorraad != null ? (c.kort > 0 ? (c.vlottend - voorraad) / c.kort : Infinity) : null;
    const nbk = kortGekend && vlotGekend ? c.vlottend - c.kort : null;
    const imm = G(c.immaterieel) && c.immaterieel > 0 ? c.immaterieel : 0;
    const veelImm = totaalGekend && imm > 0.1 * c.totaal;
    const solv = totaalGekend && G(c.ev) ? c.ev / c.totaal : null;
    const solvVoorz = solv == null ? null : veelImm ? (c.totaal - imm > 0 ? (c.ev - imm) / (c.totaal - imm) : -1) : solv;
    const evDaalt = !!(v && G(v.ev) && v.ev > 0 && G(c.ev) && c.ev < 0.9 * v.ev);
    const bedrijfsReeks = J.slice(0, 3).map(j => jaren[j].bedrijfsresultaat).filter(G);
    const cf = G(c.bedrijfsresultaat) && G(c.afschr) ? c.bedrijfsresultaat + c.afschr : null;
    const structNeg = bedrijfsReeks.length > 1 && (bedrijfsReeks[0] <= 0 && bedrijfsReeks[1] <= 0 || bedrijfsReeks.filter(x => x <= 0).length > bedrijfsReeks.length / 2);

    /* onderdelen van de score: punten === null betekent: niet gekend, telt niet mee */
    const onderdelen = [];
    const deel = (naam, delen) => {
      const gekend = delen.filter(d => d[1] != null);
      onderdelen.push({
        naam, max: delen.reduce((s, d) => s + d[0], 0), gekend: gekend.reduce((s, d) => s + d[0], 0),
        punten: gekend.length ? gekend.reduce((s, d) => s + d[1], 0) : null,
        uitleg: delen.map(d => d[2] + ': ' + (d[1] == null ? d[4] || 'niet gekend' : d[3]))
      });
    };
    deel('Liquiditeit en betalingscapaciteit', [
      [10, cr == null ? null : cr > 1.5 ? 10 : cr >= 1 ? 6 : 0, 'Current ratio', cr == null ? '' : verh(cr)],
      [8, qr == null ? null : qr > 1 ? 8 : qr >= 0.7 ? 5 : 0, 'Quick ratio', qr == null ? '' : verh(qr)],
      [7, nbk == null ? null : nbk > 0 ? (nbk >= 0.1 * c.kort ? 7 : 3.5) : 0, 'Netto bedrijfskapitaal', nbk == null ? '' : eur(nbk)]
    ]);
    deel('Solvabiliteit en eigen vermogen', [
      [14, solvVoorz == null ? null : solvVoorz > 0.3 ? 14 : solvVoorz >= 0.15 ? 8 : solvVoorz >= 0 ? 3 : 0,
        veelImm ? 'Solvabiliteit zonder immateriële activa' : 'Solvabiliteit', solvVoorz == null ? '' : pct(solvVoorz)],
      [6, !G(c.ev) ? null : c.ev <= 0 ? 0 : evDaalt ? 3 : 6, 'Eigen vermogen', !G(c.ev) ? '' : eur(c.ev) + (evDaalt ? ', gedaald' : '')]
    ]);
    deel('Winstgevendheid en cashflow', [
      [8, !bedrijfsReeks.length ? null : bedrijfsReeks.every(x => x > 0) ? 8 : structNeg || bedrijfsReeks[0] <= 0 && bedrijfsReeks.length === 1 ? 0 : 4,
        'Bedrijfsresultaat', !bedrijfsReeks.length ? '' : bedrijfsReeks.every(x => x > 0) ? 'positief' : structNeg ? 'structureel negatief' : 'wisselend'],
      [7, cf == null ? null : cf <= 0 ? 0 : kortGekend && c.kort > 0 && cf < 0.1 * c.kort ? 3.5 : 7, 'Geschatte cashflow (9901 + 630)', cf == null ? '' : eur(cf)]
    ]);
    const b = o.betaal && o.betaal.aantal ? o.betaal : null;
    deel('Betalingshistoriek bij ons', [
      [15, sig.incident ? 0 : !b ? null : !b.open ? 15 : b.open <= b.aantal / 4 ? 8 : 3, 'Facturen in BBT',
        sig.incident ? 'ernstig incident' : !b ? '' : !b.open ? b.aantal + ', niets open' : b.open + ' van ' + b.aantal + ' nog open', o.betaal && !o.betaal.aantal ? 'nog geen (nieuwe klant)' : '']
    ]);
    const groei = k => v && G(c[k]) && G(v[k]) && v[k] !== 0 ? (c[k] - v[k]) / Math.abs(v[k]) : null;
    const gEv = groei('ev'), margeSleutel = G(c.marge) && v && G(v.marge) ? 'marge' : 'bedrijfsresultaat', gM = groei(margeSleutel), gC = groei('cash');
    const teken = g => (g >= 0 ? '+' : '−') + pct(Math.abs(g));
    deel('Evolutie', [
      [4, gEv == null ? null : gEv >= -0.1 ? 4 : gEv >= -0.25 ? 2 : 0, 'Eigen vermogen', gEv == null ? '' : teken(gEv)],
      [3, gM == null ? null : gM >= -0.1 ? 3 : gM >= -0.25 ? 1.5 : 0, margeSleutel === 'marge' ? 'Brutomarge' : 'Bedrijfsresultaat', gM == null ? '' : teken(gM)],
      [3, gC == null ? null : gC >= -0.3 ? 3 : gC >= -0.6 ? 1.5 : 0, 'Liquide middelen', gC == null ? '' : teken(gC)]
    ]);
    const onrust = sig.bestuurswissel || sig.wijziging;
    deel('Bestaansduur en stabiliteit', [
      [5, leeftijd == null ? null : Math.max(0, (leeftijd >= 5 ? 5 : leeftijd >= 3 ? 3 : leeftijd >= 1 ? 1 : 0) - (onrust ? 2 : 0)),
        'Leeftijd', leeftijd == null ? '' : (leeftijd < 1 ? 'dit jaar opgericht' : leeftijd + ' jaar') + (onrust ? ', recente wijziging' : '')]
    ]);
    const jaarHuur = maand == null ? null : maand * 12;
    let dr = null, drTekst = '';
    if (jaarHuur != null && G(c.marge)) {
      const r = c.marge > 0 ? jaarHuur / c.marge : Infinity;
      dr = r < 0.05 ? 6 : r < 0.1 ? 4.5 : r <= 0.2 ? 2.5 : 0; drTekst = c.marge > 0 ? pct(r, 1) + ' van de brutomarge' : 'brutomarge is negatief';
    } else if (jaarHuur != null && G(c.omzet) && c.omzet > 0) {
      const r = jaarHuur / c.omzet;
      dr = r < 0.02 ? 6 : r < 0.05 ? 4.5 : r <= 0.1 ? 2.5 : 0; drTekst = pct(r, 1) + ' van de omzet';
    }
    const cashMaanden = maand != null && G(c.cash) ? c.cash / maand : null;
    deel('Draagkracht van deze huur', [
      [6, dr, lopend ? 'Huur per jaar (met wat al loopt)' : 'Huur per jaar', drTekst],
      [4, cashMaanden == null ? null : cashMaanden >= 6 ? 4 : cashMaanden >= 3 ? 3 : cashMaanden >= 1 ? 1.5 : 0, 'Liquide middelen', cashMaanden == null ? '' : nl(Math.max(0, cashMaanden), 1) + ' maanden huur']
    ]);

    /* eindscore */
    const gekend = onderdelen.reduce((s, d) => s + d.gekend, 0);
    const punten = onderdelen.reduce((s, d) => s + (d.punten || 0), 0);
    const cijfersGenoeg = onderdelen[0].gekend > 0 && onderdelen[1].gekend > 0;
    let score = gekend > 0 && cijfersGenoeg && gekend >= DREMPEL ? Math.round(100 * punten / gekend) : null;
    const grenzen = [];
    // veel bedrijven op één adres (mogelijk een postbusadres): zichtbare aftrek.
    // Geteld wordt het exacte adres (zelfde bus); een gebouw met 50 of meer bedrijven telt ook.
    const postbus = o.adres >= 50 ? o.adres + ' andere bedrijven op dit adres' : o.adresGebouw >= 50 ? o.adresGebouw + ' andere bedrijven in dit gebouw' : null;
    if (score != null && (o.adres >= 10 || postbus)) {
      const min = o.adres >= 50 ? 10 : 5;
      score = Math.max(0, score - min);
      grenzen.push((o.adres >= 10 ? o.adres + ' andere bedrijven op hetzelfde adres' : postbus) + ': ' + min + ' punten afgetrokken');
    }
    const hoogstens = (tekst, m) => { if (score != null && score > m) { score = m; grenzen.push(tekst + ': score begrensd op ' + m); } };
    if (G(c.ev) && c.ev < 0) hoogstens('Negatief eigen vermogen', 39);
    if (o.failliet >= 2) hoogstens(o.failliet + ' vennootschappen van de zaakvoerder failliet of ontbonden', 39);
    else if (o.failliet === 1) hoogstens('1 vennootschap van de zaakvoerder failliet of ontbonden', 54);
    if (o.schulden === 'wel') hoogstens('Openstaande fiscale of sociale schulden gemeld', 54);
    if (c.belast > 0 || c.rsz > 0) hoogstens('Vervallen fiscale of sociale schulden in de jaarrekening', 54);
    if (o.verbod === 'wel') hoogstens('Bestuursverbod', 10);
    if (o.toestand === 'reorganisatie') hoogstens('Gerechtelijke reorganisatie', 20);
    if (o.toestand === 'ontbinding') { score = score == null ? 5 : Math.min(score, 5); grenzen.push('Ontbinding of vereffening'); }
    if (o.toestand === 'faillissement') { score = 0; grenzen.push('Faillissement'); }
    const k = score == null ? null : KLASSEN.find(x => score >= x[0]);

    /* kengetallen met beoordeling */
    const ratio = (naam, waarde, niveau, norm) => ({ naam, waarde, niveau, norm });
    const ratios = [
      ratio('Solvabiliteit', solv == null ? null : pct(solv), solv == null ? null : solv > 0.3 ? 'goed' : solv >= 0.15 ? 'aandacht' : 'risico', 'goed boven 30 %, risico onder 15 %'),
      ...(veelImm ? [ratio('Zonder immateriële activa', pct(solvVoorz), solvVoorz > 0.3 ? 'goed' : solvVoorz >= 0.15 ? 'aandacht' : 'risico', eur(imm) + ' software, goodwill e.d.')] : []),
      ratio('Current ratio', cr == null ? null : verh(cr), cr == null ? null : cr > 1.5 ? 'goed' : cr >= 1 ? 'aandacht' : 'risico', 'goed boven 1,5, risico onder 1'),
      ratio('Quick ratio', qr == null ? null : verh(qr), qr == null ? null : qr > 1 ? 'goed' : qr >= 0.7 ? 'aandacht' : 'risico', 'zonder voorraad: goed boven 1, risico onder 0,7'),
      ratio('Eigen vermogen', G(c.ev) ? eur(c.ev) : null, !G(c.ev) ? null : c.ev <= 0 ? 'risico' : evDaalt ? 'aandacht' : 'goed', 'positief en niet dalend'),
      ratio('Netto bedrijfskapitaal', nbk == null ? null : eur(nbk), nbk == null ? null : nbk <= 0 ? 'risico' : nbk < 0.1 * c.kort ? 'aandacht' : 'goed', 'vlottende activa min korte schulden'),
      ratio('Bedrijfsresultaat', G(c.bedrijfsresultaat) ? eur(c.bedrijfsresultaat) : null, !bedrijfsReeks.length ? null : structNeg ? 'risico' : bedrijfsReeks.every(x => x > 0) ? 'goed' : 'aandacht', 'over de laatste 3 boekjaren'),
      ratio('Geschatte cashflow', cf == null ? null : eur(cf), cf == null ? null : cf <= 0 ? 'risico' : kortGekend && cf < 0.1 * c.kort ? 'aandacht' : 'goed', 'bedrijfsresultaat plus afschrijvingen')
    ];

    /* waarschuwingen uit de evolutie */
    const waarschuwingen = [];
    const stijgt = (k, vorm) => { const g = groei(k); if (g != null && g >= 0.5 && v[k] > 0) waarschuwingen.push(vorm + ' +' + pct(g) + ' (' + eur(v[k]) + ' → ' + eur(c[k]) + ')'); };
    const daalt = (k, vorm, grens) => { const g = groei(k); if (g != null && g <= -grens && v[k] > 0) waarschuwingen.push(vorm + ' −' + pct(-g) + ' (' + eur(v[k]) + ' → ' + eur(c[k]) + ')'); };
    if (J.length > 1 && G(c.winst) && G(v.winst) && c.winst < 0 && v.winst < 0) waarschuwingen.push('Twee boekjaren na elkaar verlies');
    daalt('omzet', 'Omzet', 0.25); daalt('marge', 'Brutomarge', 0.25); daalt('ev', 'Eigen vermogen', 0.25); daalt('cash', 'Liquide middelen', 0.5);
    stijgt('vorderingen', 'Handelsvorderingen'); stijgt('fiscaal', 'Schulden voor belastingen, lonen en sociale lasten');
    if (c.dividend > 0 && cr != null && cr < 1) waarschuwingen.push('Winst uitgekeerd (' + eur(c.dividend) + ') terwijl de korte schulden hoger zijn dan de vlottende activa');
    const eenmalig = (G(c.eenmaligBedrijf) ? c.eenmaligBedrijf : 0) + (G(c.eenmaligFin) ? c.eenmaligFin : 0);
    if (eenmalig > 0 && G(c.winst) && c.winst > 0 && eenmalig > 0.5 * c.winst) waarschuwingen.push('Winst komt grotendeels uit eenmalige opbrengsten (' + eur(eenmalig) + ')');
    if (v && G(v.totaal) && G(v.ev) && G(c.totaal) && G(c.ev)) {
      const s0 = v.totaal - v.ev, s1 = c.totaal - c.ev;
      if (s0 > 0 && (s1 - s0) / s0 >= 0.5) waarschuwingen.push('Schulden +' + pct((s1 - s0) / s0) + ' (' + eur(s0) + ' → ' + eur(s1) + ')');
    }
    if (totaalGekend && imm > 0.25 * c.totaal) waarschuwingen.push('Veel moeilijk verkoopbare activa: ' + eur(imm) + ' immaterieel (' + pct(imm / c.totaal) + ' van het totaal)');
    if (o.failliet >= 1) waarschuwingen.push(o.failliet + (o.failliet > 1 ? ' vennootschappen' : ' vennootschap') + ' van de zaakvoerder failliet of ontbonden');
    if (o.adres >= 10) waarschuwingen.push(o.adres + ' bedrijven op hetzelfde adres');
    if (o.schulden === 'wel') waarschuwingen.push('Fiscale of sociale schulden gemeld (checkinhoudingsplicht)');
    if (c.belast > 0) waarschuwingen.push('Vervallen belastingschulden: ' + eur(c.belast));
    if (c.rsz > 0) waarschuwingen.push('Vervallen RSZ-schulden: ' + eur(c.rsz));

    /* fraudesignalen: los van de kredietwaardigheid */
    const F = [];
    const meld = (tekst, actie, ernst, auto) => F.push({ tekst, actie, ernst, auto: !!auto });
    for (const [s, tekst, actie, ernst] of SIGNALEN) if (sig[s]) meld(tekst, actie, ernst);
    if (o.toestand === 'faillissement' || o.toestand === 'ontbinding') meld('Onderneming failliet, ontbonden of in vereffening', 'Aflevering blokkeren', 'blok', true);
    else if (o.toestand === 'reorganisatie') meld('Gerechtelijke reorganisatie', 'Extra onderzoek', 'hoog', true);
    if (o.verbod === 'wel') meld('Bestuursverbod gevonden', 'Aflevering blokkeren', 'blok', true);
    if (o.btwGeldig === false) meld('Btw-nummer niet actief (VIES)', 'Extra onderzoek', 'let', true);
    if (leeftijd != null && leeftijd < 1 && (wagens >= 2 || (G(huur.waarde) && huur.waarde * wagens >= 60000))) meld('Pas opgericht en vraagt meerdere of dure wagens', 'Manuele controle', 'let', true);
    if (o.laattijdig) meld('Jaarrekening te laat of niet neergelegd', 'Nakijken', 'let', true);
    if (postbus) meld('Mogelijk postbusadres: ' + postbus, 'Nakijken of het bedrijf er echt zit', 'let', true);
    if (o.dubbel && o.dubbel.length) meld('Zelfde e-mail of telefoon bij een aanvraag van: ' + o.dubbel.slice(0, 3).join(', '), 'Extra onderzoek', 'let', true);
    const fraudeNiveau = F.some(f => f.ernst === 'blok') ? 'blokkeren' : F.some(f => f.ernst === 'hoog') || F.filter(f => f.ernst === 'let').length >= 2 ? 'hoog'
      : F.length ? 'verhoogd' : 'geen';
    const nietNagekeken = CONTROLES.filter(x => !sig[x[0]]).map(x => x[1]);
    const openstaand = [];
    if (!o.toestand) openstaand.push('Rechtstoestand in de KBO');
    if (!G(o.opgericht)) openstaand.push('Oprichtingsjaar');
    if (!o.verbod) openstaand.push('Bestuursverbod (JustBan)');
    if (!G(o.failliet)) openstaand.push('Andere vennootschappen van de zaakvoerder');
    if (!o.schulden) openstaand.push('Fiscale en sociale schulden');
    if (!G(o.adres)) openstaand.push('Aantal bedrijven op het adres');
    if (maand == null) openstaand.push('Huur per maand (voor de draagkracht)');

    /* blootstelling van Move2Green */
    const waarde = G(huur.waarde) && huur.waarde > 0 ? huur.waarde * wagens : null;
    const waarborg = G(huur.waarborg) && huur.waarborg > 0 ? huur.waarborg : 0;
    const blootstelling = {
      wagens, maand, nieuw: nieuweHuur, lopend, jaar: jaarHuur, waarde, waarborg, netto: waarde == null ? null : Math.max(0, waarde - waarborg),
      tegenOmzet: jaarHuur != null && G(c.omzet) && c.omzet > 0 ? jaarHuur / c.omzet : null,
      tegenMarge: jaarHuur != null && G(c.marge) && c.marge > 0 ? jaarHuur / c.marge : null,
      tegenCashflow: jaarHuur != null && cf != null && cf > 0 ? jaarHuur / cf : null,
      cashMaanden
    };

    const liq = onderdelen[0];
    const capaciteit = liq.punten == null ? null : liq.punten / liq.gekend >= 0.7 ? 'goed' : liq.punten / liq.gekend >= 0.4 ? 'aandacht' : 'risico';
    return {
      score, klasse: k && k[1], beslissing: k && k[2], betrouwbaarheid: Math.round(gekend), voorlopig: score != null && gekend < 85,
      onderdelen, grenzen, ratios, waarschuwingen, fraude: { niveau: fraudeNiveau, signalen: F, nietNagekeken }, blootstelling,
      capaciteit, openstaand, adres: G(o.adres) ? o.adres : null, adresGebouw: G(o.adresGebouw) ? o.adresGebouw : null, boekjaar: J[0] || null, jaren: J.length
    };
  }

  /* één cijfer op 10 voor de bestaande kredietcheck-historiek, gelijklopend met de klassen hierboven */
  function opTien(R) {
    if (!R) return null;
    if (R.fraude.niveau === 'blokkeren') return 0;
    if (R.score == null) return null;
    const s = R.score >= 85 ? Math.min(10, Math.floor(R.score / 10)) : R.score >= 70 ? 7 : R.score >= 55 ? 5 : R.score >= 40 ? 4 : R.score >= 25 ? 3 : Math.floor(R.score / 10);
    return R.fraude.niveau === 'hoog' ? Math.min(s, 5) : s;
  }

  root.M2G_RISICO = { bereken, opTien, KLASSEN, DREMPEL, SIGNALEN, CONTROLES, eur, pct, nl };
})(typeof window !== 'undefined' ? window : globalThis);
