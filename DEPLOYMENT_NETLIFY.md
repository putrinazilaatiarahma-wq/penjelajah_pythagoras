# Panduan Pemasangan & Deployment ke Netlify — Petualangan Pythagoras Multiplayer

Aplikasi ini menggunakan arsitektur **Full-Stack Aman**:
- **Frontend**: React + Vite + Tailwind CSS + Firebase Client SDK (Auth & Realtime Database).
- **Backend Validasi & Skor**: Express (`server.ts`) saat pengembangan lokal dan **Netlify Functions** (`netlify/functions/api.ts`) saat di-deploy ke Netlify, sehingga kunci jawaban (`c`) dan perhitungan skor **tidak pernah berada di browser siswa**.
- **Aturan Keamanan**: `database.rules.json` memisahkan akses antar-guru (`teachers/{uid}`) dan melarang siswa menulis skor atau mengubah jawaban di Realtime Database.

---

## Langkah 1: Konfigurasi Firebase Console

1. Buka **Firebase Console** > pilih proyek `dunia-phytagoras`.
2. **Aktifkan Metode Login**:
   - Masuk ke **Build > Authentication > Sign-in method**.
   - Aktifkan **Email/Password** (untuk akun guru).
   - Aktifkan **Anonymous** (untuk sesi otomatis siswa tanpa registrasi).
3. **Terapkan Security Rules Realtime Database**:
   - Masuk ke **Build > Realtime Database > Rules**.
   - Salin seluruh isi file `database.rules.json` dari proyek ini dan tempelkan ke editor Rules, lalu klik **Publish**.
4. **Buat Service Account Key (Wajib untuk Validasi Backend Aman)**:
   - Masuk ke **Project settings > Service accounts**.
   - Klik **Generate new private key** > **Generate key** untuk mengunduh file `.json`.
   - Simpan isi file JSON tersebut sebagai 1 baris teks (akan dimasukkan ke environment variable Netlify).

---

## Langkah 2: Uji Coba Lokal (Opsional)

1. Instal dependensi:
   ```bash
   npm install
   ```
2. Buat file `.env` berdasarkan `.env.example` dan isi `FIREBASE_SERVICE_ACCOUNT_JSON`:
   ```env
   FIREBASE_PROJECT_ID="dunia-phytagoras"
   FIREBASE_DATABASE_URL="https://dunia-phytagoras-default-rtdb.firebaseio.com"
   FIREBASE_SERVICE_ACCOUNT_JSON='{"type":"service_account","project_id":"dunia-phytagoras",...}'
   ```
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Buka `http://localhost:3000`.

---

## Langkah 3: Deploy ke Netlify

### Cara A — Melalui GitHub + Netlify Dashboard (Disarankan)
1. Push seluruh kode proyek ke repository GitHub Anda.
2. Login ke [app.netlify.com](https://app.netlify.com) > **Add new site > Import an existing project**.
3. Hubungkan repository GitHub. Netlify akan otomatis membaca `netlify.toml`:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Functions directory**: `netlify/functions`
4. Sebelum/sesudah deploy pertama, buka **Site configuration > Environment variables**, lalu tambahkan:
   - `FIREBASE_PROJECT_ID` = `dunia-phytagoras`
   - `FIREBASE_DATABASE_URL` = `https://dunia-phytagoras-default-rtdb.firebaseio.com`
   - `FIREBASE_SERVICE_ACCOUNT_JSON` = *(tempel seluruh isi JSON Service Account Firebase Anda)*
5. Klik **Trigger deploy > Clear cache and deploy site**.
6. **Penting**: Tambahkan domain Netlify Anda (misal `nama-situs.netlify.app`) ke **Firebase Console > Authentication > Settings > Authorized domains**.

### Cara B — Melalui Netlify CLI
```bash
npm install -g netlify-cli
netlify login
netlify init
netlify env:set FIREBASE_PROJECT_ID "dunia-phytagoras"
netlify env:set FIREBASE_DATABASE_URL "https://dunia-phytagoras-default-rtdb.firebaseio.com"
netlify env:set FIREBASE_SERVICE_ACCOUNT_JSON "$(cat path/to/service-account.json)"
netlify deploy --prod
```

---

## Catatan Opsional: Firebase Cloud Functions
Jika Anda menggunakan paket Firebase **Blaze** dan ingin memindahkan endpoint `submitAnswer` ke Firebase Cloud Functions, folder `/functions` sudah disiapkan dan dapat di-deploy via:
```bash
firebase deploy --only database,functions
```
