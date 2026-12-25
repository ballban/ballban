import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import Handlebars from 'handlebars';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const templatesDir = path.join(rootDir, 'templates');
const distDir = path.join(rootDir, 'dist');

const LOCALES = [
  { code: 'en', dataFile: 'en.yaml', outDir: '', prefix: './', urlPath: '' },
  { code: 'ja', dataFile: 'ja.yaml', outDir: 'ja', prefix: '../', urlPath: 'ja/' },
  { code: 'kr', dataFile: 'kr.yaml', outDir: 'kr', prefix: '../', urlPath: 'kr/' },
  { code: 'cn', dataFile: 'cn.yaml', outDir: 'cn', prefix: '../', urlPath: 'cn/' }
];

Handlebars.registerHelper('join', (items, separator) =>
  Array.isArray(items) ? items.join(typeof separator === 'string' ? separator : ', ') : ''
);
Handlebars.registerHelper('or', (a, b) => Boolean(a || b));

function resolveNavHref(fromLocale, targetCode) {
  const target = LOCALES.find((item) => item.code === targetCode);
  if (!target) {
    throw new Error(`Unknown navigation locale code: ${targetCode}`);
  }
  return `${fromLocale.prefix}${target.urlPath}`;
}

async function main() {
  await fs.rm(distDir, { recursive: true, force: true });
  await fs.mkdir(distDir, { recursive: true });

  const templateSource = await fs.readFile(path.join(templatesDir, 'resume.hbs'), 'utf8');
  const render = Handlebars.compile(templateSource);

  await fs.copyFile(path.join(templatesDir, 'style.css'), path.join(distDir, 'style.css'));

  for (const locale of LOCALES) {
    const raw = await fs.readFile(path.join(dataDir, locale.dataFile), 'utf8');
    const data = yaml.load(raw);

    const navLinks = data.ui.nav.map((item) => ({
      code: item.code,
      label: item.label,
      href: resolveNavHref(locale, item.code),
      isCurrent: item.code === locale.code
    }));

    const context = {
      ...data,
      cssPath: `${locale.prefix}style.css`,
      pdfPath: `${locale.prefix}pdf/${data.meta.pdfFilename}`,
      navLinks
    };

    const html = render(context);
    const targetDir = path.join(distDir, locale.outDir);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, 'index.html'), html, 'utf8');

    console.log(
      `[BUILD] ${locale.dataFile} -> dist/${locale.urlPath}index.html (css: ${context.cssPath}, pdf: ${context.pdfPath})`
    );
  }

  console.log('\nStatic site build completed in dist/.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
