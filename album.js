'use strict';
// Gambar dalam satu PDF: 6 gambar setiap muka surat, ikut tarikh. Semua orang boleh guna.
const SERENTAK = 4;

function susunAlbum(kerusi, aktiviti, pilih, tarikh) {
  const gambar = pilih === 'aktiviti'
    ? [...aktiviti].reverse().flatMap(a => // senarai: yang dimasukkan kemudian dahulu. PDF: pagi sebelum petang.
      a.gambar.map(id => ({ id, tarikh: a.tarikh, teks: `${tarikh(a.tarikh)} - ${a.tajuk}` })))
    : kerusi.filter(k => !pilih || k.negeri === pilih).flatMap(k => k.serahan.flatMap(s => (s.gambar || []).map(id => ({
      // "untuk": ada serahan kepada AP sendiri dan ada kepada pejabat. Senarai tidak menyimpan yang mana satu.
      id, tarikh: s.tarikh, teks: `${s.tarikh ? tarikh(s.tarikh) : 'Tiada tarikh'} - ${s.oleh ? `${s.oleh} serah` : 'Serahan'} dokumen untuk ${k.mp}, AP ${k.kawasan} ${k.kod}`,
    }))));
  gambar.sort((a, b) => (a.tarikh || '9').localeCompare(b.tarikh || '9'));
  return { gambar, tajuk: pilih === 'aktiviti' ? 'Kronologi taklimat dan aktiviti mohon RCI kiraan pencen SSPA 2024' : `Kronologi usaha serahan dokumen mohon RCI kepada Ahli Parlimen (AP) di ${pilih || 'seluruh negara'}` };
}

function halamanAlbum(gambar) { return Array.from({ length: Math.ceil(gambar.length / 6) }, (_, i) => gambar.slice(i * 6, i * 6 + 6)); }

