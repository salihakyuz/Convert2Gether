// Yeni modül eklemek: web/ altında klasörünü aç, buraya bir satır ekle, sayfasına bu dosyayı <script> ile koy.
const MODULLER = [
  { yol: '/json/', ad: 'JSON' },
  { yol: '/xml/', ad: 'XML / XSLT' },
];
{
  const nav = document.createElement('nav');
  nav.className = 'moduller';
  nav.setAttribute('aria-label', 'Modüller');
  for (const m of MODULLER) {
    const a = document.createElement('a');
    a.href = m.yol; a.textContent = m.ad;
    if (location.pathname.startsWith(m.yol)) a.setAttribute('aria-current', 'page');
    nav.append(a);
  }
  document.body.prepend(nav);
}
