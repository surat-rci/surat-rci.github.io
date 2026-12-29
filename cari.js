'use strict';
// Search. Exact first. If nothing matches, small typing mistakes are allowed.
const biasa = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const ejaan = s => s.replace(/tanjong/g, 'tanjung').replace(/\b(bharu|bahru|baharu)\b/g, 'baru');
const SINGKATAN = {
  pj: 'petaling jaya', kl: 'kuala lumpur', jb: 'johor bahru', kk: 'kota kinabalu', kb: 'kota bharu', kt: 'kuala terengganu',
  n9: 'negeri sembilan', ns: 'negeri sembilan', penang: 'pulau pinang', malacca: 'melaka', sg: 'sungai', tg: 'tanjung', bkt: 'bukit',
};

function teksCari(k) {
  const asal = biasa([k.kod, k.kod.replace(/^P0*/, 'P'), k.negeri, k.kawasan, k.mp, k.cari, ...k.serahan.map(s => s.oleh)].join(' '));
  return `${asal} ${ejaan(asal)}`;
}

// Number of single-letter changes between two words. Two swapped letters count as one.
function jarak(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

const tepat = (t, teks) => teks.includes(SINGKATAN[t] || t) || (!SINGKATAN[t] && teks.includes(ejaan(t)));

function mirip(t, teks) {
  if (tepat(t, teks)) return true;
  if (t.length < 4 || /\d/.test(t)) return false;
  const had = t.length >= 8 ? 2 : 1;
  return teks.split(' ').some(w => w[0] === t[0] && (jarak(t, w) <= had || (w.length > t.length && jarak(t, w.slice(0, t.length)) <= had)));
}

function cariKerusi(kerusi, soalan) {
  const kata = biasa(soalan).split(' ').filter(Boolean);
  if (!kata.length) return { ada: kerusi, hampir: false };
  const semua = kerusi.map(k => [k, teksCari(k)]), tapis = f => semua.filter(([, teks]) => kata.every(t => f(t, teks))).map(([k]) => k);
  const ada = tapis(tepat);
  return ada.length ? { ada, hampir: false } : { ada: tapis(mirip), hampir: true };
}
