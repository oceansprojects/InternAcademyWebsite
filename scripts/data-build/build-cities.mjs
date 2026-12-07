#!/usr/bin/env node
/**
 * Build data/cities/cities.json from GeoNames India (`IN.txt`).
 * Usage:
 *   node scripts/data-build/build-cities.mjs [--raw-dir=data/raw] [--out=data/cities/cities.json]
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const rawDirArg = args.find((a) => a.startsWith('--raw-dir='));
const outArg = args.find((a) => a.startsWith('--out='));
const RAW_DIR = path.resolve(
  process.cwd(),
  rawDirArg ? rawDirArg.split('=')[1] : process.env.RAW_DATA_DIR || 'data/raw'
);
const OUT_PATH = path.resolve(process.cwd(), outArg ? outArg.split('=')[1] : 'data/cities/cities.json');

const inTxtPath = fs.existsSync(path.join(RAW_DIR, 'IN.txt'))
  ? path.join(RAW_DIR, 'IN.txt')
  : path.join(RAW_DIR, 'geonames_in', 'IN.txt');

if (!fs.existsSync(inTxtPath)) {
  console.error(`GeoNames IN.txt not found in ${RAW_DIR}. See scripts/data-build/README.md for download instructions.`);
  process.exit(1);
}

// GeoNames India admin1 code -> [ISO-style 2-letter state_code, Official state_name]
const STATE_MAP = {
  '01': ['AN', 'Andaman and Nicobar Islands'],
  '02': ['AP', 'Andhra Pradesh'],
  '03': ['AS', 'Assam'],
  '05': ['CH', 'Chandigarh'],
  '07': ['DL', 'Delhi'],
  '09': ['GJ', 'Gujarat'],
  '10': ['HR', 'Haryana'],
  '11': ['HP', 'Himachal Pradesh'],
  '12': ['JK', 'Jammu and Kashmir'],
  '13': ['KL', 'Kerala'],
  '14': ['LD', 'Lakshadweep'],
  '16': ['MH', 'Maharashtra'],
  '17': ['MN', 'Manipur'],
  '18': ['ML', 'Meghalaya'],
  '19': ['KA', 'Karnataka'],
  '20': ['NL', 'Nagaland'],
  '21': ['OR', 'Odisha'],
  '22': ['PY', 'Puducherry'],
  '23': ['PB', 'Punjab'],
  '24': ['RJ', 'Rajasthan'],
  '25': ['TN', 'Tamil Nadu'],
  '26': ['TR', 'Tripura'],
  '28': ['WB', 'West Bengal'],
  '29': ['SK', 'Sikkim'],
  '30': ['AR', 'Arunachal Pradesh'],
  '31': ['MZ', 'Mizoram'],
  '33': ['GA', 'Goa'],
  '34': ['BR', 'Bihar'],
  '35': ['MP', 'Madhya Pradesh'],
  '36': ['UP', 'Uttar Pradesh'],
  '37': ['CT', 'Chhattisgarh'],
  '38': ['JH', 'Jharkhand'],
  '39': ['UT', 'Uttarakhand'],
  '40': ['TG', 'Telangana'],
  '41': ['LA', 'Ladakh'],
  '52': ['DN', 'Dadra and Nagar Haveli and Daman and Diu'],
};

const MAX_ALIASES = 5;

const CURATED_ALIASES = {
  'chhatrapati sambhajinagar|MH': ['Aurangabad', 'CSN', 'Sambhajinagar'],
  'aurangabad|MH': ['Chhatrapati Sambhajinagar', 'CSN', 'Sambhajinagar'],
  'mumbai|MH': ['Bombay'],
  'pune|MH': ['Poona'],
  'ahilyanagar|MH': ['Ahmednagar', 'Ahmadnagar', 'Nagar'],
  'ahmadnagar|MH': ['Ahilyanagar', 'Ahmednagar', 'Nagar'],
  'dharashiv|MH': ['Osmanabad'],
  'osmanabad|MH': ['Dharashiv'],
  'bid|MH': ['Beed', 'Bir'],
  'beed|MH': ['Bid', 'Bir'],
  'nashik|MH': ['Nasik'],
  'solapur|MH': ['Sholapur'],
  'amravati|MH': ['Amraoti'],
  'yeola|MH': ['Yevla'],
  'pachod|MH': ['Pachud'],
  'pachud|MH': ['Pachod'],
  'thane|MH': ['Thana'],
  'kalyan|MH': ['Kalyan-Dombivli', 'Kalyan Dombivali'],
  'vasai virar|MH': ['Vasai', 'Virar'],
  'pimpari|MH': ['Pimpri-Chinchwad', 'Pimpri Chinchwad', 'PCMC'],
  'pimpri|MH': ['Pimpri-Chinchwad', 'Pimpri Chinchwad'],
  'new delhi|DL': ['Delhi', 'NCR'],
  'delhi|DL': ['New Delhi', 'NCR', 'Dilli'],
  'bengaluru|KA': ['Bangalore'],
  'mysuru|KA': ['Mysore'],
  'mangaluru|KA': ['Mangalore'],
  'hubballi|KA': ['Hubli'],
  'belagavi|KA': ['Belgaum'],
  'kalaburagi|KA': ['Gulbarga'],
  'shivamogga|KA': ['Shimoga'],
  'vijayapura|KA': ['Bijapur'],
  'chennai|TN': ['Madras'],
  'thiruvananthapuram|KL': ['Trivandrum'],
  'kochi|KL': ['Cochin', 'Ernakulam'],
  'kozhikode|KL': ['Calicut'],
  'thrissur|KL': ['Trichur'],
  'kolkata|WB': ['Calcutta'],
  'varanasi|UP': ['Benares', 'Banaras', 'Kashi'],
  'prayagraj|UP': ['Allahabad'],
  'kanpur|UP': ['Cawnpore'],
  'ayodhya|UP': ['Faizabad'],
  'vadodara|GJ': ['Baroda'],
  'ahmedabad|GJ': ['Amdavad'],
  'gurugram|HR': ['Gurgaon'],
  'narmadapuram|MP': ['Hoshangabad'],
  'guwahati|AS': ['Gauhati'],
  'visakhapatnam|AP': ['Vizag', 'Waltair'],
  'vijayawada|AP': ['Bezwada'],
  'puducherry|PY': ['Pondicherry'],
  'panaji|GA': ['Panjim'],
  'jabalpur|MP': ['Jubbulpore'],
  'raipur|CT': ['Nava Raipur'],
  'hyderabad|TG': ['Secunderabad', 'Bhagyanagar'],
};

const PRIMARY_RENAME_BY_ID = new Map([
  [1278149, { name: 'Chhatrapati Sambhajinagar', extra: ['Aurangabad', 'CSN', 'Sambhajinagar'] }],
  [1260952, { name: 'Pachod', extra: ['Pachud'] }],
]);

function foldAscii(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^\x00-\x7F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeName(str) {
  return foldAscii(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NOISE_WORDS = /\b(gorod|oblast|raion|district|tehsil|taluka|municipality|corporation|urban|rural|cantonment|city|town)\b/i;

function isCleanLatinAlias(rawAlias, canonicalName, canonicalNorm, allowAllCaps = false) {
  const folded = foldAscii(rawAlias);
  if (!folded || folded.length < 3 || folded.length > 60) return null;
  if (/[()]/.test(folded) || /\s-\s/.test(folded)) return null;
  if (!/^[A-Za-z][A-Za-z\s.\-]*[A-Za-z]$/.test(folded)) return null;
  if (!allowAllCaps && folded === folded.toLowerCase()) return null;
  if (!allowAllCaps && /^[A-Z]{3}$/.test(folded)) return null;
  if (NOISE_WORDS.test(folded)) return null;
  const norm = normalizeName(folded);
  if (!norm || norm.length < 3 || norm === canonicalNorm) return null;
  if (folded === canonicalName) return null;
  const parts = folded.split(/\s+/);
  if (parts.length >= 3 && parts.every((p) => p.length <= 4)) return null;
  return folded;
}

const inLines = fs.readFileSync(inTxtPath, 'utf8').split(/\r?\n/);

const allRows = [];
const mhPplAll = [];
const mhAdm3All = [];

for (const line of inLines) {
  if (!line) continue;
  const c = line.split('\t');
  const st = STATE_MAP[c[10]];
  if (!st) continue;
  const row = {
    geoname_id: Number(c[0]),
    raw_name: c[1],
    ascii_name: foldAscii(c[2] || c[1]),
    alt_names: c[3] ? c[3].split(',').map((s) => s.trim()).filter(Boolean) : [],
    fclass: c[6],
    fcode: c[7],
    admin2: c[11],
    state_code: st[0],
    state_name: st[1],
    population: Number(c[14] || 0),
  };
  if (row.fclass === 'P') {
    allRows.push(row);
    if (row.state_code === 'MH') mhPplAll.push(row);
  } else if (row.state_code === 'MH' && row.fclass === 'A' && row.fcode === 'ADM3') {
    mhAdm3All.push(row);
  }
}

const F_RANK = { PPLC: 6, PPLA: 5, PPLA2: 4, PPLA3: 3, PPLA4: 2, PPL: 1, ADM3: 0 };

const selected = [];
const selectedIds = new Set();

for (const r of allRows) {
  if (['PPLC', 'PPLA', 'PPLA2', 'PPLA3', 'PPLA4'].includes(r.fcode) || r.population >= 15000) {
    selected.push(r);
    selectedIds.add(r.geoname_id);
  }
}

const SKIP_WRAPPER_ADM3 = new Set([8347322, 12681094, 12685530, 12686075]);
let adm3MatchedP = 0;
let adm3Direct = 0;

for (const t of mhAdm3All) {
  if (SKIP_WRAPPER_ADM3.has(t.geoname_id)) continue;
  const talNorm = normalizeName(t.ascii_name.replace(/\s+taluka$/i, ''));
  const pMatches = mhPplAll
    .filter((p) => {
      if (p.admin2 !== t.admin2) return false;
      if (normalizeName(p.ascii_name) === talNorm) return true;
      return p.alt_names.some((a) => normalizeName(a) === talNorm);
    })
    .sort((a, b) => (F_RANK[b.fcode] || 0) - (F_RANK[a.fcode] || 0) || b.population - a.population);

  if (pMatches.length > 0) {
    const p = pMatches[0];
    adm3MatchedP++;
    if (!selectedIds.has(p.geoname_id)) {
      selected.push(p);
      selectedIds.add(p.geoname_id);
    }
    if (normalizeName(t.ascii_name) !== normalizeName(p.ascii_name)) {
      p.alt_names.push(t.ascii_name);
    }
  } else {
    adm3Direct++;
    if (!selectedIds.has(t.geoname_id)) {
      selected.push(t);
      selectedIds.add(t.geoname_id);
    }
  }
}

const pachud = mhPplAll.find((p) => p.geoname_id === 1260952);
if (pachud && !selectedIds.has(pachud.geoname_id)) {
  selected.push(pachud);
  selectedIds.add(pachud.geoname_id);
}

const dedupedMap = new Map();
for (const r of selected) {
  const rename = PRIMARY_RENAME_BY_ID.get(r.geoname_id);
  const canonicalName = foldAscii(rename ? rename.name : r.ascii_name);
  const norm = normalizeName(canonicalName);
  if (!norm || !canonicalName) continue;
  const key = `${norm}|${r.state_code}`;
  const existing = dedupedMap.get(key);
  if (!existing) {
    dedupedMap.set(key, { ...r, canonicalName, norm });
  } else {
    const curRank = (F_RANK[r.fcode] ?? 0) * 1e9 + r.population;
    const oldRank = (F_RANK[existing.fcode] ?? 0) * 1e9 + existing.population;
    if (curRank > oldRank) {
      dedupedMap.set(key, { ...r, canonicalName, norm });
    }
  }
}

const cities = [];
for (const r of dedupedMap.values()) {
  const rename = PRIMARY_RENAME_BY_ID.get(r.geoname_id);
  const aliasMap = new Map();

  const pushAlias = (raw, curated = false) => {
    if (aliasMap.size >= MAX_ALIASES) return;
    const clean = isCleanLatinAlias(raw, r.canonicalName, r.norm, curated);
    if (!clean) return;
    const n = normalizeName(clean);
    if (!aliasMap.has(n)) aliasMap.set(n, clean);
  };

  if (rename) rename.extra.forEach((a) => pushAlias(a, true));
  const curatedKey = `${r.norm}|${r.state_code}`;
  if (CURATED_ALIASES[curatedKey]) {
    CURATED_ALIASES[curatedKey].forEach((a) => pushAlias(a, true));
  }
  for (const a of r.alt_names) {
    pushAlias(a, false);
  }

  const aliases = [...aliasMap.values()].slice(0, MAX_ALIASES);
  const normalized_aliases = aliases.map((a) => normalizeName(a));

  cities.push({
    geoname_id: r.geoname_id,
    name: r.canonicalName,
    normalized_name: r.norm,
    state_name: r.state_name,
    state_code: r.state_code,
    aliases,
    normalized_aliases,
    source: 'GeoNames India (CC-BY 4.0)',
    source_url: `https://www.geonames.org/${r.geoname_id}`,
  });
}

cities.sort((a, b) => a.state_code.localeCompare(b.state_code) || a.name.localeCompare(b.name));

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(cities, null, 2) + '\n', 'utf8');

const nonAsciiCount = cities.filter((c) => /[^\x00-\x7F]/.test(c.name + c.state_name + c.aliases.join(','))).length;
console.log(
  JSON.stringify({
    totalCities: cities.length,
    maharashtraCities: cities.filter((c) => c.state_code === 'MH').length,
    adm3MatchedP,
    adm3Direct,
    nonAsciiCount,
  })
);
if (nonAsciiCount > 0) {
  console.error('ERROR: Non-ASCII characters found in cities.json');
  process.exit(1);
}
