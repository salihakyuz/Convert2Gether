'use strict';
// Uygulamanın dosya ve dönüşüm işleri. Port açmaz: arayüz bunlara c2g://app/api/... üzerinden ulaşır (ana.js).
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { unzipSync } = require('fflate');
const { DILLER, cevir } = require('./web/diller.js');

const UZANTILAR = new Set(['.xml', '.xslt', '.xsl']);
const MAX_GOVDE = 60 * 1024 * 1024;
const ZAMAN_ASIMI = 30; // saniye

// Dönüşüm çıktısı yabancı koddur: ayrı origin'de çalışır, ağa çıkamaz.
const ONIZLEME_CSP = "sandbox allow-scripts allow-modals; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:";
// Canlı önizlemede kaydırma konumunu koruma.
const ONIZLEME_EK = `<script>(()=>{addEventListener('message',e=>{if(e.source!==parent)return;
if(e.data&&e.data.y!==undefined)scrollTo(e.data.x,e.data.y)});
addEventListener('scroll',()=>parent.postMessage({kaydirma:{x:scrollX,y:scrollY}},'*'),{passive:true})})()</script>`;
const TURLER = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

class Hata extends Error { constructor(kod, mesaj, ...deger) { super(mesaj); this.kod = kod; this.deger = deger; } }

