// Seçili temayı sayfa çizilmeden önce uygular (her sayfanın <head> bölümünde yüklenir). Renkler ortak.css'te.
const TEMALAR = { acik: 'Açık', koyu: 'Koyu', 'acik-mor': 'Açık mor', mor: 'Koyu mor', 'acik-kahverengi': 'Açık kahverengi', kahverengi: 'Koyu kahverengi' };
const tema = {
  simdiki() {
    let t; try { t = localStorage.getItem('tema'); } catch {}
    return Object.hasOwn(TEMALAR, t) ? t : matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik';
  },
  uygula(t) {
    document.documentElement.dataset.tema = t;
    // Pencere çerçevesi bu renge uyar (ana.js).
    let m = document.querySelector('meta[name=theme-color]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.append(m); }
    m.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  },
  sec(t) { try { localStorage.setItem('tema', t); } catch {} this.uygula(t); },
};
tema.uygula(tema.simdiki());
