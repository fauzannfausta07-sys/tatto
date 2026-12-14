# INKFORM — Tattoo Appointment Starter

Starter website appointment tattoo dengan React + Vite + Supabase.

## Fitur awal
- Form data customer, detail tattoo, preferensi jadwal, dan informasi kesehatan yang relevan.
- Upload bukti DP (JPG/PNG/WEBP/PDF, maksimal 5 MB).
- Booking masuk dengan status `pending`; admin menyetujui/menolak secara manual.
- Admin login dan dashboard untuk melihat booking, membuka bukti DP melalui signed URL, dan mengubah status.
- RLS: customer tidak dapat membaca booking atau bukti pembayaran milik siapa pun.

## 1. Buat project Supabase
1. Buat project baru di https://supabase.com/dashboard.
2. Buka **SQL Editor**, tempel dan jalankan `supabase/schema.sql`.
3. Buka **Project Settings → API** (atau API Keys) dan salin Project URL serta publishable/anon key.
4. Di root project, salin `.env.example` menjadi `.env`, lalu isi:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Jangan pernah memasukkan `service_role` key ke frontend atau GitHub.

## 2. Buat akun admin
1. Di Supabase → Authentication → Users, buat user admin dengan email dan password.
2. Di SQL Editor, jalankan perintah berikut dengan email akun admin:

   ```sql
   update auth.users
   set raw_app_meta_data =
     coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'EMAIL_ADMIN_KAMU';
   ```
3. Logout/login kembali agar JWT baru membawa role admin.

## 3. Jalankan di komputer
Butuh Node.js versi LTS.

```bash
npm install
npm run dev
```

Buka alamat lokal yang muncul di terminal (biasanya http://localhost:5173).

Untuk cek build produksi:

```bash
npm run build
```

## 4. Upload ke GitHub
Buat repository baru di GitHub, lalu dari folder project:

```bash
git init
git add .
git commit -m "Initial tattoo appointment app"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```

Pastikan `.env` tidak ikut ter-upload. File tersebut sudah masuk `.gitignore`.

## 5. Deploy
Hubungkan repository GitHub ke https://vercel.com/.
Tambahkan Environment Variables yang sama (`VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`) di pengaturan project Vercel, lalu deploy.

## Catatan keamanan penting
- Informasi kesehatan termasuk data sensitif. Kumpulkan seperlunya, jelaskan tujuan penggunaannya, batasi akses admin, dan buat kebijakan privasi/retensi data yang jelas.
- RLS melindungi akses database, tetapi policy upload publik saat ini hanya membatasi bucket dan tipe/ukuran file; endpoint upload masih dapat disalahgunakan untuk spam. Sebelum website dibuka untuk umum, tambahkan CAPTCHA/rate limiting atau alur upload terproteksi.
- Validasi frontend bukan pengganti validasi server. Pertimbangkan verifikasi server-side, proteksi spam, backup, dan pengujian akses sebelum dipakai customer sungguhan.
- Status booking tetap `pending` sampai admin mengubahnya. Website belum mengirim notifikasi WhatsApp otomatis.
- Jangan bagikan kredensial admin. Jangan menaruh service role key di frontend.
