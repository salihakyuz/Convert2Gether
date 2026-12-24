'use strict';
const $ = id => document.getElementById(id);
const { agac, bicimlendir, duzenliMi, kodCoz, gomuluXslt, baytB64, yerel } = XmlArac;
const dosyalar = new Map();   // ad -> {ad, doc, temiz, crlf, ham} (yalnızca açılmış olanlar)
let adlar = [], sekmeler = [], etkin = null;
let son = null;               // son başarılı dönüşüm: {id, cikti, ad}
let yapi = null;              // etkin belgenin ağacı
const acikDallar = new Set();

const durum = (m, hata, kaynak = '') => { $('durum').textContent = m; $('durum').className = hata ? 'hata' : ''; $('durum').dataset.kaynak = kaynak; };
const el = (etiket, ozellik = {}, ...cocuk) => { const e = Object.assign(document.createElement(etiket), ozellik); e.append(...cocuk); return e; };
const sablonMu = ad => /\.xslt?$/i.test(ad);
const geciktir = (f, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(f, ms); }; };
const hafiza = { al: k => { try { return localStorage.getItem('xml.' + k); } catch { return null; } }, koy: (k, v) => { try { localStorage.setItem('xml.' + k, v); } catch {} } };

async function api(yontem, yol, govde) {
  let r;
  try { r = await fetch('/api/' + yol, { method: yontem, body: govde, headers: { 'X-Arac-Kutusu': '1', 'X-Dil': dil.simdiki } }); }
  catch { throw new Error(T('Uygulama yanıt vermedi. Convert2Gether’ı kapatıp yeniden aç.')); }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).hata || T('Sunucu hatası {0}', r.status));
  return r;
}
// Düğme işlerinde hatayı durum çubuğuna yazar.
const guvenli = f => async (...a) => { try { return await f(...a); } catch (e) { durum(e.message, true); } };

/* ---------- Editör ---------- */

