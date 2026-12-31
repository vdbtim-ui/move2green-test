/* Move2Green – opmaak van de nieuwsbrief. Dezelfde functie maakt het voorbeeld in Beheer en de mail die de server
   verstuurt (de serverfunctie m2g-nieuwsbrief krijgt een kopie van dit bestand), zodat beide altijd gelijk zijn.
   M2G_NB_MAIL(onderwerp, inhoud, { afmeldUrl, reden: 'ingeschreven' | 'klant' | 'rijdt' | 'gestopt', proef: '' }) → { html, tekst } */
(function (root) {
  const SITE = 'https://vdbtim-ui.github.io/move2green-test/';
  const LOGO = 'https://yxqpvbtqcjikaqytugty.supabase.co/storage/v1/object/public/m2g-fotos/mail-logo.png';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const regels = s => esc(String(s ?? '').replace(/\r\n?/g, '\n').trim()).replace(/\n/g, '<br>');
  // enkel gewone webadressen of een pagina van onze eigen site
  function link(u) {
    const x = String(u ?? '').trim();
    if (!x || /[\s<>"']/.test(x)) return '';
    if (x.startsWith('#')) return SITE + 'index.html' + x;
    if (/^https?:\/\/[^/]+/i.test(x)) return x;
    if (/^www\.[^/]+\.[a-z]{2,}/i.test(x)) return 'https://' + x;
    return '';
  }
  const foto = u => (/^https:\/\/[^\s<>"']+$/i.test(String(u ?? '').trim()) ? String(u).trim() : '');
  const knop = (t, u) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:14px 0 4px"><tr><td style="border-radius:12px;background:#37B63F"><a href="${esc(u)}" style="display:inline-block;padding:13px 22px;font-weight:bold;font-size:15px;color:#ffffff;text-decoration:none;border-radius:12px">${esc(t)}</a></td></tr></table>`;
  const rij = (h, p = '10px 26px') => `<tr><td style="padding:${p};font-size:16px;line-height:1.55">${h}</td></tr>`;

  function blok(b) {
    if (!b || typeof b !== 'object') return { html: '', tekst: [] };
    if (b.t === 'tekst') {
      const kop = String(b.kop || '').trim(), tekst = String(b.tekst || '').trim();
      if (!kop && !tekst) return { html: '', tekst: [] };
      return { html: rij(`${kop ? `<h2 style="margin:6px 0 8px;font-size:18px;line-height:1.3">${esc(kop)}</h2>` : ''}${tekst ? `<div>${regels(tekst)}</div>` : ''}`), tekst: [kop, tekst].filter(Boolean) };
    }
    if (b.t === 'foto') {
      const u = foto(b.url), bij = String(b.bij || '').trim();
      if (!u) return { html: '', tekst: [] };
      return { html: rij(`<img src="${esc(u)}" alt="${esc(bij)}" width="546" style="display:block;width:100%;max-width:546px;height:auto;border:0;border-radius:14px">${bij ? `<div style="font-size:13px;color:#5E5A55;margin-top:6px">${esc(bij)}</div>` : ''}`), tekst: bij ? [bij] : [] };
    }
    if (b.t === 'wagen') {
      const naam = String(b.naam || '').trim(), sub = String(b.sub || '').trim(), prijs = String(b.prijs || '').trim();
      const f = foto(b.foto), u = link(b.url), t = String(b.knop || 'Bekijk deze wagen').trim();
      if (!naam && !f) return { html: '', tekst: [] };
      const beeld = f ? (u ? `<a href="${esc(u)}"><img src="${esc(f)}" alt="${esc(naam)}" width="546" style="display:block;width:100%;height:auto;border:0;border-radius:14px 14px 0 0"></a>` : `<img src="${esc(f)}" alt="${esc(naam)}" width="546" style="display:block;width:100%;height:auto;border:0;border-radius:14px 14px 0 0">`) : '';
      return {
        html: rij(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E4E1DC;border-radius:14px"><tr><td>${beeld}<div style="padding:14px 18px 14px">
<div style="font-size:18px;font-weight:bold;line-height:1.3">${esc(naam)}</div>${sub ? `<div style="font-size:14px;color:#5E5A55;margin-top:2px">${esc(sub)}</div>` : ''}${prijs ? `<div style="font-size:17px;font-weight:bold;color:#1F7A2A;margin-top:6px">${esc(prijs)}</div>` : ''}${u ? knop(t, u) : ''}</div></td></tr></table>`),
        tekst: [naam, sub, prijs, u ? t + ': ' + u : ''].filter(Boolean)
      };
    }
    if (b.t === 'knop') {
      const u = link(b.url), t = String(b.label || '').trim();
      if (!u || !t) return { html: '', tekst: [] };
      return { html: rij(knop(t, u), '4px 26px 10px'), tekst: [t + ': ' + u] };
    }
    return { html: '', tekst: [] };
  }

  function maak(onderwerp, inhoud, opt) {
    const c = inhoud && typeof inhoud === 'object' ? inhoud : {}, o = opt || {};
    const titel = String(c.titel || onderwerp || '').trim(), intro = String(c.intro || '').trim(), slot = String(c.slot || '').trim();
    const delen = (Array.isArray(c.blokken) ? c.blokken : []).slice(0, 30).map(blok).filter(x => x.html);
    const afmeld = link(o.afmeldUrl) || SITE + 'uitschrijven.html';
    const reden = o.reden === 'ingeschreven' ? 'Je krijgt deze mail omdat je je inschreef op onze nieuwsbrief.' : o.reden === 'gestopt' ? 'Je krijgt deze mail omdat je eerder klant was bij Move2Green.' : 'Je krijgt deze mail omdat je klant bent bij Move2Green.';
    const voor = (intro || titel).replace(/\s+/g, ' ').slice(0, 140);
    const html = `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#F6F4F1;font-family:Arial,Helvetica,sans-serif;color:#110F0D">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(voor)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F4F1"><tr><td align="center" style="padding:20px 10px">
${o.proef ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 0 10px"><tr><td style="background:#FFF4E0;border:1px solid #F3D9A6;border-radius:12px;padding:10px 14px;font-size:13px;color:#7A5200">${esc(o.proef)}</td></tr></table>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #E4E1DC;border-radius:18px">
<tr><td style="padding:22px 26px 0"><img src="${LOGO}" alt="Move2Green" height="40" style="display:block;height:40px;border:0"></td></tr>
${titel || intro ? rij(`${titel ? `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.25">${esc(titel)}</h1>` : ''}${intro ? `<div>${regels(intro)}</div>` : ''}`, '10px 26px 8px') : ''}
${delen.map(x => x.html).join('\n')}
${slot ? rij(regels(slot), '14px 26px 10px') : ''}
<tr><td style="padding:16px 26px 22px;border-top:1px solid #E4E1DC;font-size:12px;line-height:1.6;color:#5E5A55">Vragen? Antwoord gewoon op deze mail, of bel of WhatsApp ons op +32 498 54 65 06.<br>T-electro B.V. (Move2Green) · Hooistraat 128 · 9070 Destelbergen · BE 0738.830.390<br>${esc(reden)} <a href="${esc(afmeld)}" style="color:#5E5A55;text-decoration:underline">Uitschrijven</a></td></tr>
</table></td></tr></table></body></html>`;
    const tekst = [titel, intro, ...delen.flatMap(x => ['', ...x.tekst]), slot ? '' : null, slot || null, '',
      'Vragen? Antwoord op deze mail of bel +32 498 54 65 06.', 'T-electro B.V. (Move2Green) · Hooistraat 128 · 9070 Destelbergen · BE 0738.830.390', reden + ' Uitschrijven: ' + afmeld]
      .filter(x => x !== null && x !== undefined).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
    return { html, tekst };
  }

  maak.link = link;
  root.M2G_NB_MAIL = maak;
})(typeof window !== 'undefined' ? window : globalThis);
