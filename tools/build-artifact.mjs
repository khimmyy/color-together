// Optional: bundles the app into one self-contained HTML file for publishing
// as a Claude artifact. It swaps PeerJS + platform-web.js for platform-claude.js.
// Usage: node tools/build-artifact.mjs [out.html]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
let html = read('index.html');
const inline = file => `<script>\n${read(file).replace(/<\/script/gi, '<\\/script')}\n</script>`;

html = html.replace(/<link rel="stylesheet" href="css\/style.css[^"]*">/, () => `<style>\n${read('css/style.css')}\n</style>`);
html = html.replace(/<!-- PeerJS[\s\S]*?<script src="js\/app.js[^"]*"><\/script>/, () =>
  ['js/pages.js', 'js/scenes.js', 'js/scenes2.js', 'js/ink.js', 'js/platform-claude.js', 'js/app.js'].map(inline).join('\n'));
html = html.replace('<title>Color Together</title>', '<title>Color Together</title>\n<meta name="claude:search" content="Color Together is a two-player adult coloring book. The host picks one of 27 pages, illustrated scenes and intricate patterns,, shares a private room key, and both color it live with fill, pen, brush, marker and pencil, with stylus pressure. Artwork autosaves, can be kept in a personal gallery, downloaded as PNG or saved as a file.">');

const out = process.argv[2] || path.join(root, 'dist', 'artifact.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('wrote ' + out + ' (' + Math.round(html.length / 1024) + ' KB)');
