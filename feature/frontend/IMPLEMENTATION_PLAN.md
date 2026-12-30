# SpendWise – Implementation Plan ("Liquid Finance" Edition)

**Tagline:** *Track Your Money. Detect Your Risks. Control Your Future.*

SpendWise is a personal finance and proactive financial risk detection application designed as **Liquid Finance** — an editorial luxury pearl-white glassmorphism experience combining Apple-inspired translucency, expressive typography, and calm fluid visualizations. The frontend uses **HTML5, CSS3, Vanilla JavaScript, and Chart.js**; the Node.js API authenticates users and stores account data in PostgreSQL. LocalStorage is used only for the frontend cache, demo mode, and optional demo bank profile.

---

## 1. Architecture

Classic IIFE script modules attach to the shared `window.SW` namespace. Serve the frontend over HTTP (for example, VS Code Live Server) so it can call the authenticated Node.js API.

```
c:\Expensetracker\
├── index.html               # Pearl-white shell, ambient orbs, floating glass topbar, Studio Drawer, Floating Dock
├── css/
│   ├── tokens.css           # Liquid Finance design tokens, alabaster canvas, typography, ambient keyframes
│   ├── layout.css           # Floating topbar, frosted Studio Drawer, Floating Dock, asymmetric Bento grids
│   └── components.css       # Liquid Balance, Risk Pulse, Spending Orbit, Health Sculpture, sliders, glass cards
└── js/                      # Ordered classic <script> modules on window.SW
    ├── constants.js         # Categories, risk levels, default budgets, realistic Demo Mode seed
    ├── utils.js             # INR formatting, date/month helpers, escaping, CSV/file helpers
    ├── api-client.js        # Authenticated requests to the Node.js API
    ├── storage.js           # Server-backed account state, local demo/cache, JSON import/export
    ├── analytics.js         # Summaries, breakdowns, daily series, heatmap, recurring, what-if
    ├── risk-engine.js       # 6 rule-based detectors + 5-factor Financial Health Score
    ├── ui-components.js     # Thin-line SVG icons, Liquid Balance, Risk Pulse, Spending Orbit, Health Gauge, modals
    ├── charts.js            # Chart.js 4.4.4 light pearl/emerald/lavender theme + instance registry
    ├── views-core.js        # Editorial Bento Dashboard, Transactions ledger (+ modal), Budgets studio
    ├── views-insights.js    # Risk Center Observatory, What-If Projection Studio, Heatmap, Analytics
    └── app.js               # Hash routing, central state, Studio Drawer & Floating Dock bindings
```

**Account data flow:** PostgreSQL → Node.js API → `SW.api` / `SW.storage` → `SW.app` state → computations (`SW.analytics`, `SW.risk`) → DOM renderers. LocalStorage supports cache and demo-only features; it is not the account data source.

---

## 2. Signature Liquid Finance Visual Elements

1. **Liquid Balance Vessel** — Oversized editorial balance display over a drifting double-layer fluid SVG wave whose fill level and palette (emerald → amber → coral) respond to available headroom.
2. **Risk Pulse Observatory** — Breathing concentric glass rings around a luminous central Risk Core, encircled by clickable floating severity orbs that reveal plain-English explanations on hover/click.
3. **Spending Orbit** — Concentric dashed orbital tracks framing proportional translucent category glass orbs around the floating monthly total readout.
4. **Floating Transaction Dock** — Bottom-centered frosted glass pill dock giving instant one-tap navigation across views plus a standout emerald-to-mint `+` Add Transaction button.
5. **Financial Health Sculpture** — Multi-ring radial score indicator with gradient arc, delicate tick marks, editorial grade pill, and 5 hairline factor bars.
6. **What-If Projection Studio** — Tactile pearl sliders with dynamic emerald-to-lavender `--fill` liquid tracks, live horizontal liquid balance meter, dual Health Score gauges, and escalated/resolved risk diffs.

---

## 3. Feature Breakdown

