#!/usr/bin/env node
import getPort from 'get-port';
import { spawn } from 'node:child_process';
import process from 'node:process';

async function main() {
  const preferredPortEnv = Number(process.env.PORT);
  const preferredPort = Number.isFinite(preferredPortEnv) ? preferredPortEnv : 3001;

  const port = await getPort({ port: preferredPort });

  const args = ['dev', '-p', String(port)];

  console.log(`[dev] Starting Next.js on available port ${port} (preferred ${preferredPort})`);

  // Use shell to resolve Windows .cmd correctly
  const child = spawn('next', args, {
    stdio: 'inherit',
    env: { ...process.env, PORT: String(port) },
    shell: true,
  });

  child.on('exit', code => {
    process.exit(code ?? 0);
  });
  child.on('error', err => {
    console.error('[dev] Failed to start Next.js:', err?.message || err);
    const fallback = spawn('npx', ['--yes', 'next', ...args], {
      stdio: 'inherit',
      env: { ...process.env, PORT: String(port) },
      shell: true,
    });
    fallback.on('exit', code => process.exit(code ?? 0));
  });
}

main().catch(err => {
  console.error('[dev] Unexpected error:', err);
  process.exit(1);
});


