import { createCipheriv, randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const TABLES = [
  'wall_posts',
  'articles',
  'timeline_entries',
  'credentials',
  'note_subjects',
  'note_entries',
  'profile_intro',
  'profile_tags',
];

const PAGE_SIZE = 1000;
const url = process.env.SUPABASE_BACKUP_URL?.replace(/\/+$/, '');
const serviceRoleKey = process.env.SUPABASE_BACKUP_SERVICE_ROLE_KEY?.trim();
const encryptionKey = process.env.BACKUP_ENCRYPTION_KEY?.trim();

if (!url || !serviceRoleKey || !encryptionKey) {
  throw new Error(
    'SUPABASE_BACKUP_URL, SUPABASE_BACKUP_SERVICE_ROLE_KEY and BACKUP_ENCRYPTION_KEY are required'
  );
}

const key = Buffer.from(encryptionKey, 'base64');
if (key.length !== 32) {
  throw new Error('BACKUP_ENCRYPTION_KEY must be a base64-encoded 32-byte key');
}

const headers = {
  apikey: serviceRoleKey,
  Authorization: `Bearer ${serviceRoleKey}`,
  Accept: 'application/json',
};

async function exportTable(table) {
  const rows = [];
  let offset = 0;

  while (true) {
    const endpoint = new URL(`${url}/rest/v1/${table}`);
    endpoint.searchParams.set('select', '*');
    endpoint.searchParams.set('limit', String(PAGE_SIZE));
    endpoint.searchParams.set('offset', String(offset));

    const response = await fetch(endpoint, { headers, cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Failed to export ${table}: HTTP ${response.status}`);
    }
    const page = await response.json();
    if (!Array.isArray(page)) {
      throw new Error(`Unexpected response while exporting ${table}`);
    }

    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return rows;
}

const payload = {
  format: 'banana-supabase-content',
  version: 1,
  createdAt: new Date().toISOString(),
  tables: {},
};

for (const table of TABLES) {
  payload.tables[table] = await exportTable(table);
}

const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, iv);
const encrypted = Buffer.concat([
  cipher.update(JSON.stringify(payload), 'utf8'),
  cipher.final(),
]);

const archive = {
  version: 1,
  algorithm: 'aes-256-gcm',
  createdAt: payload.createdAt,
  iv: iv.toString('base64'),
  authTag: cipher.getAuthTag().toString('base64'),
  data: encrypted.toString('base64'),
};

const stamp = payload.createdAt.replace(/[:.]/g, '-');
const directory = path.resolve('backups');
const output = path.join(directory, `supabase-${stamp}.enc.json`);
await mkdir(directory, { recursive: true });
await writeFile(output, JSON.stringify(archive), { mode: 0o600 });

const summary = Object.fromEntries(
  Object.entries(payload.tables).map(([table, rows]) => [table, rows.length])
);
console.log(JSON.stringify({ output, summary }, null, 2));
