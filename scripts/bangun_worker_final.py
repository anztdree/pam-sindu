#!/usr/bin/env python3
"""Bangun cf-website/worker.js dari cf-website/public/index.html.

Worker menyajikan seluruh situs dari satu berkas: halaman depan tertanam
sebagai base64 di konstanta INDEX_B64. Setiap kali public/index.html diedit,
jalankan skrip ini SEBELUM deploy — kalau tidak, situs tetap menyajikan
halaman versi lama (inilah penyebab "rincian titip tidak tampil" 24/12/2026).

Pemakaian:  python3 scripts/bangun_worker_final.py
"""
import base64
import re
import sys
from pathlib import Path

AKAR = Path(__file__).resolve().parent.parent
PUB = AKAR / "cf-website" / "public" / "index.html"
WORKER = AKAR / "cf-website" / "worker.js"

html = PUB.read_text(encoding="utf-8")
b64 = base64.b64encode(html.encode("utf-8")).decode("ascii")

worker = WORKER.read_text(encoding="utf-8")
baru, jumlah = re.subn(
    r'const INDEX_B64 = "[A-Za-z0-9+/=]*";',
    f'const INDEX_B64 = "{b64}";',
    worker,
    count=1,
)
if jumlah != 1:
    sys.exit("GAGAL: penugasan INDEX_B64 tidak ketemu / lebih dari satu")

WORKER.write_text(baru, encoding="utf-8")
print(f"OK: {len(html)} karakter html -> {len(b64)} karakter base64 tertanam di {WORKER.name}")
print("Cek cepat:", "Uang diterima (titip uang)" in html and "belum tuntas" in html and "bulan tercatat" not in html and "titip ADA & tabel riwayat memang sudah dihapus" or "PERIKSA MANUAL")
