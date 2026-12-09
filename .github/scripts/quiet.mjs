// Runs a Sticky build step (node <script> <args>) and shows only its progress lines in the log.
//
// This repository is public, so anyone can read its Actions logs. Sticky's source is private, and a build tool that
// fails (esbuild, vite, swiftc, tsc) prints the lines of source around the error. So every other line is counted and
// hidden: what shows is release.mjs's own "release:" lines, notarize.cjs's "notarize:" lines and electron-builder's
// "•" (step) and "⨯" (error) lines, which name files and steps but never quote code. When a build fails here, run the
// same build on your Mac to see the whole log: cd apps/sticky-pc && npm run release:mac -- --dry
import { spawn } from 'node:child_process';

const shown = [/^release: /, /^notarize: /, /^\s+[•⨯] /];
const ansi = /\u001b\[[0-9;?]*[ -/]*[@-~]/g;
let hidden = 0, pending = '';

function line(raw) {
  const text = raw.replace(ansi, '').replace(/\r/g, '');
  if (shown.some(pattern => pattern.test(text))) console.log(text);
  else if (text.trim()) hidden++;
}
function take(chunk) {
  pending += chunk;
  for (let end; (end = pending.indexOf('\n')) >= 0; pending = pending.slice(end + 1)) line(pending.slice(0, end));
}

const child = spawn(process.execPath, process.argv.slice(2), { stdio: ['ignore', 'pipe', 'pipe'] });
child.stdout.setEncoding('utf8').on('data', take);
child.stderr.setEncoding('utf8').on('data', take);
child.on('error', error => { console.log(`quiet: could not start the build (${error.code ?? 'error'}).`); process.exit(1); });
child.on('close', (code, signal) => {
  if (pending) line(pending);
  console.log(`quiet: ${hidden} other log lines hidden, because this log is public.`);
  if (code !== 0) console.log(`::error::The build stopped (${signal ?? `exit code ${code}`}). Its full log is hidden here; run the same build on your Mac to see it.`);
  process.exit(code ?? 1);
});
