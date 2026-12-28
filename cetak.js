'use strict';
// Print view: the whole country ('') or one state. Hidden on screen, shown only on paper.
function susunCetak(kerusi, negeri) {
  const kumpulan = new Map();
  for (const k of kerusi) {
    if (negeri && k.negeri !== negeri) continue;
    kumpulan.set(k.negeri, [...(kumpulan.get(k.negeri) || []), k]);
  }
  const senarai = [...kumpulan].map(([nama, isi]) => {
    const dah = isi.filter(k => k.dihantar).length;
    return { nama, isi, dah, belum: isi.length - dah };
  });
  const jumlah = f => senarai.reduce((n, g) => n + f(g), 0);
  return { tajuk: negeri || 'Seluruh negara', kumpulan: senarai, semua: jumlah(g => g.isi.length), dah: jumlah(g => g.dah), belum: jumlah(g => g.belum) };
}

// One line per delivery. Numbered only when a seat has more than one.
function teksSerahan(serahan, tarikh) {
  return serahan.map((s, i) => (serahan.length > 1 ? `${i + 1}. ` : '') + (!s.oleh && !s.tarikh ? 'Tiada rekod'
    : `${s.oleh || 'Tiada nama'}, ${s.tarikh ? tarikh(s.tarikh) : 'tiada tarikh'}`)).join('\n');
}

function jadualCetak(kelas, kepala, baris) {
  const t = el('table', kelas), h = el('thead'), b = el('tbody'), r = el('tr');
  r.append(...kepala.map(x => { const e = el('th', '', x); e.scope = 'col'; return e; })); h.append(r);
  b.append(...baris.map(x => { const e = el('tr'); e.append(...x.map(y => el('td', '', String(y)))); return e; }));
  t.append(h, b);
  return t;
}

function lukisCetak(kerusi, hariIni) {
  const pilih = $('pilihCetak'), dulu = pilih.value;
  const negeri = [...new Set(kerusi.map(k => k.negeri))];
  if (pilih.options.length !== negeri.length + 1) {
    pilih.replaceChildren(new Option('Seluruh negara', ''), ...negeri.map(n => new Option(n, n)));
    pilih.value = dulu;
    if (pilih.selectedIndex < 0) pilih.value = '';
  }
  const s = susunCetak(kerusi, pilih.value), isi = [];
  isi.push(el('h1', '', 'Rekod Serahan Dokumen RCI kepada Ahli Parlimen (AP)'), el('h2', '', s.tajuk),
    el('p', '', `Status pada ${tarikhBiasa(hariIni)}. ${s.dah} daripada ${s.semua} telah dihantar, ${s.belum} belum dihantar.`));
  if (s.kumpulan.length > 1) {
    const t = jadualCetak('ringkas', ['Negeri', 'Kawasan', 'Telah dihantar', 'Belum dihantar'],
      [...s.kumpulan.map(g => [g.nama, g.isi.length, g.dah, g.belum]), ['Jumlah', s.semua, s.dah, s.belum]]);
    t.lastChild.lastChild.className = 'jumlahCetak';
    isi.push(t);
  }
  for (const g of s.kumpulan) {
    if (s.kumpulan.length > 1) isi.push(el('h3', '', `${g.nama}: ${g.dah} / ${g.isi.length} telah dihantar`));
    isi.push(jadualCetak('penuh', ['Kod', 'Kawasan', 'Ahli Parlimen', 'Status', 'Penghantar dan tarikh'], g.isi.map(k => [
      k.kod, k.kawasan, k.mp, k.dihantar ? '✓ Dihantar' : 'Belum',
      teksSerahan(k.serahan, tarikhBiasa),
    ])));
  }
  $('cetakan').replaceChildren(...isi);
  $('cetakStatus').hidden = false;
}
