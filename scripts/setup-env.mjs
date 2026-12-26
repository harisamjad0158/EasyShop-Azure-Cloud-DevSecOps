// Creates .env.local (app) and .env.test.local (test copy) with fresh random secrets. Never overwrites.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const secret = () => randomBytes(48).toString('base64url');
const create = (file, content) => {
  if (existsSync(file)) return console.log(`${file} already exists, not changed`);
  writeFileSync(file, content, { mode: 0o600, flag: 'wx' });
  console.log(`${file} created`);
};

create('.env.local', readFileSync('.env.example', 'utf8').replace(/^JWT_SECRET=$/m, `JWT_SECRET=${secret()}`));
create('.env.test.local', `TEST_JWT_SECRET=${secret()}\n`);
