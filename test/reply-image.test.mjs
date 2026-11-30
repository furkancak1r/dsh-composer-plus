// Reply images for Tether (Furkan, 2026-11-27: "Açılsın, yalnız resim dosyaları için güvenlik review'ıyla"): the Host's
// GET /api/composer-plus.reply-image?sessionId=&seq=&i= gives image i of a Damon reply, found in the reply's own text.
// Each refusal has a case: a path that no reply names, `..`, a symlink into a Gizli folder, a hidden name, text with an
// image name, SVG, a file over the limit, a missing file; also a symlink out of the folder, a FIFO, a hard link, secret
// names, another chat, a withdrawn and an inherited reply. (No auth and a wrong device: test/tether-gateway.test.mjs.)
// The fixtures are made at run time in a new temporary folder (outside the repository, so a killed run leaves nothing that
// git can commit) and removed at the end; no real Gizli folder is read.
import './temp-home.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { closeSync, constants, openSync } from 'node:fs';
import { link, mkdir, mkdtemp, readFile, realpath, rm, symlink, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { REPLY_IMAGE_MAX, REPLY_IMAGE_PATH, imageType, installReplyImage, openNoLinks, readReplyImage, replyImagePath, replyImages, slots } from '../index.js';

// One table with Tether (testReplyImagesMatchTheMac): the phone asks for image i of this list.
const table = JSON.parse(await readFile(new URL('./fixtures/reply-images.json', import.meta.url), 'utf8'));
for (const c of table.cases) assert.deepEqual(replyImages(c.text), c.images, `replyImages: ${c.name}`);

/** A w×h PNG (one color). */
const png = (w = 2, h = 2) => {
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const rows = Buffer.concat(Array.from({ length: h }, () => Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 120)])));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
};
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 7)]);
const gif = Buffer.concat([Buffer.from('GIF89a', 'latin1'), Buffer.alloc(16, 1)]);
const webp = Buffer.concat([Buffer.from('RIFF', 'latin1'), Buffer.alloc(4), Buffer.from('WEBPVP8 ', 'latin1'), Buffer.alloc(16, 2)]);
const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

// slots: at most n tasks run at a time (the route reads at most two files at once: security review 3); all of them end.
{
  const two = slots(2); let now = 0; let most = 0;
  const done = await Promise.all(Array.from({ length: 7 }, (_, i) => two(async () => { now++; most = Math.max(most, now); await new Promise((r) => setTimeout(r, 5)); now--; if (i === 3) throw new Error('x'); return i; }).catch(() => 'failed')));
  assert.deepEqual([most, done], [2, [0, 1, 2, 'failed', 4, 5, 6]], 'two at a time, a failed task frees its place');
}

// imageType: by the first bytes only.
assert.deepEqual([png(), jpeg, gif, webp, svg, Buffer.from('hello'), Buffer.alloc(0)].map(imageType), ['image/png', 'image/jpeg', 'image/gif', 'image/webp', undefined, undefined, undefined]);

// replyImagePath: the Mac card's rule (client.js replyImageUrl) without dsh's route.
assert.equal(replyImagePath('</a b/c.png>'.slice(1, -1), '/x'), '/a b/c.png');
assert.equal(replyImagePath('/a/b%20c.PNG?x=1#y', '/x'), '/a/b c.PNG', 'decoded once, no ?query, no #fragment');
assert.equal(replyImagePath('resim/a.png', '/Users/demo/Assistant/'), '/Users/demo/Assistant/resim/a.png', 'relative: in the chat folder');
assert.equal(replyImagePath('./resim/a.webp', '/c'), '/c/resim/a.webp');
for (const [dest, cwd, why] of [['/a/x.svg', '/c', 'svg'], ['/a/rapor.pdf', '/c', 'pdf'], ['/a/b', '/c', 'no extension'], ['https://example.com/a.png', '/c', 'a web image'],
  ['file:///a/b.png', '/c', 'a file: URL'], ['data:image/png;base64,AA.png', '/c', 'a data: URL'], ['//server/share/a.png', '/c', 'a network path'],
  ['C:\\a\\b.png', '/c', 'a Windows path'], ['/a/b\nc.png', '/c', 'a control character'], ['/a/%E0%A4.png', '/c', 'a broken escape'], ['a.png', undefined, 'relative without a folder'], ['a.png', 'rel', 'a relative folder']]) {
  assert.equal(replyImagePath(dest, cwd), undefined, `no path: ${why}`);
}