| View | Key Capabilities |
|---|---|
| **Dashboard** | Asymmetric Bento layout: Liquid Balance vessel, Financial Health Sculpture, Spending Orbit, interactive Risk Pulse, Spending Trend & Pace chart (`Estimate`), Recent Activity feed & budget whispers. |
| **Transactions** | Minimal hairline ledger table (add/edit/delete via luminous modal), pill search/filter/sort bar, summary whispers, CSV export. |
| **Budgets** | Sculptural overall budget vessel with liquid fill bar, editable target (`Auto-set 80%`), category budget cards, `Distribute Remaining`, `Reset Defaults`, `Budget vs Actual` chart. |
| **Risk Center** | Interactive Risk Pulse Observatory + Financial Health Sculpture, 6-detector status strip, severity filter pills, explainable alert cards with *Why this triggered*, evidence chips, suggestions, dismiss/restore. |
| **What-If Simulator** | Instant zero-lag projection on every slider `input` event without mutating saved data: presets, impulse purchase, income delta, category %, custom budget, subscription cancel toggles, Escalated/Resolved/New risk diff. |
| **Spending Heatmap** | Selected Month Calendar & 7×13 GitHub-style Last 90 Days Activity matrix, clickable Day Inspector with quick *Add Transaction on This Date*, plus Day-of-Week × Category intensity matrix. |
| **Analytics** | Oversized whisper metrics, automated insights, Spending Orbit + hairline breakdown table, 6-month Income vs Expenses, Cumulative Spend & Pace (`Estimate`), Balance Exhaustion (`Estimate`), CSV/JSON exports. |
| **Demo Mode** | One-click college student scenario (₹12,000 income, ₹10,000 budget, recurring subscriptions, impulse purchase, category spike) across 3 months, with safe user-data backup and restore. |

---

## 4. Smart Risk Detection Rules & Health Score

**6 Local Rule-Based Detectors** *(all projections & alerts labeled `Estimate`)*:
1. **Overspending Detection** — Overall budget `>= 80%` (High) / `>= 100%` (Critical); per-category `>= 85%` / `>= 100%`.
2. **Unusual Expense Detection** — Category or daily average jumps `>= 30%` vs prior 2–3 month baseline.
3. **Spending Pattern Detection** — Single category `> 35%` of spend, or frequent small discretionary purchases (`>= 5` times).
4. **Balance Exhaustion Prediction** *(Estimate)* — Daily burn rate vs remaining balance & remaining days.
5. **Impulse Purchase Risk** — Non-essential expense `>= 20%` of available balance or `>= 3×` average expense.
6. **Subscription Leak Detection** — Flagged or auto-detected repeat charges across `>= 2` months.

**Financial Health Score (0–100):** Budget utilisation (`25`), Savings percentage (`25`), Spending consistency (`15`), Unusual expenses (`15`), Remaining balance (`20`).

---

## 5. Design System Tokens

- **Canvas:** Soft pearl-white alabaster (`#f6f7f9` → `#fbfcfe` → `#f3f6f5`) with drifting emerald, lavender, and mint ambient orbs.
- **Glass:** Translucent pearl panels (`rgba(255,255,255,0.68–0.84)`), `blur(26px) saturate(180%)`, luminous inner specular rim, airy shadows.
- **Typography:** `Instrument Serif` (editorial display accents), `Plus Jakarta Sans` (modern UI & oversized numerals), `JetBrains Mono` (delicate micro-labels & timestamps).
- **Palette:** Ink `#0f172a` / `#334155` / `#64748b`; Emerald `#059669` / `#10b981`; Lavender `#6d28d9` / `#7c3aed`; Amber `#d97706`; Rose/Coral `#e11d48`.

---

## 6. Verification Steps

1. Run `node --check` on every `js/*.js` file and verify balanced CSS braces across `tokens.css`, `layout.css`, and `components.css`.
2. Verify all required IDs, 7 `data-view` items in both Studio Drawer & Floating Dock, and exact 11 ordered `<script>` tags in `index.html`.
3. Inspect light-glass contrast (WCAG AA) ensuring zero leftover dark-mode black surfaces or white-on-white unreadable text.
4. Exercise interactive flows: Demo Mode toggle, Add/Edit/Delete modal, Budget persistence, Risk Pulse & Orbit selection, live Simulator `--fill` slider sync, 7×13 Heatmap & Day Inspector, and responsive layouts (`1440px`, `1024px`, `768px`, `390px`).
