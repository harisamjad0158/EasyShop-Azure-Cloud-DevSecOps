// Reads the secret files into the environment, then starts the given program.
//   node launcher.mjs /app/server.js
import { readFileSync } from 'node:fs';

const secret = (name) => {
  const value = readFileSync(`/mnt/secrets/${name}`, 'utf8').trim();
  if (!value) throw new Error(`The secret ${name} is empty`);
  return value;
};

process.env.MONGODB_URI = secret('mongodb-uri');
process.env.JWT_SECRET = secret('jwt-secret');
process.chdir('/app');
await import(process.argv[2]);
