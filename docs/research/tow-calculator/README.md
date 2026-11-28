# Tow calculator: "Will it tow my van?"

Route: `/tow-calculator`. An original page (not a clone) styled to look native to isuzuute.com.au. The owner enters what they're towing (caravan, boat, horse float or trailer), its loaded weight, whether it has brakes and, optionally, the towball download, the load in the tray and the number of people on board. Every D-MAX variant gets a yes / tight / no verdict and a one-line reason, plus the numbers behind it.

## Run it

```bash
npm install
npm run dev                      # http://localhost:3000/tow-calculator
# or the production build:
npm run build && npm run qa:serve   # http://127.0.0.1:3100/tow-calculator
npm test                         # towing logic unit tests (node --test)
node scripts/tow/smoke.mjs       # browser checks against qa:serve
node scripts/tow/screenshots.mjs # regenerates the PNGs in this folder
npm run tow:specs                # re-reads the D-MAX figures from isuzuute.com.au
```

## The checks (src/lib/towing.ts)

| check | used | limit |
|---|---|---|
| Towing capacity | loaded trailer weight | braked capacity, or for an unbraked trailer the lower of the unbraked rating and the 750kg legal limit |
| Towball download | the owner's figure, or 10% of trailer weight | max towball download |
| Payload (GVM) | people × 75kg + tray load + towball download | GVM − kerb weight |
| GCM | kerb weight + people + tray load + trailer weight | GCM |

Over a limit = **no**, at 90% or more = **tight**, a limit that isn't published = **check with dealer** (never yes). A variant's verdict is its worst check. 75kg per person, the 10% towball estimate and the 90% threshold are assumptions in `src/data/towing/assumptions.ts`, shown next to the results. They are not Isuzu figures.

## Spec figures: all verified

Read on 2026-11-29 from **https://www.isuzuute.com.au/d-max/compare-models**. That page's "Capacities, Dimensions & Weights" table is filled from the site's feed `/isuzuapi/CompareAPI/GetCompareModelData`. Raw snapshot: `dmax-compare-feed.json`. Generated data: `src/data/towing/dmax-variants.ts` (each value carries `sourceUrl`, `readOn` and `status`).

All 21 variants × 7 figures (147 values) were published, so all are `verified`. **None are unverified.** If a later re-read finds a gap, the generator writes `{ value: null, status: "unverified" }` and the UI shows an "Unverified" tag, or "Not published" with a "check with dealer" verdict.

Not covered: the TOUR MATE is an accessory pack on the LS-U / LS-U+ Crew Cab and has no separate row in the feed, so it isn't listed. Figures are for the vehicle as listed. Accessories add weight and reduce payload, and the disclaimer says so.

| variant | engine | braked | unbraked | GVM | GCM | kerb | payload | towball |
|---|---|--:|--:|--:|--:|--:|--:|--:|
| 4x4 BLADE Crew Cab Ute | 3.0L | 3,500 | 750 | 3,100 | 6,000 | 2199 | 901 | 350 |
| 4x4 X-TERRAIN Crew Cab Ute | 3.0L | 3,500 | 750 | 3,100 | 6,000 | 2170 | 930 | 350 |
| 4x4 LS-U+ Crew Cab Ute | 3.0L | 3,500 | 750 | 3,100 | 6,000 | 2105 | 995 | 350 |
| 4x4 LS-U Crew Cab Ute | 3.0L | 3,500 | 750 | 3,100 | 6,000 | 2105 | 995 | 350 |
| 4x4 LS-U Crew Cab Chassis | 3.0L | 3,500 | 750 | 3,100 | 6,000 | 1960 | 1140 | 350 |
| 4x4 X-RIDER Crew Cab Ute | 3.0L | 3,500 | 750 | 3,100 | 6,000 | 2060 | 1040 | 350 |
| 4x4 X-RIDER Crew Cab Ute (2.2L) | 2.2L | 3,500 | 750 | 3,100 | 6,000 | 2010 | 1090 | 350 |
| 4x4 SX Crew Cab Ute | 3.0L | 3,500 | 750 | 3,100 | 6,000 | 2035 | 1065 | 350 |
| 4x4 SX Crew Cab Ute (2.2L) | 2.2L | 3,500 | 750 | 3,100 | 6,000 | 1980 | 1120 | 350 |
| 4x4 SX Crew Cab Chassis | 3.0L | 3,500 | 750 | 3,100 | 6,000 | 1915 | 1185 | 350 |
| 4x4 SX Crew Cab Chassis (2.2L) | 2.2L | 3,500 | 750 | 3,100 | 6,000 | 1860 | 1240 | 350 |
| 4x4 SX Space Cab Chassis | 3.0L | 3,500 | 750 | 3,100 | 6,000 | 1860 | 1240 | 350 |
| 4x4 SX Single Cab Chassis | 3.0L | 3,500 | 750 | 3,100 | 6,000 | 1790 | 1310 | 350 |
| 4x2 LS-U Crew Cab Ute - High Ride | 3.0L | 3,500 | 750 | 3,000 | 5,850 | 2015 | 985 | 350 |
| 4x2 SX Crew Cab Ute - High Ride | 3.0L | 3,500 | 750 | 3,000 | 5,850 | 1950 | 1050 | 350 |
| 4x2 SX Crew Cab Ute (2.2L) - High Ride | 2.2L | 3,500 | 750 | 3,000 | 5,850 | 1895 | 1105 | 350 |
| 4x2 SX Crew Cab Chassis - High Ride | 3.0L | 3,500 | 750 | 3,000 | 5,850 | 1825 | 1175 | 350 |
| 4x2 SX Crew Cab Chassis (2.2L) - High Ride | 2.2L | 3,500 | 750 | 3,000 | 5,850 | 1775 | 1225 | 350 |
| 4x2 SX Space Cab Chassis - High Ride | 3.0L | 3,500 | 750 | 3,000 | 5,850 | 1775 | 1225 | 350 |
| 4x2 SX Single Cab Chassis - High Ride | 3.0L | 3,500 | 750 | 3,000 | 5,850 | 1700 | 1300 | 350 |
| 4x2 SX Single Cab Chassis (2.2L) - High Ride | 2.2L | 3,500 | 750 | 3,000 | 5,850 | 1650 | 1350 | 350 |

