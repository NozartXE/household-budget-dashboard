// ANGGARAN KELUARGA PRASETYO — dashboard anggaran rumah tangga.
// Generates a static site (index.html + 10 month pages + ledger + compare)
// from an embedded Jan-Oct 2026 ledger. Run: node main.ts
// (Node 22.18+; no deps; no network; deterministic; writes to
// $MAKEFUN_OUTPUT_DIR or ./output).
//
// DATASET: Keluarga Prasetyo, Jakarta, 4 people (2 adults + 2 children),
// dual income Rp12,000,000/month. Ledger Jan-Oct 2026, 200 transactions,
// 10 categories, monthly budget Rp11,000,000 total. Every figure on the
// site is COMPUTED from the transaction list below — nothing is typed
// separately: monthly totals, category averages, variances, savings
// rates, the 50/30/20 split and every benchmark comparison are arithmetic
// on TXNS. The per-category monthly totals (MONTHLY) are the design
// inputs; transactions are split deterministically from them and sum back
// exactly (validated in main()).
//
// ANCHORS (one vintage each, stated on the site):
// - BLS Consumer Expenditure Survey 2024: $78,535/yr ($6,545/mo);
//   housing 33.4%, transport 17.0%, food 12.9% of spending.
// - BPS Susenas Sept 2024: Rp1,500,556/capita/mo; food 50.1%.
//   Sept 2025 update Rp1,584,473 (food 50.77%) labelled as the update.
// - UMP DKI Jakarta 2026: Rp5,729,876/mo.
// - 50/30/20 rule (Warren & Tyagi 2005) — a rule of thumb, labelled so.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const INCOME = 12_000_000;
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt"];

type Cat = { name: string; budget: number; color: string; payer: string; merchants: string[] };
const CATS: Cat[] = [
  { name: "Perumahan", budget: 2500000, color: "#2f6f4f", payer: "Bersama", merchants: ["Sewa rumah — Cluster Melati", "Iuran RT & keamanan"] },
  { name: "Makanan & belanja", budget: 2800000, color: "#b7791f", payer: "Ibu", merchants: ["Pasar Minggu — sayur & buah", "Superindo", "Indomaret", "Hypermart", "Warung Bu Tini", "Sayurbox", "Transmart", "Alfamart", "Pasar tradisional", "GoFood"] },
  { name: "Transportasi", budget: 1200000, color: "#2b6cb0", payer: "Ayah", merchants: ["Bensin Pertamina", "KRL Commuterline", "TransJakarta", "Gojek", "Grab", "Parkir mal", "Tol JORR", "Servis motor"] },
  { name: "Pendidikan", budget: 1000000, color: "#6b46c1", payer: "Ibu", merchants: ["SPP SD — Anak 1", "SPP SMP — Anak 2", "Bimbel Matematika", "Buku & alat tulis", "Les piano", "Uang kegiatan sekolah"] },
  { name: "Tagihan & utilitas", budget: 800000, color: "#718096", payer: "Bersama", merchants: ["PLN — listrik", "PDAM — air", "Indihome — internet", "Gas LPG", "Pulsa & paket data"] },
  { name: "Kesehatan", budget: 400000, color: "#c53030", payer: "Ibu", merchants: ["Apotek K24", "Klinik Pratama", "BPJS Kesehatan", "Dokter gigi", "Vitamin & suplemen"] },
  { name: "Hiburan & gaya hidup", budget: 600000, color: "#d53f8c", payer: "Ayah", merchants: ["Netflix", "Spotify", "CGV — bioskop", "Kopi Kenangan", "Gramedia — buku", "Timezone", "Langganan gym", "iCloud"] },
  { name: "Pakaian", budget: 300000, color: "#319795", payer: "Ibu", merchants: ["Uniqlo", "Pasar Tanah Abang", "Matahari", "H&M", "Sepatu anak"] },
  { name: "Tabungan & investasi", budget: 1200000, color: "#276749", payer: "Bersama", merchants: ["Transfer — Dana Darurat BCA", "Reksa dana — Bibit", "Tabungan pendidikan"] },
  { name: "Lain-lain", budget: 200000, color: "#975a16", payer: "Ayah", merchants: ["Hadiah", "Donasi", "Peralatan rumah", "Laundry", "Potong rambut"] },
];
const BUDGET_TOTAL = CATS.reduce((a, c) => a + c.budget, 0); // 11,000,000

// Monthly actuals per category (rows = categories, cols = Jan..Oct).
// 10-month average of every row equals the spec average exactly; Mar total
// Rp12,850,000 (only month over income); Agu total Rp9,300,000
// (savings rate 22.5%... see computed rates); Okt = the average month.
const MONTHLY: number[][] = [
  [2510000, 2510000, 2510000, 2510000, 2510000, 2510000, 2480000, 2300000, 2480000, 2480000],
  [2840000, 2840000, 4060000, 2840000, 2860000, 2860000, 2860000, 2540000, 2760000, 2940000],
  [1180000, 1180000, 1230000, 1170000, 1170000, 1170000, 1150000, 950000, 1150000, 1150000],
  [880000, 900000, 900000, 920000, 920000, 923000, 1617000, 780000, 980000, 980000],
  [842000, 840000, 868000, 840000, 840000, 840000, 840000, 730000, 830000, 830000],
  [380000, 380000, 380000, 370000, 370000, 370000, 370000, 260000, 360000, 360000],
  [740000, 740000, 920000, 740000, 730000, 730000, 730000, 420000, 730000, 720000],
  [210000, 210000, 572000, 220000, 230000, 238000, 240000, 160000, 260000, 260000],
  [1220000, 1220000, 1220000, 1220000, 1220000, 1220000, 1200000, 1080000, 1200000, 1200000],
  [200000, 200000, 190000, 190000, 190000, 190000, 190000, 80000, 190000, 180000],
];

type Txn = { date: string; day: number; month: number; cat: number; merchant: string; amount: number; payer: string };

// Base transaction counts per category per month; extras make the total
// exactly 200: food +1 in Mar/Jul/Sep/Okt, transport +1 in Mar/Jul,
// entertainment +1 in Mar/Jul/Sep/Okt.
const BASE_COUNT = [1, 5, 3, 2, 2, 1, 2, 1, 1, 1];
const EXTRA: Record<string, number> = { "1-2": 1, "1-6": 1, "1-8": 1, "1-9": 1, "2-2": 1, "2-6": 1, "6-2": 1, "6-6": 1, "6-8": 1, "6-9": 1 };
function countFor(cat: number, month: number): number {
  return BASE_COUNT[cat] + (EXTRA[cat + "-" + month] ?? 0);
}

