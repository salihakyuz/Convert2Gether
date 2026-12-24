// XML metin araçları. DOM kullanmaz; kaynak metindeki konumları korur. Tarayıcıda window.XmlArac, Node'da require ile gelir.
(function (kok) {
'use strict';
const cev = (m, ad) => typeof T === 'function' ? T(m, ad) : m.replace('{0}', ad); // T: dil.js

// Metni parçalara ayırır: {t: metin|ac|kapa|tek|yorum|cdata|pi|doctype, s, e, ad}
function parcala(x) {
  const cikti = [], n = x.length;
  const bul = (ara, i) => { const k = x.indexOf(ara, i); return k < 0 ? n : k + ara.length; };
  let i = 0;
  while (i < n) {
    if (x[i] !== '<') { let e = x.indexOf('<', i); if (e < 0) e = n; cikti.push({ t: 'metin', s: i, e }); i = e; continue; }
    let e, t, ad;
    if (x.startsWith('<!--', i)) { t = 'yorum'; e = bul('-->', i + 4); }
    else if (x.startsWith('<![CDATA[', i)) { t = 'cdata'; e = bul(']]>', i + 9); }
    else if (x.startsWith('<?', i)) { t = 'pi'; e = bul('?>', i + 2); }
    else if (x.startsWith('<!', i)) {
      t = 'doctype'; let k = i + 2, ic = 0, tirnak = '';
      for (; k < n; k++) { const c = x[k]; if (tirnak) { if (c === tirnak) tirnak = ''; } else if (c === '"' || c === "'") tirnak = c; else if (c === '[') ic++; else if (c === ']') ic--; else if (c === '>' && ic <= 0) break; }
      e = Math.min(n, k + 1);
    } else {
      let k = i + 1, tirnak = '';
      for (; k < n; k++) { const c = x[k]; if (tirnak) { if (c === tirnak) tirnak = ''; } else if (c === '"' || c === "'") tirnak = c; else if (c === '>') break; }
      e = Math.min(n, k + 1);
      ad = (/^<\/?([^\s\/>]*)/.exec(x.slice(i, Math.min(e, i + 300))) || [])[1] || '';
      t = x[i + 1] === '/' ? 'kapa' : x[e - 2] === '/' ? 'tek' : 'ac';
    }
    cikti.push({ t, s: i, e, ad }); i = e;
  }
  return cikti;
}

// Eleman ağacı. Yazım sırasında bozuk XML'de de çalışır (hata alanı dolar).
// elemanlar: belge sırasındaki tüm elemanlar; DOM'daki getElementsByTagName('*') ile aynı sıradadır.
function agac(x) {
  const kok = { ad: '', s: 0, e: x.length, cocuk: [], ust: null }, elemanlar = [];
  let u = kok, hata = null;
  for (const p of parcala(x)) {
    if (p.t === 'ac' || p.t === 'tek') {
      const el = { t: 'eleman', ad: p.ad, s: p.s, ic: p.e, icSon: p.e, e: p.e, cocuk: [], ust: u };
      u.cocuk.push(el); elemanlar.push(el);
      if (p.t === 'ac') u = el;
    } else if (p.t === 'kapa') {
      let h = u; while (h.ust && h.ad !== p.ad) h = h.ust;
      if (!h.ust) { hata = hata || cev('</{0}> için açılış etiketi yok', p.ad); continue; }
      if (h !== u) hata = hata || cev('<{0}> kapatılmamış', u.ad);
      for (let k = u; k !== h; k = k.ust) k.icSon = k.e = p.s;
      h.icSon = p.s; h.e = p.e; u = h.ust;
    } else u.cocuk.push(p);
  }
  if (u !== kok) { hata = hata || cev('<{0}> kapatılmamış', u.ad); for (; u !== kok; u = u.ust) u.icSon = u.e = x.length; }
  return { kok, elemanlar, hata };
}

const yerel = ad => ad.slice(ad.indexOf(':') + 1);

// Uzun açılış etiketinde (ör. xmlns dolu kök öğe) her niteliği kendi satırına koyar.
function etiketBol(e, g) {
  if (e.length < 140 || e.includes('\n')) return e;
  const nit = e.match(/[^\s=<>"']+\s*=\s*(?:"[^"]*"|'[^']*')/g) || [];
  return nit.length < 3 ? e : /^<[^\s\/>]+/.exec(e)[0] + nit.map(n => '\n' + g + n).join('') + (e.endsWith('/>') ? '/>' : '>');
}

// Yalnızca etiketler arasındaki boşluğu değiştirir. Metin içeren elemanlara dokunmaz.
function bicimlendir(x, girinti = '\t') {
  const a = agac(x);
  if (a.hata) throw new Error(a.hata);
  const bosMu = d => d.t === 'metin' && !x.slice(d.s, d.e).trim();
  const oldugu = el => /^(text|script|style|pre)$/i.test(yerel(el.ad)) || /xml:space\s*=\s*["']preserve/.test(x.slice(el.s, el.ic)) ||
    el.cocuk.every(bosMu) || el.cocuk.some(c => (c.t === 'metin' && !bosMu(c)) || c.t === 'cdata');
  const out = [];
  const yaz = (d, der) => {
    const g = girinti.repeat(der);
    if (d.t !== 'eleman' || oldugu(d)) { out.push(g + x.slice(d.s, d.e)); return; }
    out.push(g + etiketBol(x.slice(d.s, d.ic), g + girinti)); cocuklar(d, der + 1); out.push(g + x.slice(d.icSon, d.e));
  };
  const cocuklar = (d, der) => {
    let ilk = true, bosluk = false;
    for (const c of d.cocuk) {
      if (bosMu(c)) { bosluk = !ilk && (x.slice(c.s, c.e).match(/\n/g) || []).length > 1; continue; }
      if (bosluk) out.push('');
      yaz(c, der); ilk = bosluk = false;
    }
  };
  cocuklar(a.kok, 0);
  return out.join('\n') + '\n';
}

// Baytları BOM'a ya da XML bildirimindeki encoding'e göre okur.
function kodCoz(bayt) {
  let kod = 'utf-8';
  if (bayt[0] === 0xff && bayt[1] === 0xfe) kod = 'utf-16le';
  else if (bayt[0] === 0xfe && bayt[1] === 0xff) kod = 'utf-16be';
  else if (!(bayt[0] === 0xef && bayt[1] === 0xbb)) {
    const m = /^\s*<\?xml[^>]*encoding\s*=\s*["']([\w.-]+)["']/.exec(String.fromCharCode(...bayt.subarray(0, 200)));
    if (m && !/^utf-?16/i.test(m[1])) kod = m[1].toLowerCase();
  }
  let metin;
  try { metin = new TextDecoder(kod).decode(bayt); } catch { kod = 'utf-8'; metin = new TextDecoder().decode(bayt); }
  // Kayıt her zaman UTF-8 olduğu için bildirim de UTF-8 yapılır.
  metin = metin.replace(/^\uFEFF/, '').replace(/^(\s*<\?xml[^>]*encoding\s*=\s*["'])([\w.-]+)/, (h, a, b) => /^utf-?8$/i.test(b) ? h : a + 'UTF-8');
  return { metin, kod };
}

// Belge zaten okunur biçimde mi? Elle düzenlenmiş şablonların düzenini bozmamak için kullanılır.
function duzenliMi(x) {
  const satir = x.split('\n').filter(s => s.trim()), a = agac(x);
  return a.elemanlar.length < satir.length * 1.5 && satir.filter(s => /^\s/.test(s)).length > satir.length * 0.3;
}

const b64Bayt = s => Uint8Array.from(atob(s.replace(/\s+/g, '')), c => c.charCodeAt(0));
function baytB64(b) { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }

// UBL içindeki base64 gömülü XSLT'yi bulur: {metin, s, e, ad}; s-e base64 metninin kaynaktaki yeridir.
function gomuluXslt(x) {
  const re = /<((?:[\w.-]+:)?EmbeddedDocumentBinaryObject)\b([^>]*)>([^<]*)<\/\1\s*>/g;
  for (let m; (m = re.exec(x));) {
    let metin; try { metin = kodCoz(b64Bayt(m[3])).metin; } catch { continue; }
    if (!/<(?:[\w.-]+:)?(?:stylesheet|transform)\b/.test(metin)) continue;
    const s = m.index + m[0].indexOf('>', m[1].length + 1 + m[2].length) + 1;
    return { metin, s, e: s + m[3].length, ad: (/filename\s*=\s*["']([^"']+)/.exec(m[2]) || [])[1] || null };
  }
  return null;
}

const api = { parcala, agac, bicimlendir, duzenliMi, kodCoz, gomuluXslt, b64Bayt, baytB64, yerel };
if (typeof module !== 'undefined') module.exports = api; else kok.XmlArac = api;
})(this);