Kg throughout. Payload = GVM − kerb weight, per the site's footnote. Every 4x4 shows GVM 3,100 / GCM 6,000, and every 4x2 High Ride shows GVM 3,000 / GCM 5,850.

## Screenshots

Filled through the real form by `scripts/tow/screenshots.mjs` (radios picked with the keyboard). Each shows the calculator section with the first card of that verdict group opened. Inputs and results are in `scenarios.json`.

| state | inputs | result |
|---|---|---|
| yes | boat, 1,800kg, braked, 100kg tray, 2 people | 21 of 21 yes |
| tight | caravan, 3,300kg, braked, 2 people (towball estimated at 330kg) | 21 of 21 tight (94% of the 3,500kg towing capacity) |
| no | caravan, 3,500kg, braked, 350kg towball, 300kg tray, 4 people | 16 no (GCM and/or payload), 5 tight |

| | 390 | 768 | 1440 |
|---|---|---|---|
| yes | ![](yes-390.png) | ![](yes-768.png) | ![](yes-1440.png) |
| tight | ![](tight-390.png) | ![](tight-768.png) | ![](tight-1440.png) |
| no | ![](no-390.png) | ![](no-768.png) | ![](no-1440.png) |

Full page (yes state): `full-page-390.png`, `full-page-768.png`, `full-page-1440.png`.

## Look and feel

The look comes from `docs/research/isuzuute.com.au/` (discovery in the main checkout), not from eyeballing:
- Fonts are the site's own files, saved to `public/fonts/`: riftdemi for headings, riftbold for buttons and labels, aktiv_grotesk 400/700 for body copy.
- Colours come from tokens.json and css.json: red `#c21300` (hover `#8e0e00`), dark `#282828` (hover `#303030`), grey band `#eee`, body `#494949`. Breakpoints are the site's 768 and 992px.
- The hero uses the site's D-MAX Towing banner images (phone, tablet and desktop). The CTA band copies the grey Buying Tools band, its icons and the pill buttons with a chevron. The disclaimer copies the site's "Disclaimer" accordion.
- The yes / tight / no colours (green `#1d7a35`, amber `#a35200`, red) aren't from the site, which has no status palette. Each verdict also carries a text label and an icon, so colour is never the only signal.

## Accessibility

- Every input has a visible `<label>`, and hints and errors are linked with `aria-describedby` (`aria-invalid` is set on an error). Radio groups are `<fieldset>` + `<legend>` with native radios that stay focusable.
- One `role="status" aria-live="polite"` region announces the empty prompt, the fix-the-fields message and the verdict summary.
- The numbers sit in native `<details>`. The page has one h1, and headings run h2 → h3 → h4 → h5. `scripts/tow/smoke.mjs` checks all of this in a browser.
