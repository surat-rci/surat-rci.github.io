'use strict';
// Gambar serahan. Semua orang boleh lihat. Tambah dan buang hanya selepas PIN.
const HAD_GAMBAR = 3, SISI_GAMBAR = 1280, SAIZ_GAMBAR = 1000000;
let sasaran = null; // apa yang dibuka dalam dialog gambar: satu serahan atau satu aktiviti
const gambarDibuka = new Map(); // id gambar -> data, supaya gambar yang sama tidak dimuat turun dua kali

function butangGambar(k, i, boleh) {
  const n = k.serahan[i].gambar?.length || 0, teks = n ? `Lihat gambar${n > 1 ? ` (${n})` : ''}` : '+ Tambah gambar';
  const b = el('button', 'butang gambar', teks);
  b.setAttribute('aria-label', `${teks}${k.serahan.length > 1 ? ` serahan ${i + 1}` : ''}: ${k.kawasan}`);
  b.addEventListener('click', () => bukaDialogGambar(sasaranSerahan(k, i), boleh));
  return b;
}

function sasaranSerahan(k, i) {
  const s = k.serahan[i], satu = { kod: k.kod, asal: k.serahan, nombor: i };
  return {
    tajuk: `${k.kod} ${k.kawasan}`, hurai: [s.oleh && `Oleh ${s.oleh}`, s.tarikh && tarikhBiasa(s.tarikh)].filter(Boolean).join(', '),
    gambar: s.gambar || [], had: HAD_GAMBAR,
    tambah: data => ({ tindakan: 'tambahGambar', ...satu, data }),
    buang: id => ({ tindakan: 'buangGambar', ...satu, id }),
    semula: () => sasaranSerahan(kerusi.find(x => x.kod === k.kod), i),
  };
}

function bukaDialogGambar(s, boleh) {
  bukaGambar(s, boleh); $('dialogGambar').showModal();
  $('tajukGambar').focus(); $('dialogGambar').scrollTop = 0; // jika tidak, pelayar menyerlahkan butang pertama, iaitu "Buang gambar"
}

function bukaGambar(s, boleh) {
  sasaran = s;
  const g = s.gambar;
  $('tajukGambar').textContent = s.tajuk;
  $('huraiGambar').textContent = s.hurai;
  $('ralatGambar').textContent = $('siapGambar').textContent = '';
  $('paparGambar').replaceChildren(...g.map((id, n) => satuGambar(id, n, g.length, boleh)));
  $('urusGambar').hidden = !boleh;
  $('kiraGambar').textContent = !g.length ? 'Belum ada gambar.' : g.length < s.had ? '' : `Sudah ada ${s.had} gambar. Buang satu untuk menambah gambar lain.`;
  $('tambahGambar').hidden = g.length >= s.had;
}

async function muatGambar(tempat, id, sebut) {
  tempat.replaceChildren(el('p', '', 'Sedang membuka gambar…'));
  const data = await ambilGambar(id);
  if (data) {
    const img = el('img'); img.alt = `Gambar: ${sebut}`; img.src = `data:image/jpeg;base64,${data}`;
    return tempat.replaceChildren(img);
  }
  const lagi = el('button', 'butang', 'Cuba lagi'); lagi.type = 'button'; lagi.addEventListener('click', () => muatGambar(tempat, id, sebut));
  tempat.replaceChildren(el('p', 'ralat', 'Gambar tidak dapat dibuka. Periksa internet.'), lagi);
}

function satuGambar(id, n, jumlah, boleh) {
  const f = el('div', 'satuGambar'), tempat = el('div', 'tempatGambar'), sebut = jumlah > 1 ? `gambar ${n + 1}` : 'gambar ini';
  f.append(tempat); muatGambar(tempat, id, `${sasaran.tajuk}, ${n + 1} daripada ${jumlah}`);
  if (!boleh) return f;
  const buang = el('button', 'butang bahaya', `Buang ${sebut}`), tanya = el('div', 'tanyaGambar');
  const ya = el('button', 'butang bahaya', `Ya, buang ${sebut}`), tidak = el('button', 'butang', 'Tidak, kekalkan');
  buang.type = ya.type = tidak.type = 'button'; tanya.hidden = true;
  tanya.append(el('p', 'labelNama', `Buang ${sebut}? Orang lain tidak akan dapat melihatnya lagi.`), ya, tidak);
  const tunjukTanya = t => { tanya.hidden = !t; buang.hidden = t; (t ? tidak : buang).focus(); };
  buang.addEventListener('click', () => { $('ralatGambar').textContent = $('siapGambar').textContent = ''; tunjukTanya(true); }); tidak.addEventListener('click', () => tunjukTanya(false));
  ya.addEventListener('click', async () => {
    if (await kirim(sasaran.buang(id), ya, $('ralatGambar'))) selesaiGambar('Gambar telah dibuang.');
  });
  f.append(buang, tanya);
  return f;
}

function selesaiGambar(teks) {
  bukaGambar(sasaran.semula(), true);
  $('siapGambar').textContent = teks;
  $('dialogGambar').querySelector('[data-tutup]').focus({ preventScroll: true });
}

async function ambilGambar(id) {
  if (!gambarDibuka.has(id)) {
    const j = await panggil(null, `?gambar=${encodeURIComponent(id)}`, 45000);
    if (!j.ok || typeof j.data !== 'string') return null;
    gambarDibuka.set(id, j.data);
  }
  return gambarDibuka.get(id);
}

// Kecilkan di telefon sebelum dihantar. Lukisan semula juga membuang lokasi yang disimpan oleh kamera.
async function kecilkan(fail) {
  const alamat = URL.createObjectURL(fail);
  try {
    const img = new Image(); img.src = alamat; await img.decode();
    const skala = Math.min(1, SISI_GAMBAR / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * skala)); c.height = Math.max(1, Math.round(img.naturalHeight * skala));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    for (const mutu of [.72, .55, .35]) {
      const data = c.toDataURL('image/jpeg', mutu).split(',')[1];
      if (data?.startsWith('/9j/') && data.length <= SAIZ_GAMBAR) return data;
    }
    return null;
  } catch { return null; }
  finally { URL.revokeObjectURL(alamat); }
}

// Dipanggil oleh app.js.
function sediaGambar() {
  $('tambahGambar').addEventListener('click', () => $('failGambar').click());
  $('failGambar').addEventListener('change', async () => {
    const fail = $('failGambar').files[0];
    $('failGambar').value = ''; // supaya gambar yang sama boleh dipilih sekali lagi
    if (!fail) return;
    $('ralatGambar').textContent = $('siapGambar').textContent = '';
    $('tambahGambar').disabled = true;
    const data = await kecilkan(fail);
    $('tambahGambar').disabled = false;
    if (!data) { $('ralatGambar').textContent = 'Fail ini tidak dapat dibuka sebagai gambar. Pilih gambar lain.'; return; }
    if (!await kirim(sasaran.tambah(data), $('tambahGambar'), $('ralatGambar'), 90000)) return;
    const baharu = sasaran.semula().gambar.at(-1);
    if (baharu) gambarDibuka.set(baharu, data);
    selesaiGambar('Gambar telah ditambah.');
  });
}
