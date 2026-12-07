# Regional Colleges Reference Dataset (~100 km of Aurangabad / Chhatrapati Sambhajinagar)

## Official Sources Used (Fetched 2026-12-07)
1. **Dr. Babasaheb Ambedkar Marathwada University (BAMU) — Affiliated Colleges Directories** (`427` raw rows)
   - Chhatrapati Sambhajinagar District: <https://www.bamu.ac.in/media/nphleeiw/chhatrapati-sambhajinagar.pdf>
   - Jalna District: <https://www.bamu.ac.in/media/xzvl2upu/jalna.pdf>
   - Beed District: <https://www.bamu.ac.in/media/yd3djosk/beed.pdf>
   - Traceability: `source_record_id` formatted as `BAMU-CSN:p<page>-r<row>`, `BAMU-JALNA:p<page>-r<row>`, `BAMU-BEED:p<page>-r<row>`.
2. **Directorate of Technical Education (DTE), Maharashtra — UG/PG Institutes 2026-27** (`496` regional/adjacent-district rows out of `1,685` scraped)
   - Portal: <https://ugpg26.dtemaharashtra.gov.in/StaticPages/frmFilterChoiceCode.aspx>
   - Traceability: `source_record_id` = `DTE:<InstituteCode>`, paired with its direct summary URL (`?InstituteCode=<code>`).
3. **All India Council for Technical Education (AICTE) — Approved Institutes 2026-27** (`1,600` unique MH Permanent IDs across 2026-27, Engineering, Management, MCA, and Diploma slices)
   - Portal: <https://facilities.aicte-india.org/dashboard/pages/angulardashboard.php#!/approved>
   - Traceability: `source_record_id` = `AICTE:<PermanentID>`.
4. **University Grants Commission (UGC) — Consolidated List of All Universities** (`4` regional universities)
   - PDF: <https://www.ugc.gov.in/oldpdf/Consolidated%20list%20of%20All%20Universities.pdf>
   - Traceability: `source_record_id` = `UGC:<SrNo>` (`UGC:531`, `UGC:551`, `UGC:557`, `UGC:560`).

## Institution Type Set & Exclusions
- **Consistent allowed type set (6 types):**
  - `arts_science_commerce` (`220`)
  - `engineering` (`58`)
  - `management` (`49`)
  - `computer_application` (`35`)
  - `polytechnic` (`22`)
  - `university` (`4`)
- **Excluded specialised colleges (`127` rows moved to `data/colleges/excluded_by_type.json`):** `pharmacy` (`71`), `education` (`32`), `law` (`8`), `social_work` (`6`), `fine_art_design` (`3`), `architecture` (`2`), `library_science` (`2`), `journalism_mass_comm` (`1`), `medical` (`1`), `hotel_management` (`1`). Students from excluded colleges select **"Other College"** in the `/enquiry` UI (UI-only, never stored in `colleges`).

## ~100 km Boundary, Geocoding Audit & `distance_method`
- **Reference centre:** Aurangabad / Chhatrapati Sambhajinagar city centre (`19.87757° N, 75.34226° E`, GeoNames ID `1278149`).
- **Geocoding source:** GeoNames India (`IN.txt`, CC-BY 4.0), strictly **constrained by Maharashtra `admin2` district code**.
- **Attribution placement:** GeoNames CC-BY 4.0 attribution is rendered in a small **"Data sources"** line in the `/enquiry` page footer area (not under the combobox).
- **Village/town audit (`data/colleges/geocoding_audit.json`):** `376` settlement queries audited with `source_taluka`, `matched_geonames_id`, `candidate_count`, `distance_to_taluka_hq_km`, and `distance_to_aurangabad_km`.
- **Ambiguous Chhatrapati Sambhajinagar villages:** The `17` flagged Chhatrapati Sambhajinagar district rows (`15` allowed types -> `colleges.json`, `2` pharmacy -> `excluded_by_type.json`) use `distance_method = 'district_hq'`, `city` set to the published village/taluka text, and `NULL` coordinates/distance. Ambiguous or unresolved rows in `Jalna` and all outer districts (`65` rows) stay in `data/colleges/needs_human_verification.json`.
- **Distance invariant:**
  - `distance_method = 'haversine'` (`339` rows): measured spherical Haversine distance (`R = 6,371 km`, `<= 100.00 km`) with non-null coordinates.
  - `distance_method = 'district_hq'` (`49` rows): `NULL` for `latitude`, `longitude`, and `distance_km_from_aurangabad`.

## Verbatim Source Names & Cleaned Display Names
- `source_name` preserves the published string verbatim; `name` isolates the college segment from `"Trust, College, City"` comma patterns where unambiguous and normalizes typos and casing (`363` changes logged in `data/colleges/name_changes.json`).

## Files & How to Seed / Rebuild
- `data/colleges/colleges.json` — `388` verified colleges (`66` multi-source duplicates merged)
- `data/colleges/excluded_by_type.json` — `127` specialised/out-of-scope-type colleges
- `data/colleges/geocoding_audit.json` — `376` geocoding audit records
- `data/colleges/needs_human_verification.json` — `65` outer-district ambiguous/unresolved records
- `data/colleges/name_changes.json` — `363` before/after display-name cleanups
- Rebuild from raw sources via `scripts/data-build/build-colleges.mjs`.
- Seed idempotently (upsert + soft-deactivation of absent official rows):
  ```bash
  node scripts/seed-colleges.mjs --dry-run
  node scripts/seed-colleges.mjs --env-file=.env --confirm-target=.env
  ```
