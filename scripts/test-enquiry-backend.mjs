import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { neon } from '@neondatabase/serverless';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const args = process.argv.slice(2);
const envFileArg = args.find((a) => a.startsWith('--env-file='));
const envFileName = envFileArg ? envFileArg.split('=')[1] : '.env.local';
const confirmedProd = args.includes('--confirm-target=.env');

if (path.basename(envFileName) === '.env' && !confirmedProd) {
  console.error(
    'Refusing to target .env without explicit --confirm-target=.env flag.'
  );
  process.exit(1);
}

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(filePath, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'))
      .map((l) => {
        const idx = l.indexOf('=');
        return [
          l.slice(0, idx).trim(),
          l.slice(idx + 1).trim().replace(/^["']|["']$/g, ''),
        ];
      })
  );
}

const baseEnvVars = parseEnvFile(path.resolve(process.cwd(), envFileName));
const localEnvVars = parseEnvFile(path.resolve(process.cwd(), '.env.local'));
const mergedEnv = { ...baseEnvVars, ...localEnvVars };
for (const [k, v] of Object.entries(mergedEnv)) {
  if (v !== undefined && v !== '') process.env[k] = v;
}

const dbUrl = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('Missing NEON_DATABASE_URL / DATABASE_URL');
  process.exit(1);
}
const sql = neon(dbUrl);

const tsCache = new Map();
function loadTsModule(relPath) {
  const fullPath = path.resolve(process.cwd(), relPath);
  if (tsCache.has(fullPath)) return tsCache.get(fullPath).exports;

  const source = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: fullPath,
  });

  const mod = { exports: {} };
  tsCache.set(fullPath, mod);

  const localRequire = (specifier) => {
    if (specifier.startsWith('.')) {
      const candidateTs = path.resolve(path.dirname(fullPath), `${specifier}.ts`);
      if (fs.existsSync(candidateTs)) {
        return loadTsModule(path.relative(process.cwd(), candidateTs));
      }
    }
    if (specifier.startsWith('@/')) {
      const candidateTs = path.resolve(process.cwd(), `${specifier.slice(2)}.ts`);
      if (fs.existsSync(candidateTs)) {
        return loadTsModule(path.relative(process.cwd(), candidateTs));
      }
    }
    return require(specifier);
  };

  const fn = new vm.Script(
    `(function(exports, require, module, __filename, __dirname) {\n${transpiled.outputText}\n})`,
    { filename: fullPath }
  );
  const compiled = fn.runInThisContext();
  compiled(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

let passed = 0;
function check(label, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`  ✓ ${label}`);
    });
}

function decodeTokenJti(token) {
  const payloadB64 = String(token || '').split('.')[0];
  if (!payloadB64) return null;
  try {
    return JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))?.jti || null;
  } catch {
    return null;
  }
}

