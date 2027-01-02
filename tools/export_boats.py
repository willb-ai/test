"""Port the project's procedural boats to Godot. Run tools/serve.mjs first.
Requires Playwright, Chromium, and the matching npm three@0.178.0 exporter.
"""
import base64
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

path = Path(__file__).resolve().parents[1] / 'godot/sea'
exporter = Path(os.environ.get("THREE_PATH", "/tmp/gassets/node_modules/three")) / 'examples/jsm/exporters/GLTFExporter.js'

def export(page, name):
    data = page.evaluate("""async name => {
        const {GLTFExporter} = await import('/GLTFExporter.js');
        const P = await import('/js/world/props_ships.js');
        const {LOD} = await import('/js/world/props_kit.js');
        const T = await import('three');
        // Spare the geometry budget on tiny rope turns. Keep the broad sails curved.
        LOD.k = name === 'caravel' ? .68 : .78;
        const root = name === 'caravel' ? P.caravel({sails:'full',cargo:false}) :
            name === 'balsa' ? P.balsa_raft({sail:true,hut:false,cargo:true,spanish:true}) :
            P.longboat({oars:false});
        root.name = name;
        const scan = { 'tex:hull':'planks_tarred', 'tex:deck':'planks', wood:'wood' };
        const loader = new T.TextureLoader();
        for (const m of root.children) {
            const key = m.name;
            const cloth = /^(sail|flag):/.test(key);
            const options = {vertexColors:true, side:T.DoubleSide, roughness:.82};
            if (cloth || key === 'tex:tocapu') {
                options.map = m.material.map;
            } else if (scan[key]) {
                const texture = await loader.loadAsync('/assets/tex/mat/' + scan[key] + '_c.webp');
                texture.colorSpace = T.SRGBColorSpace;
                texture.wrapT = texture.wrapS = T.RepeatWrapping;
                options.map = texture;
                // These maps already contain their own hue. Retain the plank value variation.
                const c = m.geometry.attributes.color;
                for(let i = 0; i < c.count; i++) {
                    const b = .62 + .35*c.getX(i);
                    c.setXYZ(i,b,b*.94,b*.9);
                }
            }
            if(options.map) options.map.userData.mimeType = 'image/jpeg';
            m.name = key.replaceAll(':','_');
            m.material = new T.MeshStandardMaterial(options);
            m.material.name = m.name;
            m.geometry.deleteAttribute('aWind');
            m.geometry.deleteAttribute('aCoin');
            m.userData = {};
        }
        root.userData = {};
        const bytes = await new GLTFExporter().parseAsync(root, {binary:true, maxTextureSize:512});
        return new Promise(resolve => {
            const r = new FileReader();
            r.onload = () => resolve(r.result.split(',')[1]);
            r.readAsDataURL(new Blob([bytes]));
        });
    }""", name)
    file = path / (name + '.glb')
    file.write_bytes(base64.b64decode(data))
    print(name, file.stat().st_size, 'bytes')

if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'), args=['--no-sandbox'])
        page = browser.new_page()
        page.route('**/boat-export', lambda r:r.fulfill(content_type='text/html',body='<script type="importmap">{"imports":{"three":"/vendor/three.module.min.js","three/addons/":"/vendor/jsm/"}}</script>'))
        page.route('**/GLTFExporter.js', lambda r:r.fulfill(content_type='text/javascript',path=exporter))
        page.goto('http://localhost:8168/boat-export')
        for name in ('caravel', 'balsa', 'longboat'):
            export(page,name)
        browser.close()