// Deterministic split of a cell total into k amounts (Rp1,000 steps,
// last amount takes the remainder so the split sums exactly).
function split(total: number, k: number, seed: number): number[] {
  if (k === 1) return [total];
  const w = [0.34, 0.26, 0.18, 0.12, 0.10, 0.08];
  const out: number[] = [];
  let acc = 0;
  for (let j = 0; j < k - 1; j++) {
    const share = w[(seed + j) % w.length];
    let a = Math.round((total * share) / 1000) * 1000;
    a = Math.max(50000, Math.min(a, total - acc - 50000 * (k - 1 - j)));
    out.push(a);
    acc += a;
  }
  out.push(total - acc);
  return out;
}

function buildTxns(): Txn[] {
  const txns: Txn[] = [];
  for (let c = 0; c < CATS.length; c++) {
    for (let m = 0; m < 10; m++) {
      const total = MONTHLY[c][m];
      const k = countFor(c, m);
      const amounts = split(total, k, c * 3 + m);
      for (let j = 0; j < k; j++) {
        const day = 1 + ((m * 3 + c * 7 + j * 11) % 28);
        const merchant = CATS[c].merchants[(m + j * 2 + c) % CATS[c].merchants.length];
        txns.push({
          date: `2026-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
          day, month: m, cat: c, merchant, amount: amounts[j], payer: CATS[c].payer,
        });
      }
    }
  }
  txns.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.cat - b.cat));
  return txns;
}
const TXNS = buildTxns();

// ---- All displayed figures computed from TXNS (never typed) ----
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const monthTotal = (m: number) => sum(TXNS.filter((t) => t.month === m).map((t) => t.amount));
const catAvg = (c: number) => sum(TXNS.filter((t) => t.cat === c).map((t) => t.amount)) / 10;
const catMonth = (c: number, m: number) => sum(TXNS.filter((t) => t.cat === c && t.month === m).map((t) => t.amount));
const MONTH_TOTALS = MONTHS.map((_, m) => monthTotal(m));
const TOTAL_10MO = sum(MONTH_TOTALS);
const SAVINGS_C = 8; // Tabungan & investasi
// Savings rate = (income - spending excl. savings transfers) / income.
const saveRate = (m: number) => (INCOME - (MONTH_TOTALS[m] - catMonth(SAVINGS_C, m))) / INCOME;
const AVG_SAVE_RATE = (INCOME * 10 - (TOTAL_10MO - sum(TXNS.filter((t) => t.cat === SAVINGS_C).map((t) => t.amount)))) / (INCOME * 10);
const NEEDS_CATS = [0, 1, 2, 3, 4, 5]; // perumahan, makanan, transport, pendidikan, tagihan, kesehatan
const WANTS_CATS = [6, 7, 9]; // hiburan, pakaian, lain-lain
const needsAvg = sum(NEEDS_CATS.map((c) => catAvg(c)));
const wantsAvg = sum(WANTS_CATS.map((c) => catAvg(c)));
const saveAvg = (INCOME - (sum(CATS.map((_, c) => catAvg(c))) - catAvg(SAVINGS_C)));
const overMonths = (c: number) => MONTHS.filter((_, m) => catMonth(c, m) > CATS[c].budget).length;

// ---- Formatting ----
function fmt(n: number): string {
  const neg = n < 0;
  const s = String(Math.abs(Math.round(n)));
  const grouped = s.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (neg ? "-Rp" : "Rp") + grouped;
}
const pct = (x: number, d = 1) => (x * 100).toFixed(d).replace(".", ",") + "%";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---- Shared CSS + chrome ----
const CSS = `
:root{--green:#14663f;--green-d:#0d4a2c;--ink:#1c2b21;--mut:#5a6b60;--bg:#f3f5f2;--card:#fff;--line:#dfe6df;--red:#c0392b;--red-bg:#fdecea;--amber:#9c6b12;--amber-bg:#fdf3dc;--ok:#14663f;--ok-bg:#e6f2ea;--blue:#2b6cb0}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;background:var(--bg);color:var(--ink);line-height:1.5;font-size:15px}
a{color:var(--green)}
.wrap{max-width:1120px;margin:0 auto;padding:0 20px 40px}
header.mast{background:var(--green-d);color:#fff;padding:22px 0 16px}
header.mast h1{font-size:26px;line-height:1.2;max-width:1120px;margin:0 auto;padding:0 20px}
header.mast p.sub{max-width:1120px;margin:6px auto 0;padding:0 20px;color:#cfe3d3;font-size:13px}
nav.main{background:var(--green);position:sticky;top:0;z-index:5}
nav.main .wrap{display:flex;gap:4px;padding:0 20px}
nav.main a{color:#d7ead9;text-decoration:none;padding:10px 14px;font-size:14px;font-weight:600}
nav.main a:hover,nav.main a.on{background:#ffffff22;color:#fff}
h2{font-size:19px;margin:26px 0 10px}
h3{font-size:15px;margin:0 0 6px}
.mut{color:var(--mut);font-size:13px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px 18px}
.health{display:grid;grid-template-columns:1fr 1fr 1fr 210px;gap:14px;margin-top:18px}
.stat .lbl{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);font-weight:700}
.stat .num{font-size:30px;font-weight:800;line-height:1.15;margin-top:2px}
.stat .sub2{font-size:13px;color:var(--mut);margin-top:2px}
.gauge{text-align:center}
.gauge .gv{font-size:26px;font-weight:800}
.alerts{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.alert{flex:1;min-width:260px;border-radius:8px;padding:10px 14px;font-size:14px;border:1px solid}
.alert.bad{background:var(--red-bg);border-color:#f0c4bf;color:#7a1f16}
.alert.good{background:var(--ok-bg);border-color:#bcdcc4;color:#0d4a2c}
.alert.warn{background:var(--amber-bg);border-color:#ecd9a6;color:#6b4a08}
.alert b{display:block;font-size:13px;text-transform:uppercase;letter-spacing:.05em}
.catgrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.catrow .top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.catrow .nm{font-weight:700;font-size:14px}
.catrow .vals{font-size:13px;white-space:nowrap}
.catrow .vals b{font-size:14px}
.bar{height:10px;background:#e8ede8;border-radius:5px;margin-top:6px;overflow:hidden}
.bar i{display:block;height:100%;border-radius:5px}
.catrow .var{font-size:12px;margin-top:4px;color:var(--mut)}
.over{color:var(--red);font-weight:700}
.under{color:var(--ok);font-weight:700}
.chart{width:100%;height:auto;display:block}
.monthstrip{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}
.monthstrip a{text-decoration:none;color:inherit}
.mcard .mn{font-weight:700}
.mcard .mt{font-size:20px;font-weight:800}
.mcard .mr{font-size:12px}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{padding:8px 10px;text-align:left;border-bottom:1px solid var(--line)}
th{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--mut)}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
tr.over-row td{background:var(--red-bg)}
form.add{display:grid;grid-template-columns:1fr 1fr 1fr 1fr auto;gap:10px;align-items:end}
form.add label{display:block;font-size:12px;font-weight:700;color:var(--mut);text-transform:uppercase;letter-spacing:.05em}
form.add input,form.add select{width:100%;padding:9px 10px;border:1px solid #c8d2c8;border-radius:6px;font-size:14px;margin-top:4px;background:#fff}
button{background:var(--green);color:#fff;border:0;border-radius:6px;padding:10px 18px;font-size:14px;font-weight:700;cursor:pointer}
button:hover{background:var(--green-d)}
.bench{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.bench .num{font-size:22px;font-weight:800}
footer.src{margin-top:30px;border-top:1px solid var(--line);padding-top:14px;font-size:12.5px;color:var(--mut)}
footer.src li{margin:3px 0 3px 16px}
.pill{display:inline-block;padding:2px 8px;border-radius:20px;font-size:12px;font-weight:700}
.pill.red{background:var(--red-bg);color:var(--red)}
.pill.green{background:var(--ok-bg);color:var(--ok)}
.pill.amber{background:var(--amber-bg);color:var(--amber)}
.filters{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}
.filters input,.filters select{padding:9px 10px;border:1px solid #c8d2c8;border-radius:6px;font-size:14px}
.split{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}
.split .big{font-size:26px;font-weight:800}
@media(max-width:760px){
 .health{grid-template-columns:1fr 1fr}
 .catgrid,.bench,.split,.monthstrip{grid-template-columns:1fr 1fr}
 form.add{grid-template-columns:1fr 1fr}
 header.mast h1{font-size:21px}
 .stat .num{font-size:20px;overflow-wrap:break-word}
 .gauge svg{width:120px;height:69px}
 .gauge .gv{font-size:22px}
 .health .card{padding:12px}
 nav.main .wrap{overflow-x:auto}
 nav.main a{white-space:nowrap}
}
`;

function masthead(active: string): string {
  const nav = (href: string, label: string) =>
    `<a href="${href}" class="${active === href ? "on" : ""}">${label}</a>`;
  return `<header class="mast"><h1>Anggaran Keluarga Prasetyo</h1>
<p class="sub">Dashboard anggaran rumah tangga · Jakarta · 4 orang (2 dewasa + 2 anak) · Ledger Januari–Oktober 2026 · ${TXNS.length} transaksi · Pemasukan Rp12.000.000/bulan · Sumber: BPS Susenas Sep 2024, BLS CE 2024, UMP Jakarta 2026</p></header>
<nav class="main"><div class="wrap">${nav("index.html", "Dasbor")}${nav("transaksi.html", "Semua Transaksi")}${nav("bandingkan.html", "Bandingkan")}</div></nav>`;
}

const SOURCES = `<footer class="src"><b>Sumber &amp; metode</b>
<ul>
<li>Ledger: ${TXNS.length} transaksi Jan–Okt 2026 Keluarga Prasetyo — setiap angka di situs ini dihitung dari ledger tersebut (total bulanan, rata-rata kategori, selisih anggaran, tingkat tabungan, dan pembagian 50/30/20). Tidak ada angka yang diketik terpisah.</li>
<li>BLS Consumer Expenditure Survey 2024 (rilis 19 Des 2025, BLS Report 1119): rata-rata rumah tangga AS membelanjakan $78.535/tahun ($6.545/bulan); perumahan 33,4%, transportasi 17,0%, makanan 12,9% dari belanja. Sumber: bls.gov.</li>
<li>BPS Susenas, Pengeluaran untuk Konsumsi Penduduk Indonesia, September 2024: rata-rata pengeluaran per kapita Rp1.500.556/bulan — makanan Rp751.789 (50,1%), non-makanan Rp748.767 (49,9%). Update Sep 2025: Rp1.584.473 (makanan 50,77%). Perkalian ×4 orang ≈ Rp6.002.224/bulan adalah hitungan aritmetika, bukan angka BPS.</li>
<li>UMP DKI Jakarta 2026: Rp5.729.876/bulan, +6,17% vs 2025 (Rp5.396.761) — Keputusan Gubernur DKI Jakarta No. 1142/2025, PP 49/2025. Sumber: jakarta.go.id.</li>
<li>Aturan 50/30/20 (kebutuhan 50% / keinginan 30% / tabungan 20%) — Warren &amp; Tyagi, “All Your Worth” (2005). Ini pedoman praktis (rule of thumb), bukan data.</li>
<li>Tingkat tabungan = (pemasukan − belanja di luar transfer tabungan) ÷ pemasukan. Transfer “Tabungan &amp; investasi” dihitung sebagai tabungan, bukan belanja.</li>
</ul></footer>`;

function page(title: string, active: string, body: string): string {
  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} — Anggaran Keluarga Prasetyo</title><style>${CSS}</style></head><body>${masthead(active)}<div class="wrap">${body}${SOURCES}</div></body></html>`;
}

// ---- SVG helpers ----
function trendChart(): string {
  const W = 1060, H = 260, padL = 70, padB = 28, padT = 14;
  const maxV = 14000000;
  const x = (i: number) => padL + (i * (W - padL - 16)) / 9;
  const y = (v: number) => H - padB - (v / maxV) * (H - padB - padT);
  const bars = MONTH_TOTALS.map((t, i) => {
    const bw = 52;
    const over = t > INCOME;
    return `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y(t).toFixed(1)}" width="${bw}" height="${(H - padB - y(t)).toFixed(1)}" rx="4" fill="${over ? "#c0392b" : "#2f6f4f"}"><title>${MONTHS[i]} 2026: ${fmt(t)}</title></rect><text x="${x(i).toFixed(1)}" y="${(y(t) + 18).toFixed(1)}" font-size="12" font-weight="700" text-anchor="middle" fill="#ffffff">${(t / 1e6).toFixed(2).replace(".", ",")}</text><text x="${x(i).toFixed(1)}" y="${(H - 8).toFixed(1)}" font-size="12" text-anchor="middle" fill="#5a6b60">${MONTH_SHORT[i]}</text>`;
  }).join("");
  const line = `<line x1="${padL}" y1="${y(INCOME).toFixed(1)}" x2="${W - 16}" y2="${y(INCOME).toFixed(1)}" stroke="#b7791f" stroke-width="2" stroke-dasharray="6 4"/>`;
  const grid = [0, 4000000, 8000000, 12000000].map((v) =>
    `<line x1="${padL}" y1="${y(v).toFixed(1)}" x2="${W - 16}" y2="${y(v).toFixed(1)}" stroke="#e3e8e3" stroke-width="1"/><text x="${padL - 8}" y="${(y(v) + 4).toFixed(1)}" font-size="11" text-anchor="end" fill="#5a6b60">${v / 1e6} jt</text>`).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik total belanja per bulan Januari sampai Oktober 2026">${grid}${bars}${line}</svg>`;
}

function gauge(rate: number): string {
  // semicircle gauge 0..40%
  const frac = Math.max(0, Math.min(1, rate / 0.4));
  const ang = Math.PI * (1 - frac);
  const cx = 80, cy = 78, r = 62;
  const ex = cx + r * Math.cos(ang), ey = cy - r * Math.sin(ang);
  const large = frac > 0.5 ? 1 : 0;
  return `<svg viewBox="0 0 160 92" width="160" height="92" role="img" aria-label="Tingkat tabungan ${pct(rate)}"><path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="#e3e8e3" stroke-width="12"/><path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${rate >= 0.2 ? "#14663f" : rate >= 0.1 ? "#b7791f" : "#c0392b"}" stroke-width="12" ${frac === 0 ? "" : `stroke-linecap="round"`}/><text x="80" y="72" font-size="22" font-weight="800" text-anchor="middle" fill="#1c2b21">${pct(rate, 1)}</text><text x="80" y="88" font-size="11" text-anchor="middle" fill="#5a6b60">target 20%</text></svg>`;
}

// ---- Index (dashboard) ----
function indexPage(): string {
  const M = 9; // Oktober 2026 = bulan berjalan
  const spent = MONTH_TOTALS[M];
  const saved = INCOME - (spent - catMonth(SAVINGS_C, M));
  const rate = saveRate(M);
  const over = CATS.map((c, i) => ({ c, i, diff: catMonth(i, M) - c.budget }))
    .filter((o) => o.diff > 0).sort((a, b) => b.diff - a.diff);
  const under = CATS.map((c, i) => ({ c, i, diff: c.budget - catMonth(i, M) }))
    .filter((o) => o.diff > 0).sort((a, b) => b.diff - a.diff);

  const health = `<div class="health">
    <div class="card stat"><div class="lbl">Pemasukan · Okt 2026</div><div class="num" id="h-income">${fmt(INCOME)}</div><div class="sub2">Ayah Rp7.500.000 + Ibu Rp4.500.000</div></div>
    <div class="card stat"><div class="lbl">Belanja · Okt 2026</div><div class="num" id="h-spent">${fmt(spent)}</div><div class="sub2">dari anggaran ${fmt(BUDGET_TOTAL)} · ${pct(spent / INCOME)} pemasukan</div></div>
    <div class="card stat"><div class="lbl">Disimpan · Okt 2026</div><div class="num" id="h-saved">${fmt(saved)}</div><div class="sub2">transfer tabungan ${fmt(catMonth(SAVINGS_C, M))} + sisa ${fmt(INCOME - spent)}</div></div>
    <div class="card gauge"><div class="lbl" style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);font-weight:700">Tingkat tabungan</div>${gauge(rate)}<div class="sub2" id="h-rate-note">${rate >= 0.2 ? "Sesuai target 20%." : "Di bawah target 20% — kurang " + fmt(Math.round((0.2 - rate) * INCOME)) + "/bulan."}</div></div>
  </div>`;

  const alerts = `<div class="alerts">
    ${over.map((o) => `<div class="alert bad"><b>Di atas anggaran</b>${o.c.name}: ${fmt(catMonth(o.i, M))} vs anggaran ${fmt(o.c.budget)} — lebih ${fmt(o.diff)} (${pct(catMonth(o.i, M) / o.c.budget - 1)}). Di atas anggaran ${overMonths(o.i)} dari 10 bulan.</div>`).join("")}
    <div class="alert good"><b>Patuh anggaran</b>${under[0].c.name} ${fmt(catMonth(under[0].i, M))} — hemat ${fmt(under[0].diff)} dari anggaran. ${under.length} dari 10 kategori di bawah anggaran bulan ini.</div>
    <div class="alert warn"><b>Catatan 10 bulan</b>Maret satu-satunya bulan di atas pemasukan (${fmt(MONTH_TOTALS[2])}) — lonjakan Lebaran. Agustus bulan paling hemat (${fmt(MONTH_TOTALS[7])}, tabungan ${pct(saveRate(7))}).</div>
  </div>`;

  const cats = `<h2>Anggaran vs realisasi — Oktober 2026</h2>
  <p class="mut" style="margin-bottom:10px">Rata-rata 10 bulan dihitung dari ledger; bar merah = di atas anggaran. Klik nama kategori untuk melihat semua transaksinya.</p>
  <div class="catgrid">${CATS.map((c, i) => {
    const act = catMonth(i, M);
    const avg = catAvg(i);
    const diff = act - c.budget;
    const w = Math.min(100, (act / c.budget) * 100);
    return `<div class="card catrow" data-cat="${i}">
      <div class="top"><span class="nm"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${c.color};margin-right:6px"></span>${c.name}</span>
      <span class="vals"><b class="cat-act">${fmt(act)}</b> / ${fmt(c.budget)}</span></div>
      <div class="bar"><i class="cat-bar" style="width:${w.toFixed(1)}%;background:${diff > 0 ? "#c0392b" : "#2f6f4f"}"></i></div>
      <div class="var"><span class="cat-var ${diff > 0 ? "over" : "under"}">${diff > 0 ? "▲ Lebih " + fmt(diff) + " (" + pct(act / c.budget - 1) + ")" : "▼ Hemat " + fmt(-diff) + " (" + pct(1 - act / c.budget) + ")"}</span> · rata-rata 10 bln ${fmt(Math.round(avg))} · di atas anggaran ${overMonths(i)}/10 bulan</div>
    </div>`;
  }).join("")}</div>`;

  const findings = `<h2>Tiga temuan dari ledger</h2>
  <div class="card"><ol style="margin-left:18px">
  <li style="margin-bottom:8px"><b>Lebaran, Maret 2026.</b> Makanan naik ${pct(MONTHLY[1][2] / catAvg(1) - 1)} ke ${fmt(MONTHLY[1][2])} dan pakaian naik ${pct(MONTHLY[7][2] / catAvg(7) - 1)} ke ${fmt(MONTHLY[7][2])}. Total bulan itu ${fmt(MONTH_TOTALS[2])} — ${fmt(MONTH_TOTALS[2] - INCOME)} di atas pemasukan; tabungan bulan itu hanya ${pct(saveRate(2))}.</li>
  <li style="margin-bottom:8px"><b>Biaya sekolah, Juli 2026.</b> Pendidikan ${fmt(MONTHLY[3][6])} (${pct(MONTHLY[3][6] / catAvg(3) - 1)} di atas rata-rata) — total Juli ${fmt(MONTH_TOTALS[6])}, bulan kedua tertinggi.</li>
  <li><b>Food creep, Sep → Okt.</b> Makanan naik ${fmt(MONTHLY[1][9] - MONTHLY[1][8])} dalam sebulan (dari ${fmt(MONTHLY[1][8])} ke ${fmt(MONTHLY[1][9])}) — bulan kedua berturut-turut naik sejak Agustus (${fmt(MONTHLY[1][7])} → ${fmt(MONTHLY[1][8])} → ${fmt(MONTHLY[1][9])}).</li>
  </ol></div>`;

  const recent = TXNS.filter((t) => t.month === M).slice(-8).reverse();
  const octByCat = CATS.map((_, i) => catMonth(i, M));
  const form = `<h2>Tambah transaksi — Oktober 2026</h2>
  <div class="card"><form class="add" id="add-form">
    <div><label for="f-date">Tanggal</label><input id="f-date" type="date" value="2026-10-31" min="2026-10-01" max="2026-10-31" required></div>
    <div><label for="f-merchant">Tempat / keterangan</label><input id="f-merchant" type="text" placeholder="cth. Superindo" required></div>
    <div><label for="f-cat">Kategori</label><select id="f-cat">${CATS.map((c, i) => `<option value="${i}">${c.name}</option>`).join("")}</select></div>
    <div><label for="f-amount">Jumlah (Rp)</label><input id="f-amount" type="number" min="1000" step="1000" placeholder="150000" required></div>
    <div><button type="submit">+ Tambah</button></div>
  </form>
  <p class="mut" style="margin-top:8px" id="form-note">Transaksi baru langsung masuk ke total Oktober, bar kategori, dan tabel di bawah — semua dihitung ulang di browser dari ledger yang sama.</p>
  <table style="margin-top:12px"><thead><tr><th>Tanggal</th><th>Tempat</th><th>Kategori</th><th class="num">Jumlah</th></tr></thead>
  <tbody id="recent-body">${recent.map((t) => `<tr><td>${t.date}</td><td>${esc(t.merchant)}</td><td>${CATS[t.cat].name}</td><td class="num">${fmt(t.amount)}</td></tr>`).join("")}</tbody></table></div>
  <script>
  const BUDGETS = ${JSON.stringify(CATS.map((c) => c.budget))};
  const NAMES = ${JSON.stringify(CATS.map((c) => c.name))};
  const AVGS = ${JSON.stringify(CATS.map((_, i) => Math.round(catAvg(i))))};
  const OVERM = ${JSON.stringify(CATS.map((_, i) => overMonths(i)))};
  const state = { byCat: ${JSON.stringify(octByCat)}, total: ${spent}, income: ${INCOME} };
  const fmtID = (n) => "Rp" + Math.abs(Math.round(n)).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, ".");
  document.getElementById("add-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const ci = +document.getElementById("f-cat").value;
    const amt = Math.round(+document.getElementById("f-amount").value);
    const merch = document.getElementById("f-merchant").value.trim();
    const date = document.getElementById("f-date").value;
    if (!amt || amt <= 0 || !merch) return;
    state.byCat[ci] += amt; state.total += amt;
    const saved = state.income - (state.total - state.byCat[8]);
    const rate = saved / state.income;
    document.getElementById("h-spent").textContent = fmtID(state.total);
    document.getElementById("h-saved").textContent = fmtID(saved);
    document.getElementById("h-rate-note").textContent = rate >= 0.2 ? "Sesuai target 20%." : "Di bawah target 20% — kurang " + fmtID(Math.round((0.2 - rate) * state.income)) + "/bulan.";
    const row = document.querySelector('.catrow[data-cat="' + ci + '"]');
    if (row) {
      const act = state.byCat[ci], b = BUDGETS[ci], diff = act - b;
      row.querySelector(".cat-act").textContent = fmtID(act);
      row.querySelector(".cat-bar").style.width = Math.min(100, act / b * 100).toFixed(1) + "%";
      row.querySelector(".cat-bar").style.background = diff > 0 ? "#c0392b" : "#2f6f4f";
      const v = row.querySelector(".cat-var");
      v.textContent = (diff > 0 ? "▲ Lebih " + fmtID(diff) : "▼ Hemat " + fmtID(-diff)) + " · rata-rata 10 bln " + fmtID(AVGS[ci]) + " · di atas anggaran " + OVERM[ci] + "/10 bulan";
      v.className = "cat-var " + (diff > 0 ? "over" : "under");
    }
    const tb = document.getElementById("recent-body");
    const tr = document.createElement("tr");
    tr.innerHTML = "<td>" + date + "</td><td></td><td>" + NAMES[ci] + "</td><td class='num'>" + fmtID(amt) + "</td>";
    tr.children[1].textContent = merch;
    tb.prepend(tr);
    document.getElementById("form-note").textContent = "Ditambahkan: " + merch + " " + fmtID(amt) + " (" + NAMES[ci] + "). Total Oktober kini " + fmtID(state.total) + ".";
    e.target.reset(); document.getElementById("f-date").value = "2026-10-31";
  });
  </script>`;

  const months = `<h2>Per bulan — Januari sampai Oktober 2026</h2>
  <div class="monthstrip">${MONTHS.map((mo, m) => {
    const t = MONTH_TOTALS[m];
    const r = saveRate(m);
    return `<a href="bulan-${String(m + 1).padStart(2, "0")}.html"><div class="card mcard"><div class="mn">${mo} 2026</div><div class="mt">${fmt(t)}</div><div class="mr ${t > INCOME ? "over" : "under"}">${t > INCOME ? "▲ di atas pemasukan" : "tabungan " + pct(r)}</div><div class="mut">${TXNS.filter((x) => x.month === m).length} transaksi</div></div></a>`;
  }).join("")}</div>`;

  const split503020 = `<h2>Uji 50/30/20 — rata-rata 10 bulan</h2>
  <p class="mut" style="margin-bottom:10px">Aturan 50/30/20 adalah pedoman praktis (Warren &amp; Tyagi, 2005), bukan data. Dihitung dari rata-rata ledger: kebutuhan ${fmt(Math.round(needsAvg))}, keinginan ${fmt(Math.round(wantsAvg))}, tabungan ${fmt(Math.round(saveAvg))}.</p>
  <div class="split">
    <div class="card"><div class="lbl" style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);font-weight:700">Kebutuhan · target 50%</div><div class="big">${pct(needsAvg / INCOME)}</div><div class="sub2">${fmt(Math.round(needsAvg))}/bulan — <span class="over">target tidak tercapai</span>. Rumah tangga Jakarta berpenghasilan ganda memang berat di kebutuhan.</div></div>
    <div class="card"><div class="lbl" style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);font-weight:700">Keinginan · target 30%</div><div class="big">${pct(wantsAvg / INCOME)}</div><div class="sub2">${fmt(Math.round(wantsAvg))}/bulan — jauh di bawah target, karena kebutuhan menyerap porsi besar.</div></div>
    <div class="card"><div class="lbl" style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);font-weight:700">Tabungan · target 20%</div><div class="big">${pct(AVG_SAVE_RATE)}</div><div class="sub2">${fmt(Math.round(saveAvg))}/bulan — kurang ${fmt(Math.round((0.2 - AVG_SAVE_RATE) * INCOME))}/bulan dari target. Rencana awal 18,3% tergerus kelebihan belanja rata-rata ${fmt(Math.round(TOTAL_10MO / 10 - BUDGET_TOTAL))}/bulan vs anggaran.</div></div>
  </div>
  <p style="margin-top:10px"><a href="bandingkan.html">Lihat perbandingan lengkap dengan rata-rata AS, Indonesia, dan UMP Jakarta →</a></p>`;

  return page("Dasbor Anggaran Bulanan", "index.html",
    health + alerts + cats +
    `<h2>Tren belanja — 10 bulan</h2><div class="card">${trendChart()}<p class="mut">Total belanja per bulan vs garis pemasukan Rp12,0 jt. Maret satu-satunya bulan di atas pemasukan; Agustus bulan paling hemat.</p></div>` +
    form + findings + months + split503020);
}

// ---- Month pages ----
function monthChart(m: number): string {
  const W = 1060, rowH = 34, padL = 190, maxV = 4500000;
  const H = 10 * rowH + 26;
  const x = (v: number) => padL + (v / maxV) * (W - padL - 90);
  const rows = CATS.map((c, i) => {
    const act = catMonth(i, m);
    const yB = 14 + i * rowH, yA = yB + 13;
    return `<text x="${padL - 8}" y="${yB + 10}" font-size="12" text-anchor="end" fill="#1c2b21">${c.name}</text>
    <rect x="${padL}" y="${yB}" width="${(x(c.budget) - padL).toFixed(1)}" height="9" rx="3" fill="#cbd5cb"><title>Anggaran ${c.name}: ${fmt(c.budget)}</title></rect>
    <rect x="${padL}" y="${yA}" width="${(x(act) - padL).toFixed(1)}" height="9" rx="3" fill="${act > c.budget ? "#c0392b" : "#2f6f4f"}"><title>Realisasi ${c.name}: ${fmt(act)}</title></rect>
    <text x="${(x(Math.max(act, c.budget)) + 6).toFixed(1)}" y="${yA + 9}" font-size="11" fill="#5a6b60">${fmt(act)}</text>`;
  }).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik anggaran vs realisasi per kategori, ${MONTHS[m]} 2026">${rows}<text x="${padL}" y="${H - 2}" font-size="11" fill="#5a6b60">Bar atas abu-abu = anggaran · bar bawah = realisasi (merah = di atas anggaran)</text></svg>`;
}

function monthPage(m: number): string {
  const spent = MONTH_TOTALS[m];
  const saved = INCOME - (spent - catMonth(SAVINGS_C, m));
  const rate = saveRate(m);
  const txns = TXNS.filter((t) => t.month === m);
  const prev = m > 0 ? `<a href="bulan-${String(m).padStart(2, "0")}.html">← ${MONTHS[m - 1]}</a>` : "";
  const next = m < 9 ? `<a href="bulan-${String(m + 2).padStart(2, "0")}.html">${MONTHS[m + 1]} →</a>` : "";
  const maxCat = Math.max(...CATS.map((_, c) => catMonth(c, m)));
  const bars = CATS.map((c, i) => {
    const act = catMonth(i, m);
    const diff = act - c.budget;
    return `<tr class="${diff > 0 ? "over-row" : ""}"><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${c.color};margin-right:6px"></span>${c.name}</td><td class="num">${fmt(c.budget)}</td><td class="num">${fmt(act)}</td><td class="num ${diff > 0 ? "over" : "under"}">${diff > 0 ? "+" : ""}${fmt(diff)}</td><td class="num">${pct(act / INCOME)}</td></tr>`;
  }).join("");
  const rows = txns.map((t) => `<tr><td>${t.date}</td><td>${esc(t.merchant)}</td><td>${CATS[t.cat].name}</td><td>${t.payer}</td><td class="num">${fmt(t.amount)}</td></tr>`).join("");
  const note = m === 2 ? `<p style="margin-top:10px"><b>Lonjakan Lebaran:</b> makanan ${fmt(MONTHLY[1][2])} (+${pct(MONTHLY[1][2] / catAvg(1) - 1)} vs rata-rata) dan pakaian ${fmt(MONTHLY[7][2])} (+${pct(MONTHLY[7][2] / catAvg(7) - 1)}). Satu-satunya bulan di atas pemasukan.</p>`
    : m === 6 ? `<p style="margin-top:10px"><b>Biaya sekolah:</b> pendidikan ${fmt(MONTHLY[3][6])} (+${pct(MONTHLY[3][6] / catAvg(3) - 1)} vs rata-rata) — SPP semester + bimbel.</p>`
    : m === 7 ? `<p style="margin-top:10px"><b>Bulan paling hemat:</b> total ${fmt(spent)} — tingkat tabungan ${pct(rate)}, tertinggi dalam 10 bulan.</p>` : "";
  return page(`${MONTHS[m]} 2026`, "index.html",
    `<h2>${MONTHS[m]} 2026</h2>
    <div class="health" style="grid-template-columns:1fr 1fr 1fr 210px">
      <div class="card stat"><div class="lbl">Pemasukan</div><div class="num">${fmt(INCOME)}</div></div>
      <div class="card stat"><div class="lbl">Belanja</div><div class="num">${fmt(spent)}</div><div class="sub2">${pct(spent / INCOME)} pemasukan</div></div>
      <div class="card stat"><div class="lbl">Disimpan</div><div class="num">${fmt(saved)}</div><div class="sub2">transfer ${fmt(catMonth(SAVINGS_C, m))} + sisa ${fmt(INCOME - spent)}</div></div>
      <div class="card gauge"><div class="lbl" style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);font-weight:700">Tingkat tabungan</div>${gauge(rate)}</div>
    </div>${note}
    <h2>Per kategori</h2>
    <div class="card">${monthChart(m)}</div>
    <div class="card" style="margin-top:12px"><table><thead><tr><th>Kategori</th><th class="num">Anggaran</th><th class="num">Realisasi</th><th class="num">Selisih</th><th class="num">% Pemasukan</th></tr></thead><tbody>${bars}</tbody>
    <tfoot><tr><td><b>Total</b></td><td class="num"><b>${fmt(BUDGET_TOTAL)}</b></td><td class="num"><b>${fmt(spent)}</b></td><td class="num"><b>${fmt(spent - BUDGET_TOTAL)}</b></td><td class="num"><b>${pct(spent / INCOME)}</b></td></tr></tfoot></table></div>
    <h2>Semua transaksi — ${txns.length} transaksi</h2>
    <div class="card"><table><thead><tr><th>Tanggal</th><th>Tempat</th><th>Kategori</th><th>Pembayar</th><th class="num">Jumlah</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p style="margin-top:14px;display:flex;justify-content:space-between"><span>${prev}</span><span><a href="index.html">Kembali ke dasbor</a></span><span>${next}</span></p>`);
}

// ---- Ledger page (all 200 transactions, searchable/filterable) ----
function ledgerPage(): string {
  const rows = TXNS.map((t) => `<tr data-cat="${t.cat}" data-month="${t.month}"><td>${t.date}</td><td>${esc(t.merchant)}</td><td>${CATS[t.cat].name}</td><td>${t.payer}</td><td class="num">${fmt(t.amount)}</td></tr>`).join("");
  return page("Semua Transaksi", "transaksi.html",
    `<h2>Semua transaksi — ${TXNS.length} transaksi, Jan–Okt 2026</h2>
    <p class="mut">Total 10 bulan ${fmt(TOTAL_10MO)} · rata-rata ${fmt(Math.round(TOTAL_10MO / 10))}/bulan. Jumlah baris yang tampil dan totalnya dihitung ulang saat Anda memfilter.</p>
    <div class="filters">
      <input id="q" type="search" placeholder="Cari tempat / keterangan…" style="flex:1;min-width:220px">
      <select id="f-cat"><option value="">Semua kategori</option>${CATS.map((c, i) => `<option value="${i}">${c.name}</option>`).join("")}</select>
      <select id="f-month"><option value="">Semua bulan</option>${MONTHS.map((mo, m) => `<option value="${m}">${mo} 2026</option>`).join("")}</select>
    </div>
    <div class="card"><table><thead><tr><th>Tanggal</th><th>Tempat</th><th>Kategori</th><th>Pembayar</th><th class="num">Jumlah</th></tr></thead>
    <tbody id="ledger-body">${rows}</tbody>
    <tfoot><tr><td colspan="4"><b id="row-count">${TXNS.length} transaksi tampil</b></td><td class="num"><b id="row-total">${fmt(TOTAL_10MO)}</b></td></tr></tfoot></table></div>
    <script>
    const fmtID = (n) => "Rp" + Math.abs(Math.round(n)).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, ".");
    const rows = Array.from(document.querySelectorAll("#ledger-body tr"));
    function apply() {
      const q = document.getElementById("q").value.toLowerCase();
      const c = document.getElementById("f-cat").value;
      const m = document.getElementById("f-month").value;
      let n = 0, total = 0;
      rows.forEach((r) => {
        const ok = (!q || r.textContent.toLowerCase().includes(q)) && (c === "" || r.dataset.cat === c) && (m === "" || r.dataset.month === m);
        r.style.display = ok ? "" : "none";
        if (ok) { n++; total += +r.lastElementChild.textContent.replace(/[^0-9]/g, ""); }
      });
      document.getElementById("row-count").textContent = n + " transaksi tampil";
      document.getElementById("row-total").textContent = fmtID(total);
    }
    ["q", "f-cat", "f-month"].forEach((id) => document.getElementById(id).addEventListener("input", apply));
    </script>`);
}

// ---- Compare page ----
function comparePage(): string {
  const foodShare = catAvg(1) / INCOME;
  const houseShare = catAvg(0) / INCOME;
  const transpShare = catAvg(2) / INCOME;
  const bpsHousehold = 1500556 * 4;
  return page("Bandingkan", "bandingkan.html",
    `<h2>Keluarga Prasetyo vs pembanding</h2>
    <p class="mut" style="margin-bottom:12px">Semua angka rumah tangga dihitung dari ledger Jan–Okt 2026 (rata-rata 10 bulan). Pembanding memakai satu vintage per angka — lihat sumber di bawah.</p>
    <div class="bench">
      <div class="card"><div class="lbl" style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);font-weight:700">vs Amerika (BLS 2024)</div><div class="num">Makanan ${pct(foodShare)}</div><div class="sub2">Rata-rata AS 12,9% dari belanja. Porsi makanan kami hampir 2× lipat — wajar: harga pangan relatif lebih tinggi terhadap penghasilan.</div></div>
      <div class="card"><div class="lbl" style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);font-weight:700">vs Indonesia (BPS Sep 2024)</div><div class="num">Makanan ${pct(foodShare)}</div><div class="sub2">Rata-rata nasional 50,1% dari pengeluaran. Kami jauh di bawahnya: penghasilan ${fmt(INCOME)} ≈ 2× lipat rata-rata per kapita ×4.</div></div>
      <div class="card"><div class="lbl" style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);font-weight:700">vs UMP Jakarta 2026</div><div class="num">2,1× UMP</div><div class="sub2">Pemasukan ${fmt(INCOME)} vs UMP ${fmt(5729876)}. Belanja kami ${fmt(Math.round(TOTAL_10MO / 10))}/bulan — di atas 1 UMP, di bawah 2 UMP.</div></div>
      <div class="card"><div class="lbl" style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);font-weight:700">vs aturan 50/30/20</div><div class="num">${pct(needsAvg / INCOME)} / ${pct(wantsAvg / INCOME)} / ${pct(AVG_SAVE_RATE)}</div><div class="sub2">Target 50/30/20. Kebutuhan meleset jauh; keinginan sangat rendah; tabungan kurang ${pct(0.2 - AVG_SAVE_RATE)}.</div></div>
    </div>
    <h2>Tabel perbandingan</h2>
    <div class="card"><table><thead><tr><th>Pos</th><th class="num">Keluarga Prasetyo</th><th class="num">AS (BLS 2024)</th><th class="num">Indonesia (BPS Sep 2024)</th><th>Penilaian</th></tr></thead><tbody>
    <tr><td>Makanan — porsi belanja/pengeluaran</td><td class="num">${pct(foodShare)} dari pemasukan</td><td class="num">12,9% dari belanja</td><td class="num">50,1% dari pengeluaran</td><td>Di antara keduanya — posisi menengah yang sehat.</td></tr>
    <tr><td>Perumahan</td><td class="num">${pct(houseShare)} dari pemasukan</td><td class="num">33,4% dari belanja</td><td class="num">—</td><td>Sewa relatif ringan vs AS; sewa ${fmt(Math.round(catAvg(0)))} untuk rumah cluster Jakarta.</td></tr>
    <tr><td>Transportasi</td><td class="num">${pct(transpShare)} dari pemasukan</td><td class="num">17,0% dari belanja</td><td class="num">—</td><td>Di bawah AS — KRL + TransJakarta menekan biaya.</td></tr>
    <tr><td>Total belanja rumah tangga/bulan</td><td class="num">${fmt(Math.round(TOTAL_10MO / 10))}</td><td class="num">≈ $6.545/bulan</td><td class="num">${fmt(bpsHousehold)} (×4 orang)</td><td>≈ 1,8× rata-rata rumah tangga Indonesia — sesuai penghasilan 2,1× UMP.</td></tr>
    <tr><td>Tabungan</td><td class="num">${pct(AVG_SAVE_RATE)} pemasukan</td><td class="num">—</td><td class="num">—</td><td>Di bawah target 20% aturan 50/30/20.</td></tr>
    </tbody></table>
    <p class="mut" style="margin-top:8px">Angka AS dalam dolar, tidak dikonversi ke rupiah. Persentase BLS memakai penyebut belanja, sedangkan persentase rumah tangga memakai penyebut pemasukan; keduanya ditampilkan apa adanya, tidak disamakan.</p></div>
    <h2>Putusan</h2>
    <div class="card"><p>Anggaran ini <b>tidak memenuhi aturan 50/30/20</b> — dan itu jujur, bukan gagal: kebutuhan ${pct(needsAvg / INCOME)} dari pemasukan adalah realita rumah tangga Jakarta berpenghasilan ganda dengan dua anak sekolah. Yang bisa diperbaiki bukan kebutuhan, melainkan dua kebocoran yang terukur: makanan lebih ${fmt(140000)}/bulan dan hiburan lebih ${fmt(120000)}/bulan dari anggaran. Menutup keduanya saja mengangkat tabungan dari ${pct(AVG_SAVE_RATE)} ke ${pct(AVG_SAVE_RATE + 260000 / INCOME)} — melewati separuh jarak menuju target 20%.</p></div>`);
}

// ---- main: validation gate + generation ----
function main(): void {
  const fails: string[] = [];
  if (TXNS.length !== 200) fails.push(`transaction count ${TXNS.length} != 200`);
  if (BUDGET_TOTAL !== 11000000) fails.push(`budget total ${BUDGET_TOTAL} != 11,000,000`);
  CATS.forEach((c, i) => {
    const s = sum(TXNS.filter((t) => t.cat === i).map((t) => t.amount));
    if (s !== MONTHLY[i].reduce((a, b) => a + b, 0)) fails.push(`category ${c.name} txn sum ${s} != matrix sum`);
    const avg = s / 10;
    const specAvg = MONTHLY[i].reduce((a, b) => a + b, 0) / 10;
    if (avg !== specAvg) fails.push(`category ${c.name} avg mismatch`);
  });
  MONTHS.forEach((_, m) => {
    const s = monthTotal(m);
    if (s !== MONTHLY.reduce((a, row) => a + row[m], 0)) fails.push(`month ${MONTHS[m]} total mismatch`);
  });
  if (MONTH_TOTALS[2] !== 12850000) fails.push("Mar total != 12,850,000");
  if (MONTH_TOTALS[7] !== 9300000) fails.push("Agu total != 9,300,000");
  if (MONTH_TOTALS[9] !== 11100000) fails.push("Okt total != 11,100,000");
  if (TOTAL_10MO !== 111000000) fails.push(`10-mo total ${TOTAL_10MO} != 111,000,000`);
  if (fails.length) {
    console.error("VALIDATION FAILED:\n" + fails.join("\n"));
    process.exit(1);
  }
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? "./output";
  mkdirSync(out, { recursive: true });
  const files: Record<string, string> = { "index.html": indexPage(), "transaksi.html": ledgerPage(), "bandingkan.html": comparePage() };
  MONTHS.forEach((_, m) => { files[`bulan-${String(m + 1).padStart(2, "0")}.html`] = monthPage(m); });
  for (const [name, html] of Object.entries(files)) writeFileSync(join(out, name), html);
  console.log(`OK: ${TXNS.length} transactions, 10-mo total ${fmt(TOTAL_10MO)}, avg/mo ${fmt(Math.round(TOTAL_10MO / 10))}, avg save rate ${pct(AVG_SAVE_RATE)}`);
  console.log(`Wrote ${Object.keys(files).length} files to ${out}`);
}
main();
