'use strict';
const { app, BrowserWindow, Menu, dialog, nativeTheme, protocol, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { arkaucOlustur } = require('./arkauc');
const { cevir, dilBul } = require('./web/diller.js');

const MAC = process.platform === 'darwin', WIN = process.platform === 'win32';
const ADRES = 'c2g://app/';
const KLASOR = process.env.C2G_KLASOR || path.join(app.getPath('home'), 'Convert2Gether');
const motorKok = app.isPackaged ? path.join(process.resourcesPath, 'python') : path.join(__dirname, 'motor', `${MAC ? 'mac' : 'win'}-${process.arch}`);
let pencere = null, dil = 'en';
const T = (...a) => cevir(dil, ...a);

protocol.registerSchemesAsPrivileged([{ scheme: 'c2g', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function klasoruHazirla() {
  if (fs.existsSync(KLASOR)) return;
  fs.mkdirSync(KLASOR, { recursive: true });
  const ornekler = path.join(__dirname, 'ornekler');
  for (const f of fs.readdirSync(ornekler)) fs.writeFileSync(path.join(KLASOR, f), fs.readFileSync(path.join(ornekler, f)));
}

// Menü, sayfadaki düğmenin aynısına basar; iş mantığı tek yerde kalır.
const bas = (...idler) => () => pencere && pencere.webContents.executeJavaScript(
  `for (const id of ${JSON.stringify(idler)}) { const d = document.getElementById(id); if (d) { d.click(); break; } }`, true).catch(() => {});

function menu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(MAC ? [{ label: 'Convert2Gether', submenu: [
      { role: 'about', label: T('Convert2Gether Hakkında') }, { type: 'separator' }, { role: 'hide', label: T('Gizle') }, { role: 'hideOthers', label: T('Diğerlerini Gizle') },
      { role: 'unhide', label: T('Tümünü Göster') }, { type: 'separator' }, { role: 'quit', label: T('Convert2Gether’dan Çık') }] }] : []),
    { label: T('Dosya'), submenu: [
      { label: T('Dosya Aç…'), accelerator: 'CmdOrCtrl+O', click: bas('ekle', 'open') },
      { label: T('Kaydet'), click: bas('kaydet') },
      { type: 'separator' },
      { label: T('Dosya Klasörünü Göster'), click: () => shell.openPath(KLASOR) },
      { type: 'separator' },
      MAC ? { role: 'close', label: T('Pencereyi Kapat') } : { role: 'quit', label: T('Çık') }] },
    { label: T('Düzen'), submenu: [
      { role: 'undo', label: T('Geri Al') }, { role: 'redo', label: T('Yinele') }, { type: 'separator' },
      { role: 'cut', label: T('Kes') }, { role: 'copy', label: T('Kopyala') }, { role: 'paste', label: T('Yapıştır') }, { role: 'selectAll', label: T('Tümünü Seç') }] },
    { label: T('Görünüm'), submenu: [
      { role: 'zoomIn', label: T('Yakınlaştır') }, { role: 'zoomOut', label: T('Uzaklaştır') }, { role: 'resetZoom', label: T('Gerçek Boyut') }, { type: 'separator' },
      { role: 'togglefullscreen', label: T('Tam Ekran') }] },
  ]));
}

// Önizlemeyi gizli bir pencerede PDF'e çevirir, sorulan yere kaydeder ve açar (oradan yazdırılabilir).
async function pdfKaydet(adres, ad) {
  const { filePath } = await dialog.showSaveDialog(pencere, {
    defaultPath: path.join(app.getPath('downloads'), path.basename(ad).replace(/\.xml$/i, '') + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (!filePath) return false;
  const g = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { sandbox: true, contextIsolation: true } });
  try {
    g.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    g.webContents.on('will-navigate', e => e.preventDefault());
    await g.loadURL(adres);
    await new Promise(r => setTimeout(r, 400)); // karekod gibi betikle çizilen parçalar bitsin
    fs.writeFileSync(filePath, await g.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true }));
  } finally { g.destroy(); }
  shell.openPath(filePath);
  return true;
}

function pencereAc() {
  pencere = new BrowserWindow({
    width: 1440, height: 900, minWidth: 820, minHeight: 520, title: 'Convert2Gether', show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#12171e' : '#ffffff',
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  const w = pencere.webContents;
  pencere.once('ready-to-show', () => pencere.show());
  // Pencere çerçevesi ve arka planı seçilen temaya uyar.
  w.on('did-change-theme-color', (e, renk) => {
    const m = /^#(..)(..)(..)/.exec(renk || ''); if (!m) return;
    nativeTheme.themeSource = m.slice(1).reduce((t, x) => t + parseInt(x, 16), 0) < 384 ? 'dark' : 'light';
    pencere.setBackgroundColor(renk);
  });
  w.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.on('will-navigate', e => { if (!e.url.startsWith(ADRES)) e.preventDefault(); });
  // Kaydedilmemiş değişiklik varken pencere kapanır ya da modül değişirse sorar.
  w.on('will-prevent-unload', e => {
    const sec = dialog.showMessageBoxSync(pencere, { type: 'warning', message: T('Kaydedilmemiş değişiklikler var.'), detail: T('Devam edersen kaybolurlar.'), buttons: [T('Vazgeç'), T('Kaydetmeden devam et')], defaultId: 0, cancelId: 0 });
    if (sec === 1) e.preventDefault();
  });
  pencere.on('page-title-updated', e => e.preventDefault());
  pencere.on('closed', () => { pencere = null; });
  pencere.loadURL(`${ADRES}xml/?dil=${dil}`);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (pencere) { if (pencere.isMinimized()) pencere.restore(); pencere.focus(); } });
  app.whenReady().then(() => {
    dil = dilBul(app.getPreferredSystemLanguages());
    try { klasoruHazirla(); } catch (e) { dialog.showErrorBox(T('Dosya klasörü oluşturulamadı'), `${KLASOR}\n${e.message}`); return app.quit(); }
    protocol.handle('c2g', arkaucOlustur({
      web: path.join(__dirname, 'web'), dosyalar: KLASOR,
      python: WIN ? path.join(motorKok, 'python.exe') : path.join(motorKok, 'bin', 'python3.13'),
      betik: path.join(app.isPackaged ? process.resourcesPath : __dirname, 'donustur.py'),
      copeAt: yol => shell.trashItem(yol), pdfKaydet,
      dilSecildi: d => { if (d !== dil) { dil = d; menu(); } },
    }));
    // Yalnızca panoya yazmaya izin var (JSON modülündeki Kopyala).
    session.defaultSession.setPermissionRequestHandler((w, izin, geri) => geri(izin === 'clipboard-sanitized-write'));
    menu(); pencereAc();
    app.on('activate', () => { if (!pencere) pencereAc(); });
  });
  app.on('window-all-closed', () => { if (!MAC) app.quit(); });
}
