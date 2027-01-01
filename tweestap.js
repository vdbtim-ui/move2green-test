/* Tweestapsverificatie (authenticator-app) voor het team: zelf aanzetten, en de code vragen bij het aanmelden.
   Vrijwillig per persoon. De controle zit nu in de pagina; afdwingen op de server volgt bij de livegang. */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mfa = () => window.M2G_WEB.sb.auth.mfa;
  const ok = r => { if (r.error) throw r.error; return r.data; };
  const fout = e => { const t = String((e && e.message) || e); return /invalid totp|invalid code/i.test(t) ? 'Die code klopt niet. Neem de nieuwste uit je app.' : /disabled/i.test(t) ? 'Dit staat nog uit in de instellingen van de database (Supabase).' : 'Dat lukte niet: ' + t; };
  function venster(id, breed = 420) {
    document.getElementById(id)?.remove();
    const d = document.createElement('div'); d.id = id; d.className = 'm-dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = `<div class="card" style="max-width:${breed}px;width:100%;max-height:92vh;overflow:auto"></div>`; document.body.appendChild(d);
    return [d, d.firstElementChild];
  }
  const codeVeld = '<input data-code inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000" aria-label="Code uit je app" style="width:100%;box-sizing:border-box;font-size:24px;letter-spacing:6px;text-align:center;padding:10px">';
  const leesCode = C => (C.querySelector('[data-code]').value || '').replace(/\D/g, '');

  // vraagt de code; true na de juiste code, false als de gebruiker zich afmeldt
  let bezig = null;
  function vraagCode(factorId) {
    if (bezig) return bezig;
    bezig = new Promise(klaar => {
      const [d, C] = venster('m2gTweestapVraag');
      d.style.zIndex = '100000'; d.style.background = 'rgba(6,10,8,.96)';
      C.innerHTML = `<h3 style="margin:0 0 6px">Code uit je app</h3><p class="note" style="margin:0 0 12px">Open je authenticator-app en typ de 6 cijfers voor Move2Green.</p>
        <form>${codeVeld}<p data-m role="alert" style="min-height:1.3em;margin:8px 0;color:#c62828"></p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn p" type="submit">Controleren</button><button class="btn q" type="button" data-af>Afmelden</button></div></form>`;
      const M = C.querySelector('[data-m]');
      C.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault(); const code = leesCode(C); if (code.length !== 6) { M.textContent = 'De code heeft 6 cijfers.'; return; }
        const knop = C.querySelector('[type=submit]'); knop.disabled = true; M.textContent = '';
        try { ok(await mfa().challengeAndVerify({ factorId, code })); d.remove(); bezig = null; klaar(true); }
        catch (er) { knop.disabled = false; M.textContent = fout(er); }
      });
      C.querySelector('[data-af]').addEventListener('click', async () => { d.remove(); bezig = null; klaar(false); await window.M2G_WEB.sb.auth.signOut(); });
      setTimeout(() => C.querySelector('[data-code]').focus(), 30);
    });
    return bezig;
  }
  window.M2G_TWEESTAP_CHECK = async () => {
    let f;
    try {
      const n = ok(await mfa().getAuthenticatorAssuranceLevel());
      if (!n || n.nextLevel !== 'aal2' || n.currentLevel === 'aal2') return true;
      f = (ok(await mfa().listFactors()).totp || []).find(x => x.status === 'verified');
    } catch (e) { return true; }
    return f ? vraagCode(f.id) : true;
  };

  window.M2G_TWEESTAP_DLG = async () => {
    const [d, C] = venster('m2gTweestap', 460);
    const kop = '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><h3 style="margin:0">Tweestapsverificatie</h3><button class="btn q sm" type="button" data-sluit>Sluiten</button></div>';
    let aan = null, nieuw = null;
    const teken = (melding = '') => {
      C.innerHTML = kop + (nieuw
        ? `<p class="note" style="margin:8px 0">1. Scan deze QR met een authenticator-app (bv. Google of Microsoft Authenticator, of de wachtwoord-app van je iPhone).</p>
           <div style="background:#fff;border-radius:12px;padding:10px;width:200px;margin:0 auto"><img data-qr alt="QR-code voor je authenticator-app" style="display:block;width:180px;height:180px"></div>
           <p class="note" style="margin:8px 0">Lukt scannen niet, typ dan deze sleutel in de app. Bewaar hem op een veilige plek: daarmee zet je de app op een nieuwe telefoon opnieuw.</p>
           <p style="font-family:monospace;word-break:break-all;text-align:center;margin:0 0 10px;user-select:all">${esc(nieuw.totp.secret)}</p>
           <p class="note" style="margin:8px 0 4px">2. Typ de code die de app nu toont.</p><form>${codeVeld}<button class="btn p" type="submit" style="margin-top:10px">Aanzetten</button></form>`
        : aan ? `<p style="margin:10px 0"><b>Staat aan.</b> Bij het aanmelden vraagt de site nu ook de code uit je app.</p><button class="btn q" type="button" data-uit>Uitzetten</button>`
          : `<p style="margin:10px 0">Met een code uit je telefoon kan niemand met enkel je wachtwoord in Beheer.</p><p class="note" style="margin:0 0 10px">Iedereen van het team zet dit voor zichzelf aan. Staat nu uit voor jou.</p><button class="btn p" type="button" data-start>Aanzetten</button>`)
        + `<p data-m role="alert" style="min-height:1.3em;margin:10px 0 0;color:#c62828">${esc(melding)}</p>`;
      const q = C.querySelector('[data-qr]');
      if (q) { const u = String(nieuw.totp.qr_code || ''), i = u.indexOf(',<'); q.src = i > 0 ? u.slice(0, i + 1) + encodeURIComponent(u.slice(i + 1)) : u; }
      const f = C.querySelector('form');
      if (f) f.addEventListener('submit', async e => {
        e.preventDefault(); const code = leesCode(C), M = C.querySelector('[data-m]'); if (code.length !== 6) { M.textContent = 'De code heeft 6 cijfers.'; return; }
        try { ok(await mfa().challengeAndVerify({ factorId: nieuw.id, code })); aan = { id: nieuw.id }; nieuw = null; teken(); }
        catch (er) { M.textContent = fout(er); }
      });
    };
    C.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-sluit')) { d.remove(); return; }
      if (t.hasAttribute('data-start')) {
        t.disabled = true;
        try {
          // een vorige, niet afgewerkte poging eerst wissen
          for (const x of ok(await mfa().listFactors()).all || []) if (x.factor_type === 'totp' && x.status !== 'verified') ok(await mfa().unenroll({ factorId: x.id }));
          nieuw = ok(await mfa().enroll({ factorType: 'totp', friendlyName: 'Move2Green ' + new Date().toISOString().slice(0, 16), issuer: 'Move2Green' }));
          teken(); setTimeout(() => C.querySelector('[data-code]')?.focus(), 30);
        } catch (er) { teken(fout(er)); }
        return;
      }
      if (t.hasAttribute('data-uit')) {
        if (!await M2G_UI.bevestig('Tweestapsverificatie uitzetten? Dan volstaat je wachtwoord weer.', { titel: 'Uitzetten', ok: 'Uitzetten', gevaar: true })) return;
        try { ok(await mfa().unenroll({ factorId: aan.id })); aan = null; teken(); } catch (er) { teken(fout(er)); }
      }
    });
    teken('Laden…');
    try { aan = (ok(await mfa().listFactors()).totp || []).find(x => x.status === 'verified') || null; teken(); }
    catch (er) { teken(fout(er)); }
  };

  // al aangemeld (pagina herladen): ook dan eerst de code
  const start = () => window.M2G_WEB && window.M2G_WEB.ready.then(s => { if (s.user && (s.admin || s.mw)) window.M2G_TWEESTAP_CHECK(); }).catch(() => {});
  if (window.M2G_WEB) start(); else addEventListener('DOMContentLoaded', start);
})();
