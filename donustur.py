"""Tek bir XSLT dönüşümü yapar (arkauc.js her dönüşümde ayrı süreç olarak çağırır).

Ayrı süreç: sonsuz döngüye giren bir XSLT uygulamayı kilitleyemez, xsl:message çıktısı stderr'den toplanır.
Kullanım: python donustur.py saxon|libxslt klasor   (klasörde belge.xml ve sablon.xslt bulunur, cikti yazılır)
"""
import os
import sys
from pathlib import Path


def kisa_yol(yol):
    """Windows'ta Türkçe karakterli kullanıcı klasörleri için ASCII kısa yol."""
    if sys.platform != "win32" or yol.isascii():
        return yol
    import ctypes
    tampon = ctypes.create_unicode_buffer(1024)
    return tampon.value if ctypes.windll.kernel32.GetShortPathNameW(yol, tampon, 1024) else yol


def saxon(xml, xslt):
    import saxonche
    with saxonche.PySaxonProcessor(license=False) as p:
        # Şablonlar internete çıkamasın; yalnızca yerel dosyalar (xsl:import vb.) okunabilsin.
        p.set_configuration_property("http://saxon.sf.net/feature/allowedProtocols", "file")
        try:
            belge = p.parse_xml(xml_file_name=xml)
            sablon = p.new_xslt30_processor().compile_stylesheet(stylesheet_file=xslt)
            return (sablon.transform_to_string(xdm_node=belge) or "").encode("utf-8")
        except saxonche.PySaxonApiError as e:
            print(e, file=sys.stderr)
            return None


def libxslt(xml, xslt):
    from lxml import etree
    cozucu = etree.XMLParser(no_network=True, huge_tree=True)
    izin = etree.XSLTAccessControl(read_network=False, write_network=False, write_file=False, create_dir=False)

    def gunluk(kayitlar, hata):
        for k in kayitlar:
            ad = os.path.basename(k.filename or "")
            if hata and k.line and ad not in ("", "<string>"):
                print(f"{ad}:{k.line}: error: {k.message}", file=sys.stderr)
            else:
                print(k.message, file=sys.stderr)

    try:
        belge = etree.parse(xml, cozucu)
        donusum = etree.XSLT(etree.parse(xslt, cozucu), access_control=izin)
        sonuc = donusum(belge)
        gunluk(donusum.error_log, False)
        return bytes(sonuc)
    except (etree.XSLTError, etree.XMLSyntaxError) as e:
        gunluk(e.error_log, True)
        if not len(e.error_log):
            print(e, file=sys.stderr)
        return None


def main(motor, klasor):
    k = Path(kisa_yol(klasor))
    sonuc = {"saxon": saxon, "libxslt": libxslt}[motor](str(k / "belge.xml"), str(k / "sablon.xslt"))
    if sonuc is None:
        return 1
    (k / "cikti").write_bytes(sonuc)
    return 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:3]))
