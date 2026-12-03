import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { PrivacyVault } from '../privacy.mjs';
import { transformMcpInbound, transformMcpOutbound, wireMcpProxy } from '../privacy-mcp-wrapper.mjs';

test('MCP wrapper unmasks inbound SQL arguments and masks outbound SAP JSON/text rows via shared vault', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-mcp-wrap-'));
  try {
    const vaultPath = path.join(dir, 'chat-sap.json');
    const hostVault = new PrivacyVault(vaultPath, 'chat-sap');
    const userMasked = hostVault.mask('SAP Ürün Kodu: XX11.9988776655 için son siparişleri çek.');
    const fakeCode = userMasked.mappings.find((m) => m.original === 'XX11.9988776655')?.fake;
    assert.ok(fakeCode);

    // MCP wrapper runs in a separate process reading the same vault file
    const mcpVault = new PrivacyVault(vaultPath, 'chat-sap');
    const callReq = {
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: {
        name: 'execute_sql',
        arguments: {
          sql: `SELECT ItemCode, ItemName, CardName FROM OITM WHERE ItemCode = '${fakeCode}'`,
        },
      },
    };
    const inbound = transformMcpInbound(callReq, mcpVault);
    assert.ok(inbound.params.arguments.sql.includes("'XX11.9988776655'"));
    assert.ok(!inbound.params.arguments.sql.includes(fakeCode));

    // Real SAP response returns sensitive rows -> wrapper masks before sending to DSH/AI
    const sapResp = {
      jsonrpc: '2.0',
      id: 7,
      result: {
        content: [
          {
            type: 'text',
            text: '{"ItemCode":"XX11.9988776655","ItemName":"ATLAS V3 KASA 500","CardName":"Örnek Makine A.Ş.","E_Mail":"muhasebe@ornekfirma.com.tr"}',
          },
        ],
      },
    };
    const outbound = transformMcpOutbound(sapResp, mcpVault, { failClosed: true, forceBusiness: true });
    const outText = outbound.result.content[0].text;
    assert.ok(outText.includes(fakeCode));
    assert.ok(!outText.includes('XX11.9988776655'));
    assert.ok(!outText.includes('ATLAS V3 KASA 500'));
    assert.ok(!outText.includes('Örnek Makine'));
    assert.ok(!outText.includes('muhasebe@ornekfirma.com.tr'));

    // Host reloads vault and immediately restores all values discovered in the MCP response
    hostVault.load();
    const restored = hostVault.unmask(outText);
    assert.ok(restored.includes('XX11.9988776655'));
    assert.ok(restored.includes('ATLAS V3 KASA 500'));
    assert.ok(restored.includes('Örnek Makine A.Ş.'));
    assert.ok(restored.includes('muhasebe@ornekfirma.com.tr'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MCP wrapper blocks unmasked images in fail-closed mode and proxies bidirectional streams', async () => {
  const vault = new PrivacyVault();
  vault.mask('SAP Ürün Kodu: MM22.99990000 kontrol.');
  const fake = vault.snapshot().entries[0].fake;

  const imgResp = {
    jsonrpc: '2.0',
    id: 9,
    result: {
      content: [{ type: 'image', data: 'RAW_BASE64', mimeType: 'image/png' }],
    },
  };
  const blocked = transformMcpOutbound(imgResp, vault, { failClosed: true });
  assert.ok(blocked.error);
  assert.equal(blocked.error.code, -32099);

  // Full PassThrough stream test
  const clientIn = new PassThrough();
  const clientOut = new PassThrough();
  const serverIn = new PassThrough();
  const serverOut = new PassThrough();
  wireMcpProxy({ clientIn, clientOut, serverIn, serverOut, vault, failClosed: true });

  const serverGot = [];
  serverIn.setEncoding('utf8');
  serverIn.on('data', (d) => serverGot.push(d));

  const clientGot = [];
  clientOut.setEncoding('utf8');
  clientOut.on('data', (d) => clientGot.push(d));

  clientIn.write(JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'query', arguments: { code: fake } },
  }) + '\n');

  serverOut.write(JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    result: { content: [{ type: 'text', text: '{"ItemCode":"MM22.99990000","CardName":"Test Şirket A.Ş."}' }] },
  }) + '\n');

  await new Promise((r) => setTimeout(r, 40));
  const sMsg = JSON.parse(serverGot.join('').trim());
  assert.equal(sMsg.params.arguments.code, 'MM22.99990000');
  const cMsg = JSON.parse(clientGot.join('').trim());
  assert.ok(cMsg.result.content[0].text.includes(fake));
  assert.ok(!cMsg.result.content[0].text.includes('Test Şirket'));
});

