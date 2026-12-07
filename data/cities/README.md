# India Cities & States Reference Dataset

## Source & Licence
- **Source:** GeoNames India (`IN.txt` + `admin1CodesASCII.txt`) — <https://download.geonames.org/export/dump/>
- **Licence:** Creative Commons Attribution 4.0 International (**CC-BY 4.0**).
- **Attribution placement:** Documented here in `data/cities/README.md`, and rendered as a small **"Data sources"** line in the `/enquiry` page footer area (not under the combobox).
- **Fetched & verified on:** `2026-12-07`
- **Dataset size:** **3,964** cities/towns (**490** in Maharashtra)

## Selection, Alias Filtering & Deduplication Rules
- Included India populated places (`feature_class = 'P'`) with `population >= 15,000` or administrative seat codes `PPLC`, `PPLA`, `PPLA2`, `PPLA3`, `PPLA4`.
- Included **every Maharashtra (`IN.16`) taluka headquarters / `ADM3` subdistrict** regardless of population (353 distinct talukas matched to GeoNames `P` records where present and `ADM3` entries where absent, excluding 4 redundant district/urban-wrapper labels covered by Mumbai, Nagpur, and Pune), plus `Pachod` (GeoNames `1260952` `Pāchūd` in Paithan taluka, Chhatrapati Sambhajinagar district).
- Enforced uniqueness on `(normalized_name, state_code)` so same-named cities in different states remain distinct while same-state homonyms resolve to the higher-ranked administrative seat / larger population.
- **Strict alias filtering:** Kept Latin ASCII aliases without parentheses, at least 3 characters long, max **5** aliases per city, combining curated Indian official/historical aliases (`Chhatrapati Sambhajinagar` ↔ `Aurangabad` / `CSN` / `Sambhajinagar`, `Mumbai` ↔ `Bombay`, `Pune` ↔ `Poona`, `Ahilyanagar` ↔ `Ahmednagar`, `Dharashiv` ↔ `Osmanabad`, `Beed` ↔ `Bid`, `Yeola` ↔ `Yevla`, `Pachod` ↔ `Pachud`, `New Delhi` ↔ `Delhi` / `NCR`, `Bengaluru` ↔ `Bangalore`, etc.) with capitalized GeoNames alternates (dropping Pinyin, all-lowercase transliterations, parenthetical foreign labels, and uncurated 3-letter codes).

## How to Seed or Refresh
```bash
# Offline dry-run validation (0 DB writes)
node scripts/seed-cities.mjs --dry-run

# Dry-run comparison against DB (read-only count of rows that would be deactivated)
node scripts/seed-cities.mjs --env-file=.env --confirm-target=.env --dry-run

# Seed / upsert idempotently and soft-deactivate absent GeoNames rows (is_active = FALSE)
node scripts/seed-cities.mjs --env-file=.env --confirm-target=.env
```
The seed script upserts on `UNIQUE (normalized_name, state_code)` and never hard-deletes absent rows; absent rows from the same GeoNames batch are set `is_active = FALSE`.
