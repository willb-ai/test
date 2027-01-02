// Build a private, double-clickable copy. The resulting HTML needs no server.
// npm install --prefix /tmp/pack168 esbuild@0.25.12
// NODE_PATH=/tmp/pack168/node_modules node tools/offline.mjs /tmp/168.html
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { collect } from './ship.mjs';

const { build } = createRequire(import.meta.url)('esbuild');
const root = fileURLToPath(new URL('../game/', import.meta.url));
const read = file => fs.readFileSync(path.join(root, file));
const dest = process.argv[2];
if (!dest?.endsWith('.html')) throw Error('Specify a destination HTML file');
const { files, bad } = collect();
if (bad.length) throw Error(bad.join('\n'));

// Only rewrite local module-relative resources. Keep Three's loaders, native fetch,
// music playback and blob lifetime management intact.
const plugin = {
  name: 'island',
  setup(b) {
    b.onResolve({ filter: /^three($|\/addons\/)/ }, ({path: id}) => ({
      path: path.join(root, id === 'three' ? 'vendor/three.module.min.js' : 'vendor/jsm/' + id.slice(13))
    }));
    b.onLoad({filter: /\/game\/js\/.*\.js$/}, ({path: name}) => {
      const file = path.relative(root, name).split(path.sep).join('/');
      let code = read(file).toString();
      if (file === 'js/main.js') {
        // Exclude development-only scene selectors from the portable build.
        code = code.replace(/^  if \(q\.has\('demo'\)\).*\n  else if /m, '  if ');
      }
      if (code.includes('import.meta.url')) code = code.replaceAll('new URL(', 'offlineURL(')
        .replaceAll('import.meta.url', JSON.stringify('file:///' + file));
      return { contents: code, loader: 'js' };
    });
  }
};
async function bundle(file) {
  const r = await build({ absWorkingDir:root, entryPoints:[file], bundle:true, write:false, minify:true,
    format:'esm', target:'es2022', plugins:[plugin], legalComments:'inline', charset:'utf8' });
  return r.outputFiles[0].text;
}

// Images, audio and models remain encoded until first use. Drop their DOM
// source once decoded. One object URL per resource, even across retries.
function offlineURL(ref, base) {
  const url = new URL(ref, base);
  if (url.pathname.endsWith('/')) return url;
  const key = url.pathname.slice(1);
  if (!cache.has(key)) {
    const node = document.getElementById('pack-' + key);
    if (!node) throw Error('Missing game resource ' + key);
    const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(node.textContent) :
      Uint8Array.from(atob(node.textContent), x => x.charCodeAt(0));
    cache.set(key, URL.createObjectURL(new Blob([bytes], {type: node.dataset.mime})));
    node.remove();
  }
  return new URL(cache.get(key));
}

const types = { '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg', '.mp3':'audio/mpeg', '.css':'text/css',
  '.js':'text/javascript', '.glb':'model/gltf-binary', '.json':'application/json' };
const worker = await bundle('js/audio/worker.js');
const app = await bundle('js/main.js');
const styles = ['base', 'ui', 'touch'].map(key => read('css/' + key + '.css').toString()
  .replace(/url\(\.\.\/(fonts\/[^)]+)\)/g, (_, f) => 'url(data:font/woff2;base64,'+read(f).toString('base64')+')')).join('\n');
const head = read('index.html').toString().replace(/<link rel="stylesheet"[\s\S]*?<\/script>/, () => '<style>'+styles+'</style>')
  .split('<script type="module"')[0];
const out = fs.openSync(dest, 'w');
function put(text) { fs.writeFileSync(out, text); }
function resource(file, data) {
  const mime = types[path.extname(file)] || 'application/octet-stream';
  put('<script type="application/octet-stream" data-mime="'+mime+'" id="pack-'+file+'">'+data.toString('base64')+'</script>\n');
}
put(head);
put('<script type="text/plain" id="sources">'+['vendor/THREE-LICENSE','assets/CREDITS.md'].map(f=>read(f).toString().replace(/<\/script/gi,'&lt;/script')).join('\n')+'</script>');
resource('js/audio/worker.js', Buffer.from(worker));
for (const {f} of files) if (/^(assets\/|css\/(menus|party|codex)\.css)/.test(f)) resource(f, read(f));
put('<script type="module">\nconst cache=new Map();\n'+offlineURL.toString()+'\n'+app.replace(/<\/script/gi, '<\\/script')+'\n</script>\n</body></html>');
fs.closeSync(out);
console.log(dest, (fs.statSync(dest).size / 1048576).toFixed(1), 'MiB');
