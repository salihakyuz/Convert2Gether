<p align="center"><img src="docs/icon.png" width="128" alt="Convert2Gether"></p>
<h1 align="center">Convert2Gether</h1>
<p align="center">A desktop app to open, edit and preview UBL e-invoice XML/XSLT and JSON files.</p>
<p align="center"><b><a href="https://github.com/salihakyuz/Convert2Gether/releases/latest">Download</a> · <a href="#türkçe">Türkçe açıklama</a></b></p>

![An invoice XML on the left and its preview on the right](docs/invoice.png)

## Download and open

| System | File |
|---|---|
| Windows (64-bit) | [Convert2Gether-1.0.2-win-x64.exe](https://github.com/salihakyuz/Convert2Gether/releases/download/v1.0.2/Convert2Gether-1.0.2-win-x64.exe) |
| Mac (Apple silicon, macOS 13+) | [Convert2Gether-1.0.2-mac-arm64.dmg](https://github.com/salihakyuz/Convert2Gether/releases/download/v1.0.2/Convert2Gether-1.0.2-mac-arm64.dmg) |

You don't need to install Python, Java or anything else.

**Windows:** Double-click the file. If a blue warning appears, choose **More info > Run anyway**. The app installs, opens and adds a desktop shortcut.

**Mac:** Double-click the file, drag the icon to **Applications** and open it from there. If macOS blocks it, go to **System Settings > Privacy & Security > Open Anyway**.

The warning appears because the app is not signed with a paid certificate. The Windows version has not been tested on a real Windows computer yet. Please [report](https://github.com/salihakyuz/Convert2Gether/issues) any problem.

## Usage

1. Drop an XML, XSLT or zip file on the window, or click **Add file**.
2. If the invoice has an embedded XSLT, the preview opens on the right. If not, pick a stylesheet from the **XSLT** list at the top.
3. Edit the XML or XSLT. The preview updates as you type.
4. Use **Save**, **Print / PDF** or **Download HTML**.

**XML / XSLT module**
- Shows files indented when you open them
- Extracts the XSLT embedded in an invoice and embeds the edited version back
- Saxon (XSLT 1.0–3.0) and libxslt (1.0) engines
- Shows errors with line numbers
- XPath search, document summary and structure tree

**JSON module**
- Shows JSON as a collapsible tree, and copies or downloads the formatted version

**Languages and themes**
- English, Turkish, Chinese, Hindi and Spanish
- Light and dark versions of the default, purple and brown themes
- Pick both at the top right. The app remembers your last choice.

## Screenshots

| Editing an XSLT, language menu open | JSON |
|---|---|
| ![XSLT editor in the dark theme with the language menu open](docs/xslt.png) | ![JSON shown as a tree](docs/json.png) |

| Light purple | Dark purple |
|---|---|
| ![Light purple theme](docs/theme-light-purple.png) | ![Dark purple theme](docs/theme-dark-purple.png) |

| Light brown | Dark brown |
|---|---|
| ![Light brown theme](docs/theme-light-brown.png) | ![Dark brown theme](docs/theme-dark-brown.png) |

## How it works

Files you add are copied to the `Convert2Gether` folder in your home folder, and **Save** writes to that copy. The bundled Saxon or libxslt engine runs the transform. The app does not use the internet or open a port, so your documents stay on your computer.

## Run from source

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

Built with [Electron](https://www.electronjs.org), [SaxonC-HE](https://www.saxonica.com), [lxml / libxslt](https://lxml.de), [CodeMirror 5](https://codemirror.net/5/) and [fflate](https://github.com/101arrowz/fflate).

## License

[MIT](LICENSE). The bundled third-party components keep their own licenses.

Ideas and bug reports are welcome in [Issues](https://github.com/salihakyuz/Convert2Gether/issues).

---

## Türkçe

UBL e-fatura XML/XSLT ve JSON dosyalarını açan, düzenleyen ve önizleyen masaüstü uygulaması.

### İndir ve aç

Yukarıdaki [indirme tablosundan](#download-and-open) Windows için `.exe`, Apple çipli Mac için `.dmg` dosyasını indir. Python, Java veya başka bir program kurmak gerekmez.

**Windows:** Dosyaya çift tıkla. Mavi uyarı çıkarsa **Ek bilgi > Yine de çalıştır** de. Program kurulup açılır, masaüstüne kısayolu gelir.

**Mac:** Dosyaya çift tıkla, simgeyi **Applications** klasörüne sürükle ve oradan aç. Mac engellerse **Sistem Ayarları > Gizlilik ve Güvenlik > Yine de Aç** de.

Uyarının sebebi uygulamanın ücretli bir sertifikayla imzalı olmamasıdır. Windows sürümü henüz gerçek bir Windows bilgisayarda denenmedi. Sorun yaşarsan [bildir](https://github.com/salihakyuz/Convert2Gether/issues).

### Kullanım

1. XML, XSLT veya zip dosyanı pencereye bırak ya da **Dosya ekle**'ye bas.
2. Faturanın içinde XSLT gömülüyse önizleme sağda kendiliğinden açılır. Değilse üstteki **XSLT** listesinden şablon seç.
3. XML'i veya XSLT'yi düzenle, önizleme yazdıkça güncellenir.
4. **Kaydet**, **Yazdır / PDF** veya **HTML indir** ile sonucu al.

**XML / XSLT modülü** dosyaları girintili gösterir, faturaya gömülü XSLT'yi çıkarıp geri gömer, hataları satır numarasıyla gösterir. XPath araması, belge özeti ve yapı ağacı vardır.

**JSON modülü** JSON'u açılıp kapanan ağaç olarak gösterir, düzenli halini kopyalar veya indirir.

**Dil ve tema** sağ üstten seçilir ve hatırlanır. Diller: Türkçe, İngilizce, Çince, Hintçe, İspanyolca. Varsayılan, mor ve kahverengi temaların açık ve koyu halleri vardır.

### Nasıl çalışır?

Eklediğin dosyalar kullanıcı klasöründeki `Convert2Gether` klasörüne kopyalanır, **Kaydet** bu kopyaya yazar. Dönüşümü uygulamanın içindeki Saxon veya libxslt yapar. Uygulama internet bağlantısı kullanmaz ve port açmaz, belgelerin bilgisayarında kalır.

Kaynaktan çalıştırmak için [Run from source](#run-from-source) bölümündeki komutları kullan.

### Lisans

[MIT](LICENSE): serbestçe kullanabilir, değiştirebilir ve dağıtabilirsin. Uygulamanın içindeki üçüncü taraf bileşenler kendi lisanslarıyla gelir.
