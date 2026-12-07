#!/usr/bin/env node
/**
 * Build data/colleges/colleges.json and audit/exclusion artifacts from official downloaded sources.
 * Usage:
 *   node scripts/data-build/build-colleges.mjs [--raw-dir=data/raw] [--out-dir=data/colleges]
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const rawDirArg = args.find((a) => a.startsWith('--raw-dir='));
const outDirArg = args.find((a) => a.startsWith('--out-dir='));
const RAW_DIR = path.resolve(
  process.cwd(),
  rawDirArg ? rawDirArg.split('=')[1] : process.env.RAW_DATA_DIR || 'data/raw'
);
const OUT_DIR = path.resolve(process.cwd(), outDirArg ? outDirArg.split('=')[1] : 'data/colleges');

const VERIFIED_ON = '2026-12-07';
const CSN_LAT = 19.87757;
const CSN_LON = 75.34226;

const inTxtPath = fs.existsSync(path.join(RAW_DIR, 'IN.txt'))
  ? path.join(RAW_DIR, 'IN.txt')
  : path.join(RAW_DIR, 'geonames_in', 'IN.txt');

const REQUIRED_RAW = [
  inTxtPath,
  path.join(RAW_DIR, 'bamu_csn.tsv'),
  path.join(RAW_DIR, 'bamu_jalna.tsv'),
  path.join(RAW_DIR, 'bamu_beed.tsv'),
  path.join(RAW_DIR, 'dte_ugpg_csn_result.html'),
  path.join(RAW_DIR, 'aicte_mh_2627.json'),
  path.join(RAW_DIR, 'aicte_mh_engg.json'),
  path.join(RAW_DIR, 'aicte_mh_mgmt.json'),
  path.join(RAW_DIR, 'aicte_mh_ca.json'),
  path.join(RAW_DIR, 'aicte_mh_diploma.json'),
];
for (const p of REQUIRED_RAW) {
  if (!fs.existsSync(p)) {
    console.error(`Missing raw input file: ${p}. See scripts/data-build/README.md.`);
    process.exit(1);
  }
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371.0;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Number((2 * R * Math.asin(Math.sqrt(a))).toFixed(2));
}

function foldAscii(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, "'")
    .replace(/[^\x00-\x7F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function norm(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toTitleCity(raw) {
  return foldAscii(raw)
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\s+/g, ' ')
    .trim();
}

const DISTRICT_MAP = {
  'chhatrapati sambhajinagar': { name: 'Chhatrapati Sambhajinagar', admin2: '515' },
  'chatrapati sambhaji nagar': { name: 'Chhatrapati Sambhajinagar', admin2: '515' },
  'chhatrapati sambhaji nagar': { name: 'Chhatrapati Sambhajinagar', admin2: '515' },
  'chatrapati sambhajinagar': { name: 'Chhatrapati Sambhajinagar', admin2: '515' },
  'sambhajinagar': { name: 'Chhatrapati Sambhajinagar', admin2: '515' },
  'aurangabad': { name: 'Chhatrapati Sambhajinagar', admin2: '515' },
  'jalna': { name: 'Jalna', admin2: '514' },
  'beed': { name: 'Beed', admin2: '523' },
  'bid': { name: 'Beed', admin2: '523' },
  'ahmednagar': { name: 'Ahilyanagar', admin2: '522' },
  'ahmadnagar': { name: 'Ahilyanagar', admin2: '522' },
  'ahilyanagar': { name: 'Ahilyanagar', admin2: '522' },
  'nashik': { name: 'Nashik', admin2: '516' },
  'nasik': { name: 'Nashik', admin2: '516' },
  'jalgaon': { name: 'Jalgaon', admin2: '499' },
  'buldhana': { name: 'Buldhana', admin2: '500' },
  'buldana': { name: 'Buldhana', admin2: '500' },
  'parbhani': { name: 'Parbhani', admin2: '513' },
  'hingoli': { name: 'Hingoli', admin2: '512' },
  'osmanabad': { name: 'Dharashiv', admin2: '525' },
  'dharashiv': { name: 'Dharashiv', admin2: '525' },
  'latur': { name: 'Latur', admin2: '524' },
  'nanded': { name: 'Nanded', admin2: '511' },
};

function resolveDistrict(raw) {
  const withoutRoads = String(raw || '').replace(
    /\b(?:Aurangabad|Chhatrapati Sambhajinagar|Sambhajinagar|Jalna|Beed|Bid|Ahmednagar|Ahilyanagar|Nashik|Nasik|Jalgaon|Buldhana|Buldana|Parbhani|Hingoli|Osmanabad|Dharashiv|Latur|Nanded)\s+(?:Road|Rd|Highway|Hwy|Bypass|By\s*Pass|Marg|Naka|Corner|Chowk)\b/gi,
    ' '
  );
  const explicitDist = withoutRoads.match(
    /\b(?:Dist\.?|District)\s*[:\-]?\s*([A-Za-z][A-Za-z\s]{2,30}?)(?=[,\.\d]|$|\s+(?:Maharashtra|Pin|India|4\d{5}))/i
  );
  if (explicitDist) {
    const en = norm(explicitDist[1]);
    if (DISTRICT_MAP[en]) return DISTRICT_MAP[en];
    for (const [k, v] of Object.entries(DISTRICT_MAP)) {
      if (new RegExp(`\\b${k}\\b`).test(en)) return v;
    }
  }
  const n = norm(withoutRoads);
  if (!n) return null;
  if (DISTRICT_MAP[n]) return DISTRICT_MAP[n];
  for (const [k, v] of Object.entries(DISTRICT_MAP)) {
    if (new RegExp(`\\b${k}\\b`).test(n)) return v;
  }
  return null;
}

// 1. Load MH GeoNames P + A/ADM3
const inLines = fs.readFileSync(inTxtPath, 'utf8').split(/\r?\n/);
const mhGeo = [];
const mhByAdmin2Name = new Map();
const adm3ByAdmin2 = new Map();

function indexGeo(admin2, keyName, feat) {
  if (!keyName) return;
  const k = `${admin2}|${keyName}`;
  if (!mhByAdmin2Name.has(k)) mhByAdmin2Name.set(k, []);
  const arr = mhByAdmin2Name.get(k);
  if (!arr.some((x) => x.id === feat.id)) arr.push(feat);
}

for (const line of inLines) {
  if (!line) continue;
  const c = line.split('\t');
  if (c[10] !== '16') continue;
  if (c[6] !== 'P' && !(c[6] === 'A' && c[7] === 'ADM3')) continue;
  const feat = {
    id: Number(c[0]),
    name: foldAscii(c[2] || c[1]),
    alt: c[3] ? c[3].split(',').map((s) => s.trim()).filter(Boolean) : [],
    lat: Number(c[4]),
    lon: Number(c[5]),
    fc: c[6],
    fcode: c[7],
    admin2: c[11],
    pop: Number(c[14] || 0),
  };
  mhGeo.push(feat);
  indexGeo(feat.admin2, norm(feat.name), feat);
  for (const a of feat.alt) indexGeo(feat.admin2, norm(a), feat);
  if (feat.fc === 'A' && feat.fcode === 'ADM3') {
    if (!adm3ByAdmin2.has(feat.admin2)) adm3ByAdmin2.set(feat.admin2, []);
    adm3ByAdmin2.get(feat.admin2).push(feat);
  }
}

const TALUKA_ALIAS = {
  'chhatrapati sambhajinagar': 'aurangabad',
  'chhatrapati sambhajinagar city': 'aurangabad',
  'chhatrapati sambhajinagar rural': 'aurangabad',
  'chatrapati sambhaji nagar': 'aurangabad',
  'sambhajinagar': 'aurangabad',
  'aurangabad': 'aurangabad',
  'ghasavangi': 'ghansawangi',
  'ghansavangi': 'ghansawangi',
  'bhokardhan': 'bhokardan',
  'soygaon': 'soegaon',
  'phulambri': 'phulambri',
  'phulambi': 'phulambri',
  'fulambri': 'phulambri',
  'wadvani': 'wadwani',
  'vadwani': 'wadwani',
  'beed': 'beed',
  'bid': 'beed',
  'kaij': 'kaij',
  'kej': 'kaij',
  'majalgaon': 'majalgaon',
  'parali': 'parli',
  'parli vaijnath': 'parli',
  'shirur kasar': 'shirur kasar',
  'shirur': 'shirur kasar',
  'newasa': 'nevasa',
  'nevasa': 'nevasa',
  'rahuri': 'rahuri',
  'shrirampur': 'shrirampur',
  'yeola': 'yevla',
  'yevla': 'yevla',
  'rahata': 'rahta',
  'rahta': 'rahta',
  'dharur': 'dharur',
  'killey dharur': 'dharur',
  'ambajogai': 'ambejogai',
  'ambejogai': 'ambejogai',
  'badnapur': 'badnapur',
  'ambad': 'ambad',
  'bhokardan': 'bhokardan',
  'jafrabad': 'jafrabad',
  'jalna': 'jalna',
  'partur': 'partur',
  'mantha': 'mantha',
  'paithan': 'paithan',
  'vaijapur': 'vaijapur',
  'gangapur': 'gangapur',
  'kannad': 'kannad',
  'sillod': 'sillod',
  'soegaon': 'soegaon',
  'khuldabad': 'khuldabad',
  'georai': 'georai',
  'ashti': 'ashti',
  'patoda': 'patoda',
  'kopargaon': 'kopargaon',
  'shevgaon': 'shevgaon',
  'pathardi': 'pathardi',
  'sangamner': 'sangamner',
  'nandgaon': 'nandgaon',
  'chalisgaon': 'chalisgaon',
  'pachora': 'pachora',
  'bhadgaon': 'bhadgaon',
  'deulgaon raja': 'deolgaon raja',
  'deolgaon raja': 'deolgaon raja',
  'sindkhed raja': 'sindkhed raja',
  'sailu': 'selu',
  'selu': 'selu',
  'pathri': 'pathri',
  'jintur': 'jintur',
  'jamner': 'jamner',
  'parola': 'parola',
  'erandol': 'erandol',
  'buldhana': 'buldana',
  'buldana': 'buldana',
  'ahmednagar': 'nagar',
  'ahmadnagar': 'nagar',
  'ahilyanagar': 'nagar',
  'malegaon': 'malegaon',
  'nashik': 'nashik',
  'nasik': 'nashik',
  'sinnar': 'sinnar',
  'niphad': 'niphad',
  'igatpuri': 'igatpuri',
  'dindori': 'dindori',
  'chandwad': 'chandvad',
  'chandvad': 'chandvad',
  'kalwan': 'kalwan',
  'trimbakeshwar': 'trimbakeshwar',
  'baglan': 'baglan',
  'satana': 'baglan',
  'jalgaon': 'jalgaon',
  'bhusawal': 'bhusawal',
  'amalner': 'amalner',
  'chopda': 'chopda',
  'yawal': 'yawal',
  'raver': 'raver',
  'dharangaon': 'dharangaon',
  'parbhani': 'parbhani',
  'purna': 'purna',
  'gangakhed': 'gangakhed',
  'sonpeth': 'sonpeth',
  'manwath': 'manwath',
  'khamgaon': 'khamgaon',
  'shegaon': 'shegaon',
  'malkapur': 'malkapur',
  'chikhli': 'chikhli',
  'mehkar': 'mehkar',
  'lonar': 'lonar',
  'shrigonda': 'shrigonda',
  'parner': 'parner',
  'akole': 'akole',
  'karjat': 'karjat',
  'jamkhed': 'jamkhed',
};

function findTalukaHq(admin2, rawTaluka) {
  let n = norm(rawTaluka);
  if (!n) return null;
  n = TALUKA_ALIAS[n] || n;
  if (admin2 === '515' && n === 'aurangabad') {
    return mhGeo.find((g) => g.id === 1278149);
  }
  const cands = (mhByAdmin2Name.get(`${admin2}|${n}`) || []).slice();
  cands.sort((a, b) => {
    const score = (x) =>
      x.fcode === 'ADM3' ? 5 : x.fcode === 'PPLA2' || x.fcode === 'PPLA3' ? 4 : x.fc === 'P' ? 2 : 1;
    return score(b) - score(a) || b.pop - a.pop;
  });
  return cands[0] || null;
}

function inferTalukaFromAddress(admin2, addressRaw, titleRaw) {
  const cleaned = `${titleRaw} , ${addressRaw}`
    .replace(/\b(?:Dist\.?|District)\s*[:\-]?\s*[A-Za-z\s]+/gi, ' ')
    .trim();
  const n = ` ${norm(cleaned)} `;
  const admList = adm3ByAdmin2.get(admin2) || [];
  const candidates = [];
  for (const t of admList) {
    const tn = norm(t.name);
    if (tn.length >= 4 && n.includes(` ${tn} `)) candidates.push(t);
  }
  for (const [k, target] of Object.entries(TALUKA_ALIAS)) {
    if (k.length >= 4 && n.includes(` ${k} `)) {
      const hq = findTalukaHq(admin2, target);
      if (hq && hq.admin2 === admin2 && !candidates.some((c) => c.id === hq.id)) {
        candidates.push(hq);
      }
    }
  }
  const nonDistrict = candidates.filter(
    (c) => !/^(aurangabad|jalna|beed|nagar|nashik|jalgaon|buldana|parbhani)$/i.test(c.name)
  );
  if (nonDistrict.length >= 1) return nonDistrict[0];
  return candidates[0] || null;
}

const PLACE_SYNONYM = {
  'pachod': 'pachud',
  'bidkin': 'bidkin',
  'waluj': 'waluj',
  'chikalthana': 'chikalthana',
  'harsul': 'harsul',
  'lasur': 'lasur',
  'lasur station': 'lasur',
  'karmad': 'karmad',
  'verul': 'ellora',
  'ellora': 'ellora',
  'babhulgaon': 'babhulgaon',
  'pravaranagar': 'loni',
  'loni': 'loni',
  'ghasavangi': 'ghansawangi',
  'ghansavangi': 'ghansawangi',
  'bhokardhan': 'bhokardan',
  'soygaon': 'soegaon',
  'fulambri': 'phulambri',
  'phulambi': 'phulambri',
  'ambad': 'ambad',
  'kopergaon': 'kopargaon',
  'ambajogai': 'ambejogai',
  'parli vaijnath': 'parli',
  'kaij': 'kej',
  'majalgaon': 'manjalegaon',
  'shegaon khamgaon': 'shegaon',
};

const CSN_URBAN_PATTERNS = [
  'aurangabad',
  'chhatrapati sambhajinagar',
  'chatrapati sambhajinagar',
  'sambhajinagar',
  'cidco',
  'hudco',
  'osmanpura',
  'bansilal nagar',
  'jaisingpura',
  'peer bazar',
  'garkheda',
  'padampura',
  'padegaon',
  'mukundwadi',
  'mitmita',
  'satara parisar',
  'kanchanwadi',
  'rauza bagh',
  'roza bag',
  'station road',
  'jalna road',
  'jatwada road',
  'paithan road',
  'beed by pass',
  'beed bypass',
  'nirala bazar',
  'kranti chowk',
  'seven hills',
  'shreya nagar',
  'n 1', 'n 2', 'n 3', 'n 4', 'n 5', 'n 6', 'n 7', 'n 8', 'n 9', 'n 11', 'n 12',
  'usmanpura', 'cantonment', 'chavni', 'samadhan', 'himayat bagh',
];

function isExplicitCsnCityPlace(placeRaw, talukaRaw, addressRaw, admin2) {
  if (admin2 !== '515') return false;
  const pn = norm(placeRaw);
  const tn = norm(talukaRaw);
  if (tn && !tn.includes('sambhajinagar') && !tn.includes('aurangabad')) return false;
  if (['aurangabad', 'chhatrapati sambhajinagar', 'chatrapati sambhajinagar', 'chhatrapati sambhaji nagar', 'sambhajinagar'].includes(pn)) {
    return true;
  }
  if (!tn || tn.includes('city') || tn === 'chhatrapati sambhajinagar' || tn === 'aurangabad') {
    for (const pat of CSN_URBAN_PATTERNS) {
      if (pn.includes(pat) || norm(addressRaw).includes(pat)) return true;
    }
  }
  return false;
}

function queryPlaceCandidates(admin2, placeQuery) {
  let n = norm(placeQuery);
  if (!n) return [];
  n = PLACE_SYNONYM[n] || n;
  const rawList = mhByAdmin2Name.get(`${admin2}|${n}`) || [];
  const pList = rawList.filter((x) => x.fc === 'P');
  if (pList.length > 0) return pList;
  return rawList.filter((x) => x.fc === 'A' && x.fcode === 'ADM3');
}

// 2. Parse Raw Sources
function parseBamu(fileName, batchTag, defaultDistrict, sourceUrl) {
  const lines = fs.readFileSync(path.join(RAW_DIR, fileName), 'utf8').split(/\r?\n/);
  const byPage = new Map();
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split('\t');
    if (c[0] !== '5') continue;
    const page = Number(c[1]);
    if (!byPage.has(page)) byPage.set(page, []);
    byPage.get(page).push({ page, left: Number(c[6]), top: Number(c[7]), text: c.slice(11).join('\t').trim() });
  }
  const rows = [];
  for (const [page, words] of [...byPage.entries()].sort((a, b) => a[0] - b[0])) {
    const srAnchors = words
      .filter((w) => w.left < 92 && /^\d+$/.test(w.text) && w.top > 86)
      .sort((a, b) => a.top - b.top);
    let prevTop = 86;
    srAnchors.forEach((anchor, idx) => {
      const maxTop = anchor.top + 2.5;
      const cellWords = words.filter((w) => w.top > prevTop && w.top <= maxTop && w !== anchor);
      const joinCol = (minL, maxL) =>
        cellWords
          .filter((w) => w.left >= minL && w.left < maxL)
          .sort((a, b) => Math.round(a.top) - Math.round(b.top) || a.left - b.left)
          .map((w) => w.text)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
      rows.push({
        sourceKey: 'BAMU',
        sourceName: joinCol(92, 294),
        sourceRecordId: `${batchTag}:p${page}-r${idx + 1}`,
        source: 'Dr. BAMU Affiliated Colleges',
        sourceUrl,
        affiliation: 'Dr. Babasaheb Ambedkar Marathwada University',
        placeRaw: joinCol(294, 434),
        talukaRaw: joinCol(434, 502),
        districtRaw: joinCol(502, 580) || defaultDistrict,
        addressRaw: joinCol(294, 434),
        courseHint: '',
      });
      prevTop = maxTop;
    });
  }
  return rows;
}

const bamuRaw = [
  ...parseBamu('bamu_csn.tsv', 'BAMU-CSN', 'Chhatrapati Sambhajinagar', 'https://www.bamu.ac.in/media/nphleeiw/chhatrapati-sambhajinagar.pdf'),
  ...parseBamu('bamu_jalna.tsv', 'BAMU-JALNA', 'Jalna', 'https://www.bamu.ac.in/media/xzvl2upu/jalna.pdf'),
  ...parseBamu('bamu_beed.tsv', 'BAMU-BEED', 'Beed', 'https://www.bamu.ac.in/media/yd3djosk/beed.pdf'),
];

const decodeHtml = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const dteHtml = fs.readFileSync(path.join(RAW_DIR, 'dte_ugpg_csn_result.html'), 'utf8');
const dteBlockRegex =
  /<a href='([^']*InstituteCode=(\d+)[^']*)'[^>]*>([\s\S]*?)<\/a><\/b><\/td>\s*<\/tr><tr>\s*<td[^>]*><b>Address:-\s*([\s\S]*?)<\/b><\/td>\s*<\/tr>\s*<\/table><table[^>]*>\s*<tr>\s*<th[^>]*><p[^>]*>([\s\S]*?)<\/p><\/th>/gi;
const dteRaw = [];
let dm;
while ((dm = dteBlockRegex.exec(dteHtml)) !== null) {
  const url = decodeHtml(dm[1]);
  const code = dm[2];
  const fullTitle = decodeHtml(dm[3]).replace(new RegExp(`^${code}\\s*-\\s*`), '').trim();
  const address = decodeHtml(dm[4]);
  const info = decodeHtml(dm[5]);
  const combined = `${fullTitle} , ${address}`;
  const distObj = resolveDistrict(combined);
  if (!distObj) continue;
  const talMatch = `${fullTitle} , ${address}`.match(
    /\b(?:Taluka|Tal\.?|Tq\.?)\s*[:\-]?\s*([A-Za-z][A-Za-z\s]{1,25}?)(?=[,\.]|\s+Dist|\s+\d|$)/i
  );
  const placeMatch = address.match(
    /\b(?:A\/P|At\.?\s*Post\.?|Post)\s*[:\-]?\s*([A-Za-z][A-Za-z\s]{1,25}?)(?=[,\.]|\s+Tal|\s+Tq|\s+Dist|$)/i
  );
  const affMatch = info.match(/Affiliated to\s+(.+?)\s+having\b/i);
  const parts = fullTitle.split(',').map((s) => s.trim()).filter(Boolean);
  let titlePlace = '';
  if (parts.length >= 2) {
    const last = parts[parts.length - 1];
    if (!resolveDistrict(last) || (norm(last) === norm(distObj.name) && parts.length === 2)) {
      titlePlace = last;
    } else if (parts.length >= 3) {
      titlePlace = parts[parts.length - 2];
    }
  }
  dteRaw.push({
    sourceKey: 'DTE',
    sourceName: fullTitle,
    sourceRecordId: `DTE:${code}`,
    source: 'DTE Maharashtra',
    sourceUrl: url,
    affiliation: affMatch ? affMatch[1].trim() : '',
    placeRaw: placeMatch ? placeMatch[1].trim() : titlePlace,
    talukaRaw: talMatch ? talMatch[1].trim() : '',
    districtRaw: distObj.name,
    addressRaw: address,
    courseHint: info,
  });
}

const aicteFiles = [
  { file: 'aicte_mh_2627.json', tag: '2026-27' },
  { file: 'aicte_mh_engg.json', tag: 'Engineering and Technology' },
  { file: 'aicte_mh_mgmt.json', tag: 'Management' },
  { file: 'aicte_mh_ca.json', tag: 'MCA' },
  { file: 'aicte_mh_diploma.json', tag: 'Diploma' },
];
const aicteByPid = new Map();
for (const af of aicteFiles) {
  const arr = JSON.parse(fs.readFileSync(path.join(RAW_DIR, af.file), 'utf8'));
  for (const row of arr) {
    const pid = String(row[7] || row[0] || '').trim();
    if (!pid) continue;
    if (!aicteByPid.has(pid)) {
      aicteByPid.set(pid, {
        sourceKey: 'AICTE',
        sourceName: String(row[1] || '').replace(/\s+/g, ' ').trim(),
        sourceRecordId: `AICTE:${pid}`,
        source: 'AICTE Approved Institutes (2026-27)',
        sourceUrl: 'https://facilities.aicte-india.org/dashboard/pages/angulardashboard.php#!/approved',
        affiliation: '',
        placeRaw: '',
        talukaRaw: '',
        districtRaw: String(row[3] || '').trim(),
        addressRaw: String(row[2] || '').replace(/\s+/g, ' ').trim(),
        courseHints: new Set(),
      });
    }
    aicteByPid.get(pid).courseHints.add(af.tag);
  }
}
const aicteRaw = [...aicteByPid.values()].map((r) => {
  const addr = r.addressRaw;
  const talMatch = `${r.sourceName} , ${addr}`.match(
    /\b(?:TALUKA|TAL\.?|TQ\.?)\s*[:\-]?\s*([A-Za-z][A-Za-z\s]{1,25}?)(?=[,\.]|\s+DIST|\s+PIN|\s+MAHARASHTRA|\s+\d|$)/i
  );
  const placeMatch = addr.match(
    /\b(?:AT\.?\s*POST|A\/P|POST|AT)\s*[:\-]?\s*([A-Za-z][A-Za-z\s]{1,25}?)(?=[,\.]|\s+TAL|\s+TQ|\s+DIST|$)/i
  );
  const tailCity = r.sourceName.split(',').pop().trim();
  return {
    ...r,
    placeRaw: placeMatch ? placeMatch[1].trim() : tailCity && tailCity.length <= 28 && !tailCity.includes(' ') ? tailCity : '',
    talukaRaw: talMatch ? talMatch[1].trim() : '',
    courseHint: [...r.courseHints].join(', '),
  };
});

const ugcRaw = [
  {
    sourceKey: 'UGC',
    sourceName: 'Dr. Babasaheb Ambedkar Marathwada University',
    sourceRecordId: 'UGC:531',
    source: 'UGC Consolidated University List',
    sourceUrl: 'https://www.ugc.gov.in/oldpdf/Consolidated%20list%20of%20All%20Universities.pdf',
    affiliation: 'University (State)',
    placeRaw: 'Aurangabad',
    talukaRaw: 'Chhatrapati Sambhajinagar City',
    districtRaw: 'Chhatrapati Sambhajinagar',
    addressRaw: 'University Campus, Near Soneri Mahal, Aurangabad-431 004, Maharashtra',
    courseHint: 'State University',
  },
  {
    sourceKey: 'UGC',
    sourceName: 'Maharashtra National Law University Aurangabad',
    sourceRecordId: 'UGC:551',
    source: 'UGC Consolidated University List',
    sourceUrl: 'https://www.ugc.gov.in/oldpdf/Consolidated%20list%20of%20All%20Universities.pdf',
    affiliation: 'University (State)',
    placeRaw: 'Aurangabad',
    talukaRaw: 'Chhatrapati Sambhajinagar City',
    districtRaw: 'Chhatrapati Sambhajinagar',
    addressRaw: 'Paithan Road, Kanchanwadi, Aurangabad, Maharashtra',
    courseHint: 'State Law University',
  },
  {
    sourceKey: 'UGC',
    sourceName: 'Mahatma Phule Krishi Vidyapeeth',
    sourceRecordId: 'UGC:557',
    source: 'UGC Consolidated University List',
    sourceUrl: 'https://www.ugc.gov.in/oldpdf/Consolidated%20list%20of%20All%20Universities.pdf',
    affiliation: 'University (State)',
    placeRaw: 'Rahuri',
    talukaRaw: 'Rahuri',
    districtRaw: 'Ahilyanagar',
    addressRaw: 'Rahuri-413 722, Dt. Ahmednagar, Maharashtra',
    courseHint: 'State Agricultural University',
  },
  {
    sourceKey: 'UGC',
    sourceName: 'MGM University',
    sourceRecordId: 'UGC:560',
    source: 'UGC Consolidated University List',
    sourceUrl: 'https://www.ugc.gov.in/oldpdf/Consolidated%20list%20of%20All%20Universities.pdf',
    affiliation: 'University (Private)',
    placeRaw: 'Aurangabad',
    talukaRaw: 'Chhatrapati Sambhajinagar City',
    districtRaw: 'Chhatrapati Sambhajinagar',
    addressRaw: 'MGM Campus, N-6, CIDCO, Aurangabad-431003, Maharashtra',
    courseHint: 'Private University',
  },
];

// 3. Name Cleaning + "Trust, College, City" Isolation
const ACRONYMS = new Set([
  'CSN', 'BAMU', 'DBAMU', 'MGM', 'MIT', 'JNEC', 'DIEMS', 'CSMSS', 'ICEEM', 'PICT',
  'MSS', 'BSPM', 'GECA', 'PES', 'YCMOU', 'SND', 'GES', 'MVP', 'SVP', 'DTE', 'AICTE',
  'UGC', 'IT', 'CS', 'BBA', 'BCA', 'MBA', 'MMS', 'MCA', 'MBBS', 'BHMS', 'BAMS',
  'LLB', 'LLM', 'BA', 'BCOM', 'BSC', 'BED', 'MED', 'BPED', 'MPED', 'PHD', 'PG', 'UG',
  'CIDCO', 'HUDCO', 'MIDC', 'II', 'III', 'IV', 'IBP', 'SR', 'JR', 'ABM', 'CSMSS',
]);

const TYPO_REPLACEMENTS = [
  [/\bSoceity\b/gi, 'Society'],
  [/\bSansatha\b/gi, 'Sanstha'],
  [/\bChatrpati\b/gi, 'Chhatrapati'],
  [/\bChatrapati\b/gi, 'Chhatrapati'],
  [/\bChhatrpati\b/gi, 'Chhatrapati'],
  [/\bSambhaji\s+nagar\b/gi, 'Sambhajinagar'],
  [/\bMahavidylaya\b/gi, 'Mahavidyalaya'],
  [/\bMahavidhyalaya\b/gi, 'Mahavidyalaya'],
  [/\bMahavidalya\b/gi, 'Mahavidyalaya'],
  [/\bMahavidayalaya\b/gi, 'Mahavidyalaya'],
  [/\bMahavidyalya\b/gi, 'Mahavidyalaya'],
  [/\bMahavidyalay\b/gi, 'Mahavidyalaya'],
  [/\bMahaila\b/gi, 'Mahila'],
  [/\bMangment\b/gi, 'Management'],
  [/\bMangement\b/gi, 'Management'],
  [/\bManagment\b/gi, 'Management'],
  [/\bof Management of Management\b/gi, 'of Management'],
  [/\bPrasark\b/gi, 'Prasarak'],
  [/\bPrashark\b/gi, 'Prasarak'],
  [/\bPratishthn\b/gi, 'Pratishthan'],
  [/\bPratishan\b/gi, 'Pratishthan'],
  [/\bJnseva\b/gi, 'Janseva'],
  [/\bInstiute\b/gi, 'Institute'],
  [/\bInstitue\b/gi, 'Institute'],
  [/\bCollgege\b/gi, 'College'],
  [/\bCollge\b/gi, 'College'],
  [/\bScienc\b/gi, 'Science'],
  [/\bTechonology\b/gi, 'Technology'],
  [/\bTechnolgy\b/gi, 'Technology'],
  [/\bVarist\b/gi, 'Varishth'],
  [/\bWamnrao\b/gi, 'Wamanrao'],
  [/\bFILTERATION\b/gi, 'Filtration'],
  [/\bEngg\.(?=\s|$)/gi, 'Engineering'],
  [/\bSci\.(?=\s|$)/gi, 'Science'],
  [/\bDr\.sow\.i\.b\.p\.mahila\b/gi, 'Dr. Sow. I.B.P. Mahila'],
];

const LOWER_WORDS = new Set(['of', 'and', 'the', 'for', 'in', 'at', 'to', 'on', 'by']);
const TRUST_SEG_RE = /\b(Society|Pratishthan|Pratisthan|Mandal|Mandals|Sanstha|Trust|Trusts|Foundation|Sabha|Sangh|Parishad|Sanchalit)\b/i;
const COLLEGE_SEG_RE = /\b(College|Institute|Polytechnic|Academy|School|Vidyalaya|Mahavidyalaya|Campus|Diploma|Centre|Center|Kendra)\b/i;
const GENERIC_SEG_RE = /^(Group of Institutions(?:\s*\([^)]+\))?|Institute of Management|Diploma in Engineering\s*&\s*Technology\s*\(Polytechnic\))$/i;

const unisolatedTrustRows = [];

function isolateCollegeSegment(cleanedTitle, cityName, recordId, sourceName) {
  let s = cleanedTitle;
  // Clean stray ", of Engineering" comma inside Kedareshwar title
  s = s.replace(/College,\s+of\s+Engineering/i, 'College of Engineering');
  // Strip trailing PLACE-..., TQ-..., DIST-..., Pin, etc.
  s = s.replace(/,\s*(?:PLACE|TALUKA|TAL\.?|TQ\.?|DIST\.?)\s*[-:.].*$/i, '').trim();
  s = s.replace(/,\s*\((?:Minority Institution)\)\s*$/i, '').trim();

  const parts = s.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2 && TRUST_SEG_RE.test(parts[0]) && COLLEGE_SEG_RE.test(parts[1])) {
    // Drop trailing location segments from the end (city/taluka/district names)
    let endIdx = parts.length;
    while (endIdx > 2) {
      const tail = parts[endIdx - 1];
      if (
        norm(tail) === norm(cityName) ||
        resolveDistrict(tail) ||
        /^(Aurangabad|Chhatrapati Sambhajinagar|Nashik|Jalgaon|Jalna|Beed|Ahilyanagar|Ahmednagar|Shevgaon|Georai|Kannad|Badnapur|Yeola|Kopargaon|Padegaon|Ohar|Dhanore|Paladhi Bk|Babhulgaon)$/i.test(tail)
      ) {
        endIdx--;
      } else {
        break;
      }
    }
    const candidate = parts.slice(1, endIdx).join(', ').trim();
    if (candidate && !GENERIC_SEG_RE.test(candidate)) {
      s = candidate;
    } else {
      // Keep Trust + College (city-stripped) so brand/identity isn't lost, and log it
      s = parts.slice(0, endIdx).join(', ').trim();
      unisolatedTrustRows.push({
        source_record_id: recordId,
        source_name: sourceName,
        kept_display_name: s,
        reason: `Second comma segment ("${candidate}") is generic without its parent trust prefix`,
      });
    }
  } else if (parts.length >= 2 && TRUST_SEG_RE.test(s) && !COLLEGE_SEG_RE.test(parts[1])) {
    // e.g. Trust is fused with college without comma before College (only trailing city comma)
    let endIdx = parts.length;
    while (endIdx > 1) {
      const tail = parts[endIdx - 1];
      if (
        norm(tail) === norm(cityName) ||
        resolveDistrict(tail) ||
        /^(Aurangabad|Chhatrapati Sambhajinagar|Nashik|Jalgaon|Jalna|Beed|Ahilyanagar|Ahmednagar|Badnapur|Yeola|Kopargaon|Kannad|Tirthpuri|Mitmita|Georai|Loni Kd|Pravaranagar|Rahuri Factory)$/i.test(tail)
      ) {
        endIdx--;
      } else {
        break;
      }
    }
    const kept = parts.slice(0, endIdx).join(', ').trim();
    if (TRUST_SEG_RE.test(kept) && /,/.test(sourceName)) {
      unisolatedTrustRows.push({
        source_record_id: recordId,
        source_name: sourceName,
        kept_display_name: kept,
        reason: 'Possessive/inline trust prefix without comma separator between Trust and College',
      });
    }
    s = kept;
  }

  return s.replace(/,+$/, '').trim();
}

function cleanDisplayName(raw, cityName = '', recordId = '') {
  let s = foldAscii(raw);
  s = s.replace(/\.([A-Za-z])/g, '. $1');
  for (const [rx, rep] of TYPO_REPLACEMENTS) s = s.replace(rx, rep);
  s = s.replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ').replace(/\.+$/, '').trim();

  const letters = s.replace(/[^A-Za-z]/g, '');
  const upperRatio = letters.length ? s.replace(/[^A-Z]/g, '').length / letters.length : 0;
  const needsCaseFix = upperRatio > 0.7 || upperRatio < 0.08 || /\b[A-Z]{5,}\b/.test(s);

  if (needsCaseFix) {
    const tokens = s.split(' ');
    s = tokens
      .map((tok, idx) => {
        if (!tok) return tok;
        const paren = tok.match(/^\(([A-Za-z]+)\)(.*)$/);
        if (paren && ACRONYMS.has(paren[1].toUpperCase())) return `(${paren[1].toUpperCase()})${paren[2]}`;
        const cleanAlpha = tok.replace(/[^A-Za-z]/g, '').toUpperCase();
        if (/^([A-Za-z]\.){2,}[A-Za-z]?\.?,?$/.test(tok)) return tok.toUpperCase();
        if (ACRONYMS.has(cleanAlpha) && tok.replace(/[^A-Za-z]/g, '').length <= 6) return tok.toUpperCase();
        const low = tok.toLowerCase();
        if (idx > 0 && LOWER_WORDS.has(low)) return low;
        if (low === '&') return '&';
        return tok.toLowerCase().replace(/(^|[-/])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
      })
      .join(' ');
  }

  s = s.replace(/\b([A-Z])\. ([A-Z])\. ([A-Z])\. ([A-Z])\./g, '$1.$2.$3.$4.');
  s = s.replace(/\b([A-Z])\. ([A-Z])\. ([A-Z])\./g, '$1.$2.$3.');
  s = s.replace(/\bDr\.sow\.i\.b\.p\./gi, 'Dr. Sow. I.B.P.');
  s = s.replace(/\bM\.?\s*B\.?\s*A\.?\b/gi, 'MBA');
  s = s.replace(/\bB\.?\s*Tech\.?\b/gi, 'B.Tech.');
  s = s.replace(/\bM\.?\s*C\.?\s*A\.?\b/gi, 'MCA');
  // Fix "'S" possessive casing, duplicate "of Management of Management", missing space before '(', and (Polytechnic)
  s = s.replace(/'S\b/g, "'s");
  s = s.replace(/\bof Management of Management\b/gi, 'of Management');
  s = s.replace(/([A-Za-z])\(/g, '$1 (');
  s = s.replace(/\(\s*polytechnic\s*\)/gi, '(Polytechnic)');
  s = s.replace(/\{DIPLOMA\}/gi, '(Diploma)');

  s = isolateCollegeSegment(s, cityName, recordId, raw);
  return s.replace(/\s+/g, ' ').trim();
}

// Strict 6 allowed types vs excluded specialised types
const ALLOWED_TYPES = new Set([
  'engineering',
  'polytechnic',
  'management',
  'computer_application',
  'arts_science_commerce',
  'university',
]);

function classifyAndCheckExclusion(r) {
  const nameOnly = r.sourceName || '';
  const txt = `${nameOnly} ${r.courseHint || ''}`;

  if (r.sourceKey === 'UGC' || /\bMahatma Phule Krishi Vidyapeeth\b/i.test(nameOnly)) {
    return { type: 'university', excludeReason: null };
  }
  // Exclusions first (pharmacy, medical, law, teacher/physical education, specialised colleges)
  if (/\bMedical\b|\bMBBS\b|\bAyurved\b|\bHomoeopathic\b|\bHomeopathic\b|\bDental\b|\bNursing\b|\bPhysiotherapy\b|\bUnani\b|\bBAMS\b|\bBHMS\b|\bBDS\b/i.test(txt)) {
    return { type: 'medical', excludeReason: 'excluded_type:medical' };
  }
  if (/\bPharmacy\b|\bPharm\b/i.test(txt)) {
    return { type: 'pharmacy', excludeReason: 'excluded_type:pharmacy' };
  }
  if (/\bLaw\b|\bLL\.?B\b/i.test(txt)) {
    return { type: 'law', excludeReason: 'excluded_type:law' };
  }
  if (
    /\b(?:College|Institute|School|Mahavidyalaya)\s+of\s+(?:Physical\s+)?Education\b|\b(?:B\.?\s*Ed|M\.?\s*Ed|D\.?\s*Ed|B\.?\s*P\.?\s*Ed|M\.?\s*P\.?\s*Ed)\b|\b(?:Phy\.?|Physical)\s*Education\b|\bAdhyapak\b|\bShikshan\s+Shastra\b|\bEducation\s+College\b|\bBachelor\s+of\s+Education\b|\bInstitute\s+of\s+Education\b/i.test(
      txt
    )
  ) {
    return { type: 'education', excludeReason: 'excluded_type:education' };
  }
  if (/\bSocial Work\b/i.test(nameOnly)) {
    return { type: 'social_work', excludeReason: 'excluded_type:social_work' };
  }
  if (/\bArchitecture\b|\bB\.?\s*Arch\b/i.test(txt)) {
    return { type: 'architecture', excludeReason: 'excluded_type:architecture' };
  }
  if (/\bLibrary\b/i.test(nameOnly)) {
    return { type: 'library_science', excludeReason: 'excluded_type:library_science' };
  }
  if (/\bJournalism\b|\bMass Communication\b/i.test(nameOnly)) {
    return { type: 'journalism_mass_comm', excludeReason: 'excluded_type:journalism_mass_comm' };
  }
  if (/\bFine Art\b|\bArt and Design\b|\bFashion\b|\bMusic\b|\bDramatic\b/i.test(nameOnly)) {
    return { type: 'fine_art_design', excludeReason: 'excluded_type:fine_art_design' };
  }
  if (/\bHotel Management\b|\bCatering\b|\bTourism\b/i.test(nameOnly)) {
    return { type: 'hotel_management', excludeReason: 'excluded_type:hotel_management' };
  }
  if (/\bAgric|\bKrishi\b|\bHorticult|\bVeterinary\b|\bFishery\b|\bDairy\b/i.test(nameOnly)) {
    return { type: 'agriculture', excludeReason: 'excluded_type:agriculture' };
  }

  // Allowed types
  if (/\bPolytechnic\b|\{DIPLOMA\}|\bDiploma in Engineering\b/i.test(nameOnly)) {
    return { type: 'polytechnic', excludeReason: null };
  }
  if (/\bEngineering\b|\bInstitute of Technology\b|\bB\.?\s*Tech\b|\bM\.?\s*Tech\b|\bMaster of Engineering\b/i.test(txt)) {
    return { type: 'engineering', excludeReason: null };
  }
  if (/\bComputer Science\b|\bComputer Application\b|\bInformation Technology\b|\bMCA\b|\bBCA\b/i.test(nameOnly)) {
    return { type: 'computer_application', excludeReason: null };
  }
  if (/\bManagement\b|\bBusiness School\b/i.test(nameOnly)) {
    return { type: 'management', excludeReason: null };
  }
  if (/\bArts\b|\bArt'?s\b|\bCommerce\b|\bKala\b|\bVanijya\b/i.test(nameOnly)) {
    return { type: 'arts_science_commerce', excludeReason: null };
  }
  if (/\bManagement\b|\bMBA\b|\bMMS\b|\bBusiness School\b/i.test(txt)) {
    return { type: 'management', excludeReason: null };
  }
  if (/\bMCA\b|\bBCA\b/i.test(txt)) {
    return { type: 'computer_application', excludeReason: null };
  }
  if (/\bPolytechnic\b|\bDiploma\b/i.test(txt)) {
    return { type: 'polytechnic', excludeReason: null };
  }
  return { type: 'arts_science_commerce', excludeReason: null };
}

// 4. Geocode, CSN 17 district_hq resolution, and audit
const TARGET_ADMIN2 = new Set(['515', '514', '523', '522', '516', '499', '500', '513']);
const ALL_RAW = [...bamuRaw, ...dteRaw, ...aicteRaw, ...ugcRaw];

const auditRows = [];
const needsVerification = [];
const acceptedPreTypeFilter = [];
const outside100km = [];

for (const r of ALL_RAW) {
  const distObj = resolveDistrict(r.districtRaw);
  if (!distObj || !TARGET_ADMIN2.has(distObj.admin2)) {
    outside100km.push({ sourceRecordId: r.sourceRecordId, sourceName: r.sourceName, reason: 'district_outside_scope' });
    continue;
  }

  const admin2 = distObj.admin2;
  let talukaHq = findTalukaHq(admin2, r.talukaRaw);
  if (!talukaHq && (r.sourceKey === 'DTE' || r.sourceKey === 'AICTE')) {
    talukaHq = inferTalukaFromAddress(admin2, r.addressRaw, r.sourceName);
  }

  if (isExplicitCsnCityPlace(r.placeRaw, r.talukaRaw, r.addressRaw, admin2)) {
    acceptedPreTypeFilter.push({
      ...r,
      district: distObj.name,
      city: 'Chhatrapati Sambhajinagar',
      latitude: CSN_LAT,
      longitude: CSN_LON,
      distance_km_from_aurangabad: 0,
      distance_method: 'haversine',
    });
    continue;
  }

  const placeClean = r.placeRaw
    .replace(/\b(MIDC)\b/gi, '')
    .replace(/\bDIST\.?\b.*$/i, '')
    .trim();

  let handledByVillage = false;
  if (placeClean && norm(placeClean).length >= 3) {
    const cands = queryPlaceCandidates(admin2, placeClean);
    if (cands.length === 1) {
      const match = cands[0];
      const distAurangabad = haversineKm(CSN_LAT, CSN_LON, match.lat, match.lon);
      const distTaluka = talukaHq ? haversineKm(talukaHq.lat, talukaHq.lon, match.lat, match.lon) : null;
      const talukaConflict = distTaluka !== null && distTaluka > 35.0;

      const auditEntry = {
        source_record_id: r.sourceRecordId,
        source_name: r.sourceName,
        district: distObj.name,
        source_taluka: r.talukaRaw || (talukaHq ? talukaHq.name : null),
        place_query: placeClean,
        matched_geonames_id: match.id,
        matched_geonames_name: match.name,
        candidate_count: 1,
        distance_to_taluka_hq_km: distTaluka,
        distance_to_aurangabad_km: distAurangabad,
        status: talukaConflict
          ? admin2 === '515'
            ? 'included_csn_district_hq'
            : 'needs_human_verification'
          : distAurangabad <= 100.0
          ? 'included_verified'
          : 'excluded_outside_100km',
      };
      auditRows.push(auditEntry);

      if (talukaConflict) {
        if (admin2 === '515') {
          // Rule 3: Chhatrapati Sambhajinagar ambiguous village -> district_hq with published village/taluka city & no coordinates
          acceptedPreTypeFilter.push({
            ...r,
            district: distObj.name,
            city: toTitleCity(placeClean || r.talukaRaw),
            latitude: null,
            longitude: null,
            distance_km_from_aurangabad: null,
            distance_method: 'district_hq',
            csnAmbiguousResolved: true,
          });
        } else {
          needsVerification.push({
            ...auditEntry,
            reason: `Matched GeoNames settlement (${match.name}, id=${match.id}) is ${distTaluka} km from source taluka HQ (${auditEntry.source_taluka}), exceeding 35 km taluka consistency threshold.`,
          });
        }
        continue;
      }

      if (distAurangabad <= 100.0) {
        acceptedPreTypeFilter.push({
          ...r,
          district: distObj.name,
          city: match.id === 1278149 ? 'Chhatrapati Sambhajinagar' : match.id === 1260952 ? 'Pachod' : match.name,
          latitude: match.lat,
          longitude: match.lon,
          distance_km_from_aurangabad: distAurangabad,
          distance_method: 'haversine',
        });
      } else {
        outside100km.push({ sourceRecordId: r.sourceRecordId, sourceName: r.sourceName, reason: 'distance_gt_100km', distAurangabad });
      }
      handledByVillage = true;
    } else if (cands.length > 1) {
      const first = cands[0];
      const distAurangabad = haversineKm(CSN_LAT, CSN_LON, first.lat, first.lon);
      const distTaluka = talukaHq ? haversineKm(talukaHq.lat, talukaHq.lon, first.lat, first.lon) : null;
      const auditEntry = {
        source_record_id: r.sourceRecordId,
        source_name: r.sourceName,
        district: distObj.name,
        source_taluka: r.talukaRaw || (talukaHq ? talukaHq.name : null),
        place_query: placeClean,
        matched_geonames_id: first.id,
        matched_geonames_name: first.name,
        candidate_count: cands.length,
        candidate_ids: cands.map((x) => `${x.id}(${x.lat},${x.lon})`),
        distance_to_taluka_hq_km: distTaluka,
        distance_to_aurangabad_km: distAurangabad,
        status: admin2 === '515' ? 'included_csn_district_hq' : 'needs_human_verification',
      };
      auditRows.push(auditEntry);

      if (admin2 === '515') {
        acceptedPreTypeFilter.push({
          ...r,
          district: distObj.name,
          city: toTitleCity(placeClean || r.talukaRaw),
          latitude: null,
          longitude: null,
          distance_km_from_aurangabad: null,
          distance_method: 'district_hq',
          csnAmbiguousResolved: true,
        });
      } else {
        needsVerification.push({
          ...auditEntry,
          reason: `Multiple GeoNames candidate settlements (${cands.length}) match "${placeClean}" within ${distObj.name} district.`,
        });
      }
      continue;
    }
  }

  if (handledByVillage) continue;

  if (talukaHq) {
    const distTal = haversineKm(CSN_LAT, CSN_LON, talukaHq.lat, talukaHq.lon);
    if (admin2 === '515' && talukaHq.id === 1278149) {
      acceptedPreTypeFilter.push({
        ...r,
        district: 'Chhatrapati Sambhajinagar',
        city: 'Chhatrapati Sambhajinagar',
        latitude: null,
        longitude: null,
        distance_km_from_aurangabad: null,
        distance_method: 'district_hq',
      });
    } else if (distTal <= 100.0) {
      const talCityName =
        talukaHq.id === 12681215 ? 'Yeola' : talukaHq.id === 12681286 ? 'Shirur Kasar' : talukaHq.name;
      acceptedPreTypeFilter.push({
        ...r,
        district: distObj.name,
        city: talCityName,
        latitude: talukaHq.lat,
        longitude: talukaHq.lon,
        distance_km_from_aurangabad: distTal,
        distance_method: 'haversine',
      });
    } else {
      outside100km.push({ sourceRecordId: r.sourceRecordId, sourceName: r.sourceName, reason: 'taluka_gt_100km', taluka: talukaHq.name, distTal });
    }
    continue;
  }

  if (admin2 === '515') {
    acceptedPreTypeFilter.push({
      ...r,
      district: 'Chhatrapati Sambhajinagar',
      city: placeClean ? toTitleCity(placeClean) : 'Chhatrapati Sambhajinagar',
      latitude: null,
      longitude: null,
      distance_km_from_aurangabad: null,
      distance_method: 'district_hq',
    });
  } else {
    needsVerification.push({
      source_record_id: r.sourceRecordId,
      source_name: r.sourceName,
      district: distObj.name,
      source_taluka: r.talukaRaw || null,
      place_query: placeClean || null,
      reason: `Could not resolve village or taluka coordinates within ${distObj.name} district from address "${r.addressRaw}".`,
    });
  }
}

// 5. Partition by allowed types vs excluded_by_type.json BEFORE merging (so DTE pharmacy never shadows arts/science etc.)
const acceptedRaw = [];
const excludedByType = [];

for (const item of acceptedPreTypeFilter) {
  const { type, excludeReason } = classifyAndCheckExclusion(item);
  if (excludeReason) {
    excludedByType.push({
      source_record_id: item.sourceRecordId,
      source_name: item.sourceName,
      classified_type: type,
      exclusion_reason: excludeReason,
      city: item.city,
      district: item.district,
      distance_method: item.distance_method,
      source: item.source,
      source_url: item.sourceUrl,
    });
  } else {
    acceptedRaw.push({ ...item, institution_type: type });
  }
}

// 6. Deduplicate & merge multi-source accepted records
function coreNameForDedup(cleanName, cityName) {
  const cn = norm(cityName);
  let s = norm(cleanName)
    .replace(/\bshree\b/g, 'shri')
    .replace(/\bcentre\b/g, 'center')
    .replace(/\b(aurangabad|chhatrapati sambhajinagar|chatrapati sambhajinagar|jalna|beed|yeola|georai)\b/g, '');
  if (cn) {
    s = s.replace(new RegExp(`\\b${cn}\\b`, 'g'), '');
  }
  s = s.replace(/\s+/g, ' ').trim();
  if (!s) s = norm(cleanName);
  return `${s}|${cn}`;
}

const mergedMap = new Map();
let duplicatesMerged = 0;
const SOURCE_PRIORITY = { UGC: 4, DTE: 3, BAMU: 2, AICTE: 1 };

for (const item of acceptedRaw) {
  const displayName = cleanDisplayName(item.sourceName, item.city, item.sourceRecordId);
  const dedupKey = coreNameForDedup(displayName, item.city);
  const instType = item.institution_type;

  if (!mergedMap.has(dedupKey)) {
    mergedMap.set(dedupKey, {
      name: displayName,
      source_name: item.sourceName,
      normalized_name: norm(displayName),
      aliases_set: new Set([item.sourceName !== displayName ? item.sourceName : null].filter(Boolean)),
      institution_type: instType,
      affiliation: item.affiliation || null,
      city: item.city,
      district: item.district,
      state: 'Maharashtra',
      latitude: item.latitude,
      longitude: item.longitude,
      distance_km_from_aurangabad: item.distance_km_from_aurangabad,
      distance_method: item.distance_method,
      sources: new Map([[item.source, { recordId: item.sourceRecordId, url: item.sourceUrl, priority: SOURCE_PRIORITY[item.sourceKey] }]]),
      verified_on: VERIFIED_ON,
      csnAmbiguousResolved: Boolean(item.csnAmbiguousResolved),
    });
  } else {
    duplicatesMerged++;
    const ex = mergedMap.get(dedupKey);
    ex.aliases_set.add(displayName);
    if (item.sourceName !== displayName) ex.aliases_set.add(item.sourceName);
    if (!ex.affiliation && item.affiliation) ex.affiliation = item.affiliation;
    const oldMaxPri = Math.max(...[...ex.sources.values()].map((v) => v.priority));
    const newPri = SOURCE_PRIORITY[item.sourceKey];
    if (newPri > oldMaxPri) {
      ex.aliases_set.add(ex.name);
      ex.name = displayName;
      ex.source_name = item.sourceName;
      ex.normalized_name = norm(displayName);
      if (instType !== 'arts_science_commerce') ex.institution_type = instType;
    } else if (ex.institution_type === 'arts_science_commerce' && instType !== 'arts_science_commerce') {
      ex.institution_type = instType;
    } else if (instType === 'polytechnic') {
      ex.institution_type = 'polytechnic';
    }
    if (!ex.sources.has(item.source)) {
      ex.sources.set(item.source, { recordId: item.sourceRecordId, url: item.sourceUrl, priority: newPri });
    } else {
      const prev = ex.sources.get(item.source);
      if (!prev.recordId.split('|').includes(item.sourceRecordId)) prev.recordId += `|${item.sourceRecordId}`;
    }
    if (ex.distance_method === 'district_hq' && item.distance_method === 'haversine') {
      ex.latitude = item.latitude;
      ex.longitude = item.longitude;
      ex.distance_km_from_aurangabad = item.distance_km_from_aurangabad;
      ex.distance_method = 'haversine';
    }
  }
}

const finalColleges = [];
const finalKeySet = new Set();
const nameChanges = [];

for (const entry of mergedMap.values()) {
  if (!ALLOWED_TYPES.has(entry.institution_type)) {
    throw new Error(`Unexpected institution_type ${entry.institution_type} for ${entry.name}`);
  }
  const uniqueKey = `${entry.normalized_name}|${norm(entry.city)}`;
  if (finalKeySet.has(uniqueKey)) {
    duplicatesMerged++;
    continue;
  }
  finalKeySet.add(uniqueKey);

  const aliases = [];
  const seenAliasNorm = new Set();
  for (const a of entry.aliases_set) {
    const t = a.trim();
    const na = norm(t);
    if (!na || na === entry.normalized_name || seenAliasNorm.has(na)) continue;
    seenAliasNorm.add(na);
    aliases.push(t);
  }

  const orderedSources = [...entry.sources.entries()].sort((a, b) => b[1].priority - a[1].priority);
  const sourceCombined = orderedSources.map(([srcName]) => srcName).join(' + ');
  const sourceRecordIdCombined = orderedSources.map(([, v]) => v.recordId).join('|');

  finalColleges.push({
    name: entry.name,
    source_name: entry.source_name,
    normalized_name: entry.normalized_name,
    aliases,
    normalized_aliases: aliases.map((a) => norm(a)),
    institution_type: entry.institution_type,
    affiliation: entry.affiliation,
    city: entry.city,
    district: entry.district,
    state: entry.state,
    latitude: entry.latitude,
    longitude: entry.longitude,
    distance_km_from_aurangabad: entry.distance_km_from_aurangabad,
    distance_method: entry.distance_method,
    source: sourceCombined,
    source_record_id: sourceRecordIdCombined,
    source_url: orderedSources[0][1].url,
    verified_on: entry.verified_on,
  });

  if (entry.name !== entry.source_name) {
    nameChanges.push({
      source_record_id: sourceRecordIdCombined,
      before: entry.source_name,
      after: entry.name,
    });
  }
}

finalColleges.sort((a, b) => a.name.localeCompare(b.name) || a.city.localeCompare(b.city));

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'colleges.json'), JSON.stringify(finalColleges, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'excluded_by_type.json'), JSON.stringify(excludedByType, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'geocoding_audit.json'), JSON.stringify(auditRows, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'needs_human_verification.json'), JSON.stringify(needsVerification, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'name_changes.json'), JSON.stringify(nameChanges, null, 2) + '\n', 'utf8');

const typeCounts = finalColleges.reduce((a, c) => ((a[c.institution_type] = (a[c.institution_type] || 0) + 1), a), {});
const excludedCounts = excludedByType.reduce((a, x) => ((a[x.classified_type] = (a[x.classified_type] || 0) + 1), a), {});
const methodCounts = finalColleges.reduce((a, c) => ((a[c.distance_method] = (a[c.distance_method] || 0) + 1), a), {});

console.log(
  JSON.stringify(
    {
      finalColleges: finalColleges.length,
      typeCounts,
      distanceMethodCounts: methodCounts,
      duplicatesMerged,
      excludedByTypeTotal: excludedByType.length,
      excludedByTypeBreakdown: excludedCounts,
      needsHumanVerification: needsVerification.length,
      geocodingAuditRows: auditRows.length,
      nameChanges: nameChanges.length,
      unisolatedTrustRows,
    },
    null,
    2
  )
);
