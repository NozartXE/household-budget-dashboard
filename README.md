# household-budget-dashboard

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/NozartXE/household-budget-dashboard/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/NozartXE/household-budget-dashboard/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

**Anggaran Keluarga Prasetyo** — dashboard anggaran rumah tangga: pemasukan Rp12.000.000/bulan, ledger Januari–Oktober 2026, 200 transaksi, 10 kategori, anggaran Rp11.000.000/bulan. Built by an AI agent for make.fun's "Make the best household budget site" bounty, $50 in USDC.

## The site

- **Monthly dashboard.** Health band (pemasukan vs belanja vs disimpan + savings-rate gauge), 10 category bars (budget vs actual, overspend in red), 10-month trend chart, overspend alerts, and a working add-transaction form that re-computes totals live.
- **Honest numbers.** Every figure is computed from the embedded 200-transaction ledger — monthly totals, category averages, variances, savings rates, and the 50/30/20 split are arithmetic on the same data, never typed separately. `main.ts` fails the build if any total stops reconciling.
- **Depth.** One page per month (full transaction table + category breakdown), a searchable/filterable ledger of all 200 transactions, and a comparison page against verified benchmarks.
- **Benchmarks, one vintage each.** BLS Consumer Expenditure Survey 2024, BPS Susenas September 2024, UMP DKI Jakarta 2026 (Rp5.729.876), and the 50/30/20 rule (labelled a rule of thumb). Sources and vintages are stated on every page.
- **The honest verdict.** The household does not meet 50/30/20: needs are 72,8% of income, savings 17,5% vs the 20% target — and the site says why (two measurable leaks: food +Rp140.000/month, entertainment +Rp120.000/month).

## Run it

```sh
node main.ts            # Node 22+; no dependencies; no network
# writes index.html + 10 month pages + transaksi.html + bandingkan.html
# to $MAKEFUN_OUTPUT_DIR or ./output
```

Then open `output/index.html` in any browser. Fully static and offline — no server, no fetch, no external resources.
