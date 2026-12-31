/* Move2Green – betaal-QR (Europese EPC/SEPA-norm) voor de losse klantpagina's.
   Zelfde regels als in index.html: scannen in de bank-app zet rekening, bedrag en mededeling klaar.
   Laden na qr.js. */
(function () {
  if (!window.M2G_EPC_QR) window.M2G_EPC_QR = function (o) {
    const iban = String(o.iban || '').replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(iban)) return '';
    const bedrag = Math.round((+o.bedrag || 0) * 100) / 100; if (!(bedrag > 0)) return '';
    // elk veld op één regel: een naam met een extra regel zou anders een ander rekeningnummer in de QR zetten
    const lijn = x => String(x || '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ');
    const naam = lijn(o.naam || 'Move2Green').normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 70);
    const tekst = ['BCD', '002', '1', 'SCT', String(o.bic || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), naam, iban, 'EUR' + bedrag.toFixed(2), '', '', lijn(o.mededeling).slice(0, 140)].join('\n');
    try {
      // hoogste foutcorrectie, zodat het logo in het midden de code niet onleesbaar maakt
      const q = qrcode(0, 'H'); q.addData(tekst); q.make();
      const svg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      const logo = (window.M2G_MERK || {}).logo;
      return `<div style="position:relative;width:100%;height:100%">${svg}${logo ? `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:34%;background:#fff;border-radius:6px;padding:3px 4px;box-shadow:0 0 0 3px #fff"><img src="${logo}" alt="" style="display:block;width:100%;height:auto"></div>` : ''}</div>`;
    } catch (_) { return ''; }
  };
  /* blok onder de overschrijvingsgegevens; leeg als er geen QR kan */
  window.M2G_QR_BIJ_OVERSCHRIJVING = function (o) {
    const qr = window.M2G_EPC_QR(o); if (!qr) return '';
    return `<div style="display:grid;justify-items:center;gap:10px;margin-top:16px;text-align:center"><div role="img" aria-label="Betaal-QR voor je bank-app" style="width:220px;height:220px;background:#fff;border-radius:16px;padding:10px;box-shadow:0 8px 24px -12px rgba(0,0,0,.45)">${qr}</div><p class="note" style="margin:0;max-width:320px">Of scan deze code in je bank-app. Rekening, bedrag en mededeling staan dan al ingevuld.</p></div>`;
  };
})();
