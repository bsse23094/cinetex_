import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import worker from '../cloudflare-worker/worker.js';

if (existsSync('.dev.vars')) process.loadEnvFile('.dev.vars');
const gateway = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'OPTIONS') return res.writeHead(405).end();
  if (!req.url?.startsWith('/tmdb/')) return res.writeHead(404).end();
  const request = new Request('http://127.0.0.1:4320' + req.url, {
    method: req.method,
    headers: req.headers,
  });
  const result = await worker.fetch(request, process.env);
  res.writeHead(result.status, Object.fromEntries(result.headers));
  res.end(Buffer.from(await result.arrayBuffer()));
});
if (!process.env.TMDB_API_KEY)
  throw new Error('Set TMDB_API_KEY in .dev.vars or the environment for local development.');
gateway.listen(4320, '127.0.0.1');
const cli = spawn(
  process.execPath,
  ['node_modules/@angular/cli/bin/ng.js', 'serve', ...process.argv.slice(2)],
  { stdio: 'inherit', windowsHide: true },
);
cli.on('exit', (code) => {
  gateway.close();
  process.exitCode = code ?? 1;
});
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => cli.kill());
