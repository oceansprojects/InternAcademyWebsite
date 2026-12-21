import { Pool } from '@neondatabase/serverless';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const envFileArg = args.find((a) => a.startsWith('--env-file='));
const envFileName = envFileArg ? envFileArg.split('=')[1] : '.env.local';
const confirmedProd = args.includes('--confirm-target=.env');

if (path.basename(envFileName) === '.env' && !confirmedProd) {
  console.error('Refusing to target .env without explicit --confirm-target=.env flag.');
  process.exit(1);
}

const envPath = path.resolve(process.cwd(), envFileName);
if (!fs.existsSync(envPath)) {
  console.error(`Environment file not found: ${envPath}`);
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf8');
const envVars = Object.fromEntries(
  envContent
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const idx = line.indexOf('=');
      if (idx === -1) return [line, ''];
      return [
        line.slice(0, idx).trim(),
        line.slice(idx + 1).trim().replace(/^["']|["']$/g, ''),
      ];
    })
);

const dbUrl = envVars.NEON_DATABASE_URL || envVars.DATABASE_URL;
if (!dbUrl) {
  console.error(`NEON_DATABASE_URL missing in ${envFileName}`);
  process.exit(1);
}

const DOCX_PATH = path.resolve(process.cwd(), 'docs/Six_Month_Course_Roadmaps_Revised.docx');
const BACKUP_DIR = path.resolve(process.cwd(), 'scripts/_out');
const BACKUP_FILE = path.join(BACKUP_DIR, 'full-stack-curriculum-backup.json');
const FULL_STACK_ID = '10000000-0000-0000-0000-000000000001';

const SNAPSHOT_TABLES = [
  'programs',
  'enrollments',
  'enquiries',
  'internship_opportunities',
  'curriculum_modules',
  'program_projects',
  'blog_posts',
  'global_faqs',
];

// ---------------------------------------------------------------------------
// Zero-dependency DOCX ZIP + XML Extractor
// ---------------------------------------------------------------------------
function extractZipEntry(zipBuffer, entryName) {
  // Locate End of Central Directory (PK\x05\x06)
  let eocdOffset = -1;
  for (let i = zipBuffer.length - 22; i >= Math.max(0, zipBuffer.length - 65558); i--) {
    if (zipBuffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid .docx zip archive (EOCD signature missing).');
  }

  const totalEntries = zipBuffer.readUInt16LE(eocdOffset + 10);
  let cdOffset = zipBuffer.readUInt32LE(eocdOffset + 16);

  for (let idx = 0; idx < totalEntries; idx++) {
    if (zipBuffer.readUInt32LE(cdOffset) !== 0x02014b50) {
      throw new Error('Corrupt central directory header in .docx');
    }
    const method = zipBuffer.readUInt16LE(cdOffset + 10);
    const compSize = zipBuffer.readUInt32LE(cdOffset + 20);
    const nameLen = zipBuffer.readUInt16LE(cdOffset + 28);
    const extraLen = zipBuffer.readUInt16LE(cdOffset + 30);
    const commentLen = zipBuffer.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(cdOffset + 42);
    const fileName = zipBuffer.subarray(cdOffset + 46, cdOffset + 46 + nameLen).toString('utf8');

    if (fileName === entryName) {
      const lhNameLen = zipBuffer.readUInt16LE(localHeaderOffset + 26);
      const lhExtraLen = zipBuffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const compressed = zipBuffer.subarray(dataStart, dataStart + compSize);
      if (method === 0) return compressed.toString('utf8');
      if (method === 8) return zlib.inflateRawSync(compressed).toString('utf8');
      throw new Error(`Unsupported zip compression method: ${method}`);
    }

    cdOffset += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`Entry ${entryName} not found inside .docx`);
}

function decodeXmlEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractTextFromFragment(xmlFragment) {
  const tokens = [];
  const re = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
  let m;
  while ((m = re.exec(xmlFragment)) !== null) {
    tokens.push(decodeXmlEntities(m[1]));
  }
  return tokens.join('').replace(/\s+/g, ' ').trim();
}

function parseTableRows(tblXml) {
  const rows = [];
  const trRe = /<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g;
  let trMatch;
  while ((trMatch = trRe.exec(tblXml)) !== null) {
    const cells = [];
    const tcRe = /<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g;
    let tcMatch;
    while ((tcMatch = tcRe.exec(trMatch[1])) !== null) {
      const cellParas = [];
      const pRe = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
      let pMatch;
      while ((pMatch = pRe.exec(tcMatch[1])) !== null) {
        const t = extractTextFromFragment(pMatch[1]);
        if (t) cellParas.push(t);
      }
      cells.push(cellParas.join(' ').trim());
    }
    if (cells.length) rows.push(cells);
  }
  return rows;
}

function parseDocxElements(xml) {
  const bodyMatch = xml.match(/<w:body\b[^>]*>([\s\S]*)<\/w:body>/);
  if (!bodyMatch) throw new Error('Missing <w:body> in document.xml');
  const body = bodyMatch[1];

  const elements = [];
  const tokenRe = /(<w:p\b[^>]*>[\s\S]*?<\/w:p>|<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>)/g;
  // Because tables contain <w:p>, scan top-level blocks sequentially via index search
  let pos = 0;
  while (pos < body.length) {
    const nextP = body.indexOf('<w:p', pos);
    const nextTbl = body.indexOf('<w:tbl', pos);
    if (nextP === -1 && nextTbl === -1) break;

    if (nextTbl !== -1 && (nextP === -1 || nextTbl < nextP)) {
      // Ensure tag boundary (<w:tbl> or <w:tbl )
      const endTbl = body.indexOf('</w:tbl>', nextTbl);
      if (endTbl === -1) break;
      const frag = body.slice(nextTbl, endTbl + '</w:tbl>'.length);
      elements.push({ type: 'tbl', rows: parseTableRows(frag) });
      pos = endTbl + '</w:tbl>'.length;
    } else {
      const nextChar = body[nextP + 4];
      if (nextChar !== '>' && nextChar !== ' ') {
        pos = nextP + 4;
        continue;
      }
      const endP = body.indexOf('</w:p>', nextP);
      if (endP === -1) break;
      const frag = body.slice(nextP, endP + '</w:p>'.length);
      const styleMatch = frag.match(/<w:pStyle\s+w:val="([^"]+)"/);
      const text = extractTextFromFragment(frag);
      if (text) {
        elements.push({ type: 'p', style: styleMatch ? styleMatch[1] : '', text });
      }
      pos = endP + '</w:p>'.length;
    }
  }
  return elements;
}

// ---------------------------------------------------------------------------
// Structured Course Roadmap Builder (from parsed DOCX elements only)
// ---------------------------------------------------------------------------
const TRACK_METADATA = {
  1: {
    slug: 'dsa-with-python',
    title: 'Data Structures & Algorithms (DSA) with Python',
    subtitle: 'Problem Solving, Core Structures & Coding Interviews',
    category: 'Engineering',
    isPopular: false,
    cardImageUrl: null, // placeholder (gradient fallback; awaiting artwork)
    domains: [],
    outcomeMatch: 'DSA with Python',
    faqs: [
      {
        question: 'Do I need prior competitive programming experience for DSA with Python?',
        answer:
          'No prior competitive programming background is needed. Month 1 covers Python fundamentals, problem-solving habits, and time/space complexity before moving into arrays, trees, graphs, and dynamic programming.',
      },
      {
        question: 'Which coding platforms are used for practice?',
        answer:
          'You practice topic-wise problems weekly on LeetCode, HackerRank, CodeChef, and Codeforces with timed assessments and mock interviews.',
      },
    ],
  },
  2: {
    slug: 'full-stack-development',
    title: 'Full Stack Development',
    subtitle: 'Full-Stack Web Applications with React & FastAPI',
    category: 'Engineering',
    isPopular: true,
    cardImageUrl: '/images/courses/FullStackDev.png',
    domains: ['full-stack'],
    outcomeMatch: 'Full Stack',
    faqs: [
      {
        question: 'Why does Full Stack Development use React and FastAPI?',
        answer:
          'React handles modern interactive frontend interfaces while FastAPI powers high-performance Python REST APIs with Pydantic validation, PostgreSQL/MongoDB storage, JWT auth, and Docker deployment.',
      },
    ],
  },
  3: {
    slug: 'data-science-machine-learning',
    title: 'Data Science & Machine Learning',
    subtitle: 'Analytics, ML Models & End-to-End Deployment',
    category: 'Data',
    isPopular: false,
    cardImageUrl: '/images/courses/DataScienceAndMachineLearning.png',
    domains: ['data-science', 'ai-ml'],
    outcomeMatch: 'Data Science & ML',
    faqs: [
      {
        question: 'Does Data Science & Machine Learning cover Kaggle and deployment?',
        answer:
          'Yes. You participate in weekly Kaggle practice and finish with an end-to-end supervised/unsupervised ML and deep learning pipeline deployed via Streamlit.',
      },
    ],
  },
  4: {
    slug: 'generative-ai-agentic-ai',
    title: 'Generative AI & Agentic AI',
    subtitle: 'LLMs, RAG Pipelines & Autonomous Agent Systems',
    category: 'AI',
    isPopular: true,
    cardImageUrl: null, // placeholder (gradient fallback; awaiting artwork)
    domains: ['ai-ml'],
    outcomeMatch: 'GenAI & Agentic AI',
    faqs: [
      {
        question: 'What frameworks and APIs are taught in Generative AI & Agentic AI?',
        answer:
          'The track covers Transformers and Hugging Face, Gemini/OpenAI APIs, LangChain, FAISS/ChromaDB for RAG, LangGraph and MCP for multi-agent workflows, plus FastAPI and React deployment.',
      },
    ],
  },
};

function parseTechList(rawStack) {
  return rawStack
    .replace(/\band\b/gi, ',')
    .replace(/\s+basics\b/gi, '')
    .split(',')
    .map((s) => s.trim())
    .flatMap((item) => {
      if (item.includes('/') && !item.includes('Git/GitHub') && !item.includes('Matplotlib/Seaborn')) {
        return item.split('/').map((x) => x.trim());
      }
      return [item];
    })
    .filter(Boolean);
}

function buildCoursesFromDocx() {
  if (!fs.existsSync(DOCX_PATH)) {
    throw new Error(`Missing roadmap docx at ${DOCX_PATH}`);
  }
  const zipBuf = fs.readFileSync(DOCX_PATH);
  const xml = extractZipEntry(zipBuf, 'word/document.xml');
  const elements = parseDocxElements(xml);

  const overviewSection = { intro: '', bullets: [] };
  const deliveryStandards = { lead: '', bullets: [] };
  const outcomesByTrack = new Map();
  const tracks = [];

  let mode = null; // 'overview' | 'track' | 'standards' | 'outcomes'
  let currentTrack = null;
  let currentMonth = null;
  let expectingTopics = false;

  for (const el of elements) {
    if (el.type === 'p' && el.style === 'Heading1') {
      if (el.text === 'Program Overview') {
        mode = 'overview';
        continue;
      }
      if (el.text === 'Common Project and Delivery Standards') {
        mode = 'standards';
        currentTrack = null;
        currentMonth = null;
        continue;
      }
      if (el.text === 'Suggested Final Outcomes by Track') {
        mode = 'outcomes';
        currentTrack = null;
        currentMonth = null;
        continue;
      }
      const trackMatch = el.text.match(/^(\d+)\.\s+(.+)$/);
      if (trackMatch) {
        const num = Number(trackMatch[1]);
        const meta = TRACK_METADATA[num];
        if (!meta) throw new Error(`Unexpected track number ${num} in docx`);
        mode = 'track';
        currentTrack = {
          num,
          docHeading: trackMatch[2].trim(),
          ...meta,
          info: {},
          extraNote: '',
          modules: [],
          projects: [],
        };
        tracks.push(currentTrack);
        currentMonth = null;
        expectingTopics = false;
        continue;
      }
    }

    if (mode === 'overview') {
      if (el.type === 'p' && el.style === 'ListBullet') {
        overviewSection.bullets.push(el.text);
      } else if (el.type === 'p' && el.text.startsWith('Teaching approach:')) {
        overviewSection.intro = el.text;
      }
      continue;
    }

    if (mode === 'standards') {
      if (el.type === 'p' && el.style === 'ListBullet') {
        deliveryStandards.bullets.push(el.text);
      } else if (el.type === 'p' && el.text.startsWith('Practical-first delivery:')) {
        deliveryStandards.lead = el.text;
      }
      continue;
    }

    if (mode === 'outcomes' && el.type === 'tbl') {
      for (const row of el.rows.slice(1)) {
        if (row.length >= 3) {
          outcomesByTrack.set(row[0].trim(), {
            portfolioOutcome: row[1].trim(),
            coreCapability: row[2].trim(),
          });
        }
      }
      continue;
    }

    if (mode === 'track' && currentTrack) {
      if (el.type === 'tbl') {
        for (const row of el.rows) {
          if (row.length >= 2) {
            currentTrack.info[row[0].trim().toLowerCase()] = row[1].trim();
          }
        }
        continue;
      }

      if (el.type === 'p' && el.style === 'Heading2' && /^Month\s+\d+/i.test(el.text)) {
        const monthMatch = el.text.match(/^Month\s+(\d+)\s*[–-]\s*(.+)$/i);
        const monthNum = monthMatch ? Number(monthMatch[1]) : currentTrack.modules.length + 1;
        const monthTitle = monthMatch ? monthMatch[2].trim() : el.text;
        currentMonth = {
          monthNum,
          phase_label: `MONTH ${monthNum}`,
          title: el.text.trim(),
          monthShortTitle: monthTitle,
          topics: [],
          projectText: '',
        };
        currentTrack.modules.push(currentMonth);
        expectingTopics = false;
        continue;
      }

      if (el.type === 'p') {
        if (el.text.toLowerCase() === 'topics to cover') {
          expectingTopics = true;
          continue;
        }
        if (/^Monthly project\s*\/\s*deliverable:/i.test(el.text) && currentMonth) {
          const cleanProj = el.text.replace(/^Monthly project\s*\/\s*deliverable:\s*/i, '').trim();
          currentMonth.projectText = cleanProj;
          currentTrack.projects.push({
            monthNum: currentMonth.monthNum,
            rawText: cleanProj,
          });
          expectingTopics = false;
          continue;
        }
        if (expectingTopics && el.style === 'ListBullet' && currentMonth) {
          currentMonth.topics.push(el.text);
          continue;
        }
        if (!currentMonth) {
          currentTrack.extraNote = currentTrack.extraNote
            ? `${currentTrack.extraNote} ${el.text}`
            : el.text;
        } else {
          // Track-level closing note (e.g. DSA week-to-week note after Month 6)
          currentTrack.extraNote = currentTrack.extraNote
            ? `${currentTrack.extraNote} ${el.text}`
            : el.text;
        }
      }
    }
  }

  return tracks.map((t) => {
    const outcome = outcomesByTrack.get(t.outcomeMatch) || {
      portfolioOutcome: '',
      coreCapability: '',
    };
    const techList = parseTechList(t.info['technology stack'] || '');
    const modules = t.modules.map((m, idx) => ({
      phase_label: m.phase_label,
      title: m.title,
      objective: m.projectText
        ? `Monthly Deliverable: ${m.projectText}`
        : `Focus: ${m.monthShortTitle}`,
      sort_order: idx + 1,
      topics: m.topics,
    }));

    const projects = t.projects.map((p, idx) => {
      // Split "Project N – Title (desc)." cleanly if formatted with en-dash
      const parts = p.rawText.split(/\s*[–-]\s+/);
      const projectTitle =
        parts.length > 1
          ? `Month ${p.monthNum}: ${parts.slice(1).join(' – ').replace(/\.$/, '')}`
          : `Month ${p.monthNum}: ${p.rawText.replace(/\.$/, '')}`;
      return {
        title: projectTitle,
        description: `Month ${p.monthNum} practical deliverable — ${p.rawText}`,
        level: p.monthNum >= 5 ? 'advanced' : p.monthNum >= 3 ? 'intermediate' : 'beginner',
        sort_order: idx + 1,
      };
    });

    const summaryCards = [
      { label: 'DURATION', value: `${t.info['duration'] || '6 months'} (24 Weeks)`, icon: 'clock', sort_order: 1 },
      { label: 'LEVEL', value: t.info['level'] || 'Beginner to Intermediate', icon: 'users', sort_order: 2 },
      { label: 'MODE', value: 'Offline in CSN', icon: 'map-pin', sort_order: 3 },
      { label: 'OUTCOME', value: outcome.portfolioOutcome || t.info['goal'] || '', icon: 'award', sort_order: 4 },
      { label: 'CAPABILITY', value: outcome.coreCapability || 'Hands-on Portfolio Readiness', icon: 'trending-up', sort_order: 5 },
      { label: 'HOW WE TEACH', value: 'Practical-first live coding & monthly GitHub builds', icon: 'sparkles', sort_order: 6 },
      { label: 'STACK', value: techList.slice(0, 5).join(', '), icon: 'briefcase', sort_order: 7 },
    ];

    const overviewJson = JSON.stringify({
      bold_intro: t.info['goal'] || t.subtitle,
      paragraphs: [
        overviewSection.intro,
        ...(t.extraNote ? [t.extraNote] : []),
        ...(deliveryStandards.lead ? [deliveryStandards.lead] : []),
      ].filter(Boolean),
      master_points: [
        ...(outcome.coreCapability ? [`Core Capability: ${outcome.coreCapability}`] : []),
        ...(outcome.portfolioOutcome ? [`Portfolio Outcome: ${outcome.portfolioOutcome}`] : []),
        ...overviewSection.bullets.slice(0, 2),
      ],
    });

    return {
      slug: t.slug,
      title: t.title,
      subtitle: t.subtitle,
      category: t.category,
      duration_weeks: 24,
      batch_mode: 'offline',
      schedule: 'Mon-Fri (Weekday Cohort)',
      location: 'Chhatrapati Sambhajinagar (CSN)',
      is_popular: t.isPopular,
      card_image_url: t.cardImageUrl,
      meta_title: `${t.title} | InternAcademy CSN`,
      meta_description: `${t.info['goal'] || t.subtitle} Duration: 6 months (24 weeks). Stack: ${t.info['technology stack'] || ''}`,
      overviewJson,
      modules,
      projects,
      technologies: techList.map((label, idx) => ({ label, icon_url: null, sort_order: idx + 1 })),
      summaryCards,
      faqs: t.faqs,
      domains: t.domains,
    };
  });
}

// ---------------------------------------------------------------------------
// DB Helpers
// ---------------------------------------------------------------------------
async function getSnapshot(client) {
  const out = {};
  for (const tbl of SNAPSHOT_TABLES) {
    const r = await client.query(`SELECT COUNT(*)::int AS cnt FROM ${tbl}`);
    out[tbl] = r.rows[0]?.cnt ?? 0;
  }
  return out;
}

const ALL_SECTIONS = [
  'overview',
  'program_summary',
  'demo_video',
  'curriculum',
  'technologies',
  'projects',
  'internship_details',
  'faculty',
  'career_opportunities',
  'testimonials',
  'certification',
  'faqs',
];

async function inspectProgramState(client, course) {
  const progRes = await client.query(
    `SELECT id, slug, title, subtitle, category, duration_weeks, is_published, base_price, discounted_price, card_image_url, meta_title, meta_description
     FROM programs WHERE slug = $1 LIMIT 1`,
    [course.slug]
  );
  const existing = progRes.rows[0] || null;
  if (!existing) {
    return {
      exists: false,
      programId: null,
      programOp: 'INSERT',
      diffModules: true,
      diffProjects: course.projects.length > 0,
      diffTechs: true,
      diffCards: true,
      diffOverview: true,
      diffSections: true,
      missingFaqs: course.faqs.length,
      missingDomains: course.domains.length,
      desiredTopicsCount: course.modules.reduce((acc, m) => acc + m.topics.length, 0),
    };
  }

  const pid = existing.id;
  const modsRes = await client.query(
    'SELECT id, phase_label, title, objective, sort_order FROM curriculum_modules WHERE program_id = $1 ORDER BY sort_order',
    [pid]
  );
  const topsRes = await client.query(
    `SELECT cm.sort_order AS m_sort, ct.topic, ct.sort_order
     FROM curriculum_topics ct
     JOIN curriculum_modules cm ON cm.id = ct.module_id
     WHERE cm.program_id = $1
     ORDER BY cm.sort_order, ct.sort_order`,
    [pid]
  );
  const projsRes = await client.query(
    'SELECT title, description, level::text AS level, sort_order FROM program_projects WHERE program_id = $1 ORDER BY sort_order',
    [pid]
  );
  const techsRes = await client.query(
    'SELECT label, sort_order FROM program_technologies WHERE program_id = $1 ORDER BY sort_order',
    [pid]
  );
  const cardsRes = await client.query(
    'SELECT label, value, icon, sort_order FROM program_summary_cards WHERE program_id = $1 ORDER BY sort_order',
    [pid]
  );
  const ovRes = await client.query(
    'SELECT intro_text FROM program_overview WHERE program_id = $1 LIMIT 1',
    [pid]
  );
  const secRes = await client.query(
    'SELECT section::text AS section, is_enabled, sort_order FROM program_section_config WHERE program_id = $1 ORDER BY sort_order',
    [pid]
  );
  const faqsRes = await client.query(
    'SELECT gf.question FROM program_faq_assignments pfa JOIN global_faqs gf ON gf.id = pfa.faq_id WHERE pfa.program_id = $1',
    [pid]
  );
  const baseGlobalRes = await client.query(
    'SELECT id, question FROM global_faqs ORDER BY created_at ASC LIMIT 4'
  );
  const domRes = await client.query(
    'SELECT domain_key FROM program_enquiry_domains WHERE program_id = $1',
    [pid]
  );

  const curModsSignature = JSON.stringify(
    modsRes.rows.map((m) => ({
      phase_label: m.phase_label,
      title: m.title,
      objective: m.objective,
      sort_order: m.sort_order,
      topics: topsRes.rows.filter((t) => t.m_sort === m.sort_order).map((t) => t.topic),
    }))
  );
  const desiredModsSignature = JSON.stringify(
    course.modules.map((m) => ({
      phase_label: m.phase_label,
      title: m.title,
      objective: m.objective,
      sort_order: m.sort_order,
      topics: m.topics,
    }))
  );

  const curProjSig = JSON.stringify(projsRes.rows);
  const desProjSig = JSON.stringify(course.projects);
  const curTechSig = JSON.stringify(techsRes.rows);
  const desTechSig = JSON.stringify(course.technologies.map((t) => ({ label: t.label, sort_order: t.sort_order })));
  const curCardSig = JSON.stringify(cardsRes.rows);
  const desCardSig = JSON.stringify(course.summaryCards);
  const existingOverview = ovRes.rows[0]?.intro_text ?? '';

  const needsProgUpdate =
    existing.title !== course.title ||
    existing.subtitle !== course.subtitle ||
    existing.category !== course.category ||
    Number(existing.duration_weeks) !== course.duration_weeks ||
    existing.meta_title !== course.meta_title ||
    existing.meta_description !== course.meta_description;

  const existingQuestions = new Set(faqsRes.rows.map((r) => r.question));
  const desiredQuestions = [
    ...course.faqs.map((f) => f.question),
    ...baseGlobalRes.rows.map((r) => r.question),
  ];
  const missingFaqs = desiredQuestions.filter((q) => !existingQuestions.has(q)).length;

  const existingDomains = new Set(domRes.rows.map((r) => r.domain_key));
  const missingDomains = course.domains.filter((d) => !existingDomains.has(d)).length;

  const existingSections = new Set(secRes.rows.map((r) => r.section));
  const projectsSec = secRes.rows.find((r) => r.section === 'projects');
  const desiredProjectsEnabled = course.projects.length > 0;
  const diffSections =
    ALL_SECTIONS.some((s) => !existingSections.has(s)) ||
    (projectsSec ? projectsSec.is_enabled !== desiredProjectsEnabled : false);

  return {
    exists: true,
    programId: pid,
    programOp: needsProgUpdate ? 'UPDATE' : 'NONE',
    diffModules: curModsSignature !== desiredModsSignature,
    diffProjects: curProjSig !== desProjSig,
    diffTechs: curTechSig !== desTechSig,
    diffCards: curCardSig !== desCardSig,
    diffOverview: existingOverview !== course.overviewJson,
    diffSections,
    missingFaqs,
    missingDomains,
    desiredTopicsCount: course.modules.reduce((acc, m) => acc + m.topics.length, 0),
    existingSnapshot: {
      program: existing,
      modules: modsRes.rows,
      topics: topsRes.rows,
      projects: projsRes.rows,
      technologies: techsRes.rows,
      summaryCards: cardsRes.rows,
      overview: existingOverview,
    },
  };
}

async function main() {
  const courses = buildCoursesFromDocx();
  console.log(`Parsed ${courses.length} courses from ${path.relative(process.cwd(), DOCX_PATH)}`);

  const pool = new Pool({ connectionString: dbUrl });
  const client = await pool.connect();

  try {
    const before = await getSnapshot(client);
    console.log('BEFORE_COUNTS:', JSON.stringify(before));

    // Safety guard: ensure any existing course modified is ONLY Full Stack Development
    const allExisting = await client.query('SELECT id, slug, title, category FROM programs ORDER BY created_at ASC');
    const plan = [];
    for (const c of courses) {
      const state = await inspectProgramState(client, c);
      if (state.exists && state.programId !== FULL_STACK_ID) {
        // Check if this is one of the 3 new tracks already seeded on an idempotent re-run
        const isKnownNewTrack = [
          'dsa-with-python',
          'data-science-machine-learning',
          'generative-ai-agentic-ai',
        ].includes(c.slug);
        if (!isKnownNewTrack) {
          throw new Error(`Safety stop: unexpected existing program '${c.slug}' (${state.programId}) would be modified!`);
        }
      }
      plan.push({ course: c, state });
    }

    console.log('\n--- PER-COURSE PLAN ---');
    for (const { course, state } of plan) {
      const topicCnt = state.desiredTopicsCount;
      console.log(
        `* ${course.slug} (${state.exists ? `existing:${state.programId}` : 'NEW drafted is_published=false'}): ` +
          `program=${state.programOp}, ` +
          `modules=${state.diffModules ? `${course.modules.length} (${state.exists ? 'REPLACE' : 'INSERT'})` : '0'}, ` +
          `topics=${state.diffModules ? `${topicCnt} (${state.exists ? 'REPLACE' : 'INSERT'})` : '0'}, ` +
          `projects=${state.diffProjects ? `${course.projects.length} (${state.exists ? 'REPLACE' : 'INSERT'})` : '0'}, ` +
          `technologies=${state.diffTechs ? `${course.technologies.length} (${state.exists ? 'REPLACE' : 'INSERT'})` : '0'}, ` +
          `summaryCards=${state.diffCards ? `${course.summaryCards.length} (${state.exists ? 'REPLACE' : 'INSERT'})` : '0'}, ` +
          `overview=${state.diffOverview ? (state.exists ? 'UPSERT' : 'INSERT') : '0'}, ` +
          `faqs=+${state.missingFaqs}, ` +
          `domains=+${state.missingDomains}`
      );
    }

    const legacyUntouched = allExisting.rows.filter(
      (r) => !courses.some((c) => c.slug === r.slug)
    );
    console.log(
      'LEGACY_UNTOUCHED:',
      legacyUntouched.map((r) => `${r.slug} (category=${r.category})`).join(', ') || '(none)'
    );

    if (isDryRun) {
      console.log('\nDry run complete. No database changes executed.');
      return;
    }

    // Back up Full Stack old curriculum/details BEFORE any replacement
    const fsEntry = plan.find((p) => p.course.slug === 'full-stack-development');
    if (
      fsEntry &&
      fsEntry.state.exists &&
      (fsEntry.state.diffModules || fsEntry.state.diffProjects || fsEntry.state.diffTechs || fsEntry.state.diffCards)
    ) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
      fs.writeFileSync(
        BACKUP_FILE,
        JSON.stringify(
          {
            backedUpAt: new Date().toISOString(),
            ...fsEntry.state.existingSnapshot,
          },
          null,
          2
        ),
        'utf8'
      );
      console.log(`Backed up old Full Stack rows to ${path.relative(process.cwd(), BACKUP_FILE)}`);
    }

    await client.query('BEGIN');

    for (const { course, state } of plan) {
      let pid = state.programId;

      if (!state.exists) {
        const insProg = await client.query(
          `INSERT INTO programs (
            slug, title, subtitle, category, duration_weeks, batch_mode, schedule, location,
            base_price, discounted_price, is_popular, is_published, card_image_url, meta_title, meta_description
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
          RETURNING id`,
          [
            course.slug,
            course.title,
            course.subtitle,
            course.category,
            course.duration_weeks,
            course.batch_mode,
            course.schedule,
            course.location,
            0, // placeholder fee
            0, // placeholder fee
            course.is_popular,
            false, // new courses start as draft until admin sets fees & publishes
            course.card_image_url,
            course.meta_title,
            course.meta_description,
          ]
        );
        pid = insProg.rows[0].id;
      } else if (state.programOp === 'UPDATE') {
        // Keep Full Stack existing price, is_published, card_image_url, syllabus_url untouched
        await client.query(
          `UPDATE programs SET
            title = $1,
            subtitle = $2,
            category = $3,
            duration_weeks = $4,
            meta_title = $5,
            meta_description = $6,
            updated_at = NOW()
           WHERE id = $7`,
          [
            course.title,
            course.subtitle,
            course.category,
            course.duration_weeks,
            course.meta_title,
            course.meta_description,
            pid,
          ]
        );
      }

      if (state.diffSections) {
        for (let i = 0; i < ALL_SECTIONS.length; i++) {
          const sec = ALL_SECTIONS[i];
          const enabled = sec === 'projects' ? course.projects.length > 0 : true;
          await client.query(
            `INSERT INTO program_section_config (program_id, section, is_enabled, sort_order)
             VALUES ($1, $2::section_key, $3, $4)
             ON CONFLICT (program_id, section) DO UPDATE SET is_enabled = EXCLUDED.is_enabled`,
            [pid, sec, enabled, i + 1]
          );
        }
      }

      if (state.diffOverview) {
        await client.query(
          `INSERT INTO program_overview (program_id, intro_text)
           VALUES ($1, $2)
           ON CONFLICT (program_id) DO UPDATE SET intro_text = EXCLUDED.intro_text`,
          [pid, course.overviewJson]
        );
      }

      if (state.diffModules) {
        await client.query('DELETE FROM curriculum_modules WHERE program_id = $1', [pid]);
        for (const m of course.modules) {
          const modRes = await client.query(
            `INSERT INTO curriculum_modules (program_id, phase_label, title, objective, sort_order)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id`,
            [pid, m.phase_label, m.title, m.objective, m.sort_order]
          );
          const mid = modRes.rows[0].id;
          for (let ti = 0; ti < m.topics.length; ti++) {
            await client.query(
              `INSERT INTO curriculum_topics (module_id, topic, sort_order)
               VALUES ($1, $2, $3)`,
              [mid, m.topics[ti], ti + 1]
            );
          }
        }
      }

      if (state.diffProjects) {
        await client.query('DELETE FROM program_projects WHERE program_id = $1', [pid]);
        for (const p of course.projects) {
          await client.query(
            `INSERT INTO program_projects (program_id, title, description, level, sort_order)
             VALUES ($1, $2, $3, $4::project_level, $5)`,
            [pid, p.title, p.description, p.level, p.sort_order]
          );
        }
      }

      if (state.diffTechs) {
        await client.query('DELETE FROM program_technologies WHERE program_id = $1', [pid]);
        for (const t of course.technologies) {
          await client.query(
            `INSERT INTO program_technologies (program_id, label, icon_url, sort_order)
             VALUES ($1, $2, $3, $4)`,
            [pid, t.label, t.icon_url, t.sort_order]
          );
        }
      }

      if (state.diffCards) {
        await client.query('DELETE FROM program_summary_cards WHERE program_id = $1', [pid]);
        for (const card of course.summaryCards) {
          await client.query(
            `INSERT INTO program_summary_cards (program_id, label, value, icon, sort_order)
             VALUES ($1, $2, $3, $4, $5)`,
            [pid, card.label, card.value, card.icon, card.sort_order]
          );
        }
      }

      if (state.missingFaqs > 0) {
        const baseFaqs = await client.query(
          'SELECT id FROM global_faqs ORDER BY created_at ASC LIMIT 4'
        );
        for (let bi = 0; bi < baseFaqs.rows.length; bi++) {
          await client.query(
            `INSERT INTO program_faq_assignments (program_id, faq_id, sort_order)
             VALUES ($1, $2, $3)
             ON CONFLICT (program_id, faq_id) DO NOTHING`,
            [pid, baseFaqs.rows[bi].id, bi + 1]
          );
        }
        for (let fi = 0; fi < course.faqs.length; fi++) {
          const fq = course.faqs[fi];
          let existingFaq = await client.query(
            'SELECT id FROM global_faqs WHERE question = $1 LIMIT 1',
            [fq.question]
          );
          let faqId = existingFaq.rows[0]?.id;
          if (!faqId) {
            const insFaq = await client.query(
              'INSERT INTO global_faqs (question, answer) VALUES ($1, $2) RETURNING id',
              [fq.question, fq.answer]
            );
            faqId = insFaq.rows[0].id;
          }
          await client.query(
            `INSERT INTO program_faq_assignments (program_id, faq_id, sort_order)
             VALUES ($1, $2, $3)
             ON CONFLICT (program_id, faq_id) DO NOTHING`,
            [pid, faqId, 10 + fi]
          );
        }
      }

      if (state.missingDomains > 0) {
        for (const dom of course.domains) {
          await client.query(
            `INSERT INTO program_enquiry_domains (program_id, domain_key)
             VALUES ($1, $2)
             ON CONFLICT (program_id, domain_key) DO NOTHING`,
            [pid, dom]
          );
        }
      }
    }

    await client.query('COMMIT');

    const after = await getSnapshot(client);
    console.log('\nAFTER_COUNTS: ', JSON.stringify(after));
    const diffs = {};
    for (const tbl of SNAPSHOT_TABLES) {
      const d = (after[tbl] ?? 0) - (before[tbl] ?? 0);
      if (d !== 0) diffs[tbl] = d;
    }
    console.log('DIFF:', Object.keys(diffs).length ? JSON.stringify(diffs) : '(no row-count changes)');
    console.log('✓ Six-month course seed committed cleanly.');
  } catch (err) {
    try {
      await client.query('ROLLBACK');
      console.error('Transaction rolled back.');
    } catch {}
    console.error('✗ Seed failed:', err?.message || err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
