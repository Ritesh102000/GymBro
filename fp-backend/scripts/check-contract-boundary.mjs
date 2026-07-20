import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';

const roots = ['apps', 'libs', 'modules'];
const forbidden = ['openai' + '.com', "from '" + 'openai' + "'", 'OPENAI' + '_API_KEY'];
const allowedExtensions = new Set(['.ts', '.js', '.mjs', '.json', '.yaml', '.yml']);

async function files(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...(await files(path)));
    else if (allowedExtensions.has(extname(entry.name))) result.push(path);
  }
  return result;
}

const violations = [];
for (const root of roots) {
  for (const path of await files(root)) {
    const content = (await readFile(path, 'utf8')).toLowerCase();
    for (const token of forbidden) {
      if (content.includes(token.toLowerCase()))
        violations.push(`${relative('.', path)}: ${token}`);
    }
  }
}
if (violations.length) {
  process.stderr.write(`AI boundary violation(s):\n${violations.join('\n')}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(
    'AI boundary holds: backend contains no direct provider key or client usage.\n',
  );
}
