// Reads the secret files into the environment, counts the requests, then starts the given program.
//   node launcher.mjs /app/server.js
import { subscribe } from 'node:diagnostics_channel';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const secret = (name) => {
  const value = readFileSync(`/mnt/secrets/${name}`, 'utf8').trim();
  if (!value) throw new Error(`The secret ${name} is empty`);
  return value;
};

process.env.MONGODB_URI = secret('mongodb-uri');
process.env.JWT_SECRET = secret('jwt-secret');

// Metrics for Prometheus on their own port. The shop itself does not change, and health checks do not count.
const METRICS_PORT = 9464;
const BUCKETS = [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
const started = new WeakMap();
const requests = new Map();
const times = new Map();
const kind = (path) => (path.startsWith('/api/') ? 'api' : /^\/_next\/|\.\w+$/.test(path) ? 'file' : 'page');

subscribe('http.server.request.start', ({ request, socket }) => {
  if (socket.localPort !== METRICS_PORT && !request.url.startsWith('/api/health')) started.set(request, performance.now());
});
subscribe('http.server.response.finish', ({ request, response }) => {
  const start = started.get(request);
  if (start === undefined) return;
  const type = kind(request.url.split('?')[0]);
  const key = `kind="${type}",status="${response.statusCode}"`;
  requests.set(key, (requests.get(key) ?? 0) + 1);
  const time = times.get(type) ?? { sum: 0, count: 0, buckets: BUCKETS.map(() => 0) };
  const seconds = (performance.now() - start) / 1000;
  time.sum += seconds;
  time.count += 1;
  BUCKETS.forEach((limit, i) => { if (seconds <= limit) time.buckets[i] += 1; });
  times.set(type, time);
});

createServer((_, response) => {
  const lines = ['# TYPE easyshop_http_requests_total counter'];
  for (const [key, count] of requests) lines.push(`easyshop_http_requests_total{${key}} ${count}`);
  lines.push('# TYPE easyshop_http_request_duration_seconds histogram');
  for (const [type, { sum, count, buckets }] of times) {
    const name = 'easyshop_http_request_duration_seconds';
    BUCKETS.forEach((limit, i) => lines.push(`${name}_bucket{kind="${type}",le="${limit}"} ${buckets[i]}`));
    lines.push(`${name}_bucket{kind="${type}",le="+Inf"} ${count}`, `${name}_sum{kind="${type}"} ${sum}`, `${name}_count{kind="${type}"} ${count}`);
  }
  response.setHeader('content-type', 'text/plain; version=0.0.4');
  response.end(`${lines.join('\n')}\n`);
}).on('error', (error) => console.error('Metrics are off:', error.message)).listen(METRICS_PORT).unref(); // jobs must be able to end

process.chdir('/app');
await import(process.argv[2]);
