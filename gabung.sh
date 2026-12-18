#!/bin/sh
# Gabungkan semua file apps-script/*.gs menjadi satu file apps-script-gabungan/Code.gs
cd "$(dirname "$0")"
mkdir -p apps-script-gabungan
{
  echo "/**"
  echo " * EMBEGEH — SEMUA KODE SERVER DALAM SATU FILE"
  echo " * File ini dibuat otomatis dari folder apps-script/. Salin seluruh isinya ke Code.gs di Apps Script."
  echo " */"
  for f in Config Db Auth Code Master Transaksi Realisasi Nota Invoice Arsip Setup Migrasi; do
    echo; echo "// ======================================================================"
    echo "// $f.gs"; echo "// ======================================================================"
    cat "apps-script/$f.gs"
  done
} > apps-script-gabungan/Code.gs
cp apps-script/appsscript.json apps-script-gabungan/
echo "Selesai: apps-script-gabungan/Code.gs"
