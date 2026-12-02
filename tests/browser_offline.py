"""Smoke test the exact source bundled into one document, without network or an installed extension."""
from pathlib import Path
import base64, re, os
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parents[1]
html = (root/'index.html').read_text().replace('<link rel="stylesheet" href="style.css">','<style>'+ (root/'style.css').read_text()+'</style>').replace('icons/48.png','data:image/png;base64,'+base64.b64encode((root/'icons/48.png').read_bytes()).decode())
parts=[]
for name in ['core','salesforce','demo','intelligence','deployment','app']:
    source=(root/f'src/{name}.js').read_text()
    parts.append(re.sub(r'^export ','',re.sub(r'^import .*?;\n','',source,flags=re.M),flags=re.M))
    if name=='core': parts.append('const e=html;\n')
html=html.replace('<script type="module" src="src/app.js"></script>','<script type="module">'+'\n'.join(parts)+'</script>')
if os.getenv('DEMO_HTML'): Path(os.environ['DEMO_HTML']).write_text(html)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':760,'height':560},locale='pt-BR',accept_downloads=True)
    errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(html)
    page.get_by_role('button',name='Testar demonstração').click(timeout=5000)
    page.get_by_role('button',name='Continuar').click();page.get_by_role('button',name='Carregar registros').click()
    page.get_by_role('heading',name='Revisão dos registros').wait_for()
    assert page.locator('#selection-count').inner_text()=='4 PR(s) · 4 branch(es)'
    page.locator('#search').fill('B-2429');assert page.locator('#review-table tbody tr').count()==1
    assert page.locator('#selection-count').inner_text()=='4 PR(s) · 4 branch(es)';page.locator('#search').fill('')
    page.get_by_role('button',name='Gerar Escopo').click();page.get_by_role('heading',name='Escopo gerado').wait_for()
    assert page.locator('#format').input_value()=='deployment';assert page.locator('[data-action="copy"]').is_disabled();assert page.locator('[data-action="export"]').is_disabled()
    page.locator('#deploy-date').fill('2026-12-03');page.locator('#deploy-time').fill('21:00')
    assert page.locator('[data-action="copy"]').is_enabled()
    output=page.locator('#output-content').inner_text();assert 'Data: 03/12/2026' in output and 'Horário: 21:00' in output and 'Quantidade de PRs: 4' in output
    page.locator('#deploy-time').blur()
    if os.getenv('SCREENSHOT'): page.screenshot(path=os.environ['SCREENSHOT'])
    with page.expect_download(timeout=5000) as dl:page.locator('[data-action="export"]').click()
    assert dl.value.suggested_filename.endswith('.html');assert 'Quantidade de PRs: <strong>4</strong>' in Path(dl.value.path()).read_text()
    for fmt in ['text','markdown','csv','json','change','release','deployment']:
        page.locator('#format').select_option(fmt);assert page.locator('#output-content').inner_text().strip()
    assert page.locator('#deploy-date').input_value()=='2026-12-03'
    # Clipboard transport is simulated: verifies the actual dual-MIME payload, not OS clipboard integration.
    page.evaluate("""()=>{window.copied={};window.ClipboardItem=class{constructor(data){this.data=data;}};Object.defineProperty(navigator,'clipboard',{configurable:true,value:{write:async items=>{for(const [key,blob] of Object.entries(items[0].data))window.copied[key]=await blob.text();},writeText:async value=>{window.copied['text/plain']=value;}}});}""")
    page.locator('[data-action="copy"]').click();page.get_by_role('heading',name='Escopo copiado!').wait_for()
    copied=page.evaluate('window.copied');assert 'Quantidade de PRs: 4' in copied['text/plain'];assert '<strong>ESCOPO DE IMPLANTAÇÃO</strong>' in copied['text/html']
    assert not errors,errors;browser.close()
print('PASS: offline UI, selection/filter, announcement validation, seven formats, HTML export and simulated rich clipboard.')
