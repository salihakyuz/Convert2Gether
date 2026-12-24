// Seçili dil. Her sayfanın <head> bölümünde diller.js'ten sonra yüklenir. T('Türkçe metin', değerler…) çeviriyi verir.
const dil = {
  simdiki: 'tr', sabit: [],
  baslat() {
    let d; try { d = localStorage.getItem('dil'); } catch {}
    if (!Object.hasOwn(DILLER, d)) {
      // 1.0.1 ve öncesini kullananlar Türkçe kalır; yeni kullanıcı sistem dilinde başlar (ana.js adrese ekler).
      let eski = false; try { eski = localStorage.length > 0; } catch {}
      d = eski ? 'tr' : dilBul([new URLSearchParams(location.search).get('dil') || navigator.language]);
      try { localStorage.setItem('dil', d); } catch {}
    }
    this.simdiki = d; document.documentElement.lang = d; this.bildir();
  },
  // Menü ve pencereler de aynı dile geçsin.
  bildir() { fetch('/api/dil/' + this.simdiki, { method: 'POST', headers: { 'X-Arac-Kutusu': '1' } }).catch(() => {}); },
  // Sayfada hazır duran metinleri bir kez toplar; sonradan üretilenleri sayfanın kendisi yazar.
  topla(kok) {
    const ekle = (metin, yaz) => { const k = metin && metin.trim(); if (k && Object.hasOwn(SOZLUK, k)) this.sabit.push(() => yaz(metin.replace(k, () => T(k)))); };
    const g = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT);
    for (let n; (n = g.nextNode());) if (n.parentNode.nodeName !== 'SCRIPT') { const dugum = n; ekle(n.data, m => { dugum.data = m; }); }
    for (const e of kok.querySelectorAll('[title], [aria-label]')) for (const o of ['title', 'aria-label']) ekle(e.getAttribute(o), m => e.setAttribute(o, m));
    this.yaz();
  },
  yaz() { for (const f of this.sabit) f(); },
  sec(d) {
    this.simdiki = d; document.documentElement.lang = d; try { localStorage.setItem('dil', d); } catch {}
    this.yaz(); this.bildir(); dispatchEvent(new Event('dil'));
  },
};
const T = (anahtar, ...deger) => cevir(dil.simdiki, anahtar, ...deger);
dil.baslat();
