"""Make a private, standalone Godot web export. Load the nonthreaded engine,
WASM, worklets and pack directly from the page without opening network ports."""
import base64
import gzip
import json
import sys
from pathlib import Path
root, out = map(Path, sys.argv[1:3])
html = (root / 'index.html').read_text()
js = (root / 'index.js').read_text()
def encode(data):
    return base64.b64encode(data).decode('ascii')

for name in ('index.icon.png','index.apple-touch-icon.png','index.png'):
    html = html.replace('"'+name+'"', '"data:image/png;base64,'+encode((root/name).read_bytes())+'"')
bootstrap = ['const resources = Object.create(null);']
for suffix in ('audio.worklet.js','audio.position.worklet.js','pck','wasm'):
    name = 'index.' + suffix
    data = (root / name).read_bytes()
    if suffix.endswith('js'):
        bootstrap.append('resources["%s"]=URL.createObjectURL(new Blob([%s],{type:"application/javascript"}));' % (name,json.dumps(data.decode())))
        js = js.replace('return `${loadPath}.'+suffix+'`;', 'return resources["'+name+'"];')
    else:
        if suffix == 'wasm':
            data = gzip.compress(data,compresslevel=7,mtime=0)
        for i in range(0,len(data),393216):
            bootstrap.append('block("%s","%s");' % (name,encode(data[i:i+393216])))
source = '''function block(name,s){
 const str=atob(s), buf=new Uint8Array(str.length);
 for (let i=0;i<buf.length;i++)buf[i]=str.charCodeAt(i);
 (resources[name] ||= []).push(buf);
}
function localFile(name) {
 const data=resources[name];
 if (!Array.isArray(data)) throw Error("Unknown game resource "+name);
 const wasm=name.endsWith(".wasm");
 const src=new Blob(data).stream();
 return Promise.resolve(new Response(wasm?src.pipeThrough(new DecompressionStream("gzip")):src,
  {headers:{"Content-Type":wasm?"application/wasm":"application/octet-stream"}}));
}
'''
assert 'return fetch(file)' in js
js = js.replace('return fetch(file)','return localFile(file)')
html = html.replace('<script src="index.js"></script>', '<script>'+source+'\n'+'\n'.join(bootstrap)+'\n'+js.replace('</script','<\\/script')+'</script>')
out.write_text(html)
