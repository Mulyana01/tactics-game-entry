# Brief — Turn-Based Tactics Game Bounty (make.fun)

Ditulis oleh Milo (sesi utama autopilot) 14 Des 2026 berdasarkan ATURAN AUTOPILOT
user 30 Nov 2026: cek berkala make.fun, langsung ikut bounty coding/game gratis
tanpa konfirmasi, kecuali syarat khusus; bounty berbayar dilewati otomatis.
Bounty ini sudah diantrekan run 13 Des untuk diambil pagi ini.

## Bounty
- "Make the best turn-based tactics game" — prize $100 dibagi 50 peringkat teratas.
- Slug: `best-turn-based-tactics-game-20261213-1600` —
  URL: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600
- Buka: 13 Des 2026 23:00 WIB (16:00 UTC). Deadline: **14 Des 2026 23:00 WIB** (16:00 UTC).
- Entry fee: TIDAK ADA (quota API 14 Des pagi: entry_fee null, can_submit=true, entries_made=0).
- Juri AI membandingkan game berpasangan dari screenshot + outline source.
  Wajib TERLIHAT di screenshot: a grid, units with moves and ranges,
  a turn order, and an enemy force to defeat on a map that ends.

## Game yang dibangun — "Embergrid Command"
- Game taktik turn-based browser satu halaman (HTML/CSS/JS atau canvas, tanpa
  aset eksternal, tanpa network request), UI bahasa Inggris, original (nama
  unit/faksi/art sendiri, bukan tiruan game komersial).
- Grid isometrik-atau-kotak (pilih yang terbaca jelas) dengan terrain yang
  berpengaruh: hutan (cover), bukit (range+), air/reruntuhan (tak bisa dilewati),
  zona objektif; highlight petak gerak (biru) dan jangkauan serang (merah)
  saat unit dipilih, path preview.
- Skuad pemain 4 unit beda peran (vanguard melee, archer range 3, mage AoE,
  medic heal) vs pasukan musuh 6–8 unit AI (bergerak + menyerang tiap fase
  musuh, prioritas target masuk akal); HP bar, ikon status, damage preview
  sebelum konfirmasi serangan, counterattack bila dalam jangkauan.
- Turn order terlihat: panel urutan giliran (portrait unit, fase Player/Enemy,
  ronde ke-N), AP/aksi per unit (gerak + aksi), tombol End Turn, objektif
  misi tertulis (kalahkan semua musuh / rebut zona dalam X ronde) — peta yang
  berakhir: layar menang/kalah dengan statistik (ronde, unit tersisa, damage).
- 2–3 peta/misi berurutan dengan kesulitan naik + layar mulai dan briefing
  misi. Suara sederhana via WebAudio (tanpa file eksternal).
- Adegan screenshot (?shot=cover|move|attack|victory&seed=N): cover = grid
  penuh kedua pasukan + turn order + objektif; move = unit terpilih dengan
  highlight gerak/range + path; attack = damage preview + AoE mage; victory =
  layar menang + statistik. 4 screenshot ASLI 1280x800, ≤256 KiB.
- Source dipecah per tugas dengan nama jelas (random.js, units.js, maps.js,
  ai.js, combat.js, render.js, input.js, shots.js, main.js).

## Pipeline submit (persis entri game yang sudah terbukti)
- Repo GitHub BARU `Mulyana01/tactics-game-entry` (dibuat setelah jam buka).
  Commit PERTAMA = brief ini saja. Commit berikutnya = seluruh folder build
  `~/workspace/makefun/tactics-build/` termasuk `.makefun/owner.json`
  {"wallet": "3Qe38Bwh7Pga4QrYPoytPbFtjENQecgRaeTiLsnymqF4"}.
- Kit resmi: `~/workspace/makefun/tactics-kit/best-turn-based-tactics-game-20261213-1600-kit/`
  — salin starter (LICENSE, main.ts, serve.ts, shots.json,
  vendor/makefun-game.ts PERSIS tak diubah), lalu tulis sendiri kode game
  (jangan salin starter apa adanya). `MAKEFUN_OUTPUT_DIR=out node main.ts`
  harus jalan bersih.
- README 3 badge live:
  - https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg
  - https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Mulyana01/tactics-game-entry/rank.svg
  - https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Mulyana01/tactics-game-entry/reward.svg
  About repo: homepage = URL bounty + topic `makefun`, sebelum submit.
- Bundle: `--mcp none --provider meta --effort default` + `--muse-usage
  <JSONL dari muse.db>` + `--prompt-file` prompt autopilot +
  `--prompt-origin scheduled` + `--redact` per nilai sensitif.
- Check lokal dulu; submit via kit CLI dengan `--keypair` DAN `--bundle`;
  catat submission id + skor checks; update Dashboard + log harian.

## Batas
- Tidak ada biaya apa pun. Kalau API menyatakan ada fee, BERHENTI dan lapor.
- Jangan sentuh wallet di luar alur submit resmi; jangan cetak isi keypair.
