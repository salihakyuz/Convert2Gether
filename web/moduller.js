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

  // Sağ üstteki tema seçici
  const dugme = document.createElement('button'), menu = document.createElement('div');
  const renk = t => { const r = document.createElement('span'); r.className = 'renk'; r.dataset.tema = t; return r; };
  const yenile = () => {
    const t = tema.simdiki();
    dugme.replaceChildren(renk(t), 'Tema'); dugme.title = 'Tema: ' + TEMALAR[t];
    for (const b of menu.children) b.setAttribute('aria-checked', b.dataset.sec === t);
  };
  dugme.id = 'temaDugme'; dugme.type = 'button'; dugme.setAttribute('aria-haspopup', 'menu'); dugme.popoverTargetElement = menu;
  menu.id = 'temaMenu'; menu.popover = 'auto'; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Tema');
  for (const [t, ad] of Object.entries(TEMALAR)) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.sec = t; b.setAttribute('role', 'menuitemradio'); b.append(renk(t), ad);
    b.onclick = () => { tema.sec(t); yenile(); menu.hidePopover(); };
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
  document.body.prepend(nav);
}
