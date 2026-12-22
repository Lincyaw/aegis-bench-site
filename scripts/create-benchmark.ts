import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { build } from 'vite';
import framework from '../framework/package.json';
import { DATA_DIRECTORY } from '../src/mocks/records';
import { publishBenchmark } from './benchmarkData';

const [target, benchmark = 'bench-e', ...extra] = process.argv.slice(2);
if (!target || extra.length) {
  throw new Error('Usage: npm run create:benchmark -- <empty-directory> [benchmark-id]');
}
const destination = resolve(target);
if (existsSync(destination) && readdirSync(destination).some(file => file !== '.git')) {
  throw new Error(`Choose an empty directory instead of ${destination}`);
}

// Keep a single React runtime in the consumer. Only the packages the two entry points actually import travel with it.
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as { packages: Record<string, { version: string }> };
function versions(names: Iterable<string>) {
  return Object.fromEntries([...names].sort().map(name => [name, lock.packages[`node_modules/${name}`].version]));
}

function writeJson(path: string, value: unknown) {
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}

async function packFramework(outDir: string, vendor: string) {
  const dependencies = new Set(['@types/mdx']);
  await build({
    configFile: false,
    publicDir: false,
    build: {
      outDir,
      lib: {
        entry: { index: resolve('src/standalone.ts'), vite: resolve('scripts/standaloneVite.ts') },
        fileName: (_format, entry) => `${entry}.js`,
        cssFileName: 'style',
        formats: ['es'],
      },
      rolldownOptions: {
        external(id) {
          if (isAbsolute(id) || id.startsWith('.') || id.startsWith('\0') || id.startsWith('@fontsource-variable/')) {
            return false;
          }
          const name = id.split('/').slice(0, id.startsWith('@') ? 2 : 1).join('/');
          if (!name.startsWith('node:') && !Object.hasOwn(framework.peerDependencies, name)) {
            dependencies.add(name);
          }
          return true;
        },
      },
    },
  });
  writeJson(join(outDir, 'package.json'), { ...framework, dependencies: versions(dependencies) });
  for (const file of ['index.d.ts', 'vite.d.ts']) {
    copyFileSync(join('framework', file), join(outDir, file));
  }
  for (const font of ['hanken-grotesk', 'jetbrains-mono']) {
    copyFileSync(join('node_modules/@fontsource-variable', font, 'LICENSE'), join(outDir, `LICENSE-${font}`));
  }
  mkdirSync(vendor);
  return execFileSync('npm', ['pack', '--silent', '--ignore-scripts', '--pack-destination', vendor], { cwd: outDir, encoding: 'utf8' }).trim();
}

// Assemble everything in a temporary directory so a failed export never leaves a half-created repository.
mkdirSync('.scratch', { recursive: true });
const scratch = mkdtempSync(resolve('.scratch/create-benchmark-'));
try {
  const project = join(scratch, 'project');
  cpSync('templates/benchmark', project, { recursive: true });
  const { example } = publishBenchmark(join('public', DATA_DIRECTORY), join(project, DATA_DIRECTORY), benchmark);
  writeJson(join(project, 'landing/example.json'), example);
  const tarball = await packFramework(join(scratch, 'framework'), join(project, 'vendor'));
  writeJson(join(project, 'package.json'), {
    name: 'benchmark-site', private: true, type: 'module',
    scripts: { dev: 'vite', check: 'tsc --noEmit', build: 'npm run check && vite build', preview: 'vite preview' },
    dependencies: { [framework.name]: `file:vendor/${tarball}`, ...versions(['react', 'react-dom']) },
    devDependencies: versions(['@types/node', '@types/react', '@types/react-dom', 'typescript', 'vite']),
  });
  execFileSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--prefer-offline', '--no-audit', '--no-fund'], { cwd: project, stdio: 'inherit' });
  cpSync(project, destination, { recursive: true });
  console.log(`Created ${benchmark} in ${destination}. Run npm ci and npm run dev there.`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
