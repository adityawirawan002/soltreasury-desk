# SOLTREASURY — *Who holds Solana's corporate float — and where does it break even?*

**Solana Public-Company Treasury Risk Desk, Primary-Filing Buy/Sell Tracker & Embeddable Live SVG Chart Studio**  
Built for the **Superteam Earn — Long Tail: Analytics, Data & Media with CoinGecko Data** hackathon.

- **Live Broadsheet (Live CoinGecko Pro + Solana Mainnet RPC):** https://soltreasury-desk.moni-craft.workers.dev/?mode=live
- **Live Broadsheet (Zero-Key Deterministic Demo):** https://soltreasury-desk.moni-craft.workers.dev/?mode=demo
- **Walkthrough Video (<=3 min):** https://soltreasury-desk.moni-craft.workers.dev/video
- **Live Embeddable Break-Even SVG Chart:** https://soltreasury-desk.moni-craft.workers.dev/embed/breakeven.svg
- **Live Embeddable Concentration SVG Chart:** https://soltreasury-desk.moni-craft.workers.dev/embed/concentration.svg
- **Auto-Generated Newsletter & X-Thread Brief API:** https://soltreasury-desk.moni-craft.workers.dev/api/brief
- **Source Repository:** https://github.com/adityawirawan002/soltreasury-desk

---

## The Insight (Not Just Numbers)

Most crypto treasury trackers print a raw leaderboard — and worse, treat `total_entry_value_usd: 0` as "$0 cost basis," inventing fake profits. **SOLTREASURY** is an investigative data desk built to answer four questions researchers, analysts, and newsletter writers actually ask:

1. **How big is Solana's corporate float in network terms?**  
   24 public companies hold **18.82M SOL** (**3.17%** of Solana's live circulating supply verified via Solana Mainnet RPC `getSupply`) — equal to **305 days** of Solana's entire `3.52%` annual network issuance (`getInflationRate`).
2. **Where does the corporate trade actually break even — without fabricating undisclosed entries?**  
   **14 of 24 filers (13.34M SOL, 70.9% of the float)** do not disclose cost basis; SOLTREASURY strictly labels them `Undisclosed` rather than treating `0` as free. Across the **8 active disclosed-cost filers** (`5.48M SOL`, `$936.0M` disclosed cost), weighted average entry is **`$170.68 / SOL`** (spanning `$109.41` at BitGo to `$220.44` at Solana Company), leaving the cohort **`-65.1%` (`-$609.3M`) underwater** at spot `$59.58`.
3. **What happens if SOL rallies or crashes?**  
   Move the interactive **SOL Price Stress-Test Slider (`$25 → $300`)** to recompute every company's live unrealized P&L, drawdown, and exact **"Disclosed Filers Above Break-Even"** counter (`0/8` at `$60` → `7/8` at `$175` → `8/8` at `$250`).
4. **How do writers and analysts publish this live?**  
   Drop standalone CORS-enabled SVG charts (`<img src=".../embed/breakeven.svg" />`, `<img src=".../embed/concentration.svg" />`) or responsive iframe cards (`/embed/card`) directly into Substack, Ghost, or blogs — they stay current after publishing — or copy the auto-generated **5-line Newsletter Brief & X Thread** (`/api/brief`).

---

## Screenshots

| Front-Page Masthead, Lead Insight & Integrity Rule | Stress-Test Ledger (`$175 SOL` · Disclosed Filter) |
|---|---|
| ![Masthead and KPIs](docs/screenshots/01-masthead-breakeven.png) | ![Stress-Test Ledger](docs/screenshots/02-stress-test-ledger.png) |

| Live Embeddable Chart Studio & Auto-Brief | Zero-Overflow Mobile Broadsheet (`390×844`) |
|---|---|
| ![Embed Studio & Break-Even Ladder](docs/screenshots/03-filings-embed-studio.png) | ![Mobile Broadsheet](docs/screenshots/04-mobile-broadsheet.png) |

---

## How CoinGecko API is used

| Endpoint | Role in SOLTREASURY |
|---|---|
| `GET /companies/public_treasury/solana` | Supplies all 24 public-company SOL treasuries, share of supply, country, ticker, current value, and disclosed entry cost basis. |
| `GET /public_treasury/{entity_id}/transaction_history?coin_ids=solana` | Powers the chronological **Primary-Filing Buy/Sell Timeline** across the top 8 Solana treasury companies (`forward-industries`, `defi-dev`, `upexi`, `solana-company`, `galaxy-digital-holdings-ltd`, `yueda-digital-holding`, `sol-strategies`, `bitgo-holdings`) with real execution prices and clickable press-release/IR `source_url` links. |
| `GET /companies/public_treasury/bitcoin` & `/companies/public_treasury/ethereum` | Drives the cross-chain corporate float concentration benchmark (`SOL 3.17% / 24 cos` vs `BTC 6.11% / 181 cos` vs `ETH 6.7% / 35 cos`). |
| `GET /simple/price?ids=solana,bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true` | Live spot reference for break-even gap, drawdown, and mark-to-market calculations. |
| `GET /coins/solana/market_chart?vs_currency=usd&days=90&interval=daily` | Renders the **90-Day SOL Price vs. Corporate Entry Bands** editorial chart plate. |

---

## How Solana is used

SOLTREASURY queries **Solana Mainnet JSON-RPC (`https://api.mainnet-beta.solana.com`)** directly on every live refresh:
- `getSupply` (`excludeNonCirculatingAccountsList: true`) — verifies exact live circulating (`593.8M SOL`) and total (`638.9M SOL`) supply to compute true corporate float share instead of relying on static denominators.
- `getInflationRate` — computes annual SOL issuance (`3.522%` / `22.50M SOL/yr`) to express corporate holdings in **days of network inflation absorbed (`305 days`)**.
- `getEpochInfo` — stamps every broadsheet, API response, and embeddable chart with the verified Solana mainnet `slot` and `epoch`.

---

## Embed Live Charts in Any Newsletter or Blog

```html
<!-- Always-current Break-Even Price Ladder SVG -->
<img src="https://soltreasury-desk.moni-craft.workers.dev/embed/breakeven.svg"
     alt="Solana Corporate Treasury Break-Even Ladder — SOLTREASURY"
     width="1000" style="max-width:100%;height:auto" />

<!-- Always-current Cross-Chain Concentration SVG -->
<img src="https://soltreasury-desk.moni-craft.workers.dev/embed/concentration.svg"
     alt="Solana Corporate Float Concentration — SOLTREASURY"
     width="1000" style="max-width:100%;height:auto" />
```

---

## Quickstart (Run & Test Locally in <15s)

Requires **Node.js 20+**. **Zero runtime npm dependencies** — no `npm install` needed.

```bash
git clone https://github.com/adityawirawan002/soltreasury-desk.git
cd soltreasury-desk

# 1. Build Worker bundle & run all 15 unit, SVG, HTTP, failover, determinism & integrity tests
npm test

# 2. Start local server (zero API keys needed in deterministic demo mode)
npm start
# -> http://127.0.0.1:8787

# 3. Optional: run with live CoinGecko Pro + Solana Mainnet RPC
cp .env.example .env
COINGECKO_API_KEY=your_key npm start
# -> http://127.0.0.1:8787/?mode=live
```

---

## Attribution & License

- **Data provided by CoinGecko**
- On-chain supply & inflation verified via Solana Mainnet RPC (`getSupply`, `getInflationRate`, `getEpochInfo`).
- Licensed under the [MIT License](LICENSE). Research analytics only; not investment advice.