async function runUnitTests() {
  console.log('\n=== 1. UNIT TESTS (Secrets, IP Trust, Retry Helper, Phone, Syllabus, Time-Trap, Validators) ===');
  const { normalizePhone } = loadTsModule('lib/phone.ts');
  const { validateSyllabusUrl, normalizeSyllabusUrl } = loadTsModule('lib/syllabus.ts');
  const { withReadRetry, withPreConnectRetry } = loadTsModule('lib/db.ts');
  const {
    getEnquiryTokenSecret,
    getEnquiryIpSalt,
    getTrustedClientIp,
    mintEnquiryToken,
    verifyEnquiryToken,
    hashIp,
    hashEmail,
  } = loadTsModule('lib/enquiry-security.ts');
  const { parseAndNormalizeEnquiry, adminEnquiryPatchSchema } = loadTsModule(
    'validators/enquiry.validator.ts'
  );

  await check('Secrets fail closed in both production and development (no AUTH_SECRET fallback)', () => {
    const origSecret = process.env.ENQUIRY_TOKEN_SECRET;
    const origSalt = process.env.ENQUIRY_IP_SALT;
    const origEnv = process.env.NODE_ENV;
    try {
      for (const envMode of ['production', 'development']) {
        process.env.NODE_ENV = envMode;
        delete process.env.ENQUIRY_TOKEN_SECRET;
        assert.throws(() => getEnquiryTokenSecret(), /ENQUIRY_TOKEN_SECRET/);
        process.env.ENQUIRY_TOKEN_SECRET = origSecret;
        delete process.env.ENQUIRY_IP_SALT;
        assert.throws(() => getEnquiryIpSalt(), /ENQUIRY_IP_SALT/);
        process.env.ENQUIRY_IP_SALT = origSalt;
      }
    } finally {
      process.env.ENQUIRY_TOKEN_SECRET = origSecret;
      process.env.ENQUIRY_IP_SALT = origSalt;
      process.env.NODE_ENV = origEnv;
    }
  });

  await check('Trusted IP extraction trusts x-real-ip / x-vercel-forwarded-for only and rejects spoofed x-forwarded-for', () => {
    assert.equal(
      getTrustedClientIp(new Headers({ 'x-forwarded-for': '203.0.113.5' })),
      null
    );
    assert.equal(
      getTrustedClientIp(
        new Headers({
          'x-forwarded-for': '1.2.3.4',
          'x-real-ip': '203.0.113.10',
        })
      ),
      '203.0.113.10'
    );
    assert.equal(
      getTrustedClientIp(
        new Headers({
          'x-forwarded-for': '1.2.3.4',
          'x-vercel-forwarded-for': '203.0.113.20',
        })
      ),
      '203.0.113.20'
    );
  });

  await check('withReadRetry retries once (~300ms) on network transport errors, never on SQL errors', async () => {
    let callsNet = 0;
    const okRes = await withReadRetry(
      'unit-test-net',
      async () => {
        callsNet++;
        if (callsNet === 1) {
          const err = new Error('Error connecting to database: TypeError: fetch failed');
          err.cause = { code: 'ENOTFOUND', errno: -3008 };
          throw err;
        }
        return 'ok';
      },
      20
    );
    assert.equal(okRes, 'ok');
    assert.equal(callsNet, 2);

    let callsSql = 0;
    const origError = console.error;
    const capturedLogs = [];
    console.error = (...args) => {
      capturedLogs.push(args);
    };
    try {
      await assert.rejects(
        () =>
          withReadRetry(
            'unit-test-sql',
            async () => {
              callsSql++;
              const err = new Error('duplicate key value violates unique constraint');
              err.severity = 'ERROR';
              err.code = '23505';
              err.constraint = 'uk_test';
              err.table = 'enquiries';
              err.detail = 'Key (id)=(secret-detail) already exists.';
              throw err;
            },
            20
          ),
        /duplicate key/
      );
      assert.equal(callsSql, 1);

      // Real Postgres UUID cast error containing a test string must never leak message/detail in logs
      await assert.rejects(
        () =>
          withReadRetry(
            'unit-test-uuid-cast',
            () => sql`SELECT ${'ZZ-TEST-UUID-SENTINEL-LEAK'}::uuid`,
            20
          )
      );
    } finally {
      console.error = origError;
    }
    const serialized = JSON.stringify(capturedLogs);
    assert.ok(serialized.includes('23505'), 'Expected Postgres error code 23505 in log');
    assert.ok(serialized.includes('22P02'), 'Expected Postgres uuid-cast error code 22P02 in log');
    assert.ok(!serialized.includes('ZZ-TEST-UUID-SENTINEL-LEAK'), 'Postgres error log must never leak offending input string');
    assert.ok(!serialized.includes('invalid input syntax'), 'Postgres error log must never leak PG message');
    assert.ok(!serialized.includes('secret-detail'), 'Postgres error log must never leak PG detail');
  });

  await check('withPreConnectRetry retries ENOTFOUND/ECONNREFUSED safely, never ECONNRESET or SQL errors', async () => {
    let callsDns = 0;
    const recovered = await withPreConnectRetry(
      'unit-test-preconnect',
      async () => {
        callsDns++;
        if (callsDns <= 2) {
          const err = new Error('Error connecting to database: TypeError: fetch failed');
          err.cause = { code: 'ENOTFOUND', errno: -3008 };
          throw err;
        }
        return 'ok';
      },
      10
    );
    assert.equal(recovered, 'ok');
    assert.equal(callsDns, 3);

    let callsReset = 0;
    await assert.rejects(
      () =>
        withPreConnectRetry(
          'unit-test-reset-no-retry',
          async () => {
            callsReset++;
            const err = new Error('socket hang up');
            err.cause = { code: 'ECONNRESET' };
            throw err;
          },
          10
        ),
      /socket hang up/
    );
    assert.equal(callsReset, 1);

    let callsPg = 0;
    await assert.rejects(
      () =>
        withPreConnectRetry(
          'unit-test-pg-no-retry',
          async () => {
            callsPg++;
            const err = new Error('duplicate key');
            err.severity = 'ERROR';
            err.code = '23505';
            throw err;
          },
          10
        ),
      /duplicate key/
    );
    assert.equal(callsPg, 1);
  });

  await check('prioritizeEnquiryCourses handles Cases 1-5, domain matching, and no_exact_match cleanly', () => {
    const { prioritizeEnquiryCourses } = loadTsModule('lib/enquiry/course-prioritization.ts');
    const mockCourses = [
      {
        id: '1',
        slug: 'full-stack-development',
        title: 'Full Stack Development',
        subtitle: null,
        description: 'Full stack course',
        category: 'Engineering',
        duration_weeks: 24,
        batch_mode: 'offline',
        location: null,
        cohort_start: null,
        card_image_url: null,
        is_popular: true,
        technologies: [{ label: 'React', icon_url: null }],
        domain_keys: ['full-stack'],
        syllabus: {
          viewUrl: 'https://drive.google.com/file/d/abc1234567890/preview',
          downloadUrl: 'https://drive.google.com/uc?export=download&id=abc1234567890',
        },
      },
      {
        id: '2',
        slug: 'data-analyst',
        title: 'Data Analyst',
        subtitle: null,
        description: 'Data Analyst course',
        category: 'Data',
        duration_weeks: 12,
        batch_mode: 'offline',
        location: null,
        cohort_start: null,
        card_image_url: null,
        is_popular: true,
        technologies: [{ label: 'SQL', icon_url: null }],
        domain_keys: [],
        syllabus: null,
      },
      {
        id: '3',
        slug: 'data-engineering',
        title: 'Data Engineering',
        subtitle: null,
        description: 'Data Engineering course',
        category: 'Data',
        duration_weeks: 14,
        batch_mode: 'offline',
        location: null,
        cohort_start: null,
        card_image_url: null,
        is_popular: false,
        technologies: [{ label: 'Spark', icon_url: null }],
        domain_keys: ['data-engineering'],
        syllabus: null,
      },
      {
        id: '4',
        slug: 'applied-ai-ml-cohort',
        title: 'Applied Machine Learning',
        subtitle: null,
        description: 'ML cohort',
        category: 'AI/ML',
        duration_weeks: 12,
        batch_mode: 'hybrid',
        location: null,
        cohort_start: null,
        card_image_url: null,
        is_popular: false,
        technologies: [{ label: 'PyTorch', icon_url: null }],
        domain_keys: [],
        syllabus: null,
      },
    ];

    // Case 1: training + data-engineering moves Data Engineering to index 0, leaves all 4 visible
    const c1 = prioritizeEnquiryCourses(mockCourses, 'training', 'data-engineering');
    assert.equal(c1.mode, 'prioritized');
    assert.equal(c1.recommendedCount, 1);
    assert.equal(c1.orderedCourses.length, 4);
    assert.equal(c1.orderedCourses[0].course.slug, 'data-engineering');
    assert.equal(c1.orderedCourses[0].recommended, true);
    assert.equal(c1.orderedCourses[1].recommended, false);

    // Case 2: both + ai-ml uses structured fallback when domain_keys is empty
    const c2 = prioritizeEnquiryCourses(mockCourses, 'both', 'ai-ml');
    assert.equal(c2.mode, 'prioritized');
    assert.equal(c2.orderedCourses[0].course.slug, 'applied-ai-ml-cohort');
    assert.equal(c2.orderedCourses[0].recommended, true);

    // Backward compatibility: legacy 'python-full-stack' prioritizes 'full-stack' course and vice versa
    const cLegacy = prioritizeEnquiryCourses(mockCourses, 'training', 'python-full-stack');
    assert.equal(cLegacy.mode, 'prioritized');
    assert.equal(cLegacy.orderedCourses[0].course.slug, 'full-stack-development');

    const cFull = prioritizeEnquiryCourses(mockCourses, 'training', 'full-stack');
    assert.equal(cFull.mode, 'prioritized');
    assert.equal(cFull.orderedCourses[0].course.slug, 'full-stack-development');

    // Case 3: internship -> no training prioritization
    const c3 = prioritizeEnquiryCourses(mockCourses, 'internship', 'full-stack');
    assert.equal(c3.mode, 'internship_browse');
    assert.equal(c3.recommendedCount, 0);
    assert.ok(c3.orderedCourses.every((x) => !x.recommended));

    // Case 4: exploring -> neutral
    const c4 = prioritizeEnquiryCourses(mockCourses, 'exploring', 'full-stack');
    assert.equal(c4.mode, 'neutral');
    assert.equal(c4.recommendedCount, 0);

    // Case 5: not-sure / other -> neutral
    const c5a = prioritizeEnquiryCourses(mockCourses, 'training', 'not-sure');
    const c5b = prioritizeEnquiryCourses(mockCourses, 'training', 'other');
    assert.equal(c5a.mode, 'neutral');
    assert.equal(c5b.mode, 'neutral');

    // No exact match: data-science must NOT false-match data-analyst
    const noMatch = prioritizeEnquiryCourses(mockCourses, 'training', 'data-science');
    assert.equal(noMatch.mode, 'no_exact_match');
    assert.equal(noMatch.recommendedCount, 0);
    assert.equal(noMatch.orderedCourses.length, 4);
  });

  await check('Phone normalization (+91 and international E.164 rules)', () => {
    const r1 = normalizePhone('+91', '98765-43210');
    assert.equal(r1.ok, true);
    if (r1.ok) assert.equal(r1.e164, '+919876543210');

    const r2 = normalizePhone('+91', '09123456789');
    assert.equal(r2.ok, true);
    if (r2.ok) assert.equal(r2.e164, '+919123456789');

    assert.equal(normalizePhone('+91', '5123456789').ok, false);
    assert.equal(normalizePhone('+91', '98765').ok, false);

    const intl = normalizePhone('+1', '(202) 555-0147');
    assert.equal(intl.ok, true);
    if (intl.ok) assert.equal(intl.e164, '+12025550147');
  });

  await check('Syllabus URL validator and normaliser (#, Drive, direct PDF, SSRF rejection)', () => {
    assert.equal(normalizeSyllabusUrl('#'), null);
    assert.equal(normalizeSyllabusUrl(''), null);
    assert.equal(normalizeSyllabusUrl('javascript:alert(1)'), null);
    assert.equal(normalizeSyllabusUrl('https://127.0.0.1/test.pdf'), null);
    assert.equal(normalizeSyllabusUrl('http://example.com/test.pdf'), null);
    assert.equal(normalizeSyllabusUrl('https://example.com/not-a-pdf'), null);

    const drive = normalizeSyllabusUrl(
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWx/view?usp=sharing'
    );
    assert.deepEqual(drive, {
      viewUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWx/preview',
      downloadUrl: 'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUvWx',
    });

    const pdf = validateSyllabusUrl('https://cdn.internacademy.co.in/docs/syllabus.pdf');
    assert.equal(pdf.valid, true);
    assert.equal(pdf.normalized?.viewUrl, 'https://cdn.internacademy.co.in/docs/syllabus.pdf');
  });

  await check('Time-trap signing (with jti), 3s minimum fill time, 2h expiry, tamper rejection', () => {
    const issued = 1_700_000_000_000;
    const { token } = mintEnquiryToken(issued);
    assert.equal(verifyEnquiryToken(token, issued + 1_500).code, 'SUBMITTED_TOO_FAST');
    const ok = verifyEnquiryToken(token, issued + 4_000);
    assert.equal(ok.valid, true);
    assert.ok(ok.valid && ok.jti);
    assert.equal(verifyEnquiryToken(token, issued + 2 * 60 * 60 * 1000 + 5_000).code, 'TOKEN_EXPIRED');
    assert.equal(verifyEnquiryToken(`${token}tamper`, issued + 4_000).code, 'INVALID_TOKEN');
  });

  await check('Zod validator strict mode, Unicode 2-80 fullName, phone sync, XOR college, conditionals', () => {
    const cityUuid = '11111111-1111-4111-8111-111111111111';
    const collegeUuid = '22222222-2222-4222-8222-222222222222';
    const validBase = {
      fullName: 'ZZ-TEST Aarav Kulkarni',
      email: 'ZZ-TEST@Test.Invalid',
      phoneCountryCode: '+91',
      phoneNumber: '9876543210',
      whatsappSameAsPhone: true,
      enquiryType: 'both',
      interestDomain: 'python-full-stack',
      otherInterest: null,
      collegeId: collegeUuid,
      otherCollegeName: null,
      cityId: cityUuid,
      academicYear: 'third',
      educationType: 'btech',
      otherEducationType: null,
      consent: true,
      honeypot: '',
      formToken: 'placeholder.validlengthtoken',
    };

    const ok = parseAndNormalizeEnquiry(validBase);
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.data.email, 'zz-test@test.invalid');
      assert.equal(ok.data.phoneE164, '+919876543210');
      assert.equal(ok.data.whatsappE164, '+919876543210');
    }

    // Unicode Devanagari (\p{L}\p{M}), typographic apostrophe, ASCII apostrophe, hyphen, and >80 rejection
    for (const validName of ['सुनील पाटील', 'D’Souza', "O'Brien", 'Ramesh-Kumar', 'अंजली']) {
      assert.equal(
        parseAndNormalizeEnquiry({ ...validBase, fullName: validName }).ok,
        true,
        `Expected valid fullName: ${validName}`
      );
    }
    for (const invalidName of ['Ramesh 123', '<script>', '<script>alert(1)</script>', 'Ramesh 😀', 'A'.repeat(81)]) {
      assert.equal(
        parseAndNormalizeEnquiry({ ...validBase, fullName: invalidName }).ok,
        false,
        `Expected invalid fullName: ${invalidName}`
      );
    }

    // Reject unknown keys (.strict)
    assert.equal(parseAndNormalizeEnquiry({ ...validBase, stateName: 'Spoofed' }).ok, false);
    assert.equal(parseAndNormalizeEnquiry({ ...validBase, phone_e164: '+911111111111' }).ok, false);

    // Reject both or neither college
    assert.equal(parseAndNormalizeEnquiry({ ...validBase, otherCollegeName: 'Custom' }).ok, false);
    assert.equal(parseAndNormalizeEnquiry({ ...validBase, collegeId: null, otherCollegeName: null }).ok, false);

    // Reject conditional "other" mismatches
    assert.equal(parseAndNormalizeEnquiry({ ...validBase, interestDomain: 'other', otherInterest: '' }).ok, false);
    assert.equal(parseAndNormalizeEnquiry({ ...validBase, otherInterest: 'Not allowed' }).ok, false);
    assert.equal(parseAndNormalizeEnquiry({ ...validBase, educationType: 'other', otherEducationType: '' }).ok, false);

    // Admin PATCH schema
    assert.equal(adminEnquiryPatchSchema.safeParse({ status: 'contacted', extraField: 1 }).success, false);
    assert.equal(adminEnquiryPatchSchema.safeParse({ status: 'invalid_status' }).success, false);
    assert.equal(adminEnquiryPatchSchema.safeParse({}).success, false);
    assert.equal(adminEnquiryPatchSchema.safeParse({ status: 'contacted', adminNotes: 'Called student' }).success, true);
  });

  const { checkEnquiryRateLimit, pruneExpiredEnquiryRateLimits } = loadTsModule('lib/rate-limit.ts');
  const formLogic = loadTsModule('lib/enquiry/form-logic.ts');

  await check('Phase 5 form-logic: WhatsApp sync, conditional clears, college XOR, and token timing helpers', () => {
    let s = formLogic.createInitialEnquiryFormState({ utmSource: 'ig', utmMedium: 'social', utmCampaign: 'winter26' });
    assert.equal(s.whatsappSameAsPhone, true);
    s = formLogic.setPhoneField(s, { countryCode: '+91', number: '9876543210' });
    assert.equal(s.whatsappCountryCode, '+91');
    assert.equal(s.whatsappNumber, '9876543210');

    // Unchecking preserves copied number and enables independent editing
    s = formLogic.toggleWhatsappSameAsPhone(s, false);
    assert.equal(s.whatsappSameAsPhone, false);
    assert.equal(s.whatsappNumber, '9876543210');
    s = { ...s, whatsappNumber: '9876500000' };
    assert.equal(s.phoneNumber, '9876543210');

    // Re-checking re-syncs
    s = formLogic.toggleWhatsappSameAsPhone(s, true);
    assert.equal(s.whatsappNumber, '9876543210');

    // Conditional interest clear
    s = formLogic.selectInterestDomain(s, 'other');
    s = { ...s, otherInterest: 'Embedded Systems' };
    assert.equal(formLogic.validateSingleEnquiryField(s, 'otherInterest'), undefined);
    s = formLogic.selectInterestDomain(s, 'python-full-stack');
    assert.equal(s.otherInterest, '');

    // College XOR switch
    s = formLogic.selectCollege(s, { kind: 'other' });
    s = { ...s, otherCollegeName: 'ZZ-TEST Polytechnic' };
    s = formLogic.selectCollege(s, { kind: 'listed', id: '00000000-0000-0000-0000-000000000001', label: 'Demo, CSN' });
    assert.equal(s.collegeMode, 'listed');
    assert.equal(s.otherCollegeName, '');

    // Education conditional clear
    s = formLogic.selectEducationType(s, 'other');
    s = { ...s, otherEducationType: 'PG Diploma' };
    s = formLogic.selectEducationType(s, 'btech');
    assert.equal(s.otherEducationType, '');

    // City + read-only state
    s = formLogic.selectCity(s, { id: '00000000-0000-0000-0000-000000000002', name: 'Pachod', state: 'Maharashtra', stateCode: 'MH' });
    assert.equal(s.stateName, 'Maharashtra');

    // Blank validation orders firstErrorKey cleanly
    const blankCheck = formLogic.validateEnquiryForm(formLogic.createInitialEnquiryFormState());
    assert.equal(blankCheck.ok, false);
    assert.equal(blankCheck.firstErrorKey, 'fullName');

    // Autofill delay calculation
    const delay = formLogic.computeRemainingMinFillDelayMs({ issuedAtMs: 1000, minFillMs: 3000 }, 1500);
    assert.equal(delay, 2700);
    assert.equal(formLogic.isEnquiryTokenExpiringSoon({ token: 't', issuedAtMs: 0, expiresAtMs: 50000, minFillMs: 3000 }, 30000), true);
  });

  await check('pruneExpiredEnquiryRateLimits removes expired rows in bounded batches while keeping active rows', async () => {
    await sql`
      INSERT INTO enquiry_rate_limits (rate_key, window_start, request_count, expires_at)
      VALUES
        ('zz-test:expired-purge', NOW() - INTERVAL '10 minutes', 2, NOW() - INTERVAL '5 minutes'),
        ('zz-test:active-keep', NOW(), 1, NOW() + INTERVAL '5 minutes')
      ON CONFLICT (rate_key) DO UPDATE SET expires_at = EXCLUDED.expires_at
    `;
    const pruned = await pruneExpiredEnquiryRateLimits(50);
    assert.ok(pruned >= 1);
    const expiredLeft = await sql`SELECT COUNT(*)::int AS c FROM enquiry_rate_limits WHERE rate_key = 'zz-test:expired-purge'`;
    const activeLeft = await sql`SELECT COUNT(*)::int AS c FROM enquiry_rate_limits WHERE rate_key = 'zz-test:active-keep'`;
    assert.equal(expiredLeft[0].c, 0);
    assert.equal(activeLeft[0].c, 1);
    assert.ok(typeof checkEnquiryRateLimit === 'function');
    await sql`DELETE FROM enquiry_rate_limits WHERE rate_key = 'zz-test:active-keep'`;
  });

  return { hashIp, hashEmail };
}

