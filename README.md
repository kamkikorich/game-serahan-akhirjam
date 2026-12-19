# Serahan Akhir Jam — Misi Lindungi Pekerja

Permainan kesedaran fiksyen mengenai peranan pemeriksaan dan penguatkuasaan PERKESO. Bukan bahan rasmi atau pengganti SOP dan latihan rasmi PERKESO.

## Keperluan

- Node.js 22 atau lebih baharu
- npm

## Mula di Codex Cloud atau komputer tempatan

```bash
npm ci
npm run dev
```

Buka alamat tempatan yang dipaparkan oleh Vite dalam Chrome atau pelayar WebGL 2.

## Bina dan semak

```bash
npm run build
npm run verify
npm run verify:missions
npm run kongsi
```

- `npm run verify` menguji binaan, kawalan, gelombang, prestasi gerombolan dan paparan telefon. Ia memerlukan Chromium.
- `npm run verify:missions` menyemak enam kes misi dalam Chromium.
- `npm run kongsi` menghasilkan satu fail HTML kendiri di `kongsi/Misi-Lindungi-Pekerja.html`.
- `kongsi/Teks-perkongsian.txt` ialah teks pengenalan ringkas untuk diedarkan bersama permainan.

## Struktur

- `src/game/` logik permainan, watak, misi dan arena.
- `src/core/` input, audio, penjana nombor rawak dan garis masa.
- `public/` tekstur permainan dan ilustrasi menu.
- `scripts/` skrip pengujian dan pembungkusan HTML.
