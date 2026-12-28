/* Schakelaar lichte / donkere weergave in de kop van de losse pagina's (zelfde keuze als op de website).
   Zonder keuze volgt de pagina het toestel. */
(() => {
  const SLEUTEL = 'm2g_thema', html = document.documentElement, donker = matchMedia('(prefers-color-scheme: dark)');
  const ICOON = {
    light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>',
    dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>'
  };
  const keuze = () => { const t = html.dataset.theme; return t === 'light' || t === 'dark' ? t : (donker.matches ? 'dark' : 'light'); };
  const toon = () => { const k = keuze(); document.querySelectorAll('.m2g-thema button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.thema === k))); };
  const zet = t => { if (t === 'light' || t === 'dark') html.dataset.theme = t; else delete html.dataset.theme; toon(); };
  function plaats() {
    const rechts = document.querySelector('.lk-rechts');
    if (!rechts || document.getElementById('lkThema')) return;
    const g = document.createElement('div'); g.id = 'lkThema'; g.className = 'm2g-thema'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Weergave');
    [['light', 'Lichte weergave'], ['dark', 'Donkere weergave']].forEach(([t, naam]) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.thema = t; b.title = naam; b.setAttribute('aria-label', naam); b.innerHTML = ICOON[t];
      b.onclick = () => { zet(t); try { localStorage.setItem(SLEUTEL, t); } catch (e) { } };
      g.appendChild(b);
    });
    rechts.insertBefore(g, rechts.querySelector('.lk-knop'));
    toon();
  }
  addEventListener('storage', e => { if (e.key === SLEUTEL) zet(e.newValue); });
  donker.addEventListener && donker.addEventListener('change', toon);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', plaats); else plaats();
})();