test('MCP wrapper masks resources/read, prompts/get, resource_link, error text, and blocks binary blobs + malformed JSON in fail-closed', async () => {
  const vault = new PrivacyVault();

  // 1. resources/read -> result.contents text masked, binary blob blocked
  const resRead = transformMcpOutbound({
    jsonrpc: '2.0',
    id: 11,
    result: {
      contents: [{ uri: 'erp://items/1', text: '{"ItemCode":"XX11.44556677","E_Mail":"satis@ornekfirma.com.tr"}' }],
    },
  }, vault, { failClosed: true });
  assert.ok(!resRead.result.contents[0].text.includes('XX11.44556677'));
  assert.ok(!resRead.result.contents[0].text.includes('satis@ornekfirma.com.tr'));

  const resBlob = transformMcpOutbound({
    jsonrpc: '2.0',
    id: 12,
    result: {
      contents: [{ uri: 'erp://pdf/1', blob: 'JVBERi0xLjQ=' }],
    },
  }, vault, { failClosed: true });
  assert.equal(resBlob.error?.code, -32099);

  // 2. prompts/get -> result.messages masked; audio blocked
  const promptRes = transformMcpOutbound({
    jsonrpc: '2.0',
    id: 13,
    result: {
      messages: [
        { role: 'user', content: { type: 'text', text: 'TCKN 10000000146 için kontrol et.' } },
      ],
    },
  }, vault, { failClosed: true });
  assert.ok(!promptRes.result.messages[0].content.text.includes('10000000146'));

  const audioRes = transformMcpOutbound({
    jsonrpc: '2.0',
    id: 14,
    result: { content: [{ type: 'audio', data: 'RAW_AUDIO', mimeType: 'audio/wav' }] },
  }, vault, { failClosed: true });
  assert.equal(audioRes.error?.code, -32099);

  // 3. resource_link and msg.error masked
  const linkRes = transformMcpOutbound({
    jsonrpc: '2.0',
    id: 15,
    result: {
      content: [{ type: 'resource_link', name: 'ahmet@ornekfirma.com.tr', description: 'TCKN 10000000146' }],
    },
  }, vault, { failClosed: true });
  assert.ok(!linkRes.result.content[0].name.includes('ahmet@ornekfirma.com.tr'));
  assert.ok(!linkRes.result.content[0].description.includes('10000000146'));

  const errRes = transformMcpOutbound({
    jsonrpc: '2.0',
    id: 16,
    error: { code: -32000, message: 'Failed for TCKN 10000000146' },
  }, vault, { failClosed: true });
  assert.ok(!errRes.error.message.includes('10000000146'));

  // 4. Malformed JSON on clientIn is rejected with -32700 in fail-closed mode (never forwarded raw!)
  const clientIn = new PassThrough();
  const clientOut = new PassThrough();
  const serverIn = new PassThrough();
  const serverOut = new PassThrough();
  wireMcpProxy({ clientIn, clientOut, serverIn, serverOut, vault, failClosed: true });

  const serverGot = [];
  serverIn.setEncoding('utf8');
  serverIn.on('data', (d) => serverGot.push(d));
  const clientGot = [];
  clientOut.setEncoding('utf8');
  clientOut.on('data', (d) => clientGot.push(d));

  clientIn.write('{not valid json\n');
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(serverGot.join(''), '', 'malformed JSON must NOT be forwarded raw to server');
  const parseErr = JSON.parse(clientGot.join('').trim());
  assert.equal(parseErr.error?.code, -32700);
});
