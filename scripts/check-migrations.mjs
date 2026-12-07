import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const directory = path.resolve('supabase/migrations');
const files = (await readdir(directory))
  .filter((file) => file.endsWith('.sql'))
  .sort();

const errors = [];
const versions = new Map();

for (const file of files) {
  const match = /^(\d{12})_[a-z0-9_]+\.sql$/.exec(file);
  if (!match) {
    errors.push(`${file}: expected filename <12 digits>_<snake_case>.sql`);
    continue;
  }

  const version = match[1];
  if (versions.has(version)) {
    errors.push(`${file}: duplicate migration version ${version} (${versions.get(version)})`);
  } else {
    versions.set(version, file);
  }

  const sql = (await readFile(path.join(directory, file), 'utf8')).trim();
  if (!sql) errors.push(`${file}: migration is empty`);
  if (!/^begin;/i.test(sql) || !/commit;\s*$/i.test(sql)) {
    errors.push(`${file}: expected a begin/commit transaction wrapper`);
  }
}

if (errors.length > 0) {
  console.error(errors.map((error) => `- ${error}`).join('\n'));
  process.exit(1);
}

console.log(`Validated ${files.length} migration files.`);
