"""Convert Mixamo character FBX files to GLB inside headless Chromium using three.js.

Usage (from the project root, with `npm run serve` running on port 8080):
    python3 tools/convert/convert.py src/Ch41_nonPBR.fbx:out/noor.glb src/Ch23_nonPBR.fbx:out/karim.glb ...

Each argument is  <fbx path relative to project root>:<output glb path>.
Requires: pip install playwright==1.63.0 && python3 -m playwright install chromium
"""
import asyncio, base64, json, os, sys
from playwright.async_api import async_playwright

BASE = os.environ.get('VO_BASE', 'http://localhost:8080')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(); pg.set_default_timeout(600000)
        pg.on('console', lambda m: print('console', m.type, m.text[:200]) if m.type == 'error' else None)
        await pg.goto(BASE + '/tools/convert/conv.html'); await pg.wait_for_function('window.ready')
        for pair in sys.argv[1:]:
            src, dst = pair.split(':', 1)
            info = await pg.evaluate(f"info('/{src}')"); print(src, json.dumps(info, ensure_ascii=False)[:600])
            data = await pg.evaluate(f"convert('/{src}')")
            os.makedirs(os.path.dirname(dst) or '.', exist_ok=True)
            open(dst, 'wb').write(base64.b64decode(data))
            print(dst, 'bytes', os.path.getsize(dst), await pg.evaluate('lastTex'))
        await b.close()

asyncio.run(main())
