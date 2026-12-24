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

  // Sağ üstteki açılır listeler: dil ve tema
  function secici({ id, ad, secenekler, simdiki, simge, etiket, sec }) {
    const dugme = document.createElement('button'), menu = document.createElement('div'), yazi = document.createElement('span');
    const yenile = () => {
      dugme.replaceChildren(simge(simdiki()), yazi);
      if (etiket) yazi.textContent = etiket();
      for (const b of menu.children) b.setAttribute('aria-checked', b.dataset.sec === simdiki());
    };
    yazi.textContent = ad;
    dugme.id = id + 'Dugme'; dugme.className = 'secici'; dugme.type = 'button'; dugme.title = ad;
    dugme.setAttribute('aria-haspopup', 'menu'); dugme.popoverTargetElement = menu;
    dugme.style.anchorName = menu.style.positionAnchor = '--' + id; // liste düğmenin altında açılır
    menu.id = id + 'Menu'; menu.className = 'secimler'; menu.popover = 'auto'; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', ad);
    for (const [k, metin] of Object.entries(secenekler)) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.sec = k; b.setAttribute('role', 'menuitemradio');
      if (id === 'tema') b.append(simge(k)); else b.lang = k;
      b.append(metin);
      b.onclick = () => { sec(k); yenile(); menu.hidePopover(); };
      menu.append(b);
    }
    menu.ontoggle = e => { if (e.newState === 'open') menu.querySelector('[aria-checked=true]').focus(); };
    menu.onkeydown = e => {
      const yon = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!yon) return;
      e.preventDefault();
      const l = [...menu.children]; l[(l.indexOf(document.activeElement) + yon + l.length) % l.length].focus();
    };
    addEventListener('blur', () => menu.hidePopover()); // önizlemeye tıklayınca da kapansın
    nav.append(dugme, menu); yenile();
  }
  const renk = t => { const r = document.createElement('span'); r.className = 'renk'; r.dataset.tema = t; return r; };
  const kure = () => { const s = document.createElement('span'); s.className = 'kure'; s.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><ellipse cx="8" cy="8" rx="2.8" ry="6.5"/><path d="M1.5 8h13"/></svg>'; return s; };
  secici({ id: 'dil', ad: 'Dil', secenekler: DILLER, simdiki: () => dil.simdiki, simge: kure, etiket: () => DILLER[dil.simdiki], sec: k => dil.sec(k) });
  secici({ id: 'tema', ad: 'Tema', secenekler: TEMALAR, simdiki: () => tema.simdiki(), simge: renk, sec: k => tema.sec(k) });
  document.body.prepend(nav);
  dil.topla(document.body);
}
