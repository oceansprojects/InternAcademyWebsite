# Reference Dataset Build Scripts

Reusable builders that regenerate [data/cities/cities.json](../../data/cities/cities.json) and [data/colleges/colleges.json](../../data/colleges/colleges.json) (plus audit files) directly from downloaded official primary sources.

## Required Raw Inputs (`--raw-dir=<path>` or `RAW_DATA_DIR`, default `data/raw/`)

These raw files are gitignored and must be downloaded locally before running either builder:

1. **GeoNames India (`IN.txt`)**
   - Official download URL: <https://download.geonames.org/export/dump/IN.zip> (extract `IN.txt` into `<raw-dir>/IN.txt` or `<raw-dir>/geonames_in/IN.txt`)
   - Licence: **CC-BY 4.0**
2. **Dr. BAMU Affiliated Colleges PDFs + TSV word extractions (`pdftotext -tsv`)**
   - Chhatrapati Sambhajinagar: <https://www.bamu.ac.in/media/nphleeiw/chhatrapati-sambhajinagar.pdf> -> `bamu_csn.tsv`
   - Jalna: <https://www.bamu.ac.in/media/xzvl2upu/jalna.pdf> -> `bamu_jalna.tsv`
   - Beed: <https://www.bamu.ac.in/media/yd3djosk/beed.pdf> -> `bamu_beed.tsv`
3. **DTE Maharashtra UG/PG Search Result HTML**
   - Portal: <https://ugpg26.dtemaharashtra.gov.in/StaticPages/frmFilterChoiceCode.aspx>
   - Save full filtered results table as `<raw-dir>/dte_ugpg_csn_result.html`
4. **AICTE Approved Institutes (Maharashtra JSON exports)**
   - Portal: <https://facilities.aicte-india.org/dashboard/pages/angulardashboard.php#!/approved>
   - Save `<raw-dir>/aicte_mh_2627.json`, `aicte_mh_engg.json`, `aicte_mh_mgmt.json`, `aicte_mh_ca.json`, `aicte_mh_diploma.json`
5. **UGC Consolidated List of All Universities**
   - Official PDF: <https://www.ugc.gov.in/oldpdf/Consolidated%20list%20of%20All%20Universities.pdf>

## Commands

```bash
# Rebuild cities.json
node scripts/data-build/build-cities.mjs --raw-dir=/path/to/raw

# Rebuild colleges.json, excluded_by_type.json, geocoding_audit.json, needs_human_verification.json, and name_changes.json
node scripts/data-build/build-colleges.mjs --raw-dir=/path/to/raw
```
