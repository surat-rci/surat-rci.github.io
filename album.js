'use strict';
// Cetak semua gambar serahan: 6 gambar setiap muka surat, ikut tarikh. Hanya selepas PIN.
const SISI_ALBUM = 800, SERENTAK = 4;
let alamatAlbum = [], giliranAlbum = 0;

function susunAlbum(kerusi, aktiviti, pilih, tarikh) {
  const gambar = pilih === 'aktiviti'
    ? aktiviti.flatMap(a => a.gambar.map(id => ({ id, tarikh: a.tarikh, teks: `${tarikh(a.tarikh)} - ${a.tajuk}` })))
    : kerusi.filter(k => !pilih || k.negeri === pilih).flatMap(k => k.serahan.flatMap(s => (s.gambar || []).map(id => ({
      // "untuk": ada serahan kepada AP sendiri dan ada kepada pejabat. Senarai tidak menyimpan yang mana satu.
      id, tarikh: s.tarikh, teks: `${s.tarikh ? tarikh(s.tarikh) : 'Tiada tarikh'} - ${s.oleh ? `${s.oleh} serah` : 'Serahan'} dokumen untuk ${k.mp}, AP ${k.kawasan} ${k.kod}`,
    }))));
  gambar.sort((a, b) => (a.tarikh || '9').localeCompare(b.tarikh || '9'));
  return { gambar, tajuk: pilih === 'aktiviti' ? 'Aktiviti-aktiviti lain' : `Kronologi usaha serahan dokumen mohon RCI kepada Ahli Parlimen (AP) di ${pilih || 'seluruh negara'}` };
}

function halamanAlbum(gambar) { return Array.from({ length: Math.ceil(gambar.length / 6) }, (_, i) => gambar.slice(i * 6, i * 6 + 6)); }

// Kecilkan untuk kertas, supaya telefon tidak kehabisan ingatan apabila semua gambar dibuka serentak.
async function gambarAlbum(id) {
  const data = await ambilGambar(id);
  if (!data) return null;
  try {
    const img = new Image(); img.src = `data:image/jpeg;base64,${data}`; await img.decode();
    const skala = Math.min(1, SISI_ALBUM / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * skala); c.height = Math.round(img.naturalHeight * skala);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const fail = await new Promise(r => c.toBlob(r, 'image/jpeg', .8));
    return fail && URL.createObjectURL(fail);
  } catch { return null; }
}

function kosongkanAlbum() {
  giliranAlbum++; // hentikan muatan yang masih berjalan
  alamatAlbum.forEach(a => URL.revokeObjectURL(a)); alamatAlbum = [];
  $('cetakanAlbum').replaceChildren(); $('cetakAlbum').hidden = true; $('sediaAlbum').hidden = false; $('sediaAlbum').disabled = false;
  $('sediaAlbum').textContent = 'Sediakan gambar'; $('ralatAlbum').textContent = '';
  const n = susunAlbum(kerusi, aktiviti, $('pilihAlbum').value, tarikhBiasa).gambar.length;
  $('kiraAlbum').textContent = n ? `${n} gambar, ${Math.ceil(n / 6)} muka surat.` : 'Tiada gambar untuk pilihan ini.';
  $('sediaAlbum').disabled = !n;
}

async function sediakanAlbum() {
  kosongkanAlbum();
  const giliran = giliranAlbum, { tajuk, gambar } = susunAlbum(kerusi, aktiviti, $('pilihAlbum').value, tarikhBiasa), alamat = Array(gambar.length).fill(null);
  let mula = 0, siap = 0;
  const kira = () => { $('sediaAlbum').textContent = `Membuka gambar: ${siap} daripada ${gambar.length}`; };
  $('sediaAlbum').disabled = true; kira();
  await Promise.all(Array.from({ length: SERENTAK }, async () => {
    while (mula < gambar.length && giliran === giliranAlbum) {
      const i = mula++; alamat[i] = await gambarAlbum(gambar[i].id);
      if (giliran !== giliranAlbum) { if (alamat[i]) URL.revokeObjectURL(alamat[i]); return; }
      if (alamat[i]) { alamatAlbum.push(alamat[i]); siap++; kira(); }
    }
  }));
  if (giliran !== giliranAlbum) return;
  if (siap < gambar.length) { // jangan cetak set yang tidak lengkap
    kosongkanAlbum();
    $('ralatAlbum').textContent = `${gambar.length - siap} gambar tidak dapat dibuka. Periksa internet, kemudian tekan "Sediakan gambar" sekali lagi.`;
    return;
  }
  let nombor = 0;
  const imej = [];
  $('cetakanAlbum').replaceChildren(...halamanAlbum(gambar).map((isi, h) => {
    const muka = el('section', 'mukaAlbum'), grid = el('div', 'gridAlbum');
    if (!h) muka.append(el('h1', '', tajuk));
    grid.append(...isi.map(g => {
      const f = el('figure'), img = el('img'); img.alt = ''; img.src = alamat[nombor++]; imej.push(img);
      f.append(img, el('figcaption', '', `${nombor}. ${g.teks}`));
      return f;
    }));
    muka.append(grid);
    return muka;
  }));
  await Promise.all(imej.map(i => i.decode().catch(() => {})));
  if (giliran !== giliranAlbum) return;
  $('sediaAlbum').hidden = true; $('cetakAlbum').hidden = false; $('cetakAlbum').focus();
  $('kiraAlbum').textContent = `${gambar.length} gambar sudah sedia. Tekan "Cetak gambar" untuk mencetak atau simpan sebagai PDF.`;
}

// Dipanggil setiap kali senarai berubah. Set yang sudah disediakan dibuang hanya jika gambarnya berubah.
let tandaAlbum = '';
function lukisAlbum() {
  const pilih = $('pilihAlbum'), dulu = pilih.value, negeri = [...new Set(kerusi.map(k => k.negeri))];
  if (pilih.options.length !== negeri.length + 2) {
    pilih.replaceChildren(new Option('Seluruh negara', ''), ...negeri.map(n => new Option(n, n)), new Option('Aktiviti-aktiviti lain', 'aktiviti'));
    pilih.value = dulu;
    if (pilih.selectedIndex < 0) pilih.value = '';
  }
  $('album').hidden = !simpanan.get();
  const tanda = JSON.stringify(susunAlbum(kerusi, aktiviti, pilih.value, tarikhBiasa));
  if (tanda !== tandaAlbum) { tandaAlbum = tanda; kosongkanAlbum(); }
}

// Dipanggil oleh app.js.
function sediaAlbum() {
  $('pilihAlbum').addEventListener('change', lukisAlbum);
  $('sediaAlbum').addEventListener('click', sediakanAlbum);
  $('cetakAlbum').addEventListener('click', () => { document.body.dataset.cetak = 'album'; window.print(); });
}