const root = await realpath(await mkdtemp(join(tmpdir(), 'cp-reply-image-')));
const chat = join(root, 'Assistant');
try {
  await mkdir(join(chat, 'resim'), { recursive: true });
  await mkdir(join(chat, '.gizlenmis'), { recursive: true }); await mkdir(join(chat, 'Gizli'), { recursive: true });
  await mkdir(join(root, 'Gizli'), { recursive: true }); await mkdir(join(root, 'disari'), { recursive: true });
  await writeFile(join(chat, 'resim', 'ok.png'), png()); await writeFile(join(chat, 'resim', 'ok.JPG'), jpeg);
  await writeFile(join(chat, 'resim', 'ok.gif'), gif); await writeFile(join(chat, 'resim', 'ok.webp'), webp);
  await writeFile(join(root, 'Gizli', 'sir.png'), png()); await writeFile(join(chat, 'Gizli', 'sir.png'), png());
  await writeFile(join(root, 'disari', 'dis.png'), png()); await writeFile(join(chat, '.gizlenmis', 'a.png'), png());
  await writeFile(join(chat, 'resim', 'metin.png'), 'just text, not an image');
  await writeFile(join(chat, 'resim', 'cizim.svg'), svg); await writeFile(join(chat, 'resim', 'cizim.png'), svg);
  await writeFile(join(chat, 'resim', 'yanlis.jpg'), png()); // PNG bytes with a JPEG name
  await symlink(join(root, 'Gizli', 'sir.png'), join(chat, 'resim', 'gizliye.png')); // a symlink into a Gizli folder
  await symlink('../../disari/dis.png', join(chat, 'resim', 'disariya.png')); // a symlink out of the chat folder
  await symlink('../.gizlenmis/a.png', join(chat, 'resim', 'gizlenmise.png')); // a symlink to a hidden folder
  await symlink(join(root, 'Gizli'), join(chat, 'resim', 'klasor')); // a symlinked folder that is Gizli
  await symlink('../Gizli/sir.png', join(chat, 'resim', 'icgizli.png')); // a symlink into a Gizli folder inside the chat folder
  await link(join(root, 'Gizli', 'sir.png'), join(chat, 'resim', 'sabit.png')); // a hard link to a file of a Gizli folder
  // A FIFO: a read without O_NONBLOCK would wait for a writer; after 3 s the test opens it for writing, so a red run ends.
  execFileSync('mkfifo', [join(chat, 'resim', 'boru.png')]);
  setTimeout(() => { try { closeSync(openSync(join(chat, 'resim', 'boru.png'), constants.O_WRONLY | constants.O_NONBLOCK)); } catch { /* no reader */ } }, 3000).unref();
  for (const n of ['id_rsa.png', 'server.key.jpg', 'credentials.png', 'secrets.gif', 'AuthKey_ABC.p8.png', 'AuthKey_ABC.png', 'id_rsa.png.png', 'server.key.png.jpg', 'cert.pem.gif.png']) await writeFile(join(chat, 'resim', n), png());
  await writeFile(join(chat, 'resim', 'buyuk.png'), png(40, 40));
  await writeFile(join(chat, 'resim', 'cok-buyuk.png'), png()); await truncate(join(chat, 'resim', 'cok-buyuk.png'), REPLY_IMAGE_MAX + 1); // sparse

  // The path as the reply writes it: no join(), which would remove a '..' (review 2).
  const read = async (rel, max) => readReplyImage(rel.startsWith('/') ? rel : `${chat}/${rel}`, chat, max);
  // Allowed: the four types, by name and by bytes; the content type is the bytes' type.
  for (const [rel, type] of [['resim/ok.png', 'image/png'], ['resim/ok.JPG', 'image/jpeg'], ['resim/ok.gif', 'image/gif'], ['resim/ok.webp', 'image/webp']]) {
    const r = await read(rel);
    assert.equal(r.type, type, rel); assert.ok(r.bytes.equals(await readFile(join(chat, rel))), `${rel}: the file's bytes`);
  }
  const refused = async (rel, status, error, why, max) => { const r = await read(rel, max); assert.deepEqual([r.status, r.error, r.bytes], [status, error, undefined], why); };
  await refused('resim/../../disari/dis.png', 404, 'not found', 'path traversal (..)');
  await refused('resim/../resim/ok.png', 404, 'not found', 'a .. that stays inside is refused too (the .. rule and the hidden-name rule: .. starts with a dot)');
  await refused(join(root, 'disari', 'dis.png'), 404, 'not found', 'an absolute path outside the chat folder');
  await refused('resim/gizliye.png', 404, 'not found', 'a symlink into a Gizli folder');
  await refused('resim/klasor/sir.png', 404, 'not found', 'a symlinked folder that is Gizli');
  await refused('resim/icgizli.png', 404, 'not found', 'a symlink into a Gizli folder inside the chat folder');
  await refused('Gizli/sir.png', 404, 'not found', 'a Gizli folder inside the chat folder');
  await refused(join(root, 'Gizli', 'sir.png'), 404, 'not found', 'a written Gizli path');
  await refused('.gizlenmis/a.png', 404, 'not found', 'a hidden folder');
  await refused('resim/gizlenmise.png', 404, 'not found', 'a symlink to a hidden folder');
  await refused('resim/disariya.png', 404, 'not found', 'a symlink out of the chat folder');
  await refused('resim/sabit.png', 404, 'not found', 'a hard link (two links)');
  const fifoAt = Date.now();
  await refused('resim/boru.png', 404, 'not found', 'a FIFO (not a regular file)');
  assert.ok(Date.now() - fifoAt < 2000, 'the FIFO open does not wait for a writer (O_NONBLOCK)');
  await refused('resim/metin.png', 415, 'not an image', 'text with an image name');
  await refused('resim/cizim.png', 415, 'not an image', 'SVG content with a .png name');
  await refused('resim/yanlis.jpg', 415, 'not an image', 'PNG bytes with a .jpg name');
  await refused('resim/cok-buyuk.png', 413, 'too large', `over ${REPLY_IMAGE_MAX} bytes`);
  await refused('resim/buyuk.png', 413, 'too large', 'over a smaller limit', 50);
  await refused('resim/yok.png', 404, 'not found', 'a missing file');
  for (const n of ['id_rsa.png', 'server.key.jpg', 'credentials.png', 'secrets.gif', 'AuthKey_ABC.p8.png', 'AuthKey_ABC.png', 'id_rsa.png.png', 'server.key.png.jpg', 'cert.pem.gif.png']) await refused(`resim/${n}`, 404, 'not found', `a secret name: ${n}`);
  assert.equal(replyImagePath('resim/cizim.svg', chat), undefined, 'SVG by name: no path at all');
  // Security review 4: a name longer than any file name (APFS: 255) is refused at once; secretImage's extension regex took
  // 1.8 s of the Host's event loop on this 160 kB name.
  const longAt = Date.now();
  await refused(`resim/a${'.png'.repeat(40000)}_.png`, 404, 'not found', 'a name over 255 characters');
  assert.ok(Date.now() - longAt < 100, `a long name answers at once (${Date.now() - longAt} ms)`);
  // Security review 1: one 404 word for every refused file, so the answer does not tell whether a file in Gizli exists.
  await symlink('../../Gizli', join(chat, 'resim', 'k'));
  await refused('resim/k/sir.png', 404, 'not found', 'an existing file behind a link to a Gizli folder');
  await refused('resim/k/yok.png', 404, 'not found', 'a missing file behind the same link: the same word');
  // Security review 1: a folder swapped for a symlink after the checks; the open itself refuses a link in any name of
  // the path (macOS O_NOFOLLOW_ANY), so the real path that the checks saw is the only path that opens.
  if (process.platform === 'darwin') {
    await (await openNoLinks(join(chat, 'resim', 'ok.png'))).close();
    await assert.rejects(openNoLinks(join(chat, 'resim', 'klasor', 'sir.png')), (e) => e.code === 'ELOOP', 'a symlinked folder in the middle of the path');
    await assert.rejects(openNoLinks(join(chat, 'resim', 'gizliye.png')), (e) => e.code === 'ELOOP', 'a symlink as the last name');
  }
  // Review 11: the chat folder reached through a symlink (as ~/Assistant -> ~/Damon): the path through the link and the
  // real path both read, and the rules still hold below the link.
  const linked = join(root, 'AssistantLink'); await symlink(chat, linked);
  for (const p of [join(linked, 'resim', 'ok.png'), join(chat, 'resim', 'ok.png')]) assert.equal((await readReplyImage(p, linked)).type, 'image/png', `a symlinked chat folder: ${p}`);
  assert.equal((await readReplyImage(join(linked, '.gizlenmis', 'a.png'), linked)).status, 404, 'a hidden folder below a symlinked chat folder');
  assert.equal((await readReplyImage(join(root, 'disari', 'dis.png'), linked)).status, 404, 'outside a symlinked chat folder');

  // The route: the phone names a reply and an image index; the Host reads the reply's text from the chat log.
  const routes = new Map(); const chats = new Map(); let on = true; let gate;
  const ctx = { connection: { fetch: { register: (r) => routes.set(r.path, r) } }, sessionQuery: { observeSession: async (id) => {
    await gate;
    const s = chats.get(id); if (s === undefined) throw new Error('unknown session');
    return { header: s.header, events: s.events, inheritedEventCount: s.inherited ?? 0, [Symbol.dispose]() {} };
  } } };
  installReplyImage(ctx, { ready: Promise.resolve(), isOn: () => on, id: () => 'damon' });
  const say = (seq, text) => ({ seq, type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text }] } } });
  const reply = `**Ekran.** Bak:\n\n![İlk](resim/ok.png) ![Gizli](<${join(root, 'Gizli', 'sir.png')}>)\n\n![Svg](resim/cizim.svg) ![Yok](resim/yok.png) ![Web](https://example.com/a.png)`;
  chats.set('damon', { header: { cwd: chat }, events: [{ seq: 1, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '![x](resim/ok.png)' }] } }, say(2, reply), say(3, 'Görüntü yok.'), say(4, '![b](resim/ok.gif)'),
    { seq: 5, type: 'user/message', sourceEventSeqs: [4], data: { source: { kind: 'composer-plus-rollback' } } }, say(6, '![c](resim/ok.webp)'),
    { seq: 7, type: 'user/message', sourceEventSeqs: [6], data: { source: { kind: 'dsh-rewind' } } }, say(8, '![d](resim/ok.JPG)')] });
  chats.set('other', { header: { cwd: chat }, events: [say(2, reply)] });
  const get = async (q) => {
    const r = await routes.get(REPLY_IMAGE_PATH).fetch(new Request(`http://dsh.test${REPLY_IMAGE_PATH}?${new URLSearchParams(q)}`));
    return { status: r.status, type: r.headers.get('content-type'), nosniff: r.headers.get('x-content-type-options'), bytes: Buffer.from(await r.arrayBuffer()) };
  };
  const ok = await get({ sessionId: 'damon', seq: '2', i: '0' });
  assert.deepEqual([ok.status, ok.type, ok.nosniff], [200, 'image/png', 'nosniff']); assert.ok(ok.bytes.equals(png()), 'image 0 of the reply');
  // A path from the phone is never read: the route has no path parameter, and the answer is the reply's own image 0.
  const withPath = await get({ sessionId: 'damon', seq: '2', i: '0', path: join(root, 'disari', 'dis.png') });
  assert.ok(withPath.status === 200 && withPath.bytes.equals(await readFile(join(chat, 'resim', 'ok.png'))), 'a path parameter is ignored');
  const status = async (q, want, why) => { const r = await get(q); assert.equal(r.status, want, why); assert.ok(!r.bytes.toString().includes(root), `no path in the answer: ${why}`); return r; };
  await status({ sessionId: 'damon', seq: '2', i: '1' }, 404, 'a Gizli image that the reply names');
  await status({ sessionId: 'damon', seq: '2', i: '2' }, 404, 'an SVG that the reply names');
  await status({ sessionId: 'damon', seq: '2', i: '3' }, 404, 'a missing image');
  await status({ sessionId: 'damon', seq: '2', i: '4' }, 404, 'a web image (no request from the Mac)');
  await status({ sessionId: 'damon', seq: '2', i: '5' }, 404, 'no image 5: a path that the reply does not name');
  await status({ sessionId: 'damon', seq: '3', i: '0' }, 404, 'a reply without an image');
  await status({ sessionId: 'damon', seq: '1', i: '0' }, 404, 'a user message is no reply');
  await status({ sessionId: 'damon', seq: '99', i: '0' }, 404, 'no such seq');
  await status({ sessionId: 'damon', seq: '4', i: '0' }, 404, 'a reply that Turn rollback withdrew');
  await status({ sessionId: 'damon', seq: '6', i: '0' }, 404, 'a reply that dsh-rewind-plugin withdrew');
  assert.equal((await get({ sessionId: 'damon', seq: '8', i: '0' })).type, 'image/jpeg', 'a reply after the withdrawn ones');
  await status({ sessionId: 'other', seq: '2', i: '0' }, 404, 'another chat than Damon\'s');
  await status({ sessionId: 'nope', seq: '2', i: '0' }, 404, 'an unknown chat');
  for (const q of [{ seq: '2', i: '0' }, { sessionId: 'damon', i: '0' }, { sessionId: 'damon', seq: '2' }, { sessionId: 'damon', seq: '-1', i: '0' }, { sessionId: 'damon', seq: '2', i: '1e3' }, { sessionId: 'damon', seq: '2', i: '../0' }]) {
    await status(q, 400, `bad request: ${JSON.stringify(q)}`);
  }
  chats.get('damon').inherited = 2; // a fork: its first two events are its parent's
  await status({ sessionId: 'damon', seq: '2', i: '0' }, 404, 'a reply that the fork inherited');
  assert.equal((await get({ sessionId: 'damon', seq: '8', i: '0' })).status, 200, 'the fork\'s own reply');
  chats.get('damon').inherited = 0;
  // A working-directory change moves the chat folder, as for the chat's tools.
  chats.get('damon').events.push({ seq: 9, type: 'working-directory/change', data: { cwd: join(chat, 'resim') } }, say(10, '![e](ok.png)'));
  assert.equal((await get({ sessionId: 'damon', seq: '10', i: '0' })).status, 200, 'relative to the changed folder');
  // Security review 1: a working-directory change out of the chat folder does not widen the root: an image of the new
  // folder, relative or absolute, stays refused.
  chats.get('damon').events.push({ seq: 11, type: 'working-directory/change', data: { cwd: root } }, say(12, `![f](disari/dis.png) ![g](<${join(root, 'disari', 'dis.png')}>) ![h](Assistant/resim/ok.png)`));
  await status({ sessionId: 'damon', seq: '12', i: '0' }, 404, 'a relative image of the new working folder outside the chat folder');
  await status({ sessionId: 'damon', seq: '12', i: '1' }, 404, 'an absolute image of the new working folder outside the chat folder');
  assert.equal((await get({ sessionId: 'damon', seq: '12', i: '2' })).status, 200, 'an image of the chat folder through the new working folder');
  // An image split across two text blocks counts as dsh joins them (nothing between the blocks); Tether counts the same
  // way (Line.joined, testReplyImagesMatchTheMac).
  chats.get('damon').events.push({ seq: 20, type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text: '![a](Assistant/resim/ok.png) ![b' }, { type: 'text', text: '](Assistant/resim/ok.gif) ![c](Assistant/resim/ok.webp)' }] } } });
  assert.deepEqual(await Promise.all(['0', '1', '2'].map(async (i) => (await get({ sessionId: 'damon', seq: '20', i })).type)), ['image/png', 'image/gif', 'image/webp'], 'image 1 joins its two blocks');
  // A reply that names a path with '..' (review 2): refused, also when it stays inside (the working folder is root now).
  chats.get('damon').events.push(say(30, '![u](../disari/dis.png) ![v](Assistant/resim/../resim/ok.png) ![w](Assistant/resim/ok.png)'));
  await status({ sessionId: 'damon', seq: '30', i: '0' }, 404, 'a reply that names a path with .. out of the folder');
  await status({ sessionId: 'damon', seq: '30', i: '1' }, 404, 'a reply that names a path with .. that stays inside');
  assert.equal((await get({ sessionId: 'damon', seq: '30', i: '2' })).status, 200, 'the same image without ..');
  // Review 8: the phone leaves while its request waits (dsh aborts the request's signal when the connection closes): the
  // Host reads no file for it. The request waits in observeSession (`gate`) when the phone leaves (review 9: without the
  // tick, the abort came before the request started).
  let open; gate = new Promise((r) => { open = r; });
  const left = new AbortController();
  const asked = routes.get(REPLY_IMAGE_PATH).fetch(new Request(`http://dsh.test${REPLY_IMAGE_PATH}?sessionId=damon&seq=30&i=2`, { signal: left.signal }));
  await new Promise((r) => setImmediate(r));
  left.abort(); gate = undefined; open();
  assert.equal((await asked).status, 404, 'no file read for a request that dsh stopped');
  assert.equal((await get({ sessionId: 'damon', seq: '30', i: '2' })).status, 200, 'the next request reads its image');
  on = false;
  await status({ sessionId: 'damon', seq: '2', i: '0' }, 404, 'Assistant switched off');
  console.log('reply-image: ok');
} finally { await rm(root, { recursive: true, force: true }); }
