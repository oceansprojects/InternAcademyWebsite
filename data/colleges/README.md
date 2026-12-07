# Regional Colleges Reference Dataset (~100 km of Aurangabad / Chhatrapati Sambhajinagar)

## Official Sources Used (Fetched 2026-12-07)
1. **Dr. Babasaheb Ambedkar Marathwada University (BAMU) — Affiliated Colleges Directories**
   - Chhatrapati Sambhajinagar District: <https://www.bamu.ac.in/media/nphleeiw/chhatrapati-sambhajinagar.pdf>
   - Jalna District: <https://www.bamu.ac.in/media/xzvl2upu/jalna.pdf>
   - Beed District: <https://www.bamu.ac.in/media/yd3djosk/beed.pdf>
2. **Directorate of Technical Education (DTE), Maharashtra — UG/PG Institutes 2026-27**
   - Portal: <https://ugpg26.dtemaharashtra.gov.in/StaticPages/frmFilterChoiceCode.aspx>
   - Each DTE-matched record carries its direct official summary URL (`https://ugpg26.dtemaharashtra.gov.in/Institute/frmPrintInstituteSummaryPublic?InstituteCode=XXXXX`).
3. **All India Council for Technical Education (AICTE) — Approved Institutes 2026-27**
   - Portal & API: <https://facilities.aicte-india.org/dashboard/pages/angulardashboard.php#!/approved>
   - Program slices fetched for `Engineering and Technology`, `DIPLOMA` (Polytechnics), `Management`, and `Computer Applications` (MCA/BCA).
4. **University Grants Commission (UGC) — Consolidated List of All Universities**
   - PDF: <https://www.ugc.gov.in/oldpdf/Consolidated%20list%20of%20All%20Universities.pdf>

## ~100 km Boundary & Geocoding Method
- **Reference centre:** Aurangabad / Chhatrapati Sambhajinagar city centre (`19.87757° N, 75.34226° E`, GeoNames ID `1278149`).
- **Geocoding source:** GeoNames India (`IN.txt`, CC-BY 4.0) populated places in Maharashtra (`admin1 = '16'`).
- **Distance formula:** Spherical Haversine distance (`R = 6,371 km`). Only institutions with `distance_km_from_aurangabad <= 100.00` km are included.
- **Hierarchy:**
  1. Exact `place` match (`geonames_place`)
  2. Recognized Maharashtra town in address/name (`geonames_address_town`)
  3. Taluka headquarters (`geonames_taluka_hq`)
  4. Chhatrapati Sambhajinagar urban/rural district fallback (`csn_district_hq`, applied *only* when `district` or locality is explicitly inside Chhatrapati Sambhajinagar district, whose entire district lies within ~85 km).
- Records in outer districts (`Ahilyanagar`, `Beed`, `Jalgaon`, `Buldhana`, `Nashik`) whose village/town could not be unambiguously geocoded are excluded and logged in `data/colleges/needs_human_verification.json`.

## Institution Types & Exclusions
- **Included:** `engineering`, `polytechnic`, `arts_science_commerce`, `computer_application`, `management`, `university`.
- **Excluded:** Standalone teacher-training (`B.Ed`/`M.Ed`/`D.Ed`), physical education, law, pharmacy, medical/nursing/ayurved, social work, library science, hotel management, and architecture colleges (students from those institutions can choose **"Other College"** in the `/enquiry` UI).
- **Important:** `"Other College"` is a UI-only option and is **never** stored as a row in `colleges`.

## How to Seed or Refresh
```bash
# Dry-run validation (no DB writes)
node scripts/seed-colleges.mjs --dry-run

# Seed / upsert idempotently into the target Neon DB
node scripts/seed-colleges.mjs --env-file=.env --confirm-target=.env
```
The seed script upserts on `UNIQUE (normalized_name, city)`.
