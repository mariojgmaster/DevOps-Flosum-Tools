"""Run optional Chromium UI smoke test via local HTTP with Playwright (Python)."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import os
import threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
root = Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
with TemporaryDirectory() as profile, sync_playwright() as p:
    ctx=p.chromium.launch_persistent_context(profile,executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox'],viewport={'width':760,'height':560},permissions=['clipboard-read','clipboard-write'])
    url=f'http://127.0.0.1:{server.server_port}/index.html'
    page=ctx.new_page(); errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(url)
    assert page.locator('body').evaluate('(el) => el.getBoundingClientRect().width') == 760
    assert page.locator('body').evaluate('(el) => el.getBoundingClientRect().height') == 560
    page.set_viewport_size({'width': 300, 'height': 200})
    assert page.locator('body').evaluate('(el) => el.getBoundingClientRect().width') == 760, 'Intrinsic popup width collapsed'
    page.set_viewport_size({'width': 760, 'height': 560})
    page.get_by_role('button',name='Testar demonstração').click()
    assert page.get_by_text('Conectado à demonstração').is_visible()
    page.get_by_role('button',name='Continuar').click()
    assert page.get_by_text('Fonte dos Peer Reviews').is_visible()
    page.get_by_role('button',name='Carregar registros').click()
    page.get_by_role('heading',name='Revisão dos registros').wait_for()
    assert page.locator('#selection-count').inner_text() == '4 PR(s) · 4 branch(es)'
    assert page.locator('#ops-overview').get_by_text('Branches',exact=True).is_visible()
    page.get_by_text('Filtros avançados',exact=True).click()
    page.get_by_label('Vendor',exact=True).select_option('Vendor Demo A')
    assert page.locator('#review-table tbody tr').count() == 3
    assert page.locator('#selection-count').inner_text() == '4 PR(s) · 4 branch(es)'
    page.get_by_label('Vendor',exact=True).select_option('')
    page.get_by_text('Filtros avançados',exact=True).click()
    page.locator('#ops-alert-title').click()
    assert 'Pending' in page.locator('#ops-alert-content').inner_text()
    page.locator('#ops-alert-title').click()
    page.locator('#search').fill('Pessoa Demo A')
    assert page.locator('#review-table tbody tr').count() == 3
    page.locator('#search').fill('')
    page.locator('#search').fill('B-2514')
    page.get_by_role('button',name='Revisar').click()
    assert page.get_by_text('Informações operacionais',exact=True).is_visible()
    page.locator('#edit-reference').fill('CAPTACAO_123456')
    page.locator('#confirm-reference').check()
    page.get_by_role('button',name='Salvar ajuste local').click()
    assert page.get_by_text('CAPTACAO_123456',exact=True).is_visible()
    page.locator('#search').fill('')
    if os.getenv('SCREENSHOT_DIR'): page.screenshot(path=str(Path(os.environ['SCREENSHOT_DIR'])/'deploy-scope-review.png'))
    page.get_by_role('button',name='Gerar Escopo').click()
    page.get_by_role('heading',name='Escopo gerado').wait_for()
    assert page.get_by_text('RELACIONAMENTO',exact=True).is_visible()
    assert page.get_by_text('(03)',exact=True).is_visible()
    assert page.get_by_text('(01)',exact=True).is_visible()
    if os.getenv('SCREENSHOT_DIR'): page.screenshot(path=str(Path(os.environ['SCREENSHOT_DIR'])/'deploy-scope-output.png'))
    page.locator('#format').select_option('json')
    assert 'totalBranches' in page.locator('pre').inner_text()
    with page.expect_download() as download: page.get_by_role('button',name='Exportar').click()
    assert download.value.suggested_filename.endswith('.json')
    page.locator('#format').select_option('text')
    page.get_by_role('button',name='Copiar Escopo').click()
    page.get_by_role('heading',name='Escopo copiado!').wait_for()
    page.get_by_role('button',name='Gerar novo escopo').click()
    page.locator('input[value="selected"]').check()
    page.get_by_role('button',name='Carregar registros').click()
    page.get_by_role('heading',name='Revisão dos registros').wait_for()
    assert page.locator('#selection-count').inner_text() == '3 PR(s) · 3 branch(es)'
    assert not errors, errors
    print('PASS: UI via local HTTP; demo, source, review, search, edit, scope, JSON, download, clipboard and selected-record path.')
    ctx.close()
