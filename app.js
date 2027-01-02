'use strict';
const $ = id => document.getElementById(id);
const KUNCI_PIN = 'surat-rci-pin', KUNCI_SENARAI = 'surat-rci-senarai';
const ALAMAT = 'https://surat-rci.github.io';
const NAMA_BIASA = 'Rafique'; // nama yang diisi dahulu dalam borang
const BULAN = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];
const RALAT = {
  pin: 'PIN tidak betul. Cuba lagi.',
  pin_banyak: 'Terlalu banyak PIN yang salah. Tunggu 10 minit, kemudian cuba lagi.',
  data: 'Belum disimpan. Semak nama dan tarikh. Tarikh tidak boleh selepas hari ini.',
  berubah: 'Rekod ini telah berubah. Semak rekod terkini dahulu.',
  sibuk: 'Belum disimpan. Tekan butang sekali lagi.',
  ralat: 'Belum disimpan. Tekan butang sekali lagi.',
  rangkaian: 'Tidak dapat disahkan. Periksa internet, kemudian tekan butang sekali lagi.',
};
let kerusi = [], aktiviti = [], hariIni = '', pilihan = null, nombor = 0, muatan = 0; // nombor: serahan yang sedang diubah
let masaSenarai = 0, segar = false; // segar: senarai terkini, bukan yang disimpan di telefon
const terbuka = new Set();
const simpanan = {
  get() { try { return localStorage.getItem(KUNCI_PIN) || this.sementara; } catch { return this.sementara; } },
  set(p) { this.sementara = p; try { localStorage.setItem(KUNCI_PIN, p); } catch {} },
  buang() { this.sementara = ''; try { localStorage.removeItem(KUNCI_PIN); } catch {} },
  sementara: '',
};

function el(tag, kelas, teks) {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks !== undefined) e.textContent = teks;
  return e;
}

async function panggil(badan, soalan = '', had = 30000) {
  const henti = new AbortController(), masa = setTimeout(() => henti.abort(), had);
  try {
    // text/plain: Apps Script tidak menyokong permintaan preflight CORS.
    const r = await fetch(window.ALAMAT_API + soalan, badan
      ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(badan), signal: henti.signal }
      : { cache: 'no-store', signal: henti.signal });
    const j = await r.json();
    return j && typeof j.ok === 'boolean' ? j : { ok: false, ralat: 'rangkaian' };
  } catch { return { ok: false, ralat: 'rangkaian' }; }
  finally { clearTimeout(masa); }
}

async function muat(senyap) {
  const giliran = ++muatan;
  if (!senyap) {
    $('keadaan').textContent = kerusi.length ? '' : 'Sedang membuka senarai…'; $('cubaLagi').hidden = true;
    if (kerusi.length) $('terkini').textContent = 'Menyemak senarai terkini…';
  }
  const j = await panggil();
  if (giliran !== muatan) return; // ada muatan atau simpanan yang lebih baharu
  if (!j.ok) {
    if (senyap) return;
    $('keadaan').textContent = `${kerusi.length ? 'Senarai terkini tidak dapat dibuka. Ini senarai yang disimpan di telefon ini.' : 'Senarai tidak dapat dibuka.'} Periksa internet, kemudian tekan "Cuba lagi".`;
    if (kerusi.length) tunjukMasa();
    $('cubaLagi').hidden = false;
    return;
  }
  kerusi = j.kerusi.map(lengkap); aktiviti = j.aktiviti || []; hariIni = j.hariIni; segar = true;
  simpanSenarai(); $('keadaan').textContent = ''; $('cubaLagi').hidden = true; tunjuk();
}

function tunjuk() {
  $('isi').hidden = $('urus').hidden = false;
  tunjukMasa(); lukis(); tunjukTab();
}