const XSL = {};
{
  for (const s of ('apply-templates:select,mode|attribute:name,select,namespace,separator|call-template:name|choose|copy:copy-namespaces|copy-of:select|comment|decimal-format:name,decimal-separator,grouping-separator,NaN|element:name,namespace|for-each:select|for-each-group:select,group-by,group-adjacent,group-starting-with|function:name,as|if:test|import:href|include:href|key:name,match,use|message:select,terminate|number:value,format,level,count|otherwise|output:method,version,encoding,indent,omit-xml-declaration,doctype-public,doctype-system|param:name,select,as|sort:select,order,data-type|strip-space:elements|stylesheet:version,exclude-result-prefixes|template:match,name,mode,priority|text:disable-output-escaping|value-of:select,separator,disable-output-escaping|variable:name,select,as|when:test|with-param:name,select').split('|')) {
    const [ad, oz] = s.split(':');
    XSL['xsl:' + ad] = { attrs: Object.fromEntries((oz ? oz.split(',') : []).map(o => [o, null])) };
  }
}
// Tamamlama önerileri: belgede geçen etiketler ve nitelikler, şablonlarda ek olarak xsl:* öğeleri.
function oneriler(cm) {
  const t = etkin && sablonMu(etkin) ? structuredClone(XSL) : {}, x = cm.getValue(), imlec = cm.indexFromPos(cm.getCursor());
  for (const m of x.matchAll(/<([\w][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]{0,2000}"|'[^']{0,2000}'))*)/g)) {
    if (m.index + 1 + m[1].length === imlec) continue; // şu an yazılan etiket
    const o = t[m[1]] || (t[m[1]] = { attrs: {} });
    for (const a of m[2].matchAll(/([\w:.-]+)\s*=/g)) if (!(a[1] in o.attrs)) o.attrs[a[1]] = null;
  }
  return t;
}
const tamamla = cm => cm.showHint({ hint: CodeMirror.hint.xml, schemaInfo: oneriler(cm), completeSingle: false });

const cm = CodeMirror($('editor'), {
  mode: 'xml', lineNumbers: true, foldGutter: true, gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'],
  autoCloseTags: true, matchTags: { bothTags: true }, styleActiveLine: true, indentUnit: 4, indentWithTabs: true, tabSize: 4, phrases: EDITOR_SOZLUGU[dil.simdiki],
  extraKeys: {
    'Cmd-S': () => kaydet(), 'Ctrl-S': () => kaydet(), 'Cmd-Enter': () => donustur(), 'Ctrl-Enter': () => donustur(),
    'Shift-Cmd-F': () => bicimle(), 'Shift-Ctrl-F': () => bicimle(), 'Ctrl-Space': tamamla, 'Cmd-J': 'toMatchingTag', 'Cmd-L': 'jumpToLine', 'Alt-G': 'jumpToLine',
  },
});
cm.getWrapperElement().hidden = true;
const ciktiCm = CodeMirror($('cikti'), { mode: 'xml', readOnly: true, lineNumbers: true, foldGutter: true, gutters: ['CodeMirror-linenumbers', 'CodeMirror-foldgutter'], phrases: EDITOR_SOZLUGU[dil.simdiki] });

// Uzun base64 blokları (logo, gömülü XSLT, imza) editörü yavaşlatır; tek satırlık bir kutuya katlanır.
function base64Katla(doc) {
  const x = doc.getValue();
  for (const m of x.matchAll(/(base64,|>)([A-Za-z0-9+\/=\s]{600,})(?=["'<)])/g)) {
    if (!/\S{40}/.test(m[2])) continue;
    const s = m.index + m[1].length, kutu = el('span', { className: 'b64', title: T('Açmak için tıkla'), textContent: `base64 · ${Math.round(m[2].length / 1024)} KB` });
    const isaret = doc.markText(doc.posFromIndex(s), doc.posFromIndex(s + m[2].length), { replacedWith: kutu, atomic: true });
    kutu.onclick = () => isaret.clear();
  }
}

/* ---------- Dosyalar ---------- */

async function getir(ad) {
  if (dosyalar.has(ad)) return dosyalar.get(ad);
  const { metin, kod } = kodCoz(new Uint8Array(await (await api('GET', 'dosya/' + encodeURIComponent(ad))).arrayBuffer()));
  if (dosyalar.has(ad)) return dosyalar.get(ad);
  // Belge düzenli gösterilir ama diskteki hali değişmez. ham: gösterim diskten farklıysa özgün metin.
  const asil = metin.replace(/\r\n?/g, '\n');
  let gorunen = asil;
  if (!sablonMu(ad) || !duzenliMi(asil)) try { gorunen = bicimlendir(asil); } catch { /* bozuk XML olduğu gibi açılır, hatası altta listelenir */ }
  const d = { ad, doc: CodeMirror.Doc(gorunen, 'xml'), crlf: metin.includes('\r\n'), kod, ham: gorunen === asil ? null : asil };
  d.temiz = d.doc.changeGeneration();
  base64Katla(d.doc);
  dosyalar.set(ad, d);
  return d;
}
const kirli = ad => dosyalar.has(ad) && !dosyalar.get(ad).doc.isClean(dosyalar.get(ad).temiz);
const metniAl = async ad => (await getir(ad)).doc.getValue();
// Değiştirilmemiş XML dönüşüme diskteki haliyle girer; gösterim için eklenen boşluklar sonucu etkilemez.
const xmlAl = async ad => { const d = await getir(ad); return d.ham && !kirli(ad) ? d.ham : d.doc.getValue(); };

async function ac(ad, satir, sutun) {
  const d = await getir(ad);
  if (!sekmeler.includes(ad)) sekmeler.push(ad);
  if (etkin !== ad) {
    etkin = ad; cm.swapDoc(d.doc); acikDallar.clear();
    cm.getWrapperElement().hidden = false; $('bos').hidden = true; cm.refresh();
    if (!sablonMu(ad)) { $('xmlSec').value = ad; xmlSecildi(); }
    hafiza.koy('etkin', ad);
    if (!/^utf-?8$/.test(d.kod)) durum(T('{0}: {1} kodlamasından açıldı, UTF-8 olarak kaydedilecek.', ad, d.kod));
    incele();
  }
  if (satir) git(satir - 1, (sutun || 1) - 1);
  ciz();
}
function git(satir, sutun, bitis) {
  const bas = { line: satir, ch: sutun };
  cm.operation(() => { bitis ? cm.setSelection(bas, bitis, { scroll: false }) : cm.setCursor(bas); cm.scrollIntoView({ from: bas, to: bas }, 120); });
  cm.focus();
}
function ciz() {
  $('dosyalar').replaceChildren(...adlar.map(ad => el('li', { className: ad === etkin ? 'etkin' : '' },
    el('button', { className: 'ad', textContent: ad, title: ad, onclick: guvenli(() => ac(ad)) }),
    el('button', { className: 'kucuk', textContent: '×', title: T('Listeden kaldır'), ariaLabel: T('{0} dosyasını kaldır', ad), onclick: guvenli(() => kaldir(ad)) }))));
  $('sekmeler').replaceChildren(...sekmeler.map(ad => el('div', { className: 'sekme' + (ad === etkin ? ' etkin' : '') },
    el('button', { role: 'tab', ariaSelected: String(ad === etkin), textContent: (kirli(ad) ? '• ' : '') + ad, onclick: guvenli(() => ac(ad)) }),
    el('button', { className: 'kucuk', textContent: '×', title: T('Sekmeyi kapat'), ariaLabel: T('{0} sekmesini kapat', ad), onclick: guvenli(() => kapat(ad)) }))));
  $('kaydet').disabled = !etkin || !kirli(etkin); $('bicim').disabled = !etkin;
}
function secenekler() {
  const x = $('xmlSec').value, s = $('xsltSec').value;
  $('xmlSec').replaceChildren(...adlar.filter(a => !sablonMu(a)).map(a => new Option(a)));
  $('xsltSec').replaceChildren(new Option(T('XML içindeki (gömülü)'), ''), ...adlar.filter(sablonMu).map(a => new Option(a)));
  if (adlar.includes(x)) $('xmlSec').value = x;
  if (adlar.includes(s)) $('xsltSec').value = s;
}
async function listele() { adlar = await (await api('GET', 'dosyalar')).json(); secenekler(); ciz(); }
// Her XML için en son kullanılan şablon hatırlanır.
function xmlSecildi() {
  const s = hafiza.al('sablon.' + $('xmlSec').value);
  if (s !== null && (s === '' || adlar.includes(s))) $('xsltSec').value = s;
  canliDonustur();
}

async function kapat(ad) {
  if (kirli(ad) && !confirm(T('{0} kaydedilmedi. Değişiklikler silinsin mi?', ad))) return false;
  sekmeler = sekmeler.filter(s => s !== ad);
  if (etkin === ad) {
    etkin = null; cm.swapDoc(CodeMirror.Doc('', 'xml'));
    if (sekmeler.length) await ac(sekmeler[sekmeler.length - 1]);
    else { cm.getWrapperElement().hidden = true; $('bos').hidden = false; incele(); }
  }
  dosyalar.delete(ad); ciz();
  return true;
}
async function kaldir(ad) {
  if (!confirm(T('{0} listeden kaldırılsın mı? Dosya çöp kutusuna taşınır.', ad)) || !await kapat(ad)) return;
  await api('POST', 'kaldir/' + encodeURIComponent(ad));
  await listele();
}
const kaydet = guvenli(async () => {
  if (!etkin) return;
  if (!kirli(etkin)) return durum(T('Kaydedilecek değişiklik yok.'));
  const d = dosyalar.get(etkin), nesil = d.doc.changeGeneration();
  let x = d.doc.getValue(); if (d.crlf) x = x.replace(/\n/g, '\r\n');
  await api('PUT', 'dosya/' + encodeURIComponent(d.ad), x);
  d.temiz = nesil; d.ham = null; ciz(); durum(T('{0} kaydedildi.', d.ad));
});
async function olustur(ad, metin) {
  const r = await (await api('POST', 'yeni/' + encodeURIComponent(ad), metin)).json();
  await listele();
  return r.ad;
}
const yukle = guvenli(async liste => {
  const eklenen = [], hatalar = [];
  for (const f of liste) {
    try {
      if (/\.zip$/i.test(f.name)) eklenen.push(...await (await api('POST', 'zip', f)).json());
      else eklenen.push((await (await api('POST', 'yeni/' + encodeURIComponent(f.name), f)).json()).ad);
    } catch (e) { hatalar.push(e.message); }
  }
  await listele();
  const xslt = eklenen.find(sablonMu), xml = eklenen.find(a => !sablonMu(a));
  if (xml) {
    await ac(xml);
    if (!xslt && !hafiza.al('sablon.' + xml) && gomuluXslt(await metniAl(xml))) $('xsltSec').value = '';
  } else if (xslt) await ac(xslt);
  if (xslt) $('xsltSec').value = xslt;
  if (eklenen.length) canliDonustur();
  durum(hatalar.length ? hatalar.join(' · ') : T('{0} dosya eklendi.', eklenen.length), hatalar.length > 0);
});
const YENI_XSLT = `<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="2.0"
	xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
	xmlns:inv="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
	xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
	xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"
	exclude-result-prefixes="inv cac cbc">
	<xsl:output method="html" encoding="UTF-8"/>
	<xsl:template match="/inv:Invoice">
		<html>
			<body>
				<h1><xsl:value-of select="cbc:ID"/></h1>
			</body>
		</html>
	</xsl:template>
</xsl:stylesheet>
`;

/* ---------- Belge inceleme: hata, özet, yapı ağacı ---------- */

function dom(x) {
  const d = new DOMParser().parseFromString(x, 'application/xml'), h = d.getElementsByTagName('parsererror')[0];
  if (!h) return { d };
  const t = h.textContent, y = /line(?: number)? (\d+)[^\d]+column (\d+):?\s*([^\n]*)/i.exec(t);
  return { hata: { tur: 'hata', satir: y ? +y[1] : 1, sutun: y ? +y[2] : 1, mesaj: ((y && y[3]) || t.trim().slice(0, 300)).replace(/Below is a rendering.*/s, '') } };
}
let hataSatiri = null;
function incele() {
  if (hataSatiri) { hataSatiri.doc.removeLineClass(hataSatiri.h, 'background', 'hataSatiri'); hataSatiri = null; }
  yapi = null; $('belge').hidden = true; $('yapi').replaceChildren(); $('yol').textContent = '';
  if (!etkin) return mesajYaz([]);
  const x = cm.getValue();
  yapi = agac(x);
  const { d, hata } = dom(x);
  if (hata) {
    hata.dosya = etkin; mesajYaz([hata], 'bicim');
    if (hata.satir <= cm.lineCount()) hataSatiri = { doc: cm.getDoc(), h: cm.addLineClass(hata.satir - 1, 'background', 'hataSatiri') };
  } else { if (mesajTuru === 'bicim') mesajYaz([]); ozetle(d, x); }
  $('yapi').append(...yapi.kok.cocuk.filter(c => c.t === 'eleman').map((c, i) => dal(c, String(i), x, true)));
  yoluGoster();
}
function dal(d, anahtar, x, ac0) {
  const cocuk = d.cocuk.filter(c => c.t === 'eleman');
  const nit = /\s(name|match|test|select|ID|schemeID)\s*=\s*["']([^"']{1,60})/.exec(x.slice(d.s, Math.min(d.ic, d.s + 500)));
  const ek = cocuk.length ? (nit ? ` ${nit[2]}` : '') : ' ' + (x.slice(d.ic, Math.min(d.icSon, d.ic + 80)).trim() || (nit ? nit[2] : ''));
  const ad = el('a', { textContent: d.ad, title: d.ad, onclick: e => { e.preventDefault(); const p = cm.posFromIndex(d.s); git(p.line, p.ch); } });
  if (!cocuk.length) return el('div', { className: 'yaprak' }, ad, el('i', { textContent: ek }));
  const kutu = el('details', {}, el('summary', {}, ad, el('i', { textContent: ek })));
  const doldur = () => {
    if (kutu.dolu) return; kutu.dolu = true;
    const ic = el('div', { className: 'cocuk' }); kutu.append(ic);
    let i = 0;
    const devam = () => {
      const son = Math.min(i + 200, cocuk.length);
      for (; i < son; i++) ic.append(dal(cocuk[i], anahtar + '/' + i, x));
      if (i < cocuk.length) { const b = el('button', { textContent: T('Devamı ({0})', cocuk.length - i), onclick: () => { b.remove(); devam(); } }); ic.append(b); }
    };
    devam();
  };
  kutu.addEventListener('toggle', () => { if (kutu.open) { doldur(); acikDallar.add(anahtar); } else acikDallar.delete(anahtar); });
  if (ac0 || acikDallar.has(anahtar)) { doldur(); kutu.open = true; }
  return kutu;
}
function ozetle(d, x) {
  const kok = d.documentElement, bul = (n, ...yol) => { for (const a of yol) { n = n && [...n.children].find(c => c.localName === a); } return n; };
  const yazi = (...yol) => { const n = bul(kok, ...yol); return n ? n.textContent.trim() : ''; };
  const taraf = (...yol) => { const p = bul(kok, ...yol, 'Party'); if (!p) return ''; const a = bul(p, 'PartyName', 'Name') || bul(p, 'PartyLegalEntity', 'RegistrationName'), k = bul(p, 'Person'); return a && a.textContent.trim() ? a.textContent.trim() : k ? [bul(k, 'FirstName'), bul(k, 'FamilyName')].map(n => n ? n.textContent.trim() : '').join(' ') : ''; };
  const TUR = { Invoice: 'Fatura', CreditNote: 'İade / müstahsil', DespatchAdvice: 'İrsaliye', ReceiptAdvice: 'İrsaliye yanıtı', ApplicationResponse: 'Uygulama yanıtı', StandardBusinessDocument: 'Zarf' };
  if (sablonMu(etkin) || !TUR[kok.localName]) return;
  const tutar = bul(kok, 'LegalMonetaryTotal', 'PayableAmount');
  const satirlar = [['Tür', [T(TUR[kok.localName]), yazi('InvoiceTypeCode')].filter(Boolean).join(' · ')], ['No', yazi('ID')], ['Senaryo', yazi('ProfileID')], ['Tarih', yazi('IssueDate')],
    ['Gönderen', taraf('AccountingSupplierParty') || taraf('DespatchSupplierParty')], ['Alıcı', taraf('AccountingCustomerParty') || taraf('DeliveryCustomerParty')],
    ['Ödenecek', tutar ? tutar.textContent.trim() + ' ' + (tutar.getAttribute('currencyID') || '') : '']];
  $('ozet').replaceChildren(...satirlar.filter(s => s[1]).flatMap(s => [el('dt', { textContent: T(s[0]) }), el('dd', { textContent: s[1] })]));
  $('imza').hidden = !/<(?:[\w.-]+:)?SignatureValue\b/.test(x);
  const isler = [];
  if (gomuluXslt(x)) isler.push(el('button', { textContent: T('Gömülü XSLT’yi çıkar'), onclick: guvenli(cikar) }), el('button', { textContent: T('Seçili XSLT’yi göm'), onclick: guvenli(gom) }));
  if (kok.localName === 'StandardBusinessDocument') isler.push(el('button', { textContent: T('Zarftaki belgeleri çıkar'), onclick: guvenli(zarfiAc) }));
  $('belgeIs').replaceChildren(...isler); $('belge').hidden = false;
}
async function cikar() {
  const xml = etkin, g = gomuluXslt(cm.getValue());
  const ad = await olustur(((g.ad || xml).split(/[\\/]/).pop().replace(/\.(xslt?|xml)$/i, '')) + '.xslt', g.metin);
  $('xmlSec').value = xml; $('xsltSec').value = ad; hafiza.koy('sablon.' + xml, ad);
  await ac(ad); donustur(); durum(T('{0} çıkarıldı. Düzenledikten sonra XML sekmesinde “Seçili XSLT’yi göm” ile geri koyabilirsin.', ad));
}
async function gom() {
  const ad = $('xsltSec').value;
  if (!ad) throw new Error(T('Önce üstteki XSLT listesinden bir dosya seç.'));
  const xslt = await metniAl(ad), { hata } = dom(xslt);
  if (hata) throw new Error(T('{0} hatalı (satır {1}), gömülmedi.', ad, hata.satir));
  const doc = cm.getDoc(), g = gomuluXslt(doc.getValue());
  doc.replaceRange(baytB64(new TextEncoder().encode(xslt)), doc.posFromIndex(g.s), doc.posFromIndex(g.e));
  base64Katla(doc);
  durum(T('{0} XML’e gömüldü, henüz kaydedilmedi.', ad) + ($('imza').hidden ? '' : ' ' + T('Belgenin imzası artık geçersiz.')));
}
async function zarfiAc() {
  const { d } = dom(cm.getValue()), belgeler = [...d.getElementsByTagName('*')].filter(e => e.localName === 'ElementList').flatMap(e => [...e.children]);
  if (!belgeler.length) throw new Error(T('Zarfın içinde belge bulunamadı.'));
  let ilk;
  for (const [i, b] of belgeler.entries()) {
    const id = [...b.children].find(c => c.localName === 'ID');
    const ad = await olustur((id && id.textContent.trim().replace(/[^\w-]/g, '_') || `${T('belge')}-${i + 1}`) + '.xml', '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(b));
    ilk = ilk || ad;
  }
  await ac(ilk); durum(T('Zarftan {0} belge çıkarıldı.', belgeler.length));
}
function yoluGoster() {
  if (!yapi) return;
  const i = cm.indexFromPos(cm.getCursor()); let d = yapi.kok, yol = '';
  for (;;) {
    const c = d.cocuk.find(c => c.t === 'eleman' && c.s <= i && i < c.e); if (!c) break;
    const ayni = d.cocuk.filter(k => k.ad === c.ad && k.t === 'eleman');
    yol += '/' + c.ad + (ayni.length > 1 ? `[${ayni.indexOf(c) + 1}]` : ''); d = c;
  }
  $('yol').textContent = yol;
}
const bicimle = guvenli(async () => {
  if (!etkin) return;
  const y = cm.getCursor().line, imzali = /<(?:[\w.-]+:)?SignatureValue\b/.test(cm.getValue());
  let x; try { x = bicimlendir(cm.getValue()); } catch (e) { throw new Error(T('Biçimlendirilemedi: {0}', e.message)); }
  const d = dosyalar.get(etkin);
  if (d.ham && !kirli(etkin)) { d.temiz = -1; ciz(); } // düzenli hali artık kaydedilebilir
  if (x !== cm.getValue()) { cm.setValue(x); base64Katla(cm.getDoc()); cm.setCursor(Math.min(y, cm.lastLine()), 0); }
  durum(T('Biçimlendirildi.') + (imzali ? ' ' + T('Belge imzalı; kaydedersen imza geçersiz olur, kaydetmezsen dosya değişmez.') : ''));
});

/* ---------- Mesajlar ve XPath ---------- */

let mesajTuru = '', mesajListesi = [];
function mesajYaz(liste, tur = '') {
  mesajTuru = liste.length ? tur : ''; mesajListesi = liste;
  $('mesajlar').replaceChildren(...liste.map(m => el('button', { className: m.tur, disabled: !m.git && !m.satir, onclick: guvenli(() => m.git ? m.git() : ac(m.dosya && adlar.includes(m.dosya) ? m.dosya : etkin, m.satir, m.sutun)) },
    ...(m.satir ? [el('b', { textContent: `${m.dosya ? m.dosya + ' ' : ''}${T('satır {0}:', m.satir)} ` })] : []), m.mesaj)));
  $('mesajlar').hidden = !liste.length;
}
function xpathAra() {
  const ifade = $('xp').value.trim(); if (!ifade || !etkin) return;
  const dosya = etkin, x = cm.getValue(), { d, hata } = dom(x);
  if (hata) throw new Error(T('Önce XML hatasını düzelt.'));
  const ns = {}; for (const m of x.matchAll(/\sxmlns(?::([\w.-]+))?\s*=\s*["']([^"']*)/g)) { const p = m[1] || 'd'; if (!(p in ns)) ns[p] = m[2]; }
  let r; try { r = d.evaluate(ifade, d, p => ns[p] || null, XPathResult.ANY_TYPE); }
  catch { throw new Error(T('XPath geçersiz ya da ön ek belgede tanımlı değil: {0}', ifade)); }
  if (r.resultType <= 3) return mesajYaz([{ tur: '', mesaj: String(r.resultType === 1 ? r.numberValue : r.resultType === 2 ? r.stringValue : r.booleanValue) }], 'xpath');
  const sira = new Map([...d.getElementsByTagName('*')].map((e, i) => [e, i])), t = agac(x), bulunan = [];
  let say = 0;
  for (let n; (n = r.iterateNext()); say++) {
    if (bulunan.length >= 500) continue;
    const e = n.nodeType === 1 ? n : n.ownerElement || n.parentElement, k = t.elemanlar[sira.get(e)];
    const p = k && cm.posFromIndex(k.s), q = k && cm.posFromIndex(k.ic);
    bulunan.push({ tur: '', mesaj: `${p ? p.line + 1 + ': ' : ''}${n.nodeName}  ${n.textContent.trim().replace(/\s+/g, ' ').slice(0, 160)}`, git: k && (async () => { await ac(dosya); git(p.line, p.ch, q); }) });
  }
  const ipucu = !say && ns.d ? ' ' + T('Varsayılan ad alanındaki öğeler için d: ön ekini kullan, örneğin {0}', '//d:' + yerel(d.documentElement.nodeName)) : '';
  mesajYaz([{ tur: '', mesaj: T('{0} sonuç.', say) + ipucu }, ...bulunan], 'xpath');
}

/* ---------- Dönüşüm ---------- */

let calisiyor = false, tekrar = false;
async function donustur(sessiz) {
  if (calisiyor) { tekrar = true; return; }
  const xmlAd = $('xmlSec').value, xsltAd = $('xsltSec').value;
  if (!xmlAd) { if (!sessiz) durum(T('Önce bir XML dosyası ekle.'), true); return; }
  // Canlı güncelleme başka işlerin mesajını (ör. yükleme hatası) silmez.
  const bildir = (m, hata) => { if (hata || !sessiz || $('durum').dataset.kaynak === 'donusum') durum(m, hata, 'donusum'); };
  let tamam = false;
  calisiyor = true; $('onizleme').classList.add('eski');
  try {
    const xml = await xmlAl(xmlAd);
    let xslt, ad = xsltAd;
    if (xsltAd) xslt = await metniAl(xsltAd);
    else {
      const g = gomuluXslt(xml);
      if (!g) { if (!sessiz) throw new Error(T('{0} içinde gömülü XSLT yok. Listeden bir XSLT seç.', xmlAd)); return; }
      xslt = g.metin; ad = T('gomulu-sablon') + '.xslt';
    }
    for (const [a, m] of [[xmlAd, xml], [ad, xslt]]) {
      const { hata } = dom(m);
      if (hata) { mesajYaz([{ ...hata, dosya: a }], 'bicim'); bildir(T('{0} hatalı, dönüştürülemedi.', a), true); return; }
    }
    const r = await (await api('POST', 'donustur', JSON.stringify({ xml: { ad: xmlAd, metin: xml }, xslt: { ad, metin: xslt }, motor: $('motor').value }))).json();
    mesajYaz(r.mesajlar, 'donusum');
    if (!r.ok) { bildir(T('Dönüşüm başarısız. Önizleme son başarılı hali gösteriyor.'), true); return; }
    hafiza.koy('sablon.' + xmlAd, xsltAd);
    goster(r, xmlAd); tamam = true; bildir(T('Dönüştürüldü.'));
  } catch (e) { bildir(e.message, true); }
  finally {
    calisiyor = false;
    if (tamam) $('onizleme').classList.remove('eski');
    if (tekrar) { tekrar = false; donustur(true); }
  }
}
const canliDonustur = geciktir(() => { if ($('canli').checked) donustur(true); }, 700);

let kaydirma = { x: 0, y: 0 };
function goster(r, ad) {
  const konum = son && son.ad === ad ? kaydirma : { x: 0, y: 0 };
  son = { ...r, ad }; $('sure').textContent = r.ms + ' ms'; $('yazdir').disabled = $('indir').disabled = false;
  $('onizleme').querySelector('p').hidden = true;
  // Her seferinde yeni çerçeve: eskisini yönlendirmek tarayıcının Geri geçmişini doldurur.
  const c = el('iframe', { id: 'cerceve', title: T('Dönüşüm sonucu'), src: '/onizleme/' + r.id });
  c.onload = () => c.contentWindow.postMessage(konum, '*');
  $('cerceve').replaceWith(c);
  const html = /<(html|body|table|div|p|span|h\d)\b/i.test(r.cikti);
  gorunum(kaynakSecili || !html); // HTML olmayan çıktı kaynak olarak gösterilir
}
let kaynakSecili = false;
function gorunum(kaynak) {
  $('onizleme').hidden = kaynak; $('cikti').hidden = !kaynak;
  $('gOn').setAttribute('aria-pressed', !kaynak); $('gKaynak').setAttribute('aria-pressed', kaynak);
  if (kaynak && son && ciktiCm.gosterilen !== son.id) { ciktiCm.setValue(son.cikti); base64Katla(ciktiCm.getDoc()); ciktiCm.gosterilen = son.id; }
  if (kaynak) ciktiCm.refresh();
}
addEventListener('message', e => { if (e.source === $('cerceve').contentWindow && e.data && e.data.kaydirma) kaydirma = { x: +e.data.kaydirma.x || 0, y: +e.data.kaydirma.y || 0 }; });

/* ---------- Bağlantılar ---------- */

const inceleSonra = geciktir(incele, 400);
cm.on('change', () => { ciz(); inceleSonra(); if (etkin && [$('xmlSec').value, $('xsltSec').value].includes(etkin)) canliDonustur(); });
cm.on('inputRead', () => {
  const c = cm.getCursor(), once = cm.getLine(c.line).slice(Math.max(0, c.ch - 500), c.ch);
  if (!cm.state.completionActive && /<[\w:.-]*$|<[\w:.-]+\s(?:[^<>"']|"[^"]*"|'[^']*')*$/.test(once)) tamamla(cm);
});
cm.on('cursorActivity', geciktir(yoluGoster, 80));
$('ekle').onclick = () => $('dosya').click();
$('dosya').onchange = e => { yukle([...e.target.files]); e.target.value = ''; };
function adSor() {
  const k = $('adSor'), g = $('yeniAd');
  g.value = T('yeni') + '.xslt'; k.returnValue = ''; k.showModal(); g.setSelectionRange(0, g.value.length - 5);
  return new Promise(r => { k.onclose = () => r(k.returnValue && g.value.trim()); });
}
// Enter formu ilk düğmeyle (Vazgeç) kapatmasın.
$('yeniAd').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('adSor').close('tamam'); } };
// Windows'ta kısayol ipuçları Ctrl ile yazılır.
if (!/Mac/.test(navigator.platform)) for (const [id, k] of [['kaydet', 'Ctrl+S'], ['bicim', 'Ctrl+Shift+F'], ['donustur', 'Ctrl+Enter']]) $(id).title = k;
$('yeni').onclick = guvenli(async () => {
  const ad = await adSor(); if (!ad) return;
  await ac(await olustur(ad.trim(), sablonMu(ad) ? YENI_XSLT : `<?xml version="1.0" encoding="UTF-8"?>\n<${T('belge')}>\n</${T('belge')}>\n`));
});
$('kaydet').onclick = kaydet; $('bicim').onclick = bicimle; $('donustur').onclick = () => donustur();
$('xmlSec').onchange = xmlSecildi;
$('xsltSec').onchange = $('motor').onchange = () => donustur();
$('canli').onchange = canliDonustur;
$('xpath').onsubmit = e => { e.preventDefault(); guvenli(async () => xpathAra())(); };
$('gOn').onclick = () => gorunum(kaynakSecili = false); $('gKaynak').onclick = () => gorunum(kaynakSecili = true);
$('yazdir').onclick = guvenli(async () => { if ((await (await api('POST', 'pdf/' + son.id, son.ad)).json()).kaydedildi) durum(T('PDF kaydedildi.')); });
$('indir').onclick = () => {
  const a = el('a', { href: URL.createObjectURL(new Blob([son.cikti], { type: 'text/html' })), download: son.ad.replace(/\.xml$/i, '') + '.html' });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
addEventListener('keydown', e => {
  if (!(e.metaKey || e.ctrlKey) || e.defaultPrevented) return;
  if (e.key === 's') { e.preventDefault(); kaydet(); } else if (e.key === 'Enter') { e.preventDefault(); donustur(); }
});
// Dil değişince üretilmiş metinler yenilenir; açık belgeler ve kaydedilmemiş değişiklikler aynen kalır.
addEventListener('dil', () => {
  for (const c of [cm, ciktiCm]) c.setOption('phrases', EDITOR_SOZLUGU[dil.simdiki]);
  durum(''); secenekler(); ciz(); $('cerceve').title = T('Dönüşüm sonucu');
  mesajYaz(mesajTuru === 'xpath' ? [] : mesajListesi, mesajTuru); incele();
});
addEventListener('beforeunload', e => { if ([...dosyalar.keys()].some(kirli)) e.preventDefault(); });
addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); document.body.classList.add('surukle'); } }, true);
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('surukle'); });
addEventListener('drop', e => { document.body.classList.remove('surukle'); if (e.dataTransfer.files.length) { e.preventDefault(); e.stopPropagation(); yukle([...e.dataTransfer.files]); } }, true);
for (const t of document.querySelectorAll('.tutamak')) t.onpointerdown = e => {
  t.setPointerCapture(e.pointerId); t.classList.add('cek');
  t.onpointermove = m => {
    const w = innerWidth, px = t.dataset.yon === 'sol' ? Math.min(Math.max(m.clientX, 120), w * .4) : Math.min(Math.max(w - m.clientX, 200), w * .75);
    $('govde').style.setProperty('--' + t.dataset.yon, px + 'px');
  };
  t.onpointerup = t.onpointercancel = () => { t.onpointermove = null; t.classList.remove('cek'); cm.refresh(); };
};
guvenli(async () => {
  if (!(await (await api('GET', 'durum')).json()).saxon) { $('motor').value = 'xsltproc'; $('motor').options[0].disabled = true; }
  await listele();
  const ilk = hafiza.al('etkin'), ad = adlar.includes(ilk) ? ilk : adlar.find(a => !sablonMu(a)) || adlar[0];
  if (ad) await ac(ad);
})();
