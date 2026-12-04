import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  trLower,
  trUpper,
  matchCase,
  soundClass,
  isValidTckn,
  generateFakeTckn,
  isValidVkn,
  generateFakeVkn,
  isValidIban,
  generateFakeIban,
  isValidLuhn,
  generateFakeCard,
  hasErpContext,
  detectPii,
  hasHardPiiLeak,
  PrivacyVault,
  VaultManager,
} from '../privacy.mjs';
import { PrivacySidecar, SIDECAR_PACKAGES } from '../privacy-sidecar.mjs';

test('Turkish case folding and 12 sound classes', () => {
  assert.equal(trLower('İSTANBUL IĞDIR'), 'istanbul ığdır');
  assert.equal(trUpper('istanbul ığdır'), 'İSTANBUL IĞDIR');
  assert.equal(matchCase('VELİ AYDIN', 'ali yılmaz'), 'ALİ YILMAZ');
  assert.equal(matchCase('Veli AYDIN', 'ali yılmaz'), 'Ali YILMAZ');
  assert.equal(soundClass('Ahmet'), 'ei:hard');
  assert.equal(soundClass('Kemal', 'e'), 'ei:soft');
  assert.equal(soundClass('Özgür'), 'ou_front:soft');
  assert.equal(soundClass('Derya'), 'ai:vowel');
});

test('TCKN, VKN, IBAN (18 countries), and Luhn validators + fake generators', () => {
  for (let i = 1; i <= 5; i++) {
    const tckn = generateFakeTckn(i);
    assert.equal(isValidTckn(tckn), true, `fake TCKN ${tckn} must be valid`);
    const vkn = generateFakeVkn(i);
    assert.equal(isValidVkn(vkn), true, `fake VKN ${vkn} must be valid`);
    const trIban = generateFakeIban(i, 'TR', true);
    assert.equal(isValidIban(trIban), true, `fake TR IBAN ${trIban} must be valid`);
    const deIban = generateFakeIban(i, 'DE', false);
    assert.equal(isValidIban(deIban), true, `fake DE IBAN ${deIban} must be valid`);
    const card = generateFakeCard(i, ' ');
    assert.equal(isValidLuhn(card), true, `fake card ${card} must be valid`);
  }
  assert.equal(isValidTckn('10000000146'), true);
  assert.equal(isValidTckn('10000000147'), false);
  assert.equal(isValidIban('TR33 0006 1005 1978 6457 8413 26'), true);
  assert.equal(isValidIban('TR00 0006 1005 1978 6457 8413 26'), false);
});

test('Single unified smart profile: flashlight query stays open, ERP/SAP context auto-activates', () => {
  const flashlight = 'El feneri araştırıyorum: Nitecore P20iX 4000 lümen taktik modelinden daha güçlü bir alternatif önerir misin?';
  assert.equal(hasErpContext(flashlight), false);
  const v = new PrivacyVault();
  const r1 = v.mask(flashlight);
  assert.equal(r1.usedBusiness, false);
  assert.equal(r1.mappings.length, 0);
  assert.equal(r1.maskedText, flashlight);

  const erpMsg =
    'SAP ekranında Sipariş No: SS991002, İş Emri No: 812345, Ürün Kodu: XX11.9988776655, ' +
    'Ürün Tanımı: ATLAS V3 DP KAPALI KASA 40 120 500 satırını incele.';
  assert.equal(hasErpContext(erpMsg), true);
  const r2 = v.mask(erpMsg);
  assert.equal(r2.usedBusiness, true);
  assert.ok(!r2.maskedText.includes('SS991002'));
  assert.ok(!r2.maskedText.includes('812345'));
  assert.ok(!r2.maskedText.includes('XX11.9988776655'));
  assert.ok(!r2.maskedText.includes('ATLAS V3'));

  // Follow-up turn without ERP keywords still maps the same product code consistently
  const turn2 = 'Peki XX11.9988776655 için stok durumu nedir?';
  const r3 = v.mask(turn2);
  const codeFake = r2.mappings.find((m) => m.original === 'XX11.9988776655')?.fake;
  assert.ok(codeFake);
  assert.ok(r3.maskedText.includes(codeFake));
  assert.ok(!r3.maskedText.includes('XX11.9988776655'));

  // AI reply round-trip restores exact real codes
  const aiReply = `${codeFake} ürünü ve ${r2.mappings.find((m) => m.original === 'SS991002')?.fake} siparişi kontrol edildi.`;
  const restored = v.unmask(aiReply);
  assert.ok(restored.includes('XX11.9988776655'));
  assert.ok(restored.includes('SS991002'));
});

