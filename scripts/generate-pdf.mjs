import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const distDir = path.join(rootDir, 'dist');
const pdfDir = path.join(distDir, 'pdf');

const LOCALES = [
  { code: 'en', dataFile: 'en.yaml', route: '/' },
  { code: 'ja', dataFile: 'ja.yaml', route: '/ja/' },
  { code: 'kr', dataFile: 'kr.yaml', route: '/kr/' },
  { code: 'cn', dataFile: 'cn.yaml', route: '/cn/' }
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2'
};

function startStaticServer(root) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const reqPath = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
        let filePath = path.join(root, reqPath === '/' ? 'index.html' : reqPath);

        const resolved = path.resolve(filePath);
        if (!resolved.startsWith(path.resolve(root))) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }

        let stat;
        try {
          stat = await fs.stat(resolved);
          if (stat.isDirectory()) {
            filePath = path.join(resolved, 'index.html');
          } else {
            filePath = resolved;
          }
        } catch {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const content = await fs.readFile(filePath);
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
        res.end(content);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, port: address.port });
    });
  });
}

async function main() {
  await fs.access(distDir);
  await fs.mkdir(pdfDir, { recursive: true });

  const { server, port } = await startStaticServer(distDir);
  const baseUrl = `http://127.0.0.1:${port}`;
  let browser;

  try {
    browser = await chromium.launch();
    const page = await browser.newPage();

    for (const locale of LOCALES) {
      const raw = await fs.readFile(path.join(dataDir, locale.dataFile), 'utf8');
      const data = yaml.load(raw);
      const outputFile = path.join(pdfDir, data.meta.pdfFilename);
      const url = `${baseUrl}${locale.route}`;

      await page.goto(url, { waitUntil: 'networkidle' });
      await page.emulateMedia({ media: 'print' });
      await page.evaluate(() => document.fonts.ready);

      await page.pdf({
        path: outputFile,
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true
      });

      const stat = await fs.stat(outputFile);
      if (stat.size === 0) {
        throw new Error(`Generated PDF is empty: ${outputFile}`);
      }

      console.log(`[PDF]   ${locale.route} -> dist/pdf/${data.meta.pdfFilename} (${stat.size} bytes)`);
    }

    console.log('\nAll PDF files generated successfully in dist/pdf/.');
  } finally {
    if (browser) {
      await browser.close();
    }
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