// Tiga tab. Alamat #aktiviti dan #dokumen membuka tab itu terus, dan butang Kembali pada telefon berfungsi.
function tunjukTab() {
  const tab = ['aktiviti', 'dokumen'].find(t => location.hash === `#${t}`) || 'senarai-ap';
  document.querySelectorAll('[data-tab]').forEach(b => { b.hidden = b.dataset.tab !== tab; });
  document.querySelectorAll('.tab a').forEach(a => a.hash === `#${tab}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('kemajuan').hidden = tab !== 'senarai-ap' || !kerusi.length;
  if (tab === 'dokumen') sediakanDokumen();
}

function tunjukMasa() {
  const m = new Date(masaSenarai), j = m.getHours(), hari = new Date(m - m.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  $('terkini').textContent = `Terkini: ${tarikhBiasa(hari)}, ${j % 12 || 12}.${String(m.getMinutes()).padStart(2, '0')} ${j < 12 ? 'pagi' : j < 14 ? 'tengah hari' : j < 19 ? 'petang' : 'malam'}`;
}

// Senarai terakhir disimpan di telefon supaya halaman terus terbuka. Ia tidak boleh diubah sehingga senarai terkini diterima.
function simpanSenarai() {
  masaSenarai = Date.now();
  try { localStorage.setItem(KUNCI_SENARAI, JSON.stringify({ masa: masaSenarai, hariIni, kerusi, aktiviti })); } catch {}
}

function bukaSimpanan() {
  try {
    const s = JSON.parse(localStorage.getItem(KUNCI_SENARAI));
    if (!s?.masa || !s.kerusi.length || !s.kerusi.every(k => k.kod && Array.isArray(k.serahan))) return;
    ({ kerusi, aktiviti = [], hariIni, masa: masaSenarai } = s); tunjuk();
  } catch { kerusi = []; aktiviti = []; try { localStorage.removeItem(KUNCI_SENARAI); } catch {} }
}

// Skrip lama hanya memberi satu nama dan satu tarikh.
const lengkap = k => k.serahan ? k : { ...k, serahan: k.dihantar ? [{ oleh: k.oleh, tarikh: k.tarikh }] : [] };
const tarikhBiasa = t => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  return m ? `${+m[3]} ${BULAN[m[2] - 1]} ${m[1]}` : t;
};

const tiadaTarikh = k => k.serahan.some(s => !s.tarikh);
const TAPIS = {
  semua: ['Semua', () => true, ''],
  belum: ['Belum', k => !k.dihantar, 'Semua dokumen telah dihantar.'],
  dihantar: ['Dihantar', k => k.dihantar, 'Belum ada dokumen yang dihantar.'],
  tarikh: ['Tiada tarikh', tiadaTarikh, 'Semua serahan sudah ada tarikh.'],
};

// Semua and Dihantar: sent / seats. Belum: not sent / seats. Tarikh: no date / sent.
function kiraan(senarai, tapis) {
  const n = senarai.length, dah = senarai.filter(k => k.dihantar).length;
  if (tapis === 'tarikh') {
    const t = senarai.filter(tiadaTarikh).length;
    return [`${t} / ${dah}`, `${t} daripada ${dah} tiada tarikh`];
  }
  return tapis === 'belum' ? [`${n - dah} / ${n}`, `${n - dah} daripada ${n} belum dihantar`]
    : [`${dah} / ${n}`, `${dah} daripada ${n} telah dihantar`];
}

// Garis kemajuan bagi setiap negeri. Hanya apabila nombor di sebelahnya ialah bilangan yang telah dihantar.
function elBar(senarai) {
  const b = el('span', 'mini'), isi = el('span'); b.setAttribute('aria-hidden', 'true');
  isi.style.width = `${senarai.filter(k => k.dihantar).length / senarai.length * 100}%`; b.append(isi);
  return b;
}

function elKira(senarai, tapis) {
  const [teks, sebut] = kiraan(senarai, tapis), e = el('span', 'kira', teks);
  e.setAttribute('role', 'img'); e.setAttribute('aria-label', sebut);
  return e;
}

function lukis() {
  const dah = kerusi.filter(k => k.dihantar).length, baki = kerusi.length - dah;
  $('bil').textContent = dah;
  $('baki').textContent = baki ? `${baki} lagi belum dihantar` : 'Semua dokumen telah dihantar';
  $('bar').style.width = `${dah / kerusi.length * 100}%`;
  const boleh = !!simpanan.get();
  $('masuk').hidden = boleh; $('sedangUrus').hidden = $('tapisTarikh').hidden = $('kongsi').hidden = !boleh; // hanya selepas PIN
  if (!boleh && $('tapisTarikh').querySelector('input').checked) document.querySelector('[name=tapis][value=semua]').checked = true;
  $('kongsi').href = `https://wa.me/?text=${encodeURIComponent(`*Status serahan dokumen RCI kepada Ahli Parlimen*\n${tarikhBiasa(hariIni)}\n\n✅ ${dah} daripada ${kerusi.length} telah dihantar\n${baki ? `⏳ ${baki} belum dihantar\n` : ''}\nSenarai penuh:\n${ALAMAT}`)}`;

  const kata = biasa($('cari').value);
  $('padamCari').hidden = !$('cari').value;
  const tapis = document.querySelector('[name=tapis]:checked').value;
  const [namaTapis, ikut, kosong] = TAPIS[tapis], { ada: jumpa, hampir } = cariKerusi(kerusi, $('cari').value), ada = jumpa.filter(ikut);
  $('hasil').textContent = !jumpa.length ? 'Tiada dalam senarai. Semak ejaan.'
    : !ada.length ? (kata ? `${jumpa.length} dijumpai, tetapi bukan dalam "${namaTapis}". Tekan "Semua".` : kosong)
    : hampir ? `Tiada ejaan yang sama. ${ada.length} yang hampir sama:`
    : kata ? `${ada.length} dijumpai` : 'Tekan nama negeri untuk melihat senarai.';

  const kumpulan = new Map();
  for (const k of ada) kumpulan.set(k.negeri, [...(kumpulan.get(k.negeri) || []), k]);
  $('senarai').replaceChildren(...[...kumpulan].map(([negeri, isi]) => {
    const d = el('details'), s = el('summary'), u = el('ul'), semua = kerusi.filter(k => k.negeri === negeri);
    s.append(el('span', 'negeri', negeri.replace('Wilayah Persekutuan ', 'W.P. ')), elKira(semua, tapis));
    if (tapis === 'semua' || tapis === 'dihantar') s.append(elBar(semua));
    d.append(s, u);
    const isikan = () => { if (!u.childElementCount) u.append(...isi.map(k => baris(k, boleh && segar))); };
    d.open = kata.length > 0 || terbuka.has(negeri);
    if (d.open) isikan();
    d.addEventListener('toggle', () => {
      if (d.open) isikan();
      if (!kata.length) d.open ? terbuka.add(negeri) : terbuka.delete(negeri);
    });
    return d;
  }));
  if (ada.length && !kata.length) {
    const j = el('p', 'jumlahBawah');
    j.append(el('span', 'negeri', 'Jumlah'), elKira(kerusi, tapis));
    $('senarai').append(j);
  }
  lukisCetak(kerusi, hariIni); lukisAktiviti(); lukisAlbum(); lukisPilih();
}

function baris(k, boleh) {
  const li = el('li', 'kerusi'); li.id = k.kod;
  li.append(el('p', 'kawasan', `${k.kod} ${k.kawasan}`), el('p', '', k.mp));
  li.append(el('p', k.dihantar ? 'status dah' : 'status', k.dihantar ? '✓ Telah dihantar' : 'Belum dihantar'));
  const banyak = k.serahan.length > 1;
  const butang = (kelas, teks, i, sebut = teks) => {
    const b = el('button', kelas, teks);
    b.setAttribute('aria-label', `${sebut}: ${k.kawasan}`);
    b.addEventListener('click', () => bukaSurat(k, i));
    return b;
  };
  // Satu baris bagi setiap serahan: nama, tarikh di bawahnya, butang Ubah di sebelah.
  const ol = el('ol', 'serahan');
  k.serahan.forEach((s, i) => {
    const satu = el('li'), teks = el('div');
    teks.append(el('p', 'oleh', `${banyak ? `${i + 1}. ` : 'Oleh '}${s.oleh || (banyak ? 'Tiada nama' : '(tiada nama)')}`),
      el('p', '', s.tarikh ? tarikhBiasa(s.tarikh) : 'Tiada tarikh'));
    if (s.gambar?.length || boleh) teks.append(butangGambar(k, i, boleh));
    satu.append(teks);
    if (boleh) satu.append(butang('butang', 'Ubah', i, banyak ? `Ubah serahan ${i + 1}` : 'Ubah'));
    ol.append(satu);
  });
  if (k.dihantar) li.append(ol);
  if (boleh && k.serahan.length < 10) li.append(butang(k.dihantar ? 'butang' : 'butang utama', k.dihantar ? '+ Tambah serahan' : 'Tandakan dihantar', k.serahan.length, k.dihantar ? 'Tambah serahan' : 'Tandakan dihantar'));
  return li;
}

function bukaSurat(k, i) {
  pilihan = k; nombor = i;
  const s = k.serahan[i], tambah = !s && i > 0, banyak = k.serahan.length > 1;
  $('borangSurat').hidden = false; $('sahkan').hidden = true;
  $('tajukSurat').textContent = `${k.kod} ${k.kawasan}`;
  $('mpSurat').textContent = k.mp;
  $('nomborSurat').hidden = !tambah && !banyak; $('nomborSurat').textContent = tambah ? `Tambah serahan ${i + 1}` : `Serahan ${i + 1}`;
  $('oleh').value = s ? s.oleh : tambah ? '' : NAMA_BIASA;
  $('oleh').placeholder = s ? 'Tiada rekod' : ''; $('oleh').required = tambah;
  $('tarikh').max = hariIni; $('tarikh').value = s ? s.tarikh : hariIni;
  $('simpan').textContent = s ? 'Simpan' : tambah ? 'Tambah serahan' : 'Tandakan dihantar';
  $('buang').hidden = !s; $('buang').textContent = banyak ? 'Buang serahan ini' : 'Tukar kepada belum hantar';
  $('ralatSurat').textContent = $('ralatBuang').textContent = '';
  const bil = new Map([[NAMA_BIASA, 1]]);
  for (const { oleh } of kerusi.flatMap(x => x.serahan)) if (oleh) bil.set(oleh, (bil.get(oleh) || 0) + 1);
  $('labelNama').hidden = $('namaDulu').hidden = bil.size < 2;
  $('namaDulu').replaceChildren(...[...bil].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n]) => {
    const b = el('button', 'butang', n); b.type = 'button';
    b.addEventListener('click', () => { $('oleh').value = n; });
    return b;
  }));
  $('dialogSurat').showModal();
}

