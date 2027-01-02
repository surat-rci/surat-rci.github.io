'use strict';
// Aktiviti lain: taklimat RCI, serahan di Parlimen dan sebagainya. Semua orang boleh lihat. Ubah hanya selepas PIN.
const HAD_GAMBAR_AKTIVITI = 6;
let aktivitiPilihan = null, idBaharu = '';

// Gambar dimuat turun hanya apabila hampir kelihatan di skrin.
const pemerhati = new IntersectionObserver(semua => semua.forEach(e => {
  if (e.isIntersecting) { pemerhati.unobserve(e.target); e.target.muatkan(); }
}), { rootMargin: '300px' });

let tandaAktiviti = '';
function lukisAktiviti() {
  const boleh = !!simpanan.get() && segar, tanda = JSON.stringify([aktiviti, boleh]);
  $('tambahAktiviti').hidden = !segar; // semua orang nampak, PIN diminta apabila ditekan
  $('tiadaAktiviti').hidden = aktiviti.length > 0;
  if (tanda === tandaAktiviti) return; // supaya gambar tidak berkelip setiap kali senarai disemak
  tandaAktiviti = tanda;
  $('senaraiAktiviti').replaceChildren(...aktiviti.map(a => {
    const li = el('li', 'aktiviti'), n = a.gambar.length; li.id = `a-${a.id}`;
    if (n) {
      const tempat = el('div', 'tempatGambar');
      tempat.muatkan = () => muatGambar(tempat, a.gambar[0], a.tajuk);
      pemerhati.observe(tempat); li.append(tempat);
    }
    li.append(el('h3', '', a.tajuk), el('p', '', tarikhBiasa(a.tarikh)));
    const butang = (teks, buat) => { const b = el('button', 'butang', teks); b.setAttribute('aria-label', `${teks}: ${a.tajuk}`); b.addEventListener('click', buat); li.append(b); };
    if (n > 1 || (boleh && n)) butang(n > 1 ? `Lihat semua gambar (${n})` : 'Urus gambar', () => bukaGambarAktiviti(a, boleh));
    if (boleh && !n) butang('+ Tambah gambar', () => bukaGambarAktiviti(a, boleh));
    if (boleh) butang('Ubah tajuk atau tarikh', () => bukaAktiviti(a));
    return li;
  }));
}

const bukaGambarAktiviti = (a, boleh) => bukaDialogGambar(sasaranAktiviti(a), boleh);

function sasaranAktiviti(a) {
  return {
    tajuk: a.tajuk, hurai: tarikhBiasa(a.tarikh), gambar: a.gambar, had: HAD_GAMBAR_AKTIVITI,
    tambah: data => ({ tindakan: 'tambahGambarAktiviti', id: a.id, asal: a, data }),
    buang: gambar => ({ tindakan: 'buangGambarAktiviti', id: a.id, asal: a, gambar }),
    semula: () => sasaranAktiviti(aktiviti.find(x => x.id === a.id)),
  };
}

function bukaAktiviti(a) {
  aktivitiPilihan = a;
  // ID dibuat sekali bagi setiap borang, supaya tekan semula selepas internet terputus tidak menambah dua kali.
  idBaharu = Array.from(crypto.getRandomValues(new Uint8Array(10)), x => x.toString(16).padStart(2, '0')).join('');
  $('borangAktiviti').hidden = false; $('sahkanAktiviti').hidden = true;
  $('tajukBorangAktiviti').textContent = a ? 'Ubah aktiviti' : 'Tambah aktiviti';
  $('namaAktiviti').value = a ? a.tajuk : '';
  $('tarikhAktiviti').max = hariIni; $('tarikhAktiviti').value = a ? a.tarikh : hariIni;
  $('simpanAktiviti').textContent = a ? 'Simpan' : 'Simpan dan pilih gambar';
  $('buangAktiviti').hidden = !a;
  $('ralatAktiviti').textContent = $('ralatBuangAktiviti').textContent = '';
  $('dialogAktiviti').showModal(); $('dialogAktiviti').scrollTop = 0;
}

// Dipanggil oleh app.js.
function sediaAktiviti() {
  $('tambahAktiviti').addEventListener('click', () => simpanan.get() ? bukaAktiviti(null) : bukaPin('', () => bukaAktiviti(null)));
  $('borangAktiviti').addEventListener('submit', async e => {
    e.preventDefault();
    const lama = aktivitiPilihan, id = lama ? lama.id : idBaharu, tajuk = $('namaAktiviti').value.trim(), tarikh = $('tarikhAktiviti').value;
    if (!tajuk || !tarikh) { $('ralatAktiviti').textContent = tajuk ? 'Pilih tarikh aktiviti.' : 'Isi tajuk aktiviti.'; return; }
    const j = await kirim({ tindakan: 'simpanAktiviti', id, asal: lama, tajuk, tarikh }, $('simpanAktiviti'), $('ralatAktiviti'));
    if (!j) return;
    $('dialogAktiviti').close();
    if (lama) return maklum('Aktiviti telah disimpan.');
    bukaGambarAktiviti(aktiviti.find(a => a.id === id), true);
    $('siapGambar').textContent = 'Aktiviti telah disimpan. Sekarang tambah gambar.';
  });
  $('buangAktiviti').addEventListener('click', () => {
    $('borangAktiviti').hidden = true; $('sahkanAktiviti').hidden = false;
    $('tajukSahkanAktiviti').textContent = `Buang "${aktivitiPilihan.tajuk}"?`;
    const n = aktivitiPilihan.gambar.length;
    $('huraiSahkanAktiviti').textContent = n ? `Aktiviti ini dan ${n} gambarnya akan dibuang.` : 'Aktiviti ini akan dibuang.';
    $('tajukSahkanAktiviti').focus();
  });
  $('takBuangAktiviti').addEventListener('click', () => { $('sahkanAktiviti').hidden = true; $('borangAktiviti').hidden = false; });
  $('yaBuangAktiviti').addEventListener('click', async () => {
    const j = await kirim({ tindakan: 'buangAktiviti', id: aktivitiPilihan.id, asal: aktivitiPilihan }, $('yaBuangAktiviti'), $('ralatBuangAktiviti'));
    if (j) { $('dialogAktiviti').close(); maklum('Aktiviti telah dibuang.'); }
  });
}
