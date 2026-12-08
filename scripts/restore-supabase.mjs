import { createDecipheriv } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const RESTORE_ORDER = [
  'note_subjects',
  'note_entries',
  'profile_intro',
  'profile_tags',
  'wall_posts',
  'articles',
  'timeline_entries',
  'credentials',
];

const input = process.argv[2];
const targetUrl = process.env.TARGET_SUPABASE_URL?.replace(/\/+$/, '');
const targetKey = process.env.TARGET_SUPABASE_SERVICE_ROLE_KEY?.trim();
const encryptionKey = process.env.BACKUP_ENCRYPTION_KEY?.trim();
const allowReset = process.env.ALLOW_RESTORE_RESET === 'true';

if (!input || !targetUrl || !targetKey || !encryptionKey) {
  throw new Error(
    'Usage: node scripts/restore-supabase.mjs <backup.enc.json> with TARGET_SUPABASE_URL, TARGET_SUPABASE_SERVICE_ROLE_KEY and BACKUP_ENCRYPTION_KEY'
  );
}
if (!allowReset) {
  throw new Error('Set ALLOW_RESTORE_RESET=true only for an empty preview database');
}

const key = Buffer.from(encryptionKey, 'base64');
if (key.length !== 32) {
  throw new Error('BACKUP_ENCRYPTION_KEY must be a base64-encoded 32-byte key');
}

const archive = JSON.parse(await readFile(input, 'utf8'));
const decipher = createDecipheriv(
  'aes-256-gcm',
  key,
  Buffer.from(archive.iv, 'base64')
);
decipher.setAuthTag(Buffer.from(archive.authTag, 'base64'));
const plaintext = Buffer.concat([
  decipher.update(Buffer.from(archive.data, 'base64')),
  decipher.final(),
]).toString('utf8');
const payload = JSON.parse(plaintext);

if (payload.format !== 'banana-supabase-content' || payload.version !== 1) {
  throw new Error('Unsupported backup format');
}

const headers = {
  apikey: targetKey,
  Authorization: `Bearer ${targetKey}`,
  'Content-Type': 'application/json',
};

async function request(pathname, init = {}) {
  const response = await fetch(`${targetUrl}${pathname}`, {
    ...init,
    headers: { ...headers, ...init.headers },
    cache: 'no-store',
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${init.method ?? 'GET'} ${pathname} failed: ${response.status} ${body}`);
  }
  return response;
}

const summary = {};
for (const table of RESTORE_ORDER) {
  const rows = payload.tables[table];
  if (!Array.isArray(rows)) throw new Error(`Backup is missing table ${table}`);

  await request(`/rest/v1/${table}?id=not.is.null`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });

  if (rows.length > 0) {
    await request(`/rest/v1/${table}?on_conflict=id`, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows),
    });
  }

  const response = await request(`/rest/v1/${table}?select=id`, {
    headers: { Prefer: 'count=exact', Range: '0-0' },
  });
  const contentRange = response.headers.get('content-range') ?? '';
  const restoredCount = Number(contentRange.split('/')[1] ?? rows.length);
  if (restoredCount !== rows.length) {
    throw new Error(
      `${table} restore mismatch: expected ${rows.length}, got ${restoredCount}`
    );
  }
  summary[table] = restoredCount;
}

console.log(JSON.stringify({ restoredAt: new Date().toISOString(), summary }, null, 2));