// Hantar satu perubahan dari dialog. 'badan' membawa 'asal': rekod seperti yang dilihat di telefon ini. Pulangkan jawapan jika berjaya. Jika tidak, tunjuk sebabnya.
async function kirim(badan, butang, tempatRalat, had) {
  const dialog = butang.closest('dialog'), asal = butang.textContent, semuaButang = [...dialog.querySelectorAll('button')];
  tempatRalat.textContent = '';
  semuaButang.forEach(b => { b.disabled = true; }); butang.textContent = 'Sedang menyimpan…';
  const j = await panggil({ ...badan, pin: simpanan.get() }, '', had);
  semuaButang.forEach(b => { b.disabled = false; }); butang.textContent = asal;
  if (j.ok) { ganti(j); return j; }
  if (j.ralat === 'pin') {
    simpanan.buang(); dialog.close(); lukis(); bukaPin('PIN telah ditukar. Masukkan PIN baharu, kemudian cuba semula.');
  } else if (j.ralat === 'berubah') {
    ganti(j); dialog.close(); maklum(RALAT.berubah);
  } else {
    tempatRalat.textContent = RALAT[j.ralat] || RALAT.ralat;
    tempatRalat.scrollIntoView({ block: 'center' });
  }
  return null;
}

async function hantar(serahan, butang, tempatRalat, teksSiap) {
  const j = await kirim({ tindakan: 'simpan', kod: pilihan.kod, asal: pilihan.serahan, serahan }, butang, tempatRalat);
  if (!j) return;
  $('dialogSurat').close();
  if ($('dialogPilih').open && serahan.length > pilihan.serahan.length) { // serahan baharu dari tab Dokumen: terus ke gambar, sama seperti aktiviti
    bukaDialogGambar(sasaranSerahan(j.kerusi, nombor), true);
    $('siapGambar').textContent = 'Serahan telah disimpan. Sekarang tambah gambar.';
    return;
  }
  document.querySelector(`#${j.kerusi.kod} button`)?.focus({ preventScroll: true });
  maklum(`${j.kerusi.kod} ${j.kerusi.kawasan} ${teksSiap}`);
}