// Tulis fail PDF sendiri: satu gambar JPEG bagi setiap muka surat A4. Kami tidak guna fungsi cetak pelayar, kerana iPhone menyekatnya selepas kali pertama.
function pdfAlbum(muka, tajuk) {
  const bahagian = [], mula = [], bait = t => Uint8Array.from(t, x => x.charCodeAt(0)); let panjang = 0;
  const tulis = b => { bahagian.push(b); panjang += b.length; };
  const objek = (isi, strim) => {
    mula.push(panjang); tulis(bait(`${mula.length} 0 obj\n${isi}`));
    if (strim) { tulis(bait('\nstream\n')); tulis(strim); tulis(bait('\nendstream')); }
    tulis(bait('\nendobj\n'));
  };
  tulis(bait('%PDF-1.4\n'));
  objek('<< /Type /Catalog /Pages 2 0 R >>');
  objek(`<< /Type /Pages /Count ${muka.length} /Kids [${muka.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
  objek(`<< /Title (${tajuk.replace(/[^ -~]/g, '?').replace(/[\\()]/g, '\\$&')}) >>`);
  muka.forEach((m, i) => {
    const n = 4 + i * 3, lukis = bait('q 595.28 0 0 841.89 0 0 cm /G Do Q');
    objek(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents ${n + 1} 0 R /Resources << /XObject << /G ${n + 2} 0 R >> >> >>`);
    objek(`<< /Length ${lukis.length} >>`, lukis);
    objek(`<< /Type /XObject /Subtype /Image /Width ${m.w} /Height ${m.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${m.data.length} >>`, m.data);
  });
  const indeks = panjang;
  tulis(bait(`xref\n0 ${mula.length + 1}\n0000000000 65535 f \n${mula.map(x => `${String(x).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${mula.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${indeks}\n%%EOF\n`));
  return bahagian;
}

function pecahBaris(x, teks, lebar) {
  const baris = ['']; // satu perkataan yang terlalu panjang dibiarkan pada barisnya sendiri
  for (const kata of teks.split(/\s+/)) {
    const cuba = baris.at(-1) ? `${baris.at(-1)} ${kata}` : kata;
    if (baris.at(-1) && x.measureText(cuba).width > lebar) baris.push(kata); else baris[baris.length - 1] = cuba;
  }
  return baris;
}

// Lukis satu muka surat A4 pada 200 titik seinci: tajuk di muka pertama, 6 kotak, nombor muka surat.
async function lukisMuka(x, isi, tajuk, nombor, muka, jumlah) {
  const mm = 200 / 25.4, pt = 200 / 72, W = x.canvas.width, H = x.canvas.height, huruf = '"Noto Sans", Verdana, sans-serif';
  const kiri = 12 * mm, lebar = W - 2 * kiri, jarak = 3 * mm; let atas = 14 * mm;
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000'; x.strokeStyle = '#555'; x.lineWidth = .75 * pt; x.textBaseline = 'alphabetic';
  if (tajuk) {
    x.font = `700 ${13 * pt}px ${huruf}`; x.textAlign = 'center';
    for (const b of pecahBaris(x, tajuk.toUpperCase(), lebar - 16 * mm)) {
      atas += 16 * pt; x.fillText(b, W / 2, atas); const l = x.measureText(b).width; x.fillRect((W - l) / 2, atas + 2 * pt, l, pt);
    }
    atas += 5 * mm;
  }
  x.textAlign = 'right'; x.font = `${9 * pt}px ${huruf}`; x.fillText(`Muka surat ${muka} / ${jumlah}`, W - kiri, H - 8 * mm);
  x.textAlign = 'left'; x.font = `${9.5 * pt}px ${huruf}`;
  const kw = (lebar - jarak) / 2, kh = (H - 16 * mm - atas - 2 * jarak) / 3, tinggi = 12.4 * pt;
  for (const [i, { teks, data }] of isi.entries()) {
    const X = kiri + (i % 2) * (kw + jarak), Y = atas + Math.floor(i / 2) * (kh + jarak);
    const baris = pecahBaris(x, `${nombor + i}. ${teks}`, kw - 4 * mm), had = kh - baris.length * tinggi - 3 * mm;
    const img = new Image(); img.src = `data:image/jpeg;base64,${data}`; await img.decode();
    const skala = Math.min((kw - mm) / img.naturalWidth, (had - mm) / img.naturalHeight), w = img.naturalWidth * skala, h = img.naturalHeight * skala;
    x.drawImage(img, X + (kw - w) / 2, Y + (had - h) / 2, w, h);
    x.strokeRect(X, Y, kw, kh); x.beginPath(); x.moveTo(X, Y + had); x.lineTo(X + kw, Y + had); x.stroke();
    baris.forEach((b, n) => x.fillText(b, X + 2 * mm, Y + had + 1.5 * mm + (n + .8) * tinggi));
  }
}

// Satu kanvas untuk semua muka surat, supaya telefon tidak kehabisan ingatan.
async function failAlbum(tajuk, gambar, pilihan, masih) {
  const c = document.createElement('canvas'), muka = [], halaman = halamanAlbum(gambar); c.width = 1654; c.height = 2339;
  await Promise.all(['400', '700'].map(b => document.fonts.load(`${b} 26px "Noto Sans"`).catch(() => {})));
  for (const [i, isi] of halaman.entries()) {
    if (!masih()) return null;
    await lukisMuka(c.getContext('2d'), isi, i ? '' : tajuk, i * 6 + 1, i + 1, halaman.length);
    const fail = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    muka.push({ data: new Uint8Array(await fail.arrayBuffer()), w: c.width, h: c.height });
  }
  c.width = c.height = 0;
  return new File(pdfAlbum(muka, tajuk), `Gambar RCI - ${pilihan} - ${hariIni}.pdf`, { type: 'application/pdf' });
}

const bolehKongsi = fail => { try { return !!navigator.canShare?.({ files: [fail] }); } catch { return false; } };

// Satu panel PDF. Ada dua: dalam Dokumen (boleh pilih) dan dalam Aktiviti (aktiviti sahaja). 'akhir' ialah hujung id butangnya.
function panelAlbum(akhir, pilihan, nama) {
  const $p = id => $(`${id}Album${akhir}`), panel = { fail: null, lukis, sedia };
  let alamat = '', giliran = 0, tanda = '';
  const susun = () => susunAlbum(kerusi, aktiviti, pilihan(), tarikhBiasa);

  function kosongkan() {
    giliran++; // hentikan kerja yang masih berjalan
    if (alamat) URL.revokeObjectURL(alamat);
    alamat = ''; panel.fail = null; $p('buka').removeAttribute('href');
    $p('buka').hidden = $p('kongsi').hidden = true; $p('sedia').hidden = false;
    $p('sedia').textContent = 'Sediakan gambar'; $p('ralat').textContent = '';
    const n = susun().gambar.length, tiada = pilihan() === 'aktiviti' ? aktiviti.filter(a => !a.gambar.length).length : 0;
    $p('kira').textContent = (n ? `${n} gambar, ${Math.ceil(n / 6)} muka surat.` : 'Tiada gambar untuk pilihan ini.')
      + (tiada ? ` ${tiada} aktiviti belum ada gambar dan tidak masuk dalam PDF.` : '');
    $p('sedia').disabled = !n;
  }

  async function sediakan() {
    kosongkan();
    const ini = giliran, { tajuk, gambar } = susun(), masih = () => ini === giliran;
    let mula = 0, siap = 0;
    const kira = () => { $p('sedia').textContent = `Membuka gambar: ${siap} daripada ${gambar.length}`; };
    $p('sedia').disabled = true; kira();
    await Promise.all(Array.from({ length: SERENTAK }, async () => {
      while (mula < gambar.length && masih()) {
        const g = gambar[mula++]; g.data = await ambilGambar(g.id);
        if (g.data && masih()) { siap++; kira(); }
      }
    }));
    if (!masih()) return;
    if (siap < gambar.length) { // jangan beri set yang tidak lengkap
      kosongkan();
      $p('ralat').textContent = `${gambar.length - siap} gambar tidak dapat dibuka. Periksa internet, kemudian tekan "Sediakan gambar" sekali lagi.`;
      return;
    }
    $p('sedia').textContent = 'Menyusun muka surat…';
    const fail = await failAlbum(tajuk, gambar, nama(), masih).catch(() => null);
    if (!masih()) return;
    if (!fail) { kosongkan(); $p('ralat').textContent = `PDF tidak dapat dibuat. Cuba sekali lagi${akhir ? '' : ', atau pilih satu negeri'}.`; return; }
    panel.fail = fail; alamat = URL.createObjectURL(fail);
    $p('buka').href = alamat; $p('sedia').hidden = true; $p('buka').hidden = false; $p('kongsi').hidden = !bolehKongsi(fail); $p('buka').focus();
    $p('kira').textContent = `${gambar.length} gambar sudah sedia dalam satu fail PDF.`;
  }

  async function kongsikan() {
    $p('ralat').textContent = '';
    try { await navigator.share({ files: [panel.fail] }); }
    catch (e) { if (e.name !== 'AbortError') $p('ralat').textContent = 'PDF tidak dapat dikongsi. Tekan "Buka gambar (PDF)".'; }
  }

  // Dipanggil setiap kali senarai berubah. Set yang sudah disediakan dibuang hanya jika gambarnya berubah.
  function lukis() {
    const baharu = JSON.stringify([susun(), pilihan() === 'aktiviti' && aktiviti.length]);
    if (baharu !== tanda) { tanda = baharu; kosongkan(); }
  }

  function sedia() { $p('sedia').addEventListener('click', sediakan); $p('kongsi').addEventListener('click', kongsikan); }
  return panel;
}

const albumUtama = panelAlbum('', () => $('pilihAlbum').value, () => $('pilihAlbum').selectedOptions[0].text);
const albumAktiviti = panelAlbum('Aktiviti', () => 'aktiviti', () => 'Aktiviti-aktiviti lain');

function lukisAlbum() {
  const pilih = $('pilihAlbum'), dulu = pilih.value, negeri = [...new Set(kerusi.map(k => k.negeri))];
  if (pilih.options.length !== negeri.length + 2) {
    pilih.replaceChildren(new Option('Seluruh negara', ''), ...negeri.map(n => new Option(n, n)), new Option('Aktiviti-aktiviti lain', 'aktiviti'));
    pilih.value = dulu;
    if (pilih.selectedIndex < 0) pilih.value = '';
  }
  $('notaAlbum').hidden = !simpanan.get(); // cara menambah gambar: untuk admin sahaja
  albumUtama.lukis(); albumAktiviti.lukis();
}

// Dipanggil oleh app.js.
function sediaAlbum() {
  $('pilihAlbum').addEventListener('change', albumUtama.lukis);
  albumUtama.sedia(); albumAktiviti.sedia();
}
