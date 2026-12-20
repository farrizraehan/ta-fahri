// Mengatur ulang kata sandi akun petugas (admin/bendahara/kepala) langsung dari terminal.
// Jalankan:  npm run reset-sandi
import { createClient } from "@supabase/supabase-js";
import readline from "node:readline";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("✖ NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum ada di .env.local");
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const tanya = (q) => new Promise((r) => rl.question(q, (a) => r(a.trim())));

/** Input password tanpa ditampilkan di layar: output readline dibisukan selama mengetik. */
let bisu = false;
const tulisAsli = rl._writeToOutput?.bind(rl);
if (tulisAsli) rl._writeToOutput = (t) => (bisu ? undefined : tulisAsli(t));
async function tanyaRahasia(q) {
  process.stdout.write(q);
  bisu = true;
  const jawab = await tanya("");
  bisu = false;
  process.stdout.write("\n");
  return jawab;
}

async function main() {
  console.log("=== Atur ulang kata sandi petugas SiValid ===");
  const email = (await tanya("Email akun          : ")).toLowerCase();
  if (!email.includes("@")) return gagal("Email tidak valid.");

  // Cari akun berdasarkan email (ambil semua halaman pengguna).
  let pengguna = null;
  for (let halaman = 1; ; halaman++) {
    const { data, error } = await sb.auth.admin.listUsers({ page: halaman, perPage: 200 });
    if (error) return gagal(error.message);
    pengguna = data.users.find((u) => (u.email ?? "").toLowerCase() === email) ?? null;
    if (pengguna || data.users.length < 200) break;
  }
  if (!pengguna) return gagal(`Akun dengan email ${email} tidak ditemukan.`);

  const { data: profil } = await sb.from("profil").select("nama, peran").eq("id", pengguna.id).maybeSingle();
  console.log(`Akun ditemukan: ${profil?.nama ?? "(tanpa nama)"} — ${profil?.peran ?? "(tanpa peran)"}`);

  const sandi = await tanyaRahasia("Kata sandi baru (min. 8): ");
  const ulang = await tanyaRahasia("Ulangi kata sandi baru   : ");
  rl.close();

  if (sandi.length < 8) return gagal("Kata sandi minimal 8 karakter.");
  if (sandi !== ulang) return gagal("Kata sandi tidak sama.");

  const { error } = await sb.auth.admin.updateUserById(pengguna.id, { password: sandi });
  if (error) return gagal(error.message);
  console.log(`✔ Kata sandi ${email} berhasil diubah. Silakan masuk di /masuk`);
}

function gagal(pesan) {
  console.error(`✖ ${pesan}`);
  process.exit(1);
}

main().catch((e) => gagal(e.message));