async function waitForServer(baseUrl, timeoutMs = 45_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/enquiry/courses`);
      if (res.ok) return;
    } catch {
      // Booting
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Next.js dev server failed to start within ${timeoutMs}ms`);
}

async function isServerUp(baseUrl) {
  try {
    const res = await fetch(`${baseUrl}/api/enquiry/courses`);
    return res.ok;
  } catch {
    return false;
  }
}

async function runHttpTests(hashIp, hashEmail) {
  console.log('\n=== 2. LIVE NEXT DEV API & DB INTEGRATION TESTS (TEST-NET-3 203.0.113.0/24) ===');
  const baseUrlArg = args.find((a) => a.startsWith('--base-url='));
  let BASE = baseUrlArg ? baseUrlArg.split('=')[1].replace(/\/$/, '') : 'http://localhost:3000';
  let serverProc = null;

  const alreadyRunning = await isServerUp(BASE);
  if (!alreadyRunning && !baseUrlArg) {
    const PORT = 3099;
    BASE = `http://127.0.0.1:${PORT}`;
    serverProc = spawn(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['next', 'dev', '-p', String(PORT)],
      {
        env: { ...process.env, PORT: String(PORT) },
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: process.platform === 'win32',
      }
    );
  }

  const usedTestIps = [];
  const usedTestEmails = [];
  const usedTokenJtis = [];
  const trackIp = (ip) => {
    if (!usedTestIps.includes(ip)) usedTestIps.push(ip);
    return ip;
  };
  const trackEmail = (email) => {
    const low = email.toLowerCase();
    if (!usedTestEmails.includes(low)) usedTestEmails.push(low);
    return low;
  };
  const trackToken = (tok) => {
    const jti = decodeTokenJti(tok);
    if (jti && !usedTokenJtis.includes(jti)) usedTokenJtis.push(jti);
    return tok;
  };

  try {
    if (serverProc) {
      await waitForServer(BASE);
      console.log(`  Spawned fresh next dev at ${BASE}`);
    } else {
      console.log(`  Connected to running next dev at ${BASE}`);
    }

    let cityId = '';
    let collegeId = '';

    await check('Cold-start check: GET /api/enquiry/courses called 3x returns 3 courses and zero PII', async () => {
      for (let i = 1; i <= 3; i++) {
        const res = await fetch(`${BASE}/api/enquiry/courses`);
        assert.equal(res.status, 200);
        assert.match(res.headers.get('cache-control') || '', /s-maxage=/);
        const body = await res.json();
        assert.equal(body.success, true);
        assert.equal(body.data.length, 3);
        for (const c of body.data) {
          assert.ok(c.id && c.slug && c.title);
          assert.ok(Array.isArray(c.technologies));
          assert.ok(Array.isArray(c.domain_keys));
          assert.equal('base_price' in c, false);
          assert.equal('discounted_price' in c, false);
          assert.equal('email' in c, false);
        }
      }
    });

    await check('Search ranking: GET /api/enquiry/cities?q=pach returns Pachod and excludes Ashoknagar', async () => {
      const res = await fetch(`${BASE}/api/enquiry/cities?q=pach`, {
        headers: { 'x-real-ip': trackIp('203.0.113.10') },
      });
      assert.equal(res.status, 200);
      assert.match(res.headers.get('cache-control') || '', /s-maxage=/);
      const body = await res.json();
      assert.ok(body.data.some((c) => c.name === 'Pachod' && c.state === 'Maharashtra'));
      assert.equal(
        body.data.some((c) => c.name === 'Ashoknagar'),
        false,
        'Alias-only match Ashoknagar must not appear when >= 5 name-prefix matches exist'
      );
    });

    await check('GET /api/enquiry/cities validates min 2 chars (no-store on 400), %_ escape, alias fallback (< 5)', async () => {
      const shortRes = await fetch(`${BASE}/api/enquiry/cities?q=a`, {
        headers: { 'x-real-ip': trackIp('203.0.113.10') },
      });
      assert.equal(shortRes.status, 400);
      assert.equal(shortRes.headers.get('cache-control'), 'no-store');

      const wildRes = await fetch(`${BASE}/api/enquiry/cities?q=%25_`, {
        headers: { 'x-real-ip': trackIp('203.0.113.10') },
      });
      assert.equal(wildRes.status, 200);
      assert.equal((await wildRes.json()).data.length, 0);

      // Alias fallback when < 5 name matches: "aurang" -> includes Chhatrapati Sambhajinagar
      const csnRes = await fetch(`${BASE}/api/enquiry/cities?q=aurang&limit=20`, {
        headers: { 'x-real-ip': trackIp('203.0.113.10') },
      });
      assert.equal(csnRes.status, 200);
      const csnBody = await csnRes.json();
      const csn = csnBody.data.find(
        (c) => c.name === 'Chhatrapati Sambhajinagar' && c.state === 'Maharashtra'
      );
      assert.ok(csn);
      cityId = csn.id;
    });

    await check('GET /api/enquiry/colleges searches name prefix first, escapes %_, returns no-store on 400', async () => {
      const shortRes = await fetch(`${BASE}/api/enquiry/colleges?q=d`, {
        headers: { 'x-real-ip': trackIp('203.0.113.10') },
      });
      assert.equal(shortRes.status, 400);
      assert.equal(shortRes.headers.get('cache-control'), 'no-store');

      const res = await fetch(`${BASE}/api/enquiry/colleges?q=Deogiri&limit=10`, {
        headers: { 'x-real-ip': trackIp('203.0.113.10') },
      });
      assert.equal(res.status, 200);
      assert.match(res.headers.get('cache-control') || '', /s-maxage=/);
      const body = await res.json();
      assert.ok(body.data.length >= 1);
      collegeId = body.data[0].id;
    });

    // Mint enough real tokens upfront across 2 TEST-NET-3 IPs so they age >= 3s before submission
    const mintBatch = async (count, ip) => {
      const toks = [];
      for (let i = 0; i < count; i++) {
        const r = await fetch(`${BASE}/api/enquiry/token`, {
          headers: { 'x-real-ip': trackIp(ip) },
        });
        assert.equal(r.status, 200);
        assert.equal(r.headers.get('cache-control'), 'no-store');
        const j = await r.json();
        toks.push(trackToken(j.data.token));
      }
      return toks;
    };

    const mintedAtStart = Date.now();
    const tokenPool = [
      ...(await mintBatch(25, '203.0.113.21')),
      ...(await mintBatch(25, '203.0.113.22')),
    ];
    let poolIdx = 0;
    const nextAgedToken = () => {
      const t = tokenPool[poolIdx++];
      assert.ok(t, 'Exhausted test token pool');
      return t;
    };

    const makePayload = (formToken, overrides = {}) => ({
      fullName: 'ZZ-TEST Student One',
      email: trackEmail('zz-test-student1@test.invalid'),
      phoneCountryCode: '+91',
      phoneNumber: '9876500001',
      whatsappSameAsPhone: true,
      enquiryType: 'training',
      interestDomain: 'python-full-stack',
      otherInterest: null,
      collegeId,
      otherCollegeName: null,
      cityId,
      academicYear: 'third',
      educationType: 'btech',
      otherEducationType: null,
      consent: true,
      honeypot: '',
      formToken,
      ...overrides,
    });

    const sameOriginHeaders = (ip) => ({
      'Content-Type': 'application/json',
      Origin: BASE,
      'Sec-Fetch-Site': 'same-origin',
      'x-real-ip': trackIp(ip),
    });

    await check('POST /api/enquiry returns no-store on all 4xx (origin, content-type, 10KB, strict, fast time-trap)', async () => {
      const badOrigin = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil.example',
          'Sec-Fetch-Site': 'cross-site',
          'x-real-ip': trackIp('203.0.113.12'),
        },
        body: JSON.stringify(makePayload('dummy-token-value')),
      });
      assert.equal(badOrigin.status, 403);
      assert.equal(badOrigin.headers.get('cache-control'), 'no-store');

      const badCt = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
          Origin: BASE,
          'Sec-Fetch-Site': 'same-origin',
          'x-real-ip': trackIp('203.0.113.12'),
        },
        body: JSON.stringify(makePayload('dummy-token-value')),
      });
      assert.equal(badCt.status, 415);
      assert.equal(badCt.headers.get('cache-control'), 'no-store');

      const tooBig = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.12'),
        body: JSON.stringify(makePayload('dummy-token-value', { otherCollegeName: 'X'.repeat(11_000) })),
      });
      assert.equal(tooBig.status, 413);
      assert.equal(tooBig.headers.get('cache-control'), 'no-store');

      const spoofState = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.12'),
        body: JSON.stringify(makePayload('dummy-token-value', { state: 'Goa' })),
      });
      assert.equal(spoofState.status, 400);
      assert.equal(spoofState.headers.get('cache-control'), 'no-store');

      // Freshly issued token < 3s -> 400 SUBMITTED_TOO_FAST + no-store
      const fastRes = await fetch(`${BASE}/api/enquiry/token`, {
        headers: { 'x-real-ip': trackIp('203.0.113.12') },
      });
      const fastTok = trackToken((await fastRes.json()).data.token);
      const tooFast = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.13'),
        body: JSON.stringify(makePayload(fastTok)),
      });
      assert.equal(tooFast.status, 400);
      assert.equal(tooFast.headers.get('cache-control'), 'no-store');
      assert.equal((await tooFast.json()).code, 'SUBMITTED_TOO_FAST');
    });

    const elapsed = Date.now() - mintedAtStart;
    if (elapsed < 3_200) {
      await new Promise((r) => setTimeout(r, 3_200 - elapsed));
    }

    await check('POST /api/enquiry honeypot stealthily drops bot submission', async () => {
      const hpEmail = trackEmail('zz-test-honeypot@test.invalid');
      const res = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.14'),
        body: JSON.stringify(
          makePayload(nextAgedToken(), {
            email: hpEmail,
            honeypot: 'http://spam.invalid',
          })
        ),
      });
      assert.equal(res.status, 201);
      const rows = await sql`SELECT COUNT(*)::int AS c FROM enquiries WHERE LOWER(email) = ${hpEmail}`;
      assert.equal(rows[0].c, 0);
    });

    await check('Single-use time-trap rejects token replay with 400 TOKEN_ALREADY_USED + no-store', async () => {
      const singleToken = nextAgedToken();
      const first = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.15'),
        body: JSON.stringify(
          makePayload(singleToken, {
            fullName: 'ZZ-TEST Replay Guard',
            email: trackEmail('zz-test-replay@test.invalid'),
            phoneNumber: '9876500005',
          })
        ),
      });
      assert.equal(first.status, 201);

      const replay = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.15'),
        body: JSON.stringify(
          makePayload(singleToken, {
            fullName: 'ZZ-TEST Replay Guard Two',
            email: trackEmail('zz-test-replay2@test.invalid'),
            phoneNumber: '9876500006',
          })
        ),
      });
      assert.equal(replay.status, 400);
      assert.equal(replay.headers.get('cache-control'), 'no-store');
      assert.equal((await replay.json()).code, 'TOKEN_ALREADY_USED');
    });

    await check('Duplicate submission returns IDENTICAL HTTP status and JSON body as initial submission', async () => {
      const email1 = trackEmail('zz-test-dup1@test.invalid');
      const res1 = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.16'),
        body: JSON.stringify(makePayload(nextAgedToken(), { email: email1, phoneNumber: '9876500010' })),
      });
      assert.equal(res1.status, 201);
      const body1 = await res1.json();

      // Duplicate by email
      const resDupEmail = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.17'),
        body: JSON.stringify(makePayload(nextAgedToken(), { email: email1, phoneNumber: '9876500099' })),
      });
      assert.equal(resDupEmail.status, res1.status);
      const bodyDupEmail = await resDupEmail.json();
      assert.deepEqual(bodyDupEmail, body1);

      // Duplicate by same phone AND same name
      const resDupPhoneName = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.18'),
        body: JSON.stringify(
          makePayload(nextAgedToken(), {
            email: trackEmail('zz-test-dup-alt@test.invalid'),
            phoneNumber: '9876500010',
          })
        ),
      });
      assert.equal(resDupPhoneName.status, res1.status);
      const bodyDupPhoneName = await resDupPhoneName.json();
      assert.deepEqual(bodyDupPhoneName, body1);

      const dbDup = await sql`SELECT submission_count, state_name FROM enquiries WHERE id = ${body1.data.id}::uuid`;
      assert.equal(dbDup[0].submission_count, 3);
      assert.equal(dbDup[0].state_name, 'Maharashtra');
    });

    await check('Missing trusted IP skips shared "unknown" IP bucket while keeping per-email limit', async () => {
      const noIpEmail = trackEmail('zz-test-noip@test.invalid');
      const headersNoIp = {
        'Content-Type': 'application/json',
        Origin: BASE,
        'Sec-Fetch-Site': 'same-origin',
      };
      const noIpNames = ['One', 'Two', 'Three', 'Four'];
      for (let i = 1; i <= 3; i++) {
        const r = await fetch(`${BASE}/api/enquiry`, {
          method: 'POST',
          headers: headersNoIp,
          body: JSON.stringify(
            makePayload(nextAgedToken(), {
              fullName: `ZZ-TEST NoIP ${noIpNames[i - 1]}`,
              email: noIpEmail,
              phoneNumber: `987650300${i}`,
            })
          ),
        });
        assert.equal(r.status, 201);
      }
      const fourth = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: headersNoIp,
        body: JSON.stringify(
          makePayload(nextAgedToken(), {
            fullName: 'ZZ-TEST NoIP Four',
            email: noIpEmail,
            phoneNumber: '9876503004',
          })
        ),
      });
      assert.equal(fourth.status, 429);
      assert.equal(fourth.headers.get('cache-control'), 'no-store');

      const unknownRows = await sql`SELECT COUNT(*)::int AS c FROM enquiry_rate_limits WHERE rate_key LIKE '%unknown%'`;
      assert.equal(unknownRows[0].c, 0);
    });

    await check('POST /api/enquiry enforces 30/hr per trusted IP (campus Wi-Fi limit) with 429 + no-store', async () => {
      const campusIp = '203.0.113.99';
      const alphaTag = (n) => `A${String.fromCharCode(65 + Math.floor(n / 26))}${String.fromCharCode(65 + (n % 26))}`;
      for (let i = 1; i <= 30; i++) {
        const r = await fetch(`${BASE}/api/enquiry`, {
          method: 'POST',
          headers: sameOriginHeaders(campusIp),
          body: JSON.stringify(
            makePayload(nextAgedToken(), {
              fullName: `ZZ-TEST Campus ${alphaTag(i)}`,
              email: trackEmail(`zz-test-campus-${i}@test.invalid`),
              phoneNumber: `9876504${String(i).padStart(3, '0')}`,
            })
          ),
        });
        assert.equal(r.status, 201, `Expected 201 on submission #${i}, got ${r.status}`);
      }
      const overLimit = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders(campusIp),
        body: JSON.stringify(
          makePayload(nextAgedToken(), {
            fullName: 'ZZ-TEST Campus OverLimit',
            email: trackEmail('zz-test-campus-31@test.invalid'),
            phoneNumber: '9876504031',
          })
        ),
      });
      assert.equal(overLimit.status, 429);
      assert.equal(overLimit.headers.get('cache-control'), 'no-store');
      assert.ok(overLimit.headers.get('retry-after'));
    });

    await check('Admin endpoints return 401 and Cache-Control: no-store when unauthenticated', async () => {
      const dummyId = '00000000-0000-0000-0000-000000000000';
      const r1 = await fetch(`${BASE}/api/admin/enquiries`);
      assert.equal(r1.status, 401);
      assert.equal(r1.headers.get('cache-control'), 'no-store');

      const r2 = await fetch(`${BASE}/api/admin/enquiries/${dummyId}`);
      assert.equal(r2.status, 401);
      assert.equal(r2.headers.get('cache-control'), 'no-store');

      const r3 = await fetch(`${BASE}/api/admin/enquiries/${dummyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'contacted' }),
      });
      assert.equal(r3.status, 401);
      assert.equal(r3.headers.get('cache-control'), 'no-store');

      const r4 = await fetch(`${BASE}/api/admin/programs`);
      assert.equal(r4.status, 401);
      assert.equal(r4.headers.get('cache-control'), 'no-store');

      const r5 = await fetch(`${BASE}/api/admin/programs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(r5.status, 401);
      assert.equal(r5.headers.get('cache-control'), 'no-store');

      const r6 = await fetch(`${BASE}/api/admin/programs/${dummyId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'nope' }),
      });
      assert.equal(r6.status, 401);
      assert.equal(r6.headers.get('cache-control'), 'no-store');

      const r7 = await fetch(`${BASE}/api/admin/programs/test-syllabus`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view' }),
      });
      assert.equal(r7.status, 401);
      assert.equal(r7.headers.get('cache-control'), 'no-store');

      const r8 = await fetch(`${BASE}/api/admin/programs/${dummyId}/enquiry-domains`);
      assert.equal(r8.status, 401);
      assert.equal(r8.headers.get('cache-control'), 'no-store');

      const r9 = await fetch(`${BASE}/api/admin/programs/${dummyId}/enquiry-domains`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domains: ['python-full-stack'] }),
      });
      assert.equal(r9.status, 401);
      assert.equal(r9.headers.get('cache-control'), 'no-store');
    });

    await check('Phase 5 /enquiry SSR + UI-path autofill retry once + persistence verification', async () => {
      const formLogic = loadTsModule('lib/enquiry/form-logic.ts');
      const pageRes = await fetch(`${BASE}/enquiry`);
      assert.equal(pageRes.status, 200);
      const html = await pageRes.text();
      assert.ok(html.includes('Find your right tech training or internship track.'));
      assert.ok(html.includes('GeoNames'));

      const cityRes = await fetch(`${BASE}/api/enquiry/cities?q=pach`, {
        headers: { 'x-real-ip': '203.0.113.90' },
      });
      const cityJson = await cityRes.json();
      const pachod = cityJson.data.find((c) => c.name === 'Pachod');
      assert.ok(pachod);

      let uiState = formLogic.createInitialEnquiryFormState({ utmSource: 'zz-test-ui', utmMedium: 'e2e', utmCampaign: 'phase5' });
      uiState = { ...uiState, fullName: 'ZZ-TEST सुनील UI Candidate', email: trackEmail('zz-test-phase5-ui@test.invalid') };
      uiState = formLogic.setPhoneField(uiState, { countryCode: '+91', number: '9876508888' });
      uiState = { ...uiState, enquiryType: 'both', academicYear: 'fourth', consent: true };
      uiState = formLogic.selectInterestDomain(uiState, 'python-full-stack');
      uiState = formLogic.selectCollege(uiState, { kind: 'other' });
      uiState = { ...uiState, otherCollegeName: 'ZZ-TEST UI Engineering College' };
      uiState = formLogic.selectCity(uiState, pachod);
      uiState = formLogic.selectEducationType(uiState, 'btech');

      const tokenRes = await fetch(`${BASE}/api/enquiry/token`, {
        headers: { 'x-real-ip': '203.0.113.90' },
      });
      assert.equal(tokenRes.status, 200);
      const tokenJson = await tokenRes.json();
      assert.ok(tokenJson?.data?.token);
      const session = {
        token: tokenJson.data.token,
        issuedAtMs: Date.now(),
        expiresAtMs: new Date(tokenJson.data.expiresAt).getTime(),
        minFillMs: Number(tokenJson.data.minFillMs || 3000),
      };
      const jti = decodeTokenJti(session.token);
      if (jti) usedTokenJtis.push(jti);
      usedTestIps.push('203.0.113.90');

      const clientValid = formLogic.validateEnquiryForm(uiState, session.token);
      assert.equal(clientValid.ok, true);
      const bodyPayload = formLogic.buildEnquirySubmissionPayload(uiState, session.token);

      // Immediate fast submit triggers SUBMITTED_TOO_FAST without burning token
      const fastAttempt = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.90'),
        body: JSON.stringify(bodyPayload),
      });
      assert.equal(fastAttempt.status, 400);
      const fastJson = await fastAttempt.json();
      assert.equal(fastJson.code, 'SUBMITTED_TOO_FAST');

      // Wait remaining min-fill window and retry ONCE with SAME unburned token
      const waitMs = formLogic.computeRemainingMinFillDelayMs(session);
      await new Promise((r) => setTimeout(r, waitMs));
      const retryAttempt = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('203.0.113.90'),
        body: JSON.stringify(bodyPayload),
      });
      assert.equal(retryAttempt.status, 201);
      const retryJson = await retryAttempt.json();
      assert.equal(retryJson.success, true);
      assert.ok(retryJson.data?.id);

      const saved = await sql`
        SELECT full_name, state_name, whatsapp_same_as_phone, utm_source, consent_given_at
        FROM enquiries WHERE id = ${retryJson.data.id}::uuid LIMIT 1
      `;
      assert.equal(saved[0].full_name, 'ZZ-TEST सुनील UI Candidate');
      assert.equal(saved[0].state_name, 'Maharashtra');
      assert.equal(saved[0].whatsapp_same_as_phone, true);
      assert.equal(saved[0].utm_source, 'zz-test-ui');
      assert.ok(saved[0].consent_given_at);

      const legacyRedirectRes = await fetch(`${BASE}/courses/full-stack-development`, {
        redirect: 'manual',
      });
      assert.equal(legacyRedirectRes.status, 301);
      assert.ok((legacyRedirectRes.headers.get('location') || '').includes('/courses?track=full-stack'));

      const dsaRedirectRes = await fetch(`${BASE}/courses/dsa-with-python`, {
        redirect: 'manual',
      });
      assert.equal(dsaRedirectRes.status, 301);
      assert.ok((dsaRedirectRes.headers.get('location') || '').includes('/courses/dsa-with-python-java-c'));

      const apiRedirectRes = await fetch(`${BASE}/api/programs/dsa-with-python`, {
        redirect: 'manual',
      });
      assert.equal(apiRedirectRes.status, 301);
      assert.ok((apiRedirectRes.headers.get('location') || '').includes('/api/programs/dsa-with-python-java-c'));

      const coursePageRes = await fetch(`${BASE}/courses/dsa-with-python`);
      assert.equal(coursePageRes.status, 200);
      const { normalizeSyllabusUrl: normSyl } = loadTsModule('lib/syllabus.ts');
      assert.equal(normSyl('#'), null);
      const progRes = await fetch(`${BASE}/api/programs`);
      const progJson = await progRes.json();
      assert.ok(Array.isArray(progJson.data) && progJson.data.length === 7);
      assert.equal(progJson.data.every((p) => normSyl(p.syllabus_url) === null), true);
    });
  } finally {
    if (serverProc?.pid) {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(serverProc.pid), '/T', '/F'], {
          stdio: 'ignore',
        });
      } else {
        serverProc.kill('SIGTERM');
      }
    }

    const testRateKeys = [
      ...usedTestIps.map((ip) => `token-ip:${hashIp(ip)}`),
      ...usedTestIps.map((ip) => `search-ip:${hashIp(ip)}`),
      ...usedTestIps.map((ip) => `submit-ip:${hashIp(ip)}`),
      ...usedTestEmails.map((em) => `submit-email:${hashEmail(em)}`),
      ...usedTokenJtis.map((jti) => `tok:${jti}`),
    ];
    if (testRateKeys.length > 0) {
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await sql`DELETE FROM enquiry_rate_limits WHERE rate_key = ANY(${testRateKeys}::text[])`;
          break;
        } catch (cleanupErr) {
          if (attempt === 3) console.error('Warning during rate-limit cleanup:', cleanupErr);
          await new Promise((r) => setTimeout(r, 1000 * attempt));
        }
      }
    }
  }
}

async function runApprovedAdminServiceTests() {
  console.log('\n=== 3. APPROVED ADMIN SERVICE TESTS (Read-only Admin ID + Audit Row Cleanup by Exact ID) ===');
  const {
    submitEnquiry,
    getAdminEnquiries,
    getAdminEnquiryById,
    updateAdminEnquiry,
  } = loadTsModule('services/enquiry.service.ts');

  const adminRows = await sql`SELECT id, role::text AS role FROM users WHERE role = 'admin' LIMIT 1`;
  assert.ok(adminRows[0]?.id, 'Expected at least one admin user in users table');
  const adminId = String(adminRows[0].id);

  const cityRows = await sql`SELECT id FROM cities WHERE state_code = 'MH' AND normalized_name = 'pachod' LIMIT 1`;
  assert.ok(cityRows[0]?.id, 'Expected Pachod (MH) city');
  const cityId = String(cityRows[0].id);

  const auditCountBeforeRes = await sql`SELECT COUNT(*)::int AS c FROM admin_audit_log`;
  const auditCountBefore = auditCountBeforeRes[0].c;

  let createdAuditId = null;

  try {
    await check('submitEnquiry creates tagged enquiry and admin read/list/update/audit-log succeed cleanly', async () => {
      const created = await submitEnquiry(
        {
          fullName: 'ZZ-TEST Admin Audit Candidate',
          email: 'zz-test-admin-audit@test.invalid',
          phoneCountryCode: '+91',
          phoneNumber: '9876509999',
          phoneNational: '9876509999',
          phoneE164: '+919876509999',
          whatsappCountryCode: '+91',
          whatsappNational: '9876509999',
          whatsappE164: '+919876509999',
          whatsappSameAsPhone: true,
          enquiryType: 'both',
          interestDomain: 'data-engineering',
          otherInterest: null,
          collegeId: null,
          otherCollegeName: 'ZZ-TEST College Audit',
          cityId,
          academicYear: 'fourth',
          educationType: 'btech',
          otherEducationType: null,
          utmSource: null,
          utmMedium: null,
          utmCampaign: null,
        },
        { ipHash: null, userAgent: 'test-script' }
      );
      assert.equal(created.ok, true);
      if (!created.ok) return;

      // List caps pageSize at <= 50 and escapes %_
      const listRes = await getAdminEnquiries({ q: 'ZZ-TEST', pageSize: 100 });
      assert.equal(listRes.pagination.pageSize, 50);
      assert.ok(listRes.enquiries.some((e) => e.id === created.id));

      const wildList = await getAdminEnquiries({ q: '%_' });
      assert.equal(wildList.enquiries.length, 0);

      const detail = await getAdminEnquiryById(created.id);
      assert.ok(detail);
      assert.equal(detail.city_name, 'Pachod');
      assert.equal(detail.state_name, 'Maharashtra');

      const updated = await updateAdminEnquiry({
        id: created.id,
        adminId,
        status: 'contacted',
        adminNotes: 'ZZ-TEST audit check',
        testTag: 'ZZ-TEST',
      });
      assert.ok(updated);
      assert.equal(updated.status, 'contacted');
      assert.equal(updated.admin_notes, 'ZZ-TEST audit check');
      createdAuditId = updated.auditLogId;

      const auditCheck = await sql`
        SELECT id, admin_id, action, entity_id, metadata
        FROM admin_audit_log
        WHERE id = ${createdAuditId}::uuid
      `;
      assert.equal(auditCheck.length, 1);
      assert.equal(String(auditCheck[0].admin_id), adminId);
      assert.equal(auditCheck[0].action, 'enquiry.update');
    });
  } finally {
    if (createdAuditId) {
      const deletedAudit = await sql`
        DELETE FROM admin_audit_log
        WHERE id = ${createdAuditId}::uuid
        RETURNING id
      `;
      assert.equal(
        deletedAudit.length,
        1,
        `Expected exact deletion of 1 audit row (${createdAuditId})`
      );
      console.log(`  ✓ Deleted exact admin_audit_log row id=${createdAuditId} (count=1)`);
    }
  }

  const auditCountAfterRes = await sql`SELECT COUNT(*)::int AS c FROM admin_audit_log`;
  assert.equal(
    auditCountAfterRes[0].c,
    auditCountBefore,
    'admin_audit_log count must return to its previous value'
  );
  console.log(`  ✓ admin_audit_log count restored cleanly (${auditCountBefore} -> ${auditCountAfterRes[0].c})`);
}

async function main() {
  const { hashIp, hashEmail } = await runUnitTests();
  await runHttpTests(hashIp, hashEmail);
  await runApprovedAdminServiceTests();

  console.log('\n=== 4. CLEANUP & POST-CLEANUP COUNTS ===');
  const cleanupArgs = ['scripts/cleanup-enquiry-test-data.mjs', `--env-file=${envFileName}`];
  if (confirmedProd) cleanupArgs.push('--confirm-target=.env');
  const clean = spawnSync('node', cleanupArgs, { encoding: 'utf8' });
  console.log(clean.stdout.trim());
  if (clean.status !== 0) {
    console.error(clean.stderr);
    process.exit(clean.status || 1);
  }

  const enqAfter = await sql`SELECT COUNT(*)::int AS c FROM enquiries`;
  const rlAfter = await sql`SELECT COUNT(*)::int AS c FROM enquiry_rate_limits`;
  const auditAfter = await sql`SELECT COUNT(*)::int AS c FROM admin_audit_log`;
  console.log(
    'Post-cleanup row counts:',
    JSON.stringify({
      enquiries: enqAfter[0].c,
      enquiry_rate_limits: rlAfter[0].c,
      admin_audit_log: auditAfter[0].c,
    })
  );
  assert.equal(enqAfter[0].c, 0, 'Expected enquiries count = 0');
  assert.equal(rlAfter[0].c, 0, 'Expected enquiry_rate_limits count = 0');

  console.log(`\n✓ All ${passed} Phase 3a backend & admin tests passed cleanly.`);
}

main().catch((err) => {
  console.error('\n✗ Test suite failed:', err);
  process.exit(1);
});
