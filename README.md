<p align="center"><img src="docs/ikon.png" width="128" alt="Convert2Gether"></p>
<h1 align="center">Convert2Gether</h1>
<p align="center">
  UBL e-fatura XML/XSLT ve JSON dosyalarını açan, düzenleyen ve önizleyen masaüstü uygulaması.<br>
  A desktop app to open, edit and preview UBL e-invoice XML/XSLT and JSON files.
</p>
<p align="center"><b><a href="#türkçe">Türkçe</a> · <a href="#english">English</a> · <a href="https://github.com/salihakyuz/Convert2Gether/releases/latest">İndir / Download</a></b></p>

![Fatura XML'i solda, önizlemesi sağda / Invoice XML on the left, preview on the right](docs/fatura.png)

## Türkçe

### İndir ve aç

| Sistem | Dosya |
|---|---|
| Windows (64 bit) | [Convert2Gether-1.0.1-win-x64.exe](https://github.com/salihakyuz/Convert2Gether/releases/download/v1.0.1/Convert2Gether-1.0.1-win-x64.exe) |
| Mac (Apple çipli, macOS 13+) | [Convert2Gether-1.0.1-mac-arm64.dmg](https://github.com/salihakyuz/Convert2Gether/releases/download/v1.0.1/Convert2Gether-1.0.1-mac-arm64.dmg) |

Python, Java veya başka bir program kurmak gerekmez.

**Windows:** Dosyaya çift tıkla. Mavi uyarı çıkarsa **Ek bilgi > Yine de çalıştır** de. Program kurulup açılır, masaüstüne kısayolu gelir.

**Mac:** Dosyaya çift tıkla, simgeyi **Applications** klasörüne sürükle ve oradan aç. Mac engellerse **Sistem Ayarları > Gizlilik ve Güvenlik > Yine de Aç** de.

Uyarı yalnızca ilk açılışta çıkar; sebebi uygulamanın ücretli bir sertifikayla imzalı olmamasıdır. Windows sürümü henüz gerçek bir Windows bilgisayarda denenmedi. Sorun yaşarsan [bildir](https://github.com/salihakyuz/Convert2Gether/issues).

### Kullanım

1. XML, XSLT veya zip dosyanı pencereye bırak ya da **Dosya ekle**'ye bas.
2. Faturanın içinde XSLT gömülüyse önizleme sağda kendiliğinden açılır. Değilse üstteki **XSLT** listesinden şablon seç.
3. XML'i veya XSLT'yi düzenle, önizleme yazdıkça güncellenir.
4. **Kaydet**, **Yazdır / PDF** veya **HTML indir** ile sonucu al.

**XML / XSLT modülü**
- Dosyaları açarken girintili gösterir
- Faturaya gömülü XSLT'yi çıkarır, düzenlenmiş halini geri gömer
- Saxon (XSLT 1.0–3.0) ve libxslt (1.0) motorları
- Hataları satır numarasıyla gösterir
- XPath araması, belge özeti ve yapı ağacı

**JSON modülü**
- JSON'u açılıp kapanan ağaç olarak gösterir, düzenli halini kopyalar veya indirir

**Temalar:** Sağ üstteki **Tema** düğmesinden Açık, Koyu, Mor veya Kahverengi seçilir. Son seçtiğin tema hatırlanır.

| XSLT düzenleme (koyu tema) | JSON |
|---|---|
| ![XSLT düzenleme](docs/xslt.png) | ![JSON görüntüleme](docs/json.png) |

| Mor tema | Kahverengi tema |
|---|---|
| ![Mor tema](docs/mor.png) | ![Kahverengi tema](docs/kahverengi.png) |

### Nasıl çalışır?

Eklediğin dosyalar kullanıcı klasöründeki `Convert2Gether` klasörüne kopyalanır, **Kaydet** bu kopyaya yazar. Dönüşümü uygulamanın içindeki Saxon veya libxslt yapar. Uygulama internet bağlantısı kullanmaz ve port açmaz, belgelerin bilgisayarında kalır.

### Kaynaktan çalıştırma

[Node.js](https://nodejs.org) gerekir. Motorları indiren betik bash ve Python 3 (pip) kullanır; paketleme şu ana kadar yalnızca Mac'te denendi.

```bash
git clone https://github.com/salihakyuz/Convert2Gether.git
cd Convert2Gether
npm install
node node_modules/electron/install.js
npm run hazirla   # XSLT motorlarını indirir
npm start         # uygulamayı açar
npm run mac       # dist/ altına .dmg
npm run win       # dist/ altına .exe
```

## English

### Download and open

| System | File |
|---|---|
| Windows (64-bit) | [Convert2Gether-1.0.1-win-x64.exe](https://github.com/salihakyuz/Convert2Gether/releases/download/v1.0.1/Convert2Gether-1.0.1-win-x64.exe) |
| Mac (Apple silicon, macOS 13+) | [Convert2Gether-1.0.1-mac-arm64.dmg](https://github.com/salihakyuz/Convert2Gether/releases/download/v1.0.1/Convert2Gether-1.0.1-mac-arm64.dmg) |

You don't need to install Python, Java or anything else. The interface is in Turkish.

**Windows:** Double-click the file. If a blue warning appears, choose **More info > Run anyway**. The app installs, opens and adds a desktop shortcut.

**Mac:** Double-click the file, drag the icon to **Applications** and open it from there. If macOS blocks it, go to **System Settings > Privacy & Security > Open Anyway**.

The warning appears only the first time, because the app is not signed with a paid certificate. The Windows version has not been tested on a real Windows computer yet. Please [report](https://github.com/salihakyuz/Convert2Gether/issues) any problem.

### Usage

1. Drop an XML, XSLT or zip file on the window, or click **Dosya ekle** (Add file).
2. If the invoice has an embedded XSLT, the preview opens on the right. If not, pick a stylesheet from the **XSLT** list at the top.
3. Edit the XML or XSLT; the preview updates as you type.
4. Use **Kaydet** (Save), **Yazdır / PDF** (Print / PDF) or **HTML indir** (Download HTML).

**XML / XSLT module**
- Shows files indented when you open them
- Extracts the XSLT embedded in an invoice and embeds the edited version back
- Saxon (XSLT 1.0–3.0) and libxslt (1.0) engines
- Shows errors with line numbers
- XPath search, document summary and structure tree

**JSON module**
- Shows JSON as a collapsible tree, and copies or downloads the formatted version

**Themes:** Pick Açık (Light), Koyu (Dark), Mor (Purple) or Kahverengi (Brown) from the **Tema** button at the top right. The app remembers your last choice.

### How it works

Files you add are copied to the `Convert2Gether` folder in your home folder, and **Kaydet** (Save) writes to that copy. The bundled Saxon or libxslt engine runs the transform. The app does not use the internet or open a port, so your documents stay on your computer.

### Run from source

You need [Node.js](https://nodejs.org). The script that downloads the engines uses bash and Python 3 (pip). Packaging has only been tried on a Mac so far.

```bash
git clone https://github.com/salihakyuz/Convert2Gether.git
cd Convert2Gether
npm install
node node_modules/electron/install.js
npm run hazirla   # downloads the XSLT engines
npm start         # opens the app
npm run mac       # .dmg in dist/
npm run win       # .exe in dist/
```

## Kullanılan yazılımlar / Built with

[Electron](https://www.electronjs.org) · [SaxonC-HE](https://www.saxonica.com) · [lxml / libxslt](https://lxml.de) · [CodeMirror 5](https://codemirror.net/5/) · [fflate](https://github.com/101arrowz/fflate)
