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

// Load primary env file + overlay .env.local for local enquiry secrets (same precedence as Next.js)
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

// Lightweight in-memory CommonJS loader for TypeScript modules (zero extra deps)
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

async function runUnitTests() {
  console.log('\n=== 1. UNIT TESTS (Secrets, Phone, Syllabus, Time-Trap, Validators) ===');
  const { normalizePhone } = loadTsModule('lib/phone.ts');
  const { validateSyllabusUrl, normalizeSyllabusUrl } = loadTsModule('lib/syllabus.ts');
  const {
    getEnquiryTokenSecret,
    getEnquiryIpSalt,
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

  await check('Phone normalization (+91 and international E.164 rules)', () => {
    const r1 = normalizePhone('+91', '98765-43210');
    assert.equal(r1.ok, true);
    if (r1.ok) assert.equal(r1.e164, '+919876543210');

    const r2 = normalizePhone('+91', '09123456789');
    assert.equal(r2.ok, true);
    if (r2.ok) assert.equal(r2.e164, '+919123456789');

    const badIndia = normalizePhone('+91', '5123456789');
    assert.equal(badIndia.ok, false);

    const shortIndia = normalizePhone('+91', '98765');
    assert.equal(shortIndia.ok, false);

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

  await check('Time-trap signing, 3s minimum fill time, 2h expiry, tamper rejection', () => {
    const issued = 1_700_000_000_000;
    const { token } = mintEnquiryToken(issued);
    assert.equal(verifyEnquiryToken(token, issued + 1_500).code, 'SUBMITTED_TOO_FAST');
    assert.equal(verifyEnquiryToken(token, issued + 4_000).valid, true);
    assert.equal(verifyEnquiryToken(token, issued + 2 * 60 * 60 * 1000 + 5_000).code, 'TOKEN_EXPIRED');
    assert.equal(verifyEnquiryToken(`${token}tamper`, issued + 4_000).code, 'INVALID_TOKEN');
  });

  await check('Zod validator strict mode, phone server sync, XOR college, conditional Other fields', () => {
    const cityUuid = '11111111-1111-4111-8111-111111111111';
    const collegeUuid = '22222222-2222-4222-8222-222222222222';
    const validBase = {
      fullName: 'ZZ-TEST Candidate',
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
    assert.equal(adminEnquiryPatchSchema.safeParse({}).success, false);
    assert.equal(adminEnquiryPatchSchema.safeParse({ status: 'contacted', adminNotes: 'Called student' }).success, true);
  });

  // Expose hash helpers for test cleanup
  return { hashIp, hashEmail };
}

async function waitForServer(baseUrl, timeoutMs = 45_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/enquiry/courses`);
      if (res.ok) return;
    } catch {
      // Server booting
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Next.js server failed to start within ${timeoutMs}ms`);
}

async function runHttpTests(hashIp, hashEmail) {
  console.log('\n=== 2. LIVE API & DB INTEGRATION TESTS ===');
  const PORT = 3099;
  const BASE = `http://127.0.0.1:${PORT}`;

  const serverProc = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['next', 'dev', '-p', String(PORT)],
    {
      env: { ...process.env, PORT: String(PORT) },
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    }
  );

  const usedTestIps = [];
  const usedTestEmails = [];
  const trackIp = (ip) => {
    if (!usedTestIps.includes(ip)) usedTestIps.push(ip);
    return ip;
  };
  const trackEmail = (email) => {
    const low = email.toLowerCase();
    if (!usedTestEmails.includes(low)) usedTestEmails.push(low);
    return low;
  };

  try {
    await waitForServer(BASE);
    console.log(`  Server ready at ${BASE}`);

    let cityId = '';
    let collegeId = '';

    await check('GET /api/enquiry/courses returns published courses, normalized syllabus, zero PII', async () => {
      const res = await fetch(`${BASE}/api/enquiry/courses`);
      assert.equal(res.status, 200);
      assert.match(res.headers.get('cache-control') || '', /s-maxage=/);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.ok(Array.isArray(body.data) && body.data.length === 3);
      for (const c of body.data) {
        assert.ok(c.id && c.slug && c.title);
        assert.ok(Array.isArray(c.technologies));
        assert.ok(Array.isArray(c.domain_keys));
        assert.equal('base_price' in c, false);
        assert.equal('discounted_price' in c, false);
        if (c.syllabus !== null) {
          assert.ok(c.syllabus.viewUrl && c.syllabus.downloadUrl);
        }
      }
    });

    await check('GET /api/enquiry/cities validates min 2 chars, limit <= 20, escapes %_, finds aliases', async () => {
      const shortRes = await fetch(`${BASE}/api/enquiry/cities?q=a`, {
        headers: { 'x-forwarded-for': trackIp('198.51.100.10') },
      });
      assert.equal(shortRes.status, 400);

      const wildRes = await fetch(`${BASE}/api/enquiry/cities?q=%25_`, {
        headers: { 'x-forwarded-for': trackIp('198.51.100.10') },
      });
      assert.equal(wildRes.status, 200);
      const wildBody = await wildRes.json();
      assert.equal(wildBody.data.length, 0);

      const badLimitRes = await fetch(`${BASE}/api/enquiry/cities?q=Aurang&limit=50`, {
        headers: { 'x-forwarded-for': trackIp('198.51.100.10') },
      });
      assert.equal(badLimitRes.status, 400);

      const csnRes = await fetch(`${BASE}/api/enquiry/cities?q=Aurang&limit=20`, {
        headers: { 'x-forwarded-for': trackIp('198.51.100.10') },
      });
      assert.equal(csnRes.status, 200);
      assert.match(csnRes.headers.get('cache-control') || '', /s-maxage=/);
      const csnBody = await csnRes.json();
      const csn = csnBody.data.find(
        (c) => c.name === 'Chhatrapati Sambhajinagar' && c.state === 'Maharashtra'
      );
      assert.ok(csn, 'Expected Chhatrapati Sambhajinagar via Aurangabad alias');
      cityId = csn.id;
    });

    await check('GET /api/enquiry/colleges searches prefix + escapes %_ + limit <= 20', async () => {
      const wildRes = await fetch(`${BASE}/api/enquiry/colleges?q=%25_`, {
        headers: { 'x-forwarded-for': trackIp('198.51.100.10') },
      });
      assert.equal(wildRes.status, 200);
      assert.equal((await wildRes.json()).data.length, 0);

      const res = await fetch(`${BASE}/api/enquiry/colleges?q=Deogiri&limit=10`, {
        headers: { 'x-forwarded-for': trackIp('198.51.100.10') },
      });
      assert.equal(res.status, 200);
      assert.match(res.headers.get('cache-control') || '', /s-maxage=/);
      const body = await res.json();
      assert.ok(body.data.length >= 1);
      collegeId = body.data[0].id;
    });

    // Issue real token early and let >= 3s elapse while testing invalid origin/body/too-fast traps
    const tokenRes = await fetch(`${BASE}/api/enquiry/token`, {
      headers: { 'x-forwarded-for': trackIp('198.51.100.11') },
    });
    assert.equal(tokenRes.status, 200);
    assert.equal(tokenRes.headers.get('cache-control'), 'no-store');
    const tokenIssuedAt = Date.now();
    const tokenJson = await tokenRes.json();
    const formToken = tokenJson.data.token;

    const makePayload = (overrides = {}) => ({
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
      'x-forwarded-for': trackIp(ip),
    });

    await check('POST /api/enquiry enforces same-origin, Content-Type, 10 KB limit, strict schema, time-trap < 3s', async () => {
      // Disallowed Origin -> 403
      const badOrigin = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil.example',
          'Sec-Fetch-Site': 'cross-site',
          'x-forwarded-for': trackIp('198.51.100.12'),
        },
        body: JSON.stringify(makePayload()),
      });
      assert.equal(badOrigin.status, 403);

      // Non-JSON Content-Type -> 415
      const badCt = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
          Origin: BASE,
          'Sec-Fetch-Site': 'same-origin',
          'x-forwarded-for': trackIp('198.51.100.12'),
        },
        body: JSON.stringify(makePayload()),
      });
      assert.equal(badCt.status, 415);

      // >10 KB payload -> 413
      const oversized = JSON.stringify(makePayload({ otherCollegeName: 'X'.repeat(11_000) }));
      const tooBig = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('198.51.100.12'),
        body: oversized,
      });
      assert.equal(tooBig.status, 413);

      // Spoofed state field rejected by strict Zod schema -> 400
      const spoofState = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('198.51.100.12'),
        body: JSON.stringify(makePayload({ state: 'Goa' })),
      });
      assert.equal(spoofState.status, 400);

      // Both collegeId and otherCollegeName rejected -> 400
      const bothColleges = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('198.51.100.12'),
        body: JSON.stringify(makePayload({ otherCollegeName: 'Other Name' })),
      });
      assert.equal(bothColleges.status, 400);

      // Freshly issued token submitted < 3s -> 400 SUBMITTED_TOO_FAST
      const fastTokRes = await fetch(`${BASE}/api/enquiry/token`, {
        headers: { 'x-forwarded-for': trackIp('198.51.100.12') },
      });
      const fastTok = (await fastTokRes.json()).data.token;
      const tooFast = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('198.51.100.13'),
        body: JSON.stringify(makePayload({ formToken: fastTok })),
      });
      assert.equal(tooFast.status, 400);
      assert.equal((await tooFast.json()).code, 'SUBMITTED_TOO_FAST');
    });

    // Wait remaining time so original formToken exceeds 3,000 ms minimum fill time
    const elapsed = Date.now() - tokenIssuedAt;
    if (elapsed < 3_200) {
      await new Promise((r) => setTimeout(r, 3_200 - elapsed));
    }

    await check('POST /api/enquiry honeypot stealthily drops bot submission without writing DB', async () => {
      const hpEmail = trackEmail('zz-test-honeypot@test.invalid');
      const res = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('198.51.100.14'),
        body: JSON.stringify(
          makePayload({
            email: hpEmail,
            honeypot: 'http://spam.invalid',
          })
        ),
      });
      assert.equal(res.status, 201);
      const rows = await sql`SELECT COUNT(*)::int AS c FROM enquiries WHERE LOWER(email) = ${hpEmail}`;
      assert.equal(rows[0].c, 0);
    });

    await check('POST /api/enquiry persists enquiry, derives state server-side, handles 24h duplicate rules invisibly', async () => {
      const email1 = trackEmail('zz-test-dup1@test.invalid');
      const res1 = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('198.51.100.15'),
        body: JSON.stringify(makePayload({ email: email1, phoneNumber: '9876500010' })),
      });
      assert.equal(res1.status, 201);
      const b1 = await res1.json();
      assert.equal(b1.success, true);
      const id1 = b1.data.id;

      // Verify state derived server-side & recommended_program_id NULL
      const dbRow1 = await sql`
        SELECT id, state_name, city_name, phone_e164, recommended_program_id, submission_count, ip_hash
        FROM enquiries WHERE id = ${id1}::uuid
      `;
      assert.equal(dbRow1[0].state_name, 'Maharashtra');
      assert.equal(dbRow1[0].city_name, 'Chhatrapati Sambhajinagar');
      assert.equal(dbRow1[0].phone_e164, '+919876500010');
      assert.equal(dbRow1[0].recommended_program_id, null);
      assert.equal(dbRow1[0].submission_count, 1);
      assert.notEqual(dbRow1[0].ip_hash, '198.51.100.15');

      // Duplicate A: same email within 24h -> identical response, submission_count = 2
      const resDupEmail = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('198.51.100.16'),
        body: JSON.stringify(makePayload({ email: email1, phoneNumber: '9876500099' })),
      });
      assert.equal(resDupEmail.status, 201);
      const bDupEmail = await resDupEmail.json();
      assert.equal(bDupEmail.data.id, id1);
      assert.equal(bDupEmail.message, b1.message);

      // Duplicate B: same phone AND same name (different email) within 24h -> identical response, submission_count = 3
      const resDupPhoneName = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('198.51.100.17'),
        body: JSON.stringify(
          makePayload({
            email: trackEmail('zz-test-dup-alt@test.invalid'),
            phoneNumber: '9876500010',
          })
        ),
      });
      assert.equal(resDupPhoneName.status, 201);
      assert.equal((await resDupPhoneName.json()).data.id, id1);

      const dbAfterDups = await sql`SELECT submission_count FROM enquiries WHERE id = ${id1}::uuid`;
      assert.equal(dbAfterDups[0].submission_count, 3);

      // Non-duplicate: same phone, DIFFERENT name -> new row inserted (with Other College branch too!)
      const resOtherName = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('198.51.100.18'),
        body: JSON.stringify(
          makePayload({
            fullName: 'ZZ-TEST Sibling Name',
            email: trackEmail('zz-test-sibling@test.invalid'),
            phoneNumber: '9876500010',
            collegeId: null,
            otherCollegeName: 'ZZ-TEST External Institute',
            interestDomain: 'other',
            otherInterest: 'Cloud Engineering',
            educationType: 'other',
            otherEducationType: 'B.Voc IT',
          })
        ),
      });
      assert.equal(resOtherName.status, 201);
      assert.notEqual((await resOtherName.json()).data.id, id1);
    });

    await check('POST /api/enquiry enforces per-email (3/hr) and per-IP (5/15m) rate limits', async () => {
      // Per-email: 4th submission for same email across distinct test IPs returns 429
      const rlEmail = trackEmail('zz-test-ratelimit@test.invalid');
      for (let i = 1; i <= 3; i++) {
        const r = await fetch(`${BASE}/api/enquiry`, {
          method: 'POST',
          headers: sameOriginHeaders(`198.51.100.${30 + i}`),
          body: JSON.stringify(
            makePayload({
              fullName: `ZZ-TEST RL User ${i}`,
              email: rlEmail,
              phoneNumber: `987650100${i}`,
            })
          ),
        });
        assert.equal(r.status, 201);
      }
      const fourthEmail = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders('198.51.100.39'),
        body: JSON.stringify(
          makePayload({
            fullName: 'ZZ-TEST RL User 4',
            email: rlEmail,
            phoneNumber: '9876501004',
          })
        ),
      });
      assert.equal(fourthEmail.status, 429);
      assert.ok(fourthEmail.headers.get('retry-after'));

      // Per-IP: 6th submission from same IP returns 429
      const ipSpam = '198.51.100.99';
      for (let i = 1; i <= 5; i++) {
        const r = await fetch(`${BASE}/api/enquiry`, {
          method: 'POST',
          headers: sameOriginHeaders(ipSpam),
          body: JSON.stringify(
            makePayload({
              fullName: `ZZ-TEST IP RL ${i}`,
              email: trackEmail(`zz-test-ip-${i}@test.invalid`),
              phoneNumber: `987650200${i}`,
            })
          ),
        });
        assert.equal(r.status, 201);
      }
      const sixthIp = await fetch(`${BASE}/api/enquiry`, {
        method: 'POST',
        headers: sameOriginHeaders(ipSpam),
        body: JSON.stringify(
          makePayload({
            fullName: 'ZZ-TEST IP RL 6',
            email: trackEmail('zz-test-ip-6@test.invalid'),
            phoneNumber: '9876502006',
          })
        ),
      });
      assert.equal(sixthIp.status, 429);
      assert.ok(sixthIp.headers.get('retry-after'));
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
    });
  } finally {
    if (serverProc.pid) {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(serverProc.pid), '/T', '/F'], {
          stdio: 'ignore',
        });
      } else {
        serverProc.kill('SIGTERM');
      }
    }

    // Remove rate-limit keys created specifically by the synthetic test IPs & @test.invalid emails
    const testRateKeys = [
      ...usedTestIps.map((ip) => `token-ip:${hashIp(ip)}`),
      ...usedTestIps.map((ip) => `search-ip:${hashIp(ip)}`),
      ...usedTestIps.map((ip) => `submit-ip:${hashIp(ip)}`),
      ...usedTestEmails.map((em) => `submit-email:${hashEmail(em)}`),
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

async function main() {
  const { hashIp, hashEmail } = await runUnitTests();
  await runHttpTests(hashIp, hashEmail);

  console.log('\n=== 3. CLEANUP & POST-CLEANUP COUNTS ===');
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
  console.log(
    'Post-cleanup row counts:',
    JSON.stringify({ enquiries: enqAfter[0].c, enquiry_rate_limits: rlAfter[0].c })
  );
  assert.equal(enqAfter[0].c, 0, 'Expected enquiries count = 0 after test cleanup');
  assert.equal(rlAfter[0].c, 0, 'Expected enquiry_rate_limits count = 0 after test cleanup');

  console.log(`\n✓ All ${passed} Phase 3 backend tests passed cleanly.`);
}

main().catch((err) => {
  console.error('\n✗ Test suite failed:', err);
  process.exit(1);
});