function temizAd(ad) {
  ad = ad.split(/[\\/]/).pop().replace(/[\x00-\x1f:*?"<>|]/g, '_').trim().replace(/^\.+/, '');
  if (/^(con|prn|aux|nul|com\d|lpt\d)\./i.test(ad)) ad = '_' + ad; // Windows'ta ayrılmış adlar
  if (!ad || Buffer.byteLength(ad) > 200) throw new Hata(400, 'Geçersiz dosya adı');
  if (!UZANTILAR.has(path.extname(ad).toLowerCase())) throw new Hata(400, '{0}: yalnızca .xml, .xslt ve .xsl açılır', ad);
  return ad;
}

// Saxon ve libxslt çıktısını {tur, dosya, satir, sutun, mesaj} listesine çevirir.
function hatalariAyikla(metin, klasor, adlar) {
  // Geçici klasör yollarını siler, iç adların yerine kullanıcının dosya adlarını koyar.
  metin = metin.replace(new RegExp(`(?:file:/*)?[^\\s'"{}]*${path.basename(klasor)}[\\\\/]+`, 'gi'), '');
  const cozAd = a => { try { a = decodeURIComponent(a); } catch {} return adlar[a] || a; };
  const cozMetin = m => m.replace(/\b(belge\.xml|sablon\.xslt)\b/g, a => adlar[a]);
  const kayitlar = [];
  for (const satir of metin.split(/\r?\n/)) {
    if (!satir.trim()) continue;
    const saxon = /^\s*(?:(?:Static|Type|Dynamic|Syntax) )?(error|warning)\b(.*)/i.exec(satir);
    const lib = /^([^:]+\.(?:xml|xslt?)):(\d+): error: (.*)$/i.exec(satir);
    if (lib) kayitlar.push({ tur: 'hata', dosya: cozAd(lib[1]), satir: +lib[2], sutun: null, mesaj: cozMetin(lib[3]) });
    else if (saxon && /\b(on line|in|at|near|evaluating)\b/.test(saxon[2])) {
      const yer = /on line (\d+)(?: column (\d+))?(?: of (.+?):?\s*$)?/.exec(satir);
      kayitlar.push({ tur: saxon[1].toLowerCase() === 'warning' ? 'uyari' : 'hata', dosya: yer && yer[3] ? cozAd(yer[3]) : null,
        satir: yer ? +yer[1] : null, sutun: yer && yer[2] ? +yer[2] : null, mesaj: cozMetin(satir.trim()) });
    } else if (kayitlar.length && (/^\s/.test(satir) || kayitlar.at(-1).tur !== 'mesaj')) kayitlar.at(-1).mesaj += '\n' + cozMetin(satir.trim());
    else kayitlar.push({ tur: 'mesaj', dosya: null, satir: null, sutun: null, mesaj: cozMetin(satir.trim()) });
  }
  return kayitlar.slice(0, 200);
}

function arkaucOlustur({ web, dosyalar, python, betik, copeAt, pdfKaydet, dilSecildi }) {
  const onizlemeler = new Map(); // id -> html; yalnızca son 20 tanesi tutulur
  const yolu = ad => path.join(dosyalar, ad);
  const varMi = y => fs.access(y).then(() => true, () => false);

  async function yaz(yol, veri) {
    const gecici = path.join(dosyalar, `.${crypto.randomBytes(6).toString('hex')}.tmp`);
    try { await fs.writeFile(gecici, veri); await fs.rename(gecici, yol); }
    catch (e) { await fs.unlink(gecici).catch(() => {}); throw e; }
  }
  // Var olanın üzerine yazmaz; 'ad (2).xml' biçiminde boş ad bulur.
  async function yeniYaz(ad, veri) {
    ad = temizAd(ad);
    const p = path.parse(ad);
    for (let n = 2; await varMi(yolu(ad)); n++) ad = `${p.name} (${n})${p.ext}`;
    await yaz(yolu(ad), veri);
    return ad;
  }
  async function ziptenAl(veri) {
    let toplam = 0, sayi = 0, icerik;
    try {
      icerik = unzipSync(new Uint8Array(veri), { filter: f => {
        if (f.name.endsWith('/') || f.name.includes('__MACOSX') || !UZANTILAR.has(path.extname(f.name).toLowerCase())) return false;
        toplam += f.originalSize;
        if (toplam > 4 * MAX_GOVDE || ++sayi > 500) throw new Hata(413, 'Zip çok büyük');
        return true;
      } });
    } catch (e) { throw e instanceof Hata ? e : new Hata(400, 'Zip açılamadı: {0}', e.message); }
    const eklenen = [];
    for (const [ad, bayt] of Object.entries(icerik)) eklenen.push(await yeniYaz(ad, bayt));
    if (!eklenen.length) throw new Hata(400, 'Zip içinde XML veya XSLT yok');
    return eklenen;
  }
  function calistir(motor, klasor) {
    return new Promise((tamam, hata) => {
      const s = spawn(python, ['-I', '-B', '-X', 'utf8', betik, motor, klasor], { cwd: klasor, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
      const parcalar = []; let boy = 0, sure = false;
      const t = setTimeout(() => { sure = true; s.kill('SIGKILL'); }, ZAMAN_ASIMI * 1000);
      s.stderr.on('data', d => { if ((boy += d.length) < 5e6) parcalar.push(d); });
      s.on('error', () => { clearTimeout(t); hata(new Hata(500, 'XSLT motoru başlatılamadı. Uygulamayı yeniden kurmayı dene.')); });
      s.on('close', kod => {
        clearTimeout(t);
        if (sure) hata(new Hata(400, 'Dönüşüm {0} saniyede bitmedi, durduruldu. Şablonda sonsuz döngü olabilir.', ZAMAN_ASIMI));
        else tamam({ kod, stderr: Buffer.concat(parcalar).toString('utf8') });
      });
    });
  }
  async function donustur({ xml, xslt, motor }, dil) {
    const klasor = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'c2')); // 8 karakter: Windows kısa yolunda aynı kalır
    try {
      const adlar = { 'belge.xml': temizAd(xml.ad), 'sablon.xslt': temizAd(xslt.ad) };
      // xsl:import / xsl:include çalışsın diye diğer şablonlar da aynı klasöre konur.
      for (const f of await listele()) if (/\.xslt?$/i.test(f)) await fs.copyFile(yolu(f), path.join(klasor, f));
      await fs.writeFile(path.join(klasor, 'belge.xml'), xml.metin);
      await fs.writeFile(path.join(klasor, 'sablon.xslt'), xslt.metin);
      const bas = performance.now(), { kod, stderr } = await calistir(motor === 'xsltproc' ? 'libxslt' : 'saxon', klasor);
      const ms = Math.round(performance.now() - bas), mesajlar = hatalariAyikla(stderr, klasor, adlar);
      if (kod !== 0) {
        if (!mesajlar.some(m => m.tur === 'hata')) mesajlar.push({ tur: 'hata', dosya: null, satir: null, sutun: null, mesaj: cevir(dil, 'Dönüşüm başarısız (kod {0})', kod) });
        return { ok: false, mesajlar, ms };
      }
      const ham = await fs.readFile(path.join(klasor, 'cikti')), basi = ham.subarray(0, 3000).toString('latin1');
      const m = motor === 'xsltproc' && /<\?xml[^>]*encoding="([\w.-]+)"|charset="?([\w.-]+)/i.exec(basi);
      let cikti; try { cikti = new TextDecoder(m ? m[1] || m[2] : 'utf-8').decode(ham); } catch { cikti = ham.toString('utf8'); }
      const id = crypto.randomBytes(12).toString('base64url');
      onizlemeler.set(id, cikti);
      while (onizlemeler.size > 20) onizlemeler.delete(onizlemeler.keys().next().value);
      return { ok: true, mesajlar, ms, id, cikti };
    } finally { await fs.rm(klasor, { recursive: true, force: true, maxRetries: 3 }).catch(() => {}); }
  }
  async function listele() {
    return (await fs.readdir(dosyalar, { withFileTypes: true }))
      .filter(f => f.isFile() && !f.name.startsWith('.') && UZANTILAR.has(path.extname(f.name).toLowerCase()))
      .map(f => f.name).sort((a, b) => a.localeCompare(b, 'tr'));
  }

  const yanit = (kod, govde, tur, ek) => new Response(govde, { status: kod, headers: { 'Content-Type': tur, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...ek } });
  const json = (v, kod = 200) => yanit(kod, JSON.stringify(v), 'application/json; charset=utf-8');

  async function yonlendir(m, yol, istek, dil) {
    const govde = async () => { const g = Buffer.from(await istek.arrayBuffer()); if (g.length > MAX_GOVDE) throw new Hata(413, 'Dosya çok büyük (en fazla 60 MB)'); return g; };
    const sonrasi = on => yol.startsWith(on) ? yol.slice(on.length) : null;
    let ad;
    if (yol === '/api/durum') return json({ saxon: await varMi(python) });
    if (yol === '/api/dosyalar' && m === 'GET') return json(await listele());
    if (yol === '/api/donustur' && m === 'POST') return json(await donustur(JSON.parse(await govde()), dil));
    if (yol === '/api/zip' && m === 'POST') return json(await ziptenAl(await govde()));
    if ((ad = sonrasi('/api/dil/')) !== null && m === 'POST' && Object.hasOwn(DILLER, ad)) { dilSecildi(ad); return json({}); }
    if ((ad = sonrasi('/api/yeni/')) !== null && m === 'POST') return json({ ad: await yeniYaz(ad, await govde()) });
    if ((ad = sonrasi('/api/dosya/')) !== null) {
      ad = temizAd(ad);
      if (m === 'PUT') { await yaz(yolu(ad), await govde()); return json({ ad }); }
      return yanit(200, await fs.readFile(yolu(ad)).catch(() => { throw new Hata(404, 'Dosya bulunamadı'); }), 'application/octet-stream');
    }
    if ((ad = sonrasi('/api/kaldir/')) !== null && m === 'POST') {
      ad = temizAd(ad);
      if (!await varMi(yolu(ad))) throw new Hata(404, 'Dosya bulunamadı');
      await copeAt(yolu(ad));
      return json({});
    }
    if ((ad = sonrasi('/api/pdf/')) !== null && m === 'POST') {
      if (!onizlemeler.has(ad)) throw new Hata(404, 'Önizleme artık yok, yeniden dönüştür');
      return json({ kaydedildi: await pdfKaydet('c2g://app/onizleme/' + ad, (await govde()).toString()) });
    }
    if (m !== 'GET') throw new Hata(404, 'Bulunamadı');
    if ((ad = sonrasi('/onizleme/')) !== null) {
      if (!onizlemeler.has(ad)) throw new Hata(404, 'Önizleme artık yok, yeniden dönüştür');
      return yanit(200, onizlemeler.get(ad) + ONIZLEME_EK, 'text/html; charset=utf-8', { 'Content-Security-Policy': ONIZLEME_CSP });
    }
    let dosya = path.join(web, yol);
    if (path.relative(web, dosya).startsWith('..')) throw new Hata(404, 'Bulunamadı');
    if (yol.endsWith('/')) dosya = path.join(dosya, 'index.html');
    return yanit(200, await fs.readFile(dosya).catch(() => { throw new Hata(404, 'Bulunamadı'); }), (TURLER[path.extname(dosya)] || 'application/octet-stream') + '; charset=utf-8');
  }

  return async istek => {
    let dil = istek.headers.get('X-Dil'); if (!Object.hasOwn(DILLER, dil)) dil = 'tr';
    try {
      const u = new URL(istek.url);
      if (u.host !== 'app' || (istek.method !== 'GET' && istek.headers.get('X-Arac-Kutusu') !== '1')) throw new Hata(403, 'İzin yok');
      return await yonlendir(istek.method, decodeURIComponent(u.pathname), istek, dil);
    } catch (e) {
      if (!(e instanceof Hata)) console.error(e);
      return json({ hata: e instanceof Hata ? cevir(dil, e.message, ...e.deger) : cevir(dil, 'Beklenmeyen hata: {0}', e.message) }, e.kod >= 400 ? e.kod : 500);
    }
  };
}

module.exports = { arkaucOlustur };
