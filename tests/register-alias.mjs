import { registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

const root = process.cwd();

registerHooks({
  resolve(specifier, ctx, next) {
    if (specifier.startsWith('@/')) {
      const rel = specifier.slice(2);
      for (const ext of ['.ts', '.tsx', '.mts', '/index.ts']) {
        const full = path.join(root, rel + ext);
        if (fs.existsSync(full)) {
          return { url: pathToFileURL(full).href, shortCircuit: true };
        }
      }
    }
    return next(specifier, ctx);
  },
});
