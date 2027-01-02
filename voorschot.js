// Voorschot-balk bij RentRight (Tim 30/12): vanaf welke inleg het risico zakt, en hoe de prijs per jaar dan
// vlakker wordt. Alle prijzen en drempels komen van de rekenmotor (Moeder-Excel); hier wordt niets zelf berekend.
(() => {
  'use strict';
  const N = { hoog: ['Hoog risico', 'Basis', '#E5534B'], middel: ['Middel risico', 'Voordeel', '#F0A020'], laag: ['Laag risico', 'Beste prijs', '#37B63F'] };
  const geld = (v, d) => '€ ' + Number(v).toLocaleString('nl-BE', { minimumFractionDigits: d, maximumFractionDigits: d });
  const eur = v => geld(v, 2), rond = v => geld(v, Number.isInteger(+v) ? 0 : 2);
  const op100 = v => Math.ceil(v / 100) * 100;
  const niveau = (v, d) => d.laag > 0 && v >= d.laag ? 'laag' : d.middel > 0 && v >= d.middel ? 'middel' : 'hoog';
  const daling = J => J.length > 1 ? J[0].prijs - J[J.length - 1].prijs : 0;

  function stijl() {
    if (document.getElementById('vsbStijl')) return;
    const s = document.createElement('style'); s.id = 'vsbStijl';
    s.textContent = `.vsb{container-type:inline-size;width:100%;box-sizing:border-box;margin:10px 0 4px;border:1px solid var(--line,#d9d6d0);border-radius:14px;padding:10px 12px;text-align:left;font-size:13px}
.vsb-kop{display:flex;justify-content:space-between;gap:4px 10px;align-items:baseline;flex-wrap:wrap}.vsb-kop span{color:var(--mut,#777)}.vsb-kop b{font:600 18px/1.2 Inter,sans-serif}
.vsb input[type=range]{-webkit-appearance:none;appearance:none;display:block;width:100%;height:10px;min-height:0;margin:14px 0 6px;padding:0;border:0;border-radius:99px;background-color:#37B63F;box-shadow:none;cursor:pointer}
.vsb input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;border-radius:50%;background:#fff;border:3px solid #111;box-shadow:0 2px 6px rgba(0,0,0,.35)}
.vsb input[type=range]::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:#fff;border:3px solid #111}
.vsb-zone{display:flex;margin:0 13px;font-size:11px;color:var(--mut,#777)}.vsb-zone span{overflow:hidden;white-space:nowrap;text-align:center}.vsb-zone i{font-style:normal}
.vsb-st{margin:10px 0 8px;line-height:1.45;border-left:4px solid var(--k);padding-left:9px}.vsb-st strong{font-size:14px}
.vsb .vsb-knop{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 10px}
.vsb .vsb-knop[hidden]{display:none}
.vsb .vsb-knop button{min-height:0;min-width:0;margin:0;padding:6px 3px;border-radius:10px;border:1px solid var(--line,#d9d6d0);background:none;color:inherit;font:inherit;line-height:1.25;cursor:pointer;display:block}
.vsb .vsb-knop button b{display:block;font-size:12.5px}.vsb .vsb-knop button span{display:block;font-size:11px;color:var(--mut,#777)}
.vsb .vsb-knop button.on{border-color:var(--k);box-shadow:inset 0 0 0 1px var(--k)}
.vsb-rij{display:grid;grid-template-columns:42px 1fr 76px;gap:8px;align-items:center;margin:6px 0}.vsb-rij b{text-align:right;font-weight:600;white-space:nowrap}
.vsb-bk{position:relative;height:13px;border-radius:7px;background:rgba(127,127,127,.16)}.vsb-bk i{position:absolute;left:0;top:0;bottom:0;border-radius:7px;background:var(--k);transition:width .2s}
.vsb-bk em{position:absolute;top:-3px;bottom:-3px;width:3px;margin-left:-1.5px;border-radius:2px;background:var(--ink,#111)}
.vsb-sub{color:var(--mut,#777);margin:8px 0 0;line-height:1.45}.vsb-sub b{color:var(--ink,#111)}
.vsb-let{margin:8px 0 0;border-radius:10px;padding:8px 10px;background:rgba(240,160,32,.16);border:1px solid rgba(240,160,32,.6);line-height:1.4}
@container (max-width:250px){
.vsb-zone i{display:none}
.vsb .vsb-knop{grid-template-columns:1fr}
.vsb .vsb-knop button{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:7px 9px;text-align:left}
.vsb-rij{grid-template-columns:1fr auto;gap:3px 8px;margin:9px 0}
.vsb-rij span{grid-row:1;grid-column:1}.vsb-rij b{grid-row:1;grid-column:2}.vsb-rij .vsb-bk{grid-row:2;grid-column:1/-1}
}`;
    document.head.appendChild(s);
  }

  // strook onder de duim: rood tot middel, oranje tot laag, daarna groen
  function strook(d, mx) {
    if (!(d.laag > 0)) return '';
    const p = x => `calc(13px + (100% - 26px) * ${Math.min(1, Math.max(0, x / mx)).toFixed(4)})`;
    return `linear-gradient(90deg, ${N.hoog[2]} 0, ${N.hoog[2]} ${p(d.middel)}, ${N.middel[2]} ${p(d.middel)}, ${N.middel[2]} ${p(d.laag)}, ${N.laag[2]} ${p(d.laag)}, ${N.laag[2]} 100%)`;
  }

  function teken(el) {
    const S = el._vsb, cfg = S.cfg, d = cfg.drempel || {}, v = S.v, p = N[cfg.vast] ? cfg.vast : niveau(v, d), [risico, naam, kleur] = N[p], M = op100(d.middel || 0), L = op100(d.laag || 0);
    const J = cfg.jaren(v) || [], J0 = v > 0 ? (cfg.jaren(0) || []) : [];
    el.firstElementChild.style.setProperty('--k', kleur);
    el.querySelector('.vsb-kop b').textContent = rond(v) + (cfg.prijs > 0 ? ' · ' + (v / cfg.prijs * 100).toLocaleString('nl-BE', { maximumFractionDigits: 1 }) + '%' : '');
    const rg = el.querySelector('input'); rg.style.backgroundImage = N[cfg.vast] ? 'none' : strook(d, S.mx); rg.style.backgroundColor = N[cfg.vast] ? kleur : '';
    el.querySelector('.vsb-zone').innerHTML = d.laag > 0 && !N[cfg.vast]
      ? [['Hoog<i> risico</i>', M], ['Middel', L - M], ['Laag<i> risico</i>', S.mx - L]].map(([t, w]) => `<span style="flex:${Math.max(0, w)} 1 0;min-width:0">${t}</span>`).join('') : '';
    const zin = N[cfg.vast] ? 'Door jou gekozen. Een voorschot verlaagt de prijs, niet het risico.' : !(d.laag > 0) ? '' : p === 'laag' ? 'De prijs is zo gelijk mogelijk over de jaren verdeeld.'
      : p === 'middel' ? `Nog <b>${rond(L - v)}</b> erbij voor laag risico.` : `Nog <b>${rond(M - v)}</b> erbij voor middel risico.`;
    const mxP = Math.max(1, ...J.map(j => j.prijs), ...J0.map(j => j.prijs));
    const rijen = J.map((j, i) => `<div class="vsb-rij"><span>Jaar ${j.jaar}</span><div class="vsb-bk"><i style="width:${(j.prijs / mxP * 100).toFixed(1)}%"></i>${J0[i] ? `<em style="left:${(J0[i].prijs / mxP * 100).toFixed(1)}%"></em>` : ''}</div><b>${eur(j.prijs)}</b></div>`).join('');
    const sub = J.length > 1 ? `Van jaar 1 naar jaar ${J.length} daalt de prijs <b>${eur(daling(J))}</b>.` + (J0.length ? ` Zonder voorschot is dat ${eur(daling(J0))} (de streepjes) en start je ${eur(J0[0].prijs - J[0].prijs)} hoger.` : '') : '';
    const min = +cfg.waarborgMin || 0, wb = cfg.waarborgNu ? +cfg.waarborgNu() : null;
    const let_ = p === 'hoog' && min > 0 && wb !== null && wb < min ? `<p class="vsb-let">Let op: bij hoog risico vraagt de website minstens ${rond(min)} waarborg. In deze offerte staat ${rond(wb)}.</p>` : '';
    el.querySelector('.vsb-st').innerHTML = `<strong>${risico}</strong>${N[cfg.vast] ? '' : ' · prijsniveau ' + naam}<br>${zin}`;
    const kn = el.querySelector('.vsb-knop'); kn.hidden = !(d.laag > 0) || !!N[cfg.vast];
    [['hoog', 0], ['middel', M], ['laag', L]].forEach(([k, bedrag], i) => {
      const b = kn.children[i];
      b.dataset.vsk = bedrag; b.classList.toggle('on', p === k); b.setAttribute('aria-pressed', p === k); b.style.setProperty('--k', N[k][2]);
      b.firstElementChild.textContent = N[k][1]; b.lastElementChild.textContent = k === 'hoog' ? rond(0) : 'vanaf ' + rond(bedrag);
    });
    el.querySelector('.vsb-d').innerHTML = (rijen || '<p class="vsb-sub">Prijs wordt berekend…</p>') + `<p class="vsb-sub">${sub}</p>` + let_;
  }

  // cfg: waarde, drempel {middel, laag} in euro, jaren(voorschot) -> [{jaar, prijs}], kies(voorschot, klaar), prijs?, waarborgMin?, waarborgNu?
  function mount(el, cfg) {
    stijl();
    const d = cfg.drempel || {}, v = Math.max(0, +cfg.waarde || 0);
    if (!el._vsb || !el.firstElementChild) {
      el.innerHTML = '<div class="vsb"><div class="vsb-kop"><span>Voorschot, excl. btw</span><b></b></div><input type="range" min="0" step="100" aria-label="Voorschot"><div class="vsb-zone" aria-hidden="true"></div><p class="vsb-st"></p><div class="vsb-knop">' + '<button type="button" data-vsk="0"><b></b><span></span></button>'.repeat(3) + '</div><div class="vsb-d"></div></div>';
      el._vsb = {};
      const r = el.querySelector('input');
      r.addEventListener('input', e => { e.stopPropagation(); el._vsb.v = +r.value; teken(el); el._vsb.cfg.kies(+r.value, false); });
      r.addEventListener('change', e => { e.stopPropagation(); el._vsb.cfg.kies(+r.value, true); });
      if (!el._vsbKlik) {
        el._vsbKlik = true;
        el.addEventListener('click', e => {
          const b = e.target.closest('[data-vsk]'); if (!b) return;
          e.preventDefault(); e.stopPropagation();
          const x = +b.dataset.vsk; el._vsb.v = x; el.querySelector('input').value = x; teken(el); el._vsb.cfg.kies(x, true);
        });
      }
    }
    const S = el._vsb; S.cfg = cfg; S.v = v; S.mx = Math.max(d.laag > 0 ? Math.ceil(d.laag * 1.5 / 500) * 500 : 10000, op100(v));
    const r = el.querySelector('input'); r.max = S.mx; r.value = v;
    teken(el);
  }

  // vaste versie voor de offerte zelf (PDF): de klant ziet de prijs per jaar, met het voorschot en zonder
  function doc(J, J0, v) {
    if (!J || !J.length) return '';
    const met = v > 0 && J0 && J0.length, mxP = Math.max(1, ...J.map(j => j.prijs), ...(met ? J0.map(j => j.prijs) : []));
    return `<div style="margin-top:8px"><div style="font-size:11px;font-weight:700;margin-bottom:3px">Uw maandprijs per jaar, excl. btw</div>`
      + J.map((j, i) => `<div style="display:flex;align-items:center;gap:6px;margin:3px 0;font-size:10.5px;line-height:12px"><span style="width:34px">Jaar ${j.jaar}</span><div style="position:relative;flex:1;height:9px;background:#F1EFEB;border-radius:5px"><div style="position:absolute;left:0;top:0;bottom:0;width:${(j.prijs / mxP * 100).toFixed(1)}%;background:#37B63F;border-radius:5px"></div>${met && J0[i] ? `<div style="position:absolute;top:-2px;bottom:-2px;left:${(J0[i].prijs / mxP * 100).toFixed(1)}%;width:2px;margin-left:-1px;background:#110F0D"></div>` : ''}</div><b style="width:58px;text-align:right">${eur(j.prijs)}</b></div>`).join('')
      + (met ? `<div style="font-size:10px;color:#5E5A55;margin-top:3px">Met ${rond(v)} voorschot start u ${eur(J0[0].prijs - J[0].prijs)} lager en daalt de prijs gelijkmatiger. Zwart streepje: zonder voorschot.</div>` : '') + '</div>';
  }

  window.M2G_VSB = { mount, doc };
})();
