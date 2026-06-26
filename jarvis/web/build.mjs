// Bundles the browser engine (pure TypeScript) into a single ES module the PWA
// loads directly. No server, no secrets — just the Jarvis brain in the browser.
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// The source uses NodeNext-style ".js" import specifiers that actually point at
// ".ts" files. esbuild doesn't rewrite those by default, so we add a tiny
// resolver plugin.
const jsToTs = {
  name: 'js-to-ts',
  setup(build) {
    build.onResolve({ filter: /\.js$/ }, (args) => {
      if (!args.importer) return undefined;
      const candidate = path.resolve(path.dirname(args.importer), args.path.replace(/\.js$/, '.ts'));
      if (fs.existsSync(candidate)) return { path: candidate };
      return undefined;
    });
  },
};

await esbuild.build({
  entryPoints: [path.join(here, 'src/engine.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['safari15', 'es2020'],
  minify: true,
  sourcemap: false,
  outfile: path.join(here, 'public/jarvis.bundle.js'),
  plugins: [jsToTs],
});

console.log('✓ built public/jarvis.bundle.js');
