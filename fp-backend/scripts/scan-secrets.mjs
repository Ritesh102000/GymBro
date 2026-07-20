import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const ignored = new Set(['.git', '.pnpm-store', 'node_modules', 'dist', 'coverage', 'vendor']);
const textExtensions = new Set([
  '.ts',
  '.js',
  '.mjs',
  '.json',
  '.md',
  '.yaml',
  '.yml',
  '.prisma',
  '.sh',
]);
const patterns = [
  /sk-[A-Za-z0-9_-]{32,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

async function walk(directory) {
  const paths = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) paths.push(...(await walk(path)));
    else if (textExtensions.has(extname(entry.name)) || entry.name.startsWith('.env.example'))
      paths.push(path);
  }
  return paths;
}

const violations = [];
for (const path of await walk('.')) {
  const content = await readFile(path, 'utf8');
  if (patterns.some((pattern) => pattern.test(content))) violations.push(path);
}
if (violations.length) {
  process.stderr.write(`Potential committed secret(s):\n${violations.join('\n')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write('No high-confidence committed secrets detected.\n');
}
