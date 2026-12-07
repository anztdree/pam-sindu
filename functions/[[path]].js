/* ============================================================
   PAM SINDU — API untuk Cloudflare Pages Functions + D1
   Pengganti setia api.php (MySQL/InfinityFree):
   - action=get_data      : baca baris (opsional ?rt=08|09, ?periode=)
   - action=import_rows   : simpan hasil parse .sql (ganti per periode)
   - action=kosongkan_data: hapus semua baris RT 08 + RT 09
   Kontrak respons & password SAMA PERSIS dengan api.php supaya
   index.html viewer tidak perlu diubah (fetch tetap ke
   api.php?action=... — function ini menangani jalur /api.php
   dan /api; berkas api.php memang tidak ikut ter-deploy).
   Binding D1 wajib bernama DB (atur di Pages > Settings > Bindings).
   ============================================================ */

const NAMA_TABEL = { "08": "transaksi_pelanggan_rt08", "09": "transaksi_pelanggan_rt09" };
const PASSWORD_IMPORT = "root"; // sama dengan PASS_IMPOR di index.html

let _skemaSiap = false; // cache per isolate — CREATE TABLE cukup sekali
async function pastikanSkema(env) {
    if (_skemaSiap) return;
    for (const t of Object.values(NAMA_TABEL)) {
        await env.DB.prepare(`CREATE TABLE IF NOT EXISTS ${t} (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            periode TEXT NOT NULL,
            nama TEXT NOT NULL,
            meter_awal INTEGER NOT NULL DEFAULT 0,
            meter_akhir INTEGER NOT NULL DEFAULT 0,
            cash INTEGER NOT NULL DEFAULT 0,
            biaya_beban INTEGER NOT NULL DEFAULT 0,
            saldo_lalu INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'Belum Bayar'
        )`).run();
    }
    _skemaSiap = true;
}

const json = (obj) => new Response(JSON.stringify(obj), {
    headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type"
    }
});

const keInt = (v) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? n : 0; };
const keStatus = (v) => (v === "Sudah Bayar" ? "Sudah Bayar" : "Belum Bayar");

async function onRequest(context) {
    const { request, env } = context;
    if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" } });
    }
    const url = new URL(request.url);
    const jalur = url.pathname.replace(/\/+$/, "");
    // Hanya layani jalur API; jalur lain dibiarkan 404 (berkas statis dilayani
    // Pages lebih dulu, jadi jalur di sini = jalur tanpa berkas aset).
    if (jalur !== "/api.php" && jalur !== "/api") {
        return json({ status: "error", message: "Jalur tidak dikenal" });
    }
    if (!env || !env.DB) {
        return json({ status: "error", message: "Binding D1 'DB' belum diatur di Pages > Settings > Bindings." });
    }

    const action = url.searchParams.get("action") || "";
    const rt = (url.searchParams.get("rt") || "08").trim() === "09" ? "09" : "08";
    const tabel = NAMA_TABEL[rt];

    try {
        await pastikanSkema(env);

        /* ---------- 1. BACA DATA ---------- */
        if (action === "get_data") {
            const periode = (url.searchParams.get("periode") || "").trim();
            let hasil;
            if (periode) {
                hasil = await env.DB.prepare(
                    `SELECT periode, nama, meter_awal, meter_akhir, cash, biaya_beban, saldo_lalu, status
                     FROM ${tabel} WHERE periode = ? ORDER BY id`).bind(periode).all();
            } else {
                hasil = await env.DB.prepare(
                    `SELECT periode, nama, meter_awal, meter_akhir, cash, biaya_beban, saldo_lalu, status
                     FROM ${tabel} ORDER BY id`).all();
            }
            return json({ status: "success", data: hasil.results || [] });
        }

        /* ---------- 2. IMPORT HASIL EXPORT .SQL ---------- */
        if (action === "import_rows") {
            let input;
            try { input = await request.json(); }
            catch (e) { return json({ status: "error", message: "Body bukan JSON valid" }); }

            if (!input || input.password !== PASSWORD_IMPORT) {
                return json({ status: "error", message: "Password import salah" });
            }
            const rows = Array.isArray(input.rows) ? input.rows : [];

            // Kelompokkan per (RT, periode) — logika sama dengan api.php
            const perTabel = {}; // rt => Map(periode => [nilai...])
            for (const r of rows) {
                if (!r || typeof r !== "object") continue;
                const p = String(r.periode ?? "").trim();
                const n = String(r.nama ?? "").trim();
                if (!p || !n) continue;
                let rtBaris = String(r.rt ?? "08").trim();
                if (rtBaris !== "09") rtBaris = "08";
                if (!perTabel[rtBaris]) perTabel[rtBaris] = new Map();
                if (!perTabel[rtBaris].has(p)) perTabel[rtBaris].set(p, []);
                perTabel[rtBaris].get(p).push([
                    keInt(r.meter_awal), keInt(r.meter_akhir), keInt(r.cash),
                    keInt(r.biaya_beban), keInt(r.saldo_lalu), keStatus(r.status), n
                ]);
            }

            if (!Object.keys(perTabel).length) {
                return json({ status: "error", message: "Tidak ada baris valid untuk disimpan" });
            }

            // Kumpulkan pernyataan DELETE+INSERT; D1 batch = satu transaksi atomik.
            // Dibagi per mangkuk (maks ~400 pernyataan) supaya aman dari batas batch.
            const tersimpan = { n: 0 };
            const periodeTersimpan = [];
            const rtTersimpan = [];
            for (const rtGrup of ["08", "09"]) {
                if (!perTabel[rtGrup]) continue;
                const t = NAMA_TABEL[rtGrup];
                let mangkuk = [];
                const kirim = async () => {
                    if (!mangkuk.length) return;
                    await env.DB.batch(mangkuk);
                    mangkuk = [];
                };
                for (const [periode, daftar] of perTabel[rtGrup]) {
                    mangkuk.push(env.DB.prepare(`DELETE FROM ${t} WHERE periode = ?`).bind(periode));
                    for (const v of daftar) {
                        mangkuk.push(env.DB.prepare(
                            `INSERT INTO ${t} (periode, nama, meter_awal, meter_akhir, cash, biaya_beban, saldo_lalu, status)
                             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
                        ).bind(periode, v[6], v[0], v[1], v[2], v[3], v[4], v[5]));
                        tersimpan.n++;
                    }
                    periodeTersimpan.push(periode);
                    if (mangkuk.length >= 400) await kirim();
                }
                await kirim();
                rtTersimpan.push("RT " + rtGrup);
            }

            return json({
                status: "success",
                tersimpan: tersimpan.n,
                periode: [...new Set(periodeTersimpan)],
                rt: [...new Set(rtTersimpan)]
            });
        }

        /* ---------- 3. KOSONGKAN DATA ---------- */
        if (action === "kosongkan_data") {
            let input;
            try { input = await request.json(); }
            catch (e) { input = null; }
            if (!input || input.password !== PASSWORD_IMPORT) {
                return json({ status: "error", message: "Password salah" });
            }
            let terhapus = 0;
            for (const t of Object.values(NAMA_TABEL)) {
                const hasil = await env.DB.prepare(`DELETE FROM ${t}`).run();
                terhapus += (hasil.meta && hasil.meta.changes) || 0;
            }
            return json({ status: "success", terhapus });
        }

        return json({ status: "error", message: "Paramter action wajib: get_data / import_rows / kosongkan_data" });
    } catch (e) {
        return json({ status: "error", message: "Kesalahan server: " + (e && e.message ? e.message : e) });
    }
}

export { onRequest };
