# Regional Colleges Reference Dataset (~100 km of Aurangabad / Chhatrapati Sambhajinagar)

## Official Sources Used (Fetched 2026-12-07)
1. **Dr. Babasaheb Ambedkar Marathwada University (BAMU) — Affiliated Colleges Directories** (`427` raw rows)
   - Chhatrapati Sambhajinagar District: <https://www.bamu.ac.in/media/nphleeiw/chhatrapati-sambhajinagar.pdf>
   - Jalna District: <https://www.bamu.ac.in/media/xzvl2upu/jalna.pdf>
   - Beed District: <https://www.bamu.ac.in/media/yd3djosk/beed.pdf>
   - Traceability: `source_record_id` formatted as `BAMU-CSN:p<page>-r<row>`, `BAMU-JALNA:p<page>-r<row>`, `BAMU-BEED:p<page>-r<row>`.
2. **Directorate of Technical Education (DTE), Maharashtra — UG/PG Institutes 2026-27** (`496` regional/adjacent-district rows out of `1,685` scraped)
   - Portal: <https://ugpg26.dtemaharashtra.gov.in/StaticPages/frmFilterChoiceCode.aspx>
   - Traceability: `source_record_id` = `DTE:<InstituteCode>`, paired with the exact summary URL (`?InstituteCode=<code`).
3. **All India Council for Technical Education (AICTE) — Approved Institutes 2026-27** (`1,600` unique MH Permanent IDs across 2026-27, Engineering, Management, MCA, and Diploma slices)
   - Portal: <https://facilities.aicte-india.org/dashboard/pages/angulardashboard.php#!/approved>
   - Traceability: `source_record_id` = `AICTE:<PermanentID>`.
4. **University Grants Commission (UGC) — Consolidated List of All Universities** (`4` regional universities)
   - PDF: <https://www.ugc.gov.in/oldpdf/Consolidated%20list%20of%20All%20Universities.pdf>
   - Traceability: `source_record_id` = `UGC:<SrNo>` (`UGC:531`, `UGC:551`, `UGC:557`, `UGC:560`).

## ~100 km Boundary, Geocoding Audit & `distance_method`
- **Reference centre:** Aurangabad / Chhatrapati Sambhajinagar city centre (`19.87757° N, 75.34226° E`, GeoNames ID `1278149`).
- **Geocoding source:** GeoNames India (`IN.txt`, CC-BY 4.0), strictly **constrained by Maharashtra `admin2` district code**.
- **Attribution placement:** GeoNames CC-BY 4.0 attribution is rendered in the **"Data sources"** line in the `/enquiry` page footer area (not under the combobox).
- **Village/town audit (`data/colleges/geocoding_audit.json`):** Every settlement match records `source_taluka`, `matched_geonames_id`, `candidate_count`, `distance_to_taluka_hq_km`, and `distance_to_aurangabad_km`. Any row with `candidate_count > 1` within the district or `distance_to_taluka_hq_km > 35 km` (or unresolved non-CSN district coordinates) is moved to `data/colleges/needs_human_verification.json` (`82` rows).
- **Distance invariant:**
  - `distance_method = 'haversine'` (`458` rows): measured spherical Haversine distance (`R = 6,371 km`, `<= 100.00 km`) with non-null `latitude`, `longitude`, and `distance_km_from_aurangabad`.
  - `distance_method = 'district_hq'` (`42` rows): used when a Chhatrapati Sambhajinagar district institute's rural place lacked an exact GeoNames point match and fell back to district scope; stores `NULL` for `latitude`, `longitude`, and `distance_km_from_aurangabad` (never `0 km`).

## Verbatim Source Names & Cleaned Display Names
- `source_name` preserves the published string verbatim.
- `name` applies normalized Title Case, acronym preservation, and typo/spacing cleanup (`Dr.sow.i.b.p.mahila` → `Dr. Sow. I.B.P. Mahila`, `Chatrpati` → `Chhatrapati`, `Mahavidylaya` → `Mahavidyalaya`, etc.).
- Every modified row (`417` rows) is recorded in `data/colleges/name_changes.json`.

## Audit Artifacts
- `data/colleges/colleges.json` — **500** deduplicated verified colleges (`64` multi-source duplicates merged, pipe-joined `source_record_id`).
- `data/colleges/geocoding_audit.json` — **376** village/place geocoding audit records.
- `data/colleges/needs_human_verification.json` — **82** ambiguous, taluka-inconsistent, or unresolved records.
- `data/colleges/name_changes.json` — **417** before/after display-name cleanups.

## How to Seed or Refresh
```bash
# Offline dry-run validation (0 DB writes)
node scripts/seed-colleges.mjs --dry-run

# Dry-run comparison against DB (read-only count of rows that would be deactivated)
node scripts/seed-colleges.mjs --env-file=.env --confirm-target=.env --dry-run

# Seed / upsert idempotently and soft-deactivate absent regional rows (is_active = FALSE)
node scripts/seed-colleges.mjs --env-file=.env --confirm-target=.env
```
The seed script upserts on `UNIQUE (normalized_name, city)` and never hard-deletes; absent rows from official regional batches are set `is_active = FALSE`, leaving manually created admin records untouched.