function ganti(j) {
  muatan++; // abaikan muatan lama yang masih berjalan
  if (j.kerusi) kerusi = kerusi.map(k => k.kod === j.kerusi.kod ? lengkap(j.kerusi) : k);
  if (j.aktiviti) aktiviti = j.aktiviti;
  simpanSenarai(); tunjuk();
}

let masaMaklum;
function maklum(t) {
  if ($('dialogPilih').open) { $('siapPilih').textContent = t; return; } // makluman biasa berada di belakang dialog
  $('makluman').textContent = t; clearTimeout(masaMaklum);
  masaMaklum = setTimeout(() => { $('makluman').textContent = ''; }, 8000);
}

let selepasPin = null; // apa yang dibuka sebaik PIN diterima
function bukaPin(mesej = '', seterusnya = null) {
  selepasPin = seterusnya;
  $('pin').value = ''; $('ralatPin').textContent = mesej; $('dialogPin').showModal(); $('pin').focus();
}

$('borangPin').addEventListener('submit', async e => {
  e.preventDefault();
  const b = e.submitter || $('borangPin').querySelector('[type=submit]'), pin = $('pin').value.trim(), terus = selepasPin;
  // Telefon ini sudah masuk: semak di sini, supaya iPhone benarkan WhatsApp dibuka terus selepas sentuhan.
  if (terus && pin && pin === simpanan.get()) { $('dialogPin').close(); return terus(); }
  b.disabled = true; b.textContent = 'Sedang menyemak…'; $('ralatPin').textContent = '';
  const j = await panggil({ tindakan: 'semak', pin });
  b.disabled = false; b.textContent = 'Masuk';
  if (!j.ok) {
    $('ralatPin').textContent = j.ralat === 'pin' || j.ralat === 'pin_banyak' ? RALAT[j.ralat] : RALAT.rangkaian;
    return;
  }
  const teruskan = $('dialogPin').open && selepasPin; // ditutup semasa menyemak: jangan buka borang
  simpanan.set(pin); $('dialogPin').close(); lukis();
  if (teruskan) return teruskan();
  scrollTo(0, 0);
  maklum('Anda boleh mengemas kini senarai sekarang.');
});
$('borangSurat').addEventListener('submit', e => {
  e.preventDefault();
  if ($('oleh').required && !$('oleh').value.trim()) { $('ralatSurat').textContent = 'Isi nama penghantar.'; return; }
  const senarai = [...pilihan.serahan];
  senarai[nombor] = { ...senarai[nombor], oleh: $('oleh').value, tarikh: $('tarikh').value };
  hantar(senarai, $('simpan'), $('ralatSurat'), pilihan.dihantar ? 'telah disimpan.' : 'telah ditandakan dihantar.');
});
$('buang').addEventListener('click', () => {
  $('borangSurat').hidden = true; $('sahkan').hidden = false;
  const banyak = pilihan.serahan.length > 1, { oleh } = pilihan.serahan[nombor];
  $('tajukSahkan').textContent = banyak ? `Buang serahan ${nombor + 1}${oleh ? ` oleh ${oleh}` : ''}?` : `Tukar ${pilihan.kod} ${pilihan.kawasan} kepada belum hantar?`;
  $('huraiSahkan').textContent = banyak ? 'Serahan lain untuk kawasan ini akan kekal.' : 'Nama penghantar dan tarikh akan dibuang.';
  $('yaBuang').textContent = banyak ? 'Ya, buang' : 'Ya, tukar';
  $('tajukSahkan').focus();
});
$('takBuang').addEventListener('click', () => { $('sahkan').hidden = true; $('borangSurat').hidden = false; });
$('yaBuang').addEventListener('click', () =>
  hantar(pilihan.serahan.filter((_, i) => i !== nombor), $('yaBuang'), $('ralatBuang'),
    pilihan.serahan.length > 1 ? 'telah dikemas kini. Satu serahan dibuang.' : 'ditukar kepada belum hantar.'));
