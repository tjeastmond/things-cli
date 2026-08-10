import { join } from 'node:path';

const result = await Bun.build({
  entrypoints: [join(import.meta.dir, '../src/index.ts')],
  compile: {
    outfile: join(import.meta.dir, '../dist/things'),
  },
});

if (!result.success) {
  console.error('Build failed');
  for (const log of result.logs) {
    console.error(log);
  }
  process.exit(1);
}

console.log('Built dist/things');
