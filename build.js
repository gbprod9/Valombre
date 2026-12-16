// node build.js  ->  dist/valombre.html (un seul fichier, à héberger ou ouvrir tel quel)
const fs = require('fs');
let h = fs.readFileSync('index.html', 'utf8');
h = h.replace(/<link rel="stylesheet" href="(css\/[^"]+)">/g, (_, f) => `<style>\n${fs.readFileSync(f, 'utf8')}</style>`);
h = h.replace(/<script src="(src\/[^"]+)"><\/script>/g, (_, f) => `<script>\n${fs.readFileSync(f, 'utf8')}</script>`);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/valombre.html', h);
console.log('OK dist/valombre.html', Math.round(h.length / 1024) + ' Ko');
