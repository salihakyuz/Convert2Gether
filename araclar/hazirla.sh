#!/bin/bash
# XSLT motorunu (gömülü Python + Saxon + libxslt) motor/ altına indirir. Kullanım: araclar/hazirla.sh mac-arm64 win-x64
set -euo pipefail
cd "$(dirname "$0")/.."
SURUM=3.13.18 ETIKET=20261215 SAXON=13.1.1 LXML=6.2.1
kur() {
  local ad=$1 hedef=$2 platform=$3 sha=$4 gecici paketler x haric=()
  if [ -e "motor/$ad" ]; then echo "motor/$ad zaten var. Yeniden kurmak için önce onu taşı ya da sil."; return; fi
  gecici=$(mktemp -d)
  curl -fsSL -o "$gecici/python.tar.gz" "https://github.com/astral-sh/python-build-standalone/releases/download/$ETIKET/cpython-$SURUM%2B$ETIKET-$hedef-install_only_stripped.tar.gz"
  echo "$sha  $gecici/python.tar.gz" | shasum -a 256 -c - >/dev/null
  # Çalışırken gerekmeyen parçalar hiç çıkarılmaz
  for x in include share tcl libs Scripts 'lib/tcl*' 'lib/tk*' 'lib/itcl*' 'lib/thread*' 'lib/libtcl*' 'lib/libtk*' lib/pkgconfig; do haric+=(--exclude "python/$x"); done
  for x in test idlelib tkinter turtledemo ensurepip site-packages; do haric+=(--exclude "python/Lib/$x" --exclude "python/lib/python3.13/$x"); done
  tar xzf "$gecici/python.tar.gz" -C "$gecici" "${haric[@]}"
  if [[ $ad == win-* ]]; then paketler="$gecici/python/Lib/site-packages"; else paketler="$gecici/python/lib/python3.13/site-packages"; fi
  python3 -m pip install --quiet --disable-pip-version-check --no-deps --no-compile --only-binary=:all: --python-version 3.13 --platform "$platform" --target "$paketler" "saxonche==$SAXON" "lxml==$LXML"
  mkdir -p motor; mv "$gecici/python" "motor/$ad"
  echo "$ad: $(du -sh "motor/$ad" | cut -f1)"
}
for p in "$@"; do case $p in
  mac-arm64) kur $p aarch64-apple-darwin macosx_11_0_arm64 d48c41b0e03bb060c3a87e18b00e4b1947671fb0286fa6c9066e1637f40c82c8 ;;
  win-x64) kur $p x86_64-pc-windows-msvc win_amd64 8eeb270d51cc9cd544cb6c314719f170b251859b61016ec7915494d016ef5932 ;;
  *) echo "Bilinmeyen hedef: $p"; exit 1 ;;
esac; done