document.querySelectorAll('[data-tutup]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(d => d.addEventListener('cancel', e => { if (d.querySelector('button:disabled')) e.preventDefault(); }));
$('masuk').addEventListener('click', () => bukaPin());
$('kongsi').addEventListener('click', e => {
  e.preventDefault();
  bukaPin('', () => { if (!window.open($('kongsi').href, '_blank')) location.href = $('kongsi').href; });
});
$('makluman').addEventListener('click', () => { $('makluman').textContent = ''; });
$('keluar').addEventListener('click', () => { simpanan.buang(); lukis(); });
$('cari').addEventListener('input', lukis);
$('padamCari').addEventListener('click', () => { $('cari').value = ''; lukis(); $('cari').focus(); });
document.querySelectorAll('[name=tapis]').forEach(r => r.addEventListener('change', lukis));
$('pilihCetak').addEventListener('change', () => lukisCetak(kerusi, hariIni));
$('cetak').addEventListener('click', () => { $('petuaCetak').hidden = false; window.print(); });
// Butang "Ke atas" muncul selepas skrol lebih daripada satu skrin.
window.addEventListener('scroll', () => { $('keAtas').hidden = scrollY < innerHeight; }, { passive: true });
$('keAtas').addEventListener('click', () => scrollTo(0, 0));
window.addEventListener('hashchange', () => { tunjukTab(); scrollTo(0, 0); });
$('cubaLagi').addEventListener('click', () => muat());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && kerusi.length && !document.querySelector('dialog[open]')) muat(true);
});
sediaGambar(); sediaAktiviti(); sediaAlbum(); sediaHantar(); sediaTambah();
tunjukTab(); bukaSimpanan();
muat();
