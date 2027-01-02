'use strict';
// Tambah serahan atau gambar dari tab Dokumen: pilih negeri dan kawasan, kemudian guna baris, borang dan dialog gambar yang sama seperti Senarai AP. Semua orang nampak butangnya, PIN diminta apabila ditekan.
function lukisPilih() {
  const boleh = !!simpanan.get() && segar;
  $('tambahSerahan').hidden = !segar;
  if (!$('dialogPilih').open) return;
  if (!boleh) return $('dialogPilih').close();
  const k = kerusi.find(x => x.kod === $('pilihKawasan').value);
  $('rekodPilih').replaceChildren(...(k ? [baris(k, true)] : []));
  $('rekodPilih').firstElementChild?.removeAttribute('id'); // id kawasan sudah digunakan dalam Senarai AP
}

function isiKawasan() {
  const negeri = $('pilihNegeri').value;
  $('pilihKawasan').replaceChildren(new Option(negeri ? 'Pilih kawasan' : 'Pilih negeri dahulu', ''),
    ...kerusi.filter(k => k.negeri === negeri).map(k => new Option(`${k.kod} ${k.kawasan}`, k.kod)));
  $('pilihKawasan').disabled = !negeri; $('siapPilih').textContent = '';
  lukisPilih();
}

// Dipanggil oleh app.js.
function sediaTambah() {
  const buka = () => {
    $('pilihNegeri').replaceChildren(new Option('Pilih negeri', ''), ...[...new Set(kerusi.map(k => k.negeri))].map(n => new Option(n, n)));
    $('dialogPilih').showModal(); isiKawasan(); // negeri dengan satu kawasan sahaja masih perlu dipilih, supaya langkahnya sentiasa sama
    $('tajukPilih').focus(); $('dialogPilih').scrollTop = 0;
  };
  $('tambahSerahan').addEventListener('click', () => simpanan.get() ? buka() : bukaPin('', buka));
  $('pilihNegeri').addEventListener('change', isiKawasan);
  $('pilihKawasan').addEventListener('change', () => { $('siapPilih').textContent = ''; lukisPilih(); });
}
