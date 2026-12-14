import { useEffect, useState } from "react";
import { supabase, supabaseReady } from "./supabase";

const initialForm = {
  full_name: "", age: "", whatsapp: "", address: "",
  tattoo_description: "", tattoo_size: "", body_location: "",
  preferred_date: "", preferred_time: "",
  medical_history: "", allergies: "", skin_conditions: "",
  health_consent: false, privacy_consent: false
};

function App() {
  const [page, setPage] = useState("booking");
  const [form, setForm] = useState(initialForm);
  const [proof, setProof] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [session, setSession] = useState(null);
  const [rows, setRows] = useState([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (!supabaseReady) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (page === "admin" && session) loadAppointments();
  }, [page, session]);

  const update = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  async function submitBooking(e) {
    e.preventDefault();
    setMessage("");
    if (!supabaseReady) return setMessage("Supabase belum dikonfigurasi. Isi file .env terlebih dahulu.");
    if (!proof) return setMessage("Upload bukti DP terlebih dahulu.");
    if (proof.size > 5 * 1024 * 1024) return setMessage("Ukuran file maksimal 5 MB.");
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(proof.type)) {
      return setMessage("Format bukti DP harus JPG, PNG, WEBP, atau PDF.");
    }
    if (!form.health_consent || !form.privacy_consent) {
      return setMessage("Centang persetujuan kesehatan dan privasi terlebih dahulu.");
    }

    setBusy(true);
    try {
      const id = crypto.randomUUID();
      const extension = proof.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${id}/payment-proof.${extension || "file"}`;
      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(path, proof, { upsert: false, contentType: proof.type });
      if (uploadError) throw uploadError;

      const payload = {
        id,
        full_name: form.full_name.trim(),
        age: Number(form.age),
        whatsapp: form.whatsapp.trim(),
        address: form.address.trim(),
        tattoo_description: form.tattoo_description.trim(),
        tattoo_size: form.tattoo_size.trim(),
        body_location: form.body_location.trim(),
        preferred_date: form.preferred_date || null,
        preferred_time: form.preferred_time || null,
        medical_history: form.medical_history.trim() || null,
        allergies: form.allergies.trim() || null,
        skin_conditions: form.skin_conditions.trim() || null,
        health_consent: form.health_consent,
        privacy_consent: form.privacy_consent,
        payment_proof_path: path,
        status: "pending"
      };
      const { error: insertError } = await supabase.from("appointments").insert(payload);
      if (insertError) throw insertError;
      setMessage(`Appointment terkirim. Kode booking kamu: ${id.slice(0, 8).toUpperCase()}. Status: menunggu konfirmasi admin.`);
      setForm(initialForm);
      setProof(null);
      e.target.reset();
    } catch (err) {
      setMessage(`Gagal mengirim appointment: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function signIn(e) {
    e.preventDefault();
    setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMessage(error.message);
    else { setPage("admin"); setMessage(""); }
  }

  async function loadAppointments() {
    const { data, error } = await supabase.from("appointments").select("*").order("created_at", { ascending: false });
    if (error) setMessage(error.message);
    else setRows(data || []);
  }

  async function changeStatus(id, status) {
    const { error } = await supabase.from("appointments").update({ status }).eq("id", id);
    if (error) setMessage(error.message);
    else loadAppointments();
  }

  async function viewProof(path) {
    const { data, error } = await supabase.storage.from("payment-proofs").createSignedUrl(path, 60);
    if (error) setMessage(error.message);
    else window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function signOut() {
    await supabase.auth.signOut();
    setPage("booking");
    setRows([]);
  }

  if (!supabaseReady) return (
    <main className="shell"><header><p className="eyebrow">TATTOO STUDIO</p><h1>BOOK YOUR<br/><i>SESSION.</i></h1></header>
      <section className="panel"><h2>Hubungkan Supabase dulu</h2><p>Buat file <code>.env</code> dari <code>.env.example</code>, lalu isi URL project dan anon/publishable key dari Supabase.</p></section>
    </main>
  );

  return (
    <main className="shell">
      <nav className="nav"><span className="brand">INK<span>FORM</span></span>
        <div><button className={page === "booking" ? "navactive" : "navbtn"} onClick={() => {setPage("booking");setMessage("");}}>BOOKING</button>
        <button className={page === "admin" ? "navactive" : "navbtn"} onClick={() => {setPage(session ? "admin" : "login");setMessage("");}}>ADMIN</button></div>
      </nav>

      {page === "booking" && <>
        <header className="hero"><p className="eyebrow">TATTOO APPOINTMENT FORM</p><h1>MAKE IT<br/><i>PERMANENT.</i></h1>
          <p className="intro">Isi data di bawah dengan benar. Booking akan diperiksa manual setelah formulir dan bukti DP diterima.</p></header>
        <form className="panel form" onSubmit={submitBooking}>
          <Section number="01" title="Data pribadi"/>
          <div className="grid">
            <Field label="Nama lengkap"><input required value={form.full_name} onChange={e=>update("full_name",e.target.value)} maxLength="120"/></Field>
            <Field label="Umur"><input required type="number" min="1" max="120" value={form.age} onChange={e=>update("age",e.target.value)}/></Field>
            <Field label="Nomor WhatsApp"><input required type="tel" value={form.whatsapp} onChange={e=>update("whatsapp",e.target.value)} maxLength="30" placeholder="08xxxxxxxxxx"/></Field>
          </div>
          <Field label="Alamat lengkap"><textarea required rows="2" value={form.address} onChange={e=>update("address",e.target.value)} maxLength="500"/></Field>

          <Section number="02" title="Detail tattoo"/>
          <Field label="Desain / konsep yang diinginkan"><textarea required rows="3" value={form.tattoo_description} onChange={e=>update("tattoo_description",e.target.value)} maxLength="2000" placeholder="Ceritakan desain atau referensi tattoo..."/></Field>
          <div className="grid">
            <Field label="Ukuran perkiraan"><input value={form.tattoo_size} onChange={e=>update("tattoo_size",e.target.value)} placeholder="Contoh: 5 x 8 cm" maxLength="80"/></Field>
            <Field label="Lokasi tubuh"><input value={form.body_location} onChange={e=>update("body_location",e.target.value)} placeholder="Contoh: lengan bawah" maxLength="120"/></Field>
            <Field label="Tanggal yang diinginkan"><input type="date" min={new Date().toISOString().slice(0,10)} value={form.preferred_date} onChange={e=>update("preferred_date",e.target.value)}/></Field>
            <Field label="Jam yang diinginkan"><input type="time" value={form.preferred_time} onChange={e=>update("preferred_time",e.target.value)}/></Field>
          </div>

          <Section number="03" title="Informasi kesehatan"/>
          <p className="hint">Isi hanya informasi yang relevan untuk keamanan proses tattoo. Bagian ini bersifat terbatas dan hanya dapat dilihat admin yang berwenang.</p>
          <Field label="Riwayat penyakit / kondisi kesehatan (opsional)"><textarea rows="2" value={form.medical_history} onChange={e=>update("medical_history",e.target.value)} maxLength="1500" placeholder="Jika ada kondisi yang perlu diketahui artist..."/></Field>
          <Field label="Alergi (opsional)"><textarea rows="2" value={form.allergies} onChange={e=>update("allergies",e.target.value)} maxLength="1000" placeholder="Contoh: lateks, antiseptik, atau bahan tertentu..."/></Field>
          <Field label="Kondisi kulit di area tattoo (opsional)"><textarea rows="2" value={form.skin_conditions} onChange={e=>update("skin_conditions",e.target.value)} maxLength="1000" placeholder="Contoh: iritasi, luka, atau kondisi kulit lain..."/></Field>
          <label className="check"><input type="checkbox" checked={form.health_consent} onChange={e=>update("health_consent",e.target.checked)}/> Saya menyatakan informasi kesehatan yang saya berikan benar dan mengizinkan artist menggunakannya untuk menilai keamanan sesi tattoo.</label>

          <Section number="04" title="Pembayaran DP"/>
          <p className="hint">Transfer DP sesuai instruksi studio, lalu upload bukti pembayaran. Booking belum dianggap terkonfirmasi sampai admin memeriksanya.</p>
          <Field label="Upload bukti transfer DP"><input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>setProof(e.target.files?.[0] || null)}/><small>JPG, PNG, WEBP, atau PDF · maksimal 5 MB.</small></Field>
          <label className="check"><input type="checkbox" checked={form.privacy_consent} onChange={e=>update("privacy_consent",e.target.checked)}/> Saya setuju data pribadi dan bukti pembayaran digunakan untuk mengelola appointment, dan memahami bahwa booking menunggu persetujuan admin.</label>
          <button className="submit" disabled={busy}>{busy ? "MENGIRIM..." : "KIRIM APPOINTMENT ↗"}</button>
          {message && <p className="message" role="status">{message}</p>}
        </form>
      </>}

      {page === "login" && <section className="panel narrow"><p className="eyebrow">PRIVATE ACCESS</p><h2>ADMIN LOGIN</h2><form onSubmit={signIn} className="form">
        <Field label="Email"><input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></Field>
        <Field label="Password"><input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></Field>
        <button className="submit">LOGIN</button>{message && <p className="message">{message}</p>}
      </form></section>}

      {page === "admin" && <section className="panel">
        <div className="adminhead"><div><p className="eyebrow">PRIVATE ACCESS</p><h2>APPOINTMENTS</h2></div>
          {session && <button className="outline" onClick={signOut}>LOG OUT</button>}</div>
        {!session ? <p>Silakan login melalui menu Admin.</p> : <>
          <button className="outline refresh" onClick={loadAppointments}>REFRESH DATA ↻</button>
          {message && <p className="message">{message}</p>}
          {rows.length === 0 ? <p className="hint">Belum ada appointment.</p> : <div className="appointments">{rows.map(row=><article className="appointment" key={row.id}>
            <div className="adminhead"><div><span className="status">{row.status}</span><h3>{row.full_name}</h3><small>{new Date(row.created_at).toLocaleString("id-ID")}</small></div><strong>{row.age} th</strong></div>
            <p><b>WhatsApp:</b> {row.whatsapp}</p><p><b>Alamat:</b> {row.address}</p><p><b>Desain:</b> {row.tattoo_description}</p>
            <p><b>Ukuran / lokasi:</b> {row.tattoo_size || "-"} / {row.body_location || "-"}</p>
            <p><b>Jadwal pilihan:</b> {row.preferred_date || "-"} · {row.preferred_time || "-"}</p>
            <p><b>Riwayat kesehatan:</b> {row.medical_history || "-"}</p><p><b>Alergi:</b> {row.allergies || "-"}</p><p><b>Kondisi kulit:</b> {row.skin_conditions || "-"}</p>
            <button className="outline" onClick={()=>viewProof(row.payment_proof_path)}>LIHAT BUKTI DP ↗</button>
            <div className="actions"><button onClick={()=>changeStatus(row.id,"approved")}>APPROVE</button><button className="reject" onClick={()=>changeStatus(row.id,"rejected")}>REJECT</button><button className="outline" onClick={()=>changeStatus(row.id,"completed")}>SELESAI</button></div>
          </article>)}</div>}
        </>}
      </section>}
      <footer>INKFORM · APPOINTMENT SYSTEM</footer>
    </main>
  );
}

function Section({number,title}) { return <div className="section"><span>{number}</span><h2>{title}</h2></div>; }
function Field({label,children}) { return <label className="field"><span>{label}</span>{children}</label>; }

export default App;