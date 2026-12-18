import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'vite';
import { locales } from '../src/i18n.js';

// Bundle the same entry as the web app without fetching modules over file://.
const { output } = await build({
  build: {
    write: false,
    license: true,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: { input: 'src/main.jsx', output: { format: 'iife' } },
  },
});

const script = output.find(file => file.type === 'chunk' && file.isEntry);
const style = output.find(file => file.fileName.endsWith('.css'));
const notices = output.find(file => file.fileName.endsWith('license.md'));
if (!script || !style || !notices || output.length !== 3) {
  throw new Error('Unexpected offline assets: ' + output.map(file => file.fileName).join(', '));
}

const icon = await readFile('public/favicon.png', 'base64');
const license = await readFile('LICENSE', 'utf8');
const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#f5f7fb">
  <link rel="icon" href="data:image/png;base64,${icon}">
  <title>${locales.en.t('title')}</title>
  <style>${style.source.replace(/<\/style/gi, '<\\/style')}</style>
</head>
<body>
  <div id="root"></div>
  <noscript>Enable JavaScript to run CashGap. 请启用 JavaScript 以运行 CashGap。</noscript>
  <script>${script.code.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>
<!--
${license}
${notices.source}
-->
`;

const path = 'offline/CashGap-Offline.html';
await mkdir('offline', { recursive: true });
await writeFile(path, html);
console.log(`Built ${path} (${Math.ceil(Buffer.byteLength(html) / 1024)} KiB)`);
