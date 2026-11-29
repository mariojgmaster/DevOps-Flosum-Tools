"""Optional Chromium UI smoke test. Requires Playwright Python and Chromium."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import os, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
with TemporaryDirectory() as profile, sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(profile, executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'), headless=True, args=['--no-sandbox'], viewport={'width':760,'height':560}, permissions=['clipboard-read','clipboard-write'])
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
    page.set_viewport_size({'width':300,'height':200})
    assert page.locator('body').evaluate('(el)=>el.getBoundingClientRect().width') == 760
    page.set_viewport_size({'width':760,'height':560})
    page.get_by_role('button',name='Testar demonstração').click()
    page.get_by_role('button',name='Continuar').click()
    page.get_by_role('button',name='Carregar registros').click()
    page.get_by_role('heading',name='Revisão dos registros').wait_for()
    page.get_by_role('button',name='Gerar Escopo').click()
    page.get_by_role('heading',name='Escopo gerado').wait_for()
    assert page.get_by_text('RELACIONAMENTO',exact=True).is_visible()
    assert page.get_by_text('(03)',exact=True).is_visible()
    assert not errors, errors
    ctx.close()
print('PASS: demo flow')
