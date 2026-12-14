-- INKFORM / Tattoo Appointment
-- Jalankan seluruh file ini di Supabase Dashboard > SQL Editor.
-- Bucket bukti DP bersifat PRIVATE.

create extension if not exists pgcrypto;

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  age integer not null check (age between 1 and 120),
  whatsapp text not null check (char_length(whatsapp) between 6 and 30),
  address text not null check (char_length(address) between 5 and 500),
  tattoo_description text not null check (char_length(tattoo_description) between 2 and 2000),
  tattoo_size text check (char_length(tattoo_size) <= 80),
  body_location text check (char_length(body_location) <= 120),
  preferred_date date,
  preferred_time time,
  medical_history text check (char_length(medical_history) <= 1500),
  allergies text check (char_length(allergies) <= 1000),
  skin_conditions text check (char_length(skin_conditions) <= 1000),
  health_consent boolean not null default false check (health_consent = true),
  privacy_consent boolean not null default false check (privacy_consent = true),
  payment_proof_path text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'completed'))
);

create index if not exists appointments_created_at_idx
  on public.appointments (created_at desc);
create index if not exists appointments_status_idx
  on public.appointments (status);

alter table public.appointments enable row level security;

-- Pengunjung boleh membuat booking, tetapi tidak boleh membaca data siapa pun.
drop policy if exists "Public can submit appointment" on public.appointments;
create policy "Public can submit appointment"
on public.appointments for insert to anon, authenticated
with check (status = 'pending');

-- Hanya akun yang app_metadata role-nya admin boleh membaca dan mengelola booking.
drop policy if exists "Admins can read appointments" on public.appointments;
create policy "Admins can read appointments"
on public.appointments for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update appointments" on public.appointments;
create policy "Admins can update appointments"
on public.appointments for update to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Bucket private untuk bukti transfer, maksimal 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

-- Customer hanya boleh upload bukti. Tidak ada policy public SELECT/READ.
drop policy if exists "Public can upload payment proofs" on storage.objects;
create policy "Public can upload payment proofs"
on storage.objects for insert to anon, authenticated
with check (bucket_id = 'payment-proofs');

drop policy if exists "Admins can read payment proofs" on storage.objects;
create policy "Admins can read payment proofs"
on storage.objects for select to authenticated
using (
  bucket_id = 'payment-proofs'
  and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

-- Tidak ada akses DELETE untuk customer. Admin bisa menghapus via dashboard Storage
-- jika diperlukan; jangan menambahkan policy publik untuk membaca file.