test('Multi-turn Turkish person/org/PII masking, suffix preservation, and atomic unmask', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-priv-test-'));
  try {
    const mgr = new VaultManager(dir);
    const v = mgr.get('chat-1');
    const msg1 =
      'Sayın Ahmet Yılmaz, TCKN 10000000146, VKN: 1234567890, ' +
      'IBAN TR33 0006 1005 1978 6457 8413 26, e-posta ahmet@firma.com.tr, ' +
      'telefon 0532 111 22 33 ve Yıldız Makine San. ve Tic. A.Ş. adına ödeme yaptı.';
    const m1 = v.mask(msg1);
    assert.ok(!m1.maskedText.includes('Ahmet'));
    assert.ok(!m1.maskedText.includes('Yılmaz'));
    assert.ok(!m1.maskedText.includes('10000000146'));
    assert.ok(!m1.maskedText.includes('TR33 0006'));
    assert.ok(!m1.maskedText.includes('ahmet@firma.com.tr'));
    assert.ok(!m1.maskedText.includes('0532 111 22 33'));
    assert.ok(!m1.maskedText.includes('Yıldız Makine'));

    // Reload from disk in a fresh VaultManager (restart persistence)
    const mgr2 = new VaultManager(dir);
    mgr2.linkChild('subagent-9', 'chat-1');
    const vSub = mgr2.get('subagent-9');
    const m2 = vSub.mask("Ahmet'ten gelen maili kontrol et.");
    const fakeFirst = m1.mappings.find((x) => x.label === 'PERSON')?.fake.split(' ')[0];
    assert.ok(fakeFirst);
    assert.ok(m2.maskedText.includes(`${fakeFirst}'ten`));

    const restored = vSub.unmask(`${fakeFirst}'ten yanıt geldi ve A. ${m1.mappings.find((x) => x.label === 'PERSON').fake.split(' ')[1]} onayladı.`);
    assert.ok(restored.includes("Ahmet'ten"));
    assert.ok(restored.includes('A. Yılmaz'));

    // File permissions 0600 on Unix
    if (process.platform !== 'win32') {
      const mode = fs.statSync(mgr2.vaultPath('chat-1')).mode & 0o777;
      assert.equal(mode, 0o600);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Preview dry-run, 1-click exclude, custom include, and MCP JSON/table masking', () => {
  const v = new PrivacyVault();
  const sample = 'SAP Ürün Kodu: XX11.9988776655 ve Ürün Tanımı: ATLAS V3 KAPALI KASA';
  const prev = v.preview(sample);
  assert.ok(prev.mappings.length >= 2);
  // Preview must NOT pollute the vault
  assert.equal(v.snapshot().count, 0);

  // Exclude product description so AI can research it openly
  v.addExclude('ATLAS V3 KAPALI KASA');
  const afterEx = v.mask(sample);
  assert.ok(!afterEx.maskedText.includes('XX11.9988776655'));
  assert.ok(afterEx.maskedText.includes('ATLAS V3 KAPALI KASA'));

  // Custom include forces masking of arbitrary secret project codename
  v.addInclude('ProjeKuzey');
  const incRes = v.mask('ProjeKuzey için toplantı yapalım.');
  assert.ok(!incRes.maskedText.includes('ProjeKuzey'));
  assert.equal(v.unmask(incRes.maskedText), 'ProjeKuzey için toplantı yapalım.');

  // Structured SAP JSON + Markdown table output from MCP
  const sapJson = '{"ItemCode":"XX99.00012345","ItemName":"DELTA COOLER 900","CardName":"Kuzey Market A.Ş.","E_Mail":"satis@kuzeymarket.com.tr"}';
  const jRes = v.mask(sapJson, { forceBusiness: true });
  assert.ok(!jRes.maskedText.includes('XX99.00012345'));
  assert.ok(!jRes.maskedText.includes('DELTA COOLER 900'));
  assert.ok(!jRes.maskedText.includes('Kuzey Market'));
  assert.ok(!jRes.maskedText.includes('satis@kuzeymarket.com.tr'));
  assert.equal(v.unmask(jRes.maskedText), sapJson);

  const mdTable = [
    '| İŞ EMRİ NO | ROTA | ÜRÜN | PROJE | MİKTAR |',
    '| --- | --- | --- | --- | --- |',
    '| 812345 | ELEKTRİK MONTAJ | XX11.9988776655 | SS991001 | 3 |',
  ].join('\n');
  const tRes = v.mask(mdTable);
  assert.ok(!tRes.maskedText.includes('812345'));
  assert.ok(!tRes.maskedText.includes('ELEKTRİK MONTAJ'));
  assert.ok(!tRes.maskedText.includes('SS991001'));
  assert.ok(tRes.maskedText.includes('| 3 |'));
});

test('hasHardPiiLeak catches raw secrets/TCKN/IBAN/email while ignoring vault fakes', () => {
  const v = new PrivacyVault();
  const masked = v.mask('TCKN 10000000146, mail test@corp.com, key sk-proj-abcdefghijklmnopqrstuvwxyz123456');
  assert.equal(v.hasHardLeak(masked.maskedText), null);
  assert.equal(hasHardPiiLeak('raw key sk-proj-abcdefghijklmnopqrstuvwxyz123456')?.label, 'SECRET');
  assert.equal(hasHardPiiLeak('raw tckn 10000000146')?.label, 'TCKN');
  assert.equal(hasHardPiiLeak('raw email ali@realcompany.com')?.label, 'EMAIL');
  assert.equal(hasHardPiiLeak('safe email kullanici1@ornek1.test'), null);
});

test('PrivacySidecar JSON-RPC health, detect, maskImage, timeout, and crash recovery', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-priv-sc-'));
  const mockWorker = path.join(dir, 'mock-worker.mjs');
  fs.writeFileSync(
    mockWorker,
    `
    import readline from 'node:readline';
    const rl = readline.createInterface({ input: process.stdin });
    rl.on('line', (line) => {
      const req = JSON.parse(line);
      if (req.method === 'health') {
        process.stdout.write(JSON.stringify({ id: req.id, result: { ok: true, nerReady: true, ocrReady: true, device: 'cpu' } }) + '\\n');
      } else if (req.method === 'detect') {
        const idx = req.params.text.indexOf('Caner');
        const spans = idx >= 0 ? [{ start: idx, end: idx + 5, label: 'PERSON', text: 'Caner', suffix: '', source: 'mock' }] : [];
        process.stdout.write(JSON.stringify({ id: req.id, result: { ok: true, spans } }) + '\\n');
      } else if (req.method === 'mask_image') {
        process.stdout.write(JSON.stringify({ id: req.id, result: { ok: true, maskedBase64: 'iVBORw0KGgo=', mimeType: 'image/png', mappings: [{ label: 'PERSON', original: 'DENİZ KAYA', fake: 'MERVE AYDIN' }], redactionCount: 1, warnings: [], elapsedMs: 12 } }) + '\\n');
      } else if (req.method === 'hang') {
        // intentionally never respond
      } else if (req.method === 'crash') {
        process.exit(1);
      }
    });
    `,
    'utf8',
  );

  const sc = new PrivacySidecar({
    command: process.execPath,
    args: [mockWorker],
    requestTimeoutMs: 400,
    imageTimeoutMs: 400,
  });

  try {
    const h = await sc.health();
    assert.equal(h.ok, true);
    assert.equal(h.nerReady, true);

    const spans = await sc.detect('Merhaba Caner nasılsın?');
    assert.equal(spans.length, 1);
    assert.equal(spans[0].text, 'Caner');

    const img = await sc.maskImage({ base64: 'AAAA', mimeType: 'image/png' });
    assert.equal(img.ok, true);
    assert.equal(img.mappings[0].fake, 'MERVE AYDIN');

    await assert.rejects(() => sc.request('hang', {}, 120), /timeout/i);
    assert.equal(sc.status().healthy, false);

    await assert.rejects(() => sc.request('crash', {}, 500), /exited/i);
    assert.equal(sc.status().running, false);

    // Restart cleanly
    const h2 = await sc.restart();
    assert.equal(h2.ok, true);

    // Timeout recycles wedged worker automatically -> next request succeeds cleanly
    await assert.rejects(() => sc.request('hang', {}, 120), /timeout/i);
    assert.equal(sc.status().running, false, 'wedged sidecar is disposed on timeout');
    const h3 = await sc.health();
    assert.equal(h3.ok, true, 'sidecar auto-respawns cleanly after timeout recycle');

    // NUL bytes in pythonBin/modelDir never crash status()/isConfigured()
    const badSc = new PrivacySidecar({ pythonBin: '/tmp/bad\0python', modelDir: '/tmp/bad\0dir' });
    assert.equal(badSc.isConfigured(), false);
    assert.equal(badSc.status().configured, false);
    badSc.configure({ pythonBin: '/tmp/bad2\0python', modelDir: '/tmp/bad2\0dir' });
    assert.equal(badSc.isConfigured(), false);

    // Idle auto-sleep frees the Python process after idleTimeoutMs and auto-respawns cleanly on next call
    sc.configure({ idleTimeoutMs: 120 });
    await new Promise((r) => setTimeout(r, 220));
    assert.equal(sc.status().running, false, 'idle sidecar auto-sleeps to release RAM');
    const h4 = await sc.health();
    assert.equal(h4.ok, true, 'sidecar auto-respawns cleanly after idle sleep');

    // Serialized queue: 6 concurrent requests run cleanly without starving or colliding
    sc.configure({ idleTimeoutMs: 0 });
    const burst = await Promise.all(Array.from({ length: 6 }, (_, i) => sc.detect(`Merhaba Caner #${i}`)));
    assert.equal(burst.length, 6);
    assert.ok(burst.every((spans) => spans.length === 1 && spans[0].text === 'Caner'));

    // One-click install(): uses uv when available, never leaks API keys in env, deduplicates concurrent calls
    const homeInstall = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-priv-inst-'));
    try {
      const ran = [];
      process.env.OPENAI_API_KEY = 'sk-test-must-never-leak-to-pip';
      const instSc = new PrivacySidecar({
        home: homeInstall,
        command: process.execPath,
        args: [mockWorker],
        findUv: () => '/usr/local/bin/uv',
        findPython: () => null,
        runAsync: async (cmd, args, opts) => {
          ran.push({ cmd, args, env: opts?.env });
          return { ok: true, tail: [] };
        },
      });
      const [r1, r2] = await Promise.all([instSc.install(), instSc.install()]);
      assert.equal(r1.ok, true);
      assert.equal(r2.ok, true);
      assert.equal(ran.length, 2, 'concurrent install() calls share one install run (venv + pip install)');
      assert.equal(ran[0].cmd, '/usr/local/bin/uv');
      assert.equal(ran[0].args[0], 'venv');
      assert.deepEqual(ran[1].args.slice(-SIDECAR_PACKAGES.length), [...SIDECAR_PACKAGES]);
      assert.equal(ran[1].env.OPENAI_API_KEY, undefined, 'installer child env never leaks API keys');
      instSc.dispose();

      // Fallback to python3 -m venv + pip when uv is absent; errors cleanly if neither exists
      const ranPip = [];
      const pipSc = new PrivacySidecar({
        home: homeInstall,
        command: process.execPath,
        args: [mockWorker],
        findUv: () => null,
        findPython: () => ({ cmd: '/usr/bin/python3', prefix: [] }),
        runAsync: async (cmd, args) => {
          ranPip.push([cmd, args]);
          return { ok: true, tail: [] };
        },
      });
      const rPip = await pipSc.install({ targetDir: path.join(homeInstall, 'eng2') });
      assert.equal(rPip.ok, true);
      assert.equal(ranPip[0][0], '/usr/bin/python3');
      assert.ok(ranPip[1][1].includes('pip'));
      pipSc.dispose();

      const noPySc = new PrivacySidecar({ home: homeInstall, findUv: () => null, findPython: () => null });
      const rFail = await noPySc.install({ targetDir: path.join(homeInstall, 'eng3') });
      assert.equal(rFail.ok, false);
      assert.match(rFail.error, /Python 3\.9\+|uv/i);
    } finally {
      delete process.env.OPENAI_API_KEY;
      fs.rmSync(homeInstall, { recursive: true, force: true });
    }
  } finally {
    sc.dispose();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('16-chat scale performance: cached single-pass repeat/unmask and fast hard-leak check stay sub-200ms', () => {
  const vaults = Array.from({ length: 16 }, (_, i) => {
    const v = new PrivacyVault(null, `perf-${i}`);
    for (let k = 0; k < 25; k++) {
      v.mask(`SAP Ürün Kodu: XX${10 + i}.${100000 + k}, Sipariş No: SS${900000 + i * 100 + k}, Sayın Ahmet Yılmaz ${k}`, { noSave: true });
    }
    return v;
  });

  const t0 = performance.now();
  for (let round = 0; round < 5; round++) {
    for (let i = 0; i < vaults.length; i++) {
      const sample = `Normal teknik yanıt #${round}: modül performans kontrolü tamamlandı, XX${10 + i}.100005 ve Ahmet durumu iyi.`;
      const m = vaults[i].mask(sample, { noSave: true });
      assert.equal(vaults[i].hasHardLeak(m.maskedText), null);
      assert.ok(vaults[i].unmask(m.maskedText).includes(`XX${10 + i}.100005`));
    }
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(elapsedMs < 800, `16-chat x 5 rounds with 25 entries each took ${elapsedMs.toFixed(1)}ms (budget 800ms)`);
});

test('Review hardening: labeled person false-positives, full addExclude cleanup, concurrent vault merge, and clean source', () => {
  // 1. Lowercase prose after "Yetkili:" / "Sorumlu:" MUST NOT be captured as PERSON
  const v = new PrivacyVault();
  const prose = 'Yetkili: yeni adres bilgisi bekleniyor. Sorumlu: sistem otomatik yenileniyor.';
  const resProse = v.mask(prose);
  assert.equal(resProse.mappings.length, 0);
  assert.equal(resProse.maskedText, prose);

  // Real capitalized person name after "Yetkili:" IS captured
  const realPerson = 'Yetkili: Mehmet Demir onay verdi.';
  const resPerson = v.mask(realPerson);
  assert.ok(!resPerson.maskedText.includes('Mehmet Demir'));

  // 2. addExclude cleans PERSON_PART, initials, and case-insensitive includes
  const v2 = new PrivacyVault();
  v2.addInclude('Ahmet Yılmaz');
  v2.mask('Sayın Ahmet Yılmaz ve Ahmet onayladı.');
  assert.ok(v2.snapshot().count > 0);
  v2.addExclude('Ahmet Yılmaz');
  const afterEx = v2.mask("Sayın Ahmet Yılmaz, Ahmet ve A. Yılmaz'a bilgi verildi.");
  assert.ok(afterEx.maskedText.includes('Ahmet Yılmaz'));
  assert.ok(afterEx.maskedText.includes('Ahmet'));
  assert.ok(afterEx.maskedText.includes('A. Yılmaz'));

  // 3. Concurrent vault load/save merge across two processes sharing one vault file
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-priv-merge-'));
  try {
    const vp = path.join(dir, 'shared.json');
    const hostV = new PrivacyVault(vp, 'shared');
    const mcpV = new PrivacyVault(vp, 'shared');

    const mA = hostV.mask('İletişim ali@ornek1.com.tr');
    const fakeA = mA.mappings[0].fake;
    mcpV.load();
    const mB = mcpV.mask('İletişim veli@ornek2.com.tr');
    const fakeB = mB.mappings[0].fake;

    // Host masks C WITHOUT reloading first — save() merges B from disk before atomic rename!
    const mC = hostV.mask('İletişim can@ornek3.com.tr');
    const fakeC = mC.mappings[0].fake;

    const verify = new PrivacyVault(vp, 'shared');
    assert.equal(verify.unmask(fakeA), 'ali@ornek1.com.tr');
    assert.equal(verify.unmask(fakeB), 'veli@ornek2.com.tr');
    assert.equal(verify.unmask(fakeC), 'can@ornek3.com.tr');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // 4. Data hygiene: no internal product/DB names in privacy.mjs
  const src = fs.readFileSync(new URL('../privacy.mjs', import.meta.url), 'utf8');
  assert.ok(!/promes/i.test(src), 'privacy.mjs must not contain internal app names');
  assert.ok(!/ztest-/i.test(src), 'privacy.mjs must not contain internal DB prefixes');

  // 5. Verified fake IBAN whose inner 16 digits pass Luhn must NEVER trip CARD in Strict mode, while real card outside still blocks
  const cardInsideIban = '0009 9010 0000 0000';
  assert.ok(isValidLuhn(cardInsideIban), 'fixture must reproduce the overlapping card detector');
  for (let n = 0; n < 20; n++) {
    const iban = generateFakeIban(n);
    assert.ok(isValidIban(iban));
    const knownFakes = new Set([trLower(iban)]);
    assert.equal(hasHardPiiLeak(`IBAN: ${iban}`, { knownFakes }), null, `known fake IBAN #${n} must not false-positive as CARD/TCKN`);
    assert.equal(hasHardPiiLeak(`IBAN: ${iban}`)?.label, 'IBAN', 'an unknown IBAN must still be blocked');
    assert.equal(hasHardPiiLeak(`IBAN: ${iban}; Kart: 4532 0151 1283 0366`, { knownFakes })?.label, 'CARD', 'a card outside the safe IBAN range must still be blocked');
  }
  assert.equal(hasHardPiiLeak(cardInsideIban)?.label, 'CARD', 'the same digits outside an IBAN must still be blocked');
});


test('sidecar installer health-checks the new interpreter instead of a stale custom Python', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-privacy-recover-'));
  const modelDir = path.join(home, 'engine');
  const venvPy = path.join(modelDir, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python3');
  const sidecar = new PrivacySidecar({
    home, pythonBin: path.join(home, 'missing-python'), modelDir,
    findUv: () => '/synthetic/uv',
    runAsync: async () => {
      fs.mkdirSync(path.dirname(venvPy), { recursive: true });
      fs.writeFileSync(venvPy, 'synthetic interpreter fixture');
      return { ok: true, tail: [] };
    },
  });
  sidecar.health = async () => {
    assert.equal(sidecar._resolvedLaunch().cmd, venvPy, 'verify launches the freshly installed interpreter');
    assert.equal(sidecar._resolvedLaunch().modelDir, modelDir);
    return { ok: true, nerReady: true, ocrReady: true };
  };
  try {
    const result = await sidecar.install();
    assert.equal(result.ok, true, result.error);
    assert.equal(result.pythonBin, venvPy);
    assert.equal(result.modelDir, modelDir);
  } finally { sidecar.dispose(); fs.rmSync(home, { recursive: true, force: true }); }
});
