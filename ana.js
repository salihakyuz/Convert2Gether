'use strict';
const { app, BrowserWindow, Menu, dialog, nativeTheme, protocol, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { arkaucOlustur } = require('./arkauc');

const MAC = process.platform === 'darwin', WIN = process.platform === 'win32';
const ADRES = 'c2g://app/';
const KLASOR = process.env.C2G_KLASOR || path.join(app.getPath('home'), 'Convert2Gether');
const motorKok = app.isPackaged ? path.join(process.resourcesPath, 'python') : path.join(__dirname, 'motor', `${MAC ? 'mac' : 'win'}-${process.arch}`);
let pencere = null;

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
      { role: 'about', label: 'Convert2Gether Hakkında' }, { type: 'separator' }, { role: 'hide', label: 'Gizle' }, { role: 'hideOthers', label: 'Diğerlerini Gizle' },
      { role: 'unhide', label: 'Tümünü Göster' }, { type: 'separator' }, { role: 'quit', label: 'Convert2Gether’dan Çık' }] }] : []),
    { label: 'Dosya', submenu: [
      { label: 'Dosya Aç…', accelerator: 'CmdOrCtrl+O', click: bas('ekle', 'open') },
      { label: 'Kaydet', click: bas('kaydet') },
      { type: 'separator' },
      { label: 'Dosya Klasörünü Göster', click: () => shell.openPath(KLASOR) },
      { type: 'separator' },
      MAC ? { role: 'close', label: 'Pencereyi Kapat' } : { role: 'quit', label: 'Çık' }] },
    { label: 'Düzen', submenu: [
      { role: 'undo', label: 'Geri Al' }, { role: 'redo', label: 'Yinele' }, { type: 'separator' },
      { role: 'cut', label: 'Kes' }, { role: 'copy', label: 'Kopyala' }, { role: 'paste', label: 'Yapıştır' }, { role: 'selectAll', label: 'Tümünü Seç' }] },
    { label: 'Görünüm', submenu: [
      { role: 'zoomIn', label: 'Yakınlaştır' }, { role: 'zoomOut', label: 'Uzaklaştır' }, { role: 'resetZoom', label: 'Gerçek Boyut' }, { type: 'separator' },
      { role: 'togglefullscreen', label: 'Tam Ekran' }] },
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
    const sec = dialog.showMessageBoxSync(pencere, { type: 'warning', message: 'Kaydedilmemiş değişiklikler var.', detail: 'Devam edersen kaybolurlar.', buttons: ['Vazgeç', 'Kaydetmeden devam et'], defaultId: 0, cancelId: 0 });
    if (sec === 1) e.preventDefault();
  });
  pencere.on('page-title-updated', e => e.preventDefault());
  pencere.on('closed', () => { pencere = null; });
  pencere.loadURL(ADRES + 'xml/');
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (pencere) { if (pencere.isMinimized()) pencere.restore(); pencere.focus(); } });
  app.whenReady().then(() => {
    try { klasoruHazirla(); } catch (e) { dialog.showErrorBox('Dosya klasörü oluşturulamadı', `${KLASOR}\n${e.message}`); return app.quit(); }
    protocol.handle('c2g', arkaucOlustur({
      web: path.join(__dirname, 'web'), dosyalar: KLASOR,
      python: WIN ? path.join(motorKok, 'python.exe') : path.join(motorKok, 'bin', 'python3.13'),
      betik: path.join(app.isPackaged ? process.resourcesPath : __dirname, 'donustur.py'),
      copeAt: yol => shell.trashItem(yol), pdfKaydet,
    }));
    // Yalnızca panoya yazmaya izin var (JSON modülündeki Kopyala).
    session.defaultSession.setPermissionRequestHandler((w, izin, geri) => geri(izin === 'clipboard-sanitized-write'));
    menu(); pencereAc();
    app.on('activate', () => { if (!pencere) pencereAc(); });
  });
  app.on('window-all-closed', () => { if (!MAC) app.quit(); });
}
