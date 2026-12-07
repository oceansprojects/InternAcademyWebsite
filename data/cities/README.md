# India Cities & States Reference Dataset

## Source & Licence
- **Source:** GeoNames India (`IN.zip` + `admin1CodesASCII.txt`) — <https://download.geonames.org/export/dump/>
- **Licence:** Creative Commons Attribution 4.0 International (**CC-BY 4.0**).
- **Attribution placement:** Documented here in `data/cities/README.md`, in `docs/enquiry-page.md`, and in the `/enquiry` page attribution footer/caption when the city combobox is rendered.
- **Fetched & verified on:** `2026-12-07`

## Selection & Deduplication Rules
- Filtered `IN.txt` to `country_code = 'IN'`, `feature_class = 'P'`, `feature_code IN ('PPLC', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4', 'PPL')` (excluding historical/abandoned settlements `PPLH`/`PPLQ`).
- Included records meeting any of:
  1. `population >= 20,000` (all major towns and cities across India), OR
  2. `feature_code IN ('PPLC', 'PPLA', 'PPLA2')` (every national, state/UT, and district capital), OR
  3. Maharashtra (`IN.16`) populated places within `125 km` of Aurangabad (`19.87757, 75.34226`) with `population >= 3,000` or `feature_code = 'PPLA3'` (all regional towns and talukas near Chhatrapati Sambhajinagar).
- Mapped all 36 `admin1` codes to official Indian state/UT names and 2-letter `state_code`s.
- Enforced uniqueness on `(normalized_name, state_code)` so same-named cities in different states (e.g. `Aurangabad, MH` vs `Aurangabad, BR`) remain distinct while same-state duplicates are merged keeping the higher administrative rank / population.
- Merged GeoNames `alternatenames` with curated official/historical Indian city aliases (`Aurangabad` ↔ `Chhatrapati Sambhajinagar` / `CSN`, `Mumbai` ↔ `Bombay`, `Pune` ↔ `Poona`, `Ahilyanagar` ↔ `Ahmednagar`, `Dharashiv` ↔ `Osmanabad`, `Bengaluru` ↔ `Bangalore`, `Kolkata` ↔ `Calcutta`, `Chennai` ↔ `Madras`, `Prayagraj` ↔ `Allahabad`, `Gurugram` ↔ `Gurgaon`, `Vadodara` ↔ `Baroda`, etc.).

## How to Seed or Refresh
```bash
# Dry-run validation (no DB writes)
node scripts/seed-cities.mjs --dry-run

# Seed / upsert idempotently into the target Neon DB
node scripts/seed-cities.mjs --env-file=.env --confirm-target=.env
```
The seed script upserts on `UNIQUE (normalized_name, state_code)` and never duplicates existing rows.
