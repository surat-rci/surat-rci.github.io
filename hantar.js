'use strict';
// Satu butang untuk menghantar ketiga-tiga dokumen, contohnya kepada kedai cetak.
// Telefon: menu kongsi dibuka dengan tiga fail PDF. Komputer atau telefon lama: pautan biasa membuka WhatsApp dengan tiga alamat.
const DOKUMEN = [
  ['dokumen/1-surat-iringan.pdf', '1 Surat iringan.pdf'],
  ['dokumen/2-ringkasan-memorandum.pdf', '2 Ringkasan memorandum.pdf'],
  ['dokumen/3-surat-permohonan.pdf', '3 Surat permohonan RCI.pdf'],
];
const TEKS_HANTAR = 'Hantar ketiga-tiga dokumen ke WhatsApp';
let bolehFail = false, dokumenSiap = null, muatDokumen = null, sedangHantar = false;

async function ambilDokumen([alamat, nama]) {
  const henti = new AbortController(), masa = setTimeout(() => henti.abort(), 120000);
  try {
    const r = await fetch(alamat, { signal: henti.signal });
    if (!r.ok) throw new Error(alamat);
    return new File([await r.blob()], nama, { type: 'application/pdf' });
  } finally { clearTimeout(masa); }
}

// Dimuat turun sebaik sahaja tab Dokumen dibuka, kerana menu kongsi mesti dibuka sejurus selepas butang ditekan.
function sediakanDokumen() {
  if (!bolehFail) return null;
  muatDokumen ||= Promise.all(DOKUMEN.map(ambilDokumen)).then(f => { dokumenSiap = f; }, () => { muatDokumen = null; });
  return muatDokumen;
}

async function hantarDokumen(e) {
  if (!bolehFail) return; // pautan WhatsApp dibuka seperti biasa
  e.preventDefault();
  if (sedangHantar) return;
  sedangHantar = true; $('ralatHantar').textContent = '';
  let teks = TEKS_HANTAR;
  try {
    if (!dokumenSiap) { $('hantarDokumen').textContent = 'Menyediakan dokumen…'; await sediakanDokumen(); }
    if (!dokumenSiap) $('ralatHantar').textContent = 'Dokumen tidak dapat dibuka. Periksa internet, kemudian tekan butang sekali lagi.';
    else await navigator.share({ files: dokumenSiap });
  } catch (x) {
    if (x.name === 'NotAllowedError') teks = 'Dokumen sudah sedia. Tekan sekali lagi';
    else if (x.name !== 'AbortError') { bolehFail = false; $('ralatHantar').textContent = 'Telefon ini tidak dapat menghantar fail. Tekan butang sekali lagi untuk menghantar pautan dokumen.'; }
  }
  $('hantarDokumen').textContent = teks; sedangHantar = false;
}

// Dipanggil oleh app.js.
function sediaHantar() {
  try { bolehFail = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }); } catch {}
  $('hantarDokumen').addEventListener('click', hantarDokumen);
}
