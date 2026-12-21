// Byte-preserving client bundle: concatenates the fragments in src/client/manifest.json into client.js.
// Usage: node scripts/build-client.mjs [--check]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const manifestFile = new URL('src/client/manifest.json', root);
export const clientFragments = () => {
  const list = JSON.parse(readFileSync(manifestFile, 'utf8'));
  if (!Array.isArray(list) || list.length === 0 || list.some((p) => typeof p !== 'string' || !p.startsWith('src/client/') || p.includes('..'))) {
    throw new Error('src/client/manifest.json must list src/client/ fragments');
  }
  for (const path of list) if (!existsSync(new URL(path, root))) throw new Error(`Missing client fragment: ${path}`);
  return list;
};
export const buildClient = () => {
  const chunks = clientFragments().map((path) => readFileSync(new URL(path, root)));
  return Buffer.concat(chunks);
};
export const writeClient = () => {
  writeFileSync(new URL('client.js', root), buildClient());
};
export const checkClient = () => {
  const built = buildClient();
  const current = existsSync(new URL('client.js', root)) ? readFileSync(new URL('client.js', root)) : null;
  if (current === null || !built.equals(current)) throw new Error('client.js is stale; run npm run build:client');
};
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.includes('--check')) checkClient();
  else writeClient();
}
