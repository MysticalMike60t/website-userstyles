import * as sass from 'sass';
import * as fs from 'fs';
import * as path from 'path';
import chokidar from 'chokidar';
import LIB from './lib.mjs';
const SRC_DIR = 'src';
const DIST_DIR = 'dist';
const VARS_DIR = 'src/lib';
const watchMode = process.argv.includes('-w') || process.argv.includes('--watch');

function formatLoc(options) {
  const span = options.span;
  if (!span) return '';
  const file = span.url ? path.relative(process.cwd(), span.url.pathname) : 'stdin';
  return ` ${file}:${span.start.line + 1}`;
}

const logger = {
  debug(message, options) {
    console.log(`${LIB.colors.magenta('DEBUG')}${LIB.colors.gray(formatLoc(options))} ${message}`);
  },
  warn(message, options) {
    console.warn(`${LIB.colors.yellow('WARNING')}${LIB.colors.gray(formatLoc(options))} ${message}`);
  },
};

const butterImporter = {
  canonicalize(url) {
    if (!url.startsWith('butter:')) return null;
    return new URL(url);
  },
  load(canonicalUrl) {
    const name = canonicalUrl.pathname;
    const file = path.join(VARS_DIR, `_${name}.scss`);
    return {
      contents: fs.readFileSync(file, 'utf8'),
      syntax: 'scss',
    };
  },
};
function walk(dir) {
  let files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(walk(full));
    } else if (entry.name.endsWith('.scss') && !entry.name.startsWith('_')) {
      files.push(full);
    }
  }
  return files;
}
function compileAll() {
  const entries = walk(SRC_DIR);
  for (const entry of entries) {
    const relative = path.relative(SRC_DIR, entry);
    const outPath = path.join(
      DIST_DIR,
      relative.replace(/\.scss$/, '.css')
    );
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    try {
      const result = sass.compile(entry, {
        importers: [butterImporter],
        style: 'compressed',
        sourceMap: false,
        logger,
      });
      fs.writeFileSync(outPath, result.css);
      if (result.sourceMap) {
        fs.writeFileSync(outPath + '.map', JSON.stringify(result.sourceMap));
      }
      console.log(`${LIB.colors.green('Compiled')}: ${LIB.colors.magenta(entry)} ${LIB.colors.gray('->')} ${LIB.colors.purple(outPath)}`);
    } catch (err) {
        console.error(LIB.colors.red(`FAILED: ${entry}`));
        console.error(LIB.colors.red(err.message));
    }
  }
}
compileAll();
if (watchMode) {
  console.log('Watching for changes...');
  chokidar.watch(SRC_DIR, { ignoreInitial: true }).on('all', (event, file) => {
    console.log(`${LIB.colors.yellow(event)}: ${LIB.colors.cyan(file)}`);
    compileAll();
  });
}
