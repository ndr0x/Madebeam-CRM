import os, time, json, subprocess, tempfile, base64, socket, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
tmp=tempfile.TemporaryDirectory();sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
username,password='smoke-user','nonproduction-smoke-test-password'
env=dict(os.environ, PORT=str(port),CRM_USERNAME=username,CRM_PASSWORD=password,CRM_DB_PATH=str(Path(tmp.name)/'crm.sqlite'), TELNYX_API_KEY='',TELNYX_TELEPHONY_CREDENTIAL_ID='')
process=subprocess.Popen(['node','server/server.mjs'],cwd=root,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
base=f'http://127.0.0.1:{port}'; auth='Basic '+base64.b64encode(f'{username}:{password}'.encode()).decode()
def request(route, payload=None, method=None):
    data=json.dumps(payload).encode() if payload is not None else None
    r=urllib.request.Request(base+route,data=data,method=method or ('POST' if data is not None else 'GET'),headers={'Authorization':auth, **({'Content-Type':'application/json'} if data else {})})
    with urllib.request.urlopen(r,timeout=10) as resp: return json.loads(resp.read().decode())
try:
    for i in range(100):
        try:request('/api/health');break
        except:time.sleep(.05)
    core={'accounts':[{'id':'a','name':'Atlas Demand Agency','domain':'atlasdemand.com','tier':'A','status':'Prospecting','country':'US','location':'New York'},{'id':'b','name':'Beacon Media','domain':'beaconmedia.io','tier':'B','status':'Prospecting','country':'US','location':'Boston'},{'id':'c','name':'Cedar Growth','domain':'cedargrowth.co','tier':'C','status':'Prospecting','country':'US','location':'Austin'}], 'contacts':[{'id':'pa','accountId':'a','name':'Alice Operations','title':'COO','phone':'+12025550131','email':'alice@atlasdemand.com'},{'id':'pb','accountId':'b','name':'Bea Founder','title':'Founder','phone':'+12025550132','email':'bea@beaconmedia.io'},{'id':'pc','accountId':'c','name':'Chris Operations','title':'COO','phone':'+12025550133','email':'chris@cedargrowth.co'}], 'activations':[], 'opportunities':[], 'tasks':[], 'batches':[], 'callEvents':[], 'contactOverride':{}, 'retryIds':[], 'notes':{}, 'activity':[]}
    request('/api/workspace/core',{'data':core,'revision':0},'PUT')
    request('/api/workspace/records',{'data':{'personFields':{'pa':{'linkedin':'https://linkedin.com/in/alice-ops'},'pb':{'linkedin':'https://linkedin.com/in/bea-ops'},'pc':{'linkedin':'https://linkedin.com/in/chris-ops'}}},'revision':0},'PUT')
    board=request('/api/cadences')
    for a,p in [('a','pa'),('b','pb'),('c','pc')]:
        request('/api/cadences/enroll',{'revision':board['revision'],'accountId':a,'contactId':p,'asOf':'2026-10-30'})
        board=request('/api/cadences')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        ctx=browser.new_context(viewport={'width':1440,'height':900},http_credentials={'username':username,'password':password})
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        response=urllib.request.Request(base+'/',headers={'Authorization':auth})
        with urllib.request.urlopen(response,timeout=8) as doc: html=doc.read().decode()
        import re
        for match in re.findall(r'<script[^>]* src="(/[^"]+)"[^>]*></script>',html):
            asset=(root/'public'/match.lstrip('/')).read_text()
            html=html.replace(f'<script src="{match}"></script>', '<script>'+asset.replace('</script>', '<\\/script>')+'</script>')
        for link in re.findall(r'<link[^>]*href="/assets/[^"]+\.css"[^>]*>',html):
            match=re.search(r'href="([^"]+)"',link).group(1)
            css=(root/'public'/match.lstrip('/')).read_text()
            html=html.replace(link,'<style>'+css+'</style>')
        stub='<script>window.fetch=async function(url,opts){if(String(url).startsWith("/api/cadences"))return new Response('+json.dumps(json.dumps(board))+',{status:200,headers:{"Content-Type":"application/json"}});return new Response("{}",{status:200,headers:{"Content-Type":"application/json"}})}</script>'
        html=html.replace('<script src="/runtime-bridge.js"></script>',stub+'<script>'+(root/'public/runtime-bridge.js').read_text()+'</script>') if '<script src="/runtime-bridge.js"></script>' in html else html.replace('<script id="mb-server-bootstrap"',stub+'<script id="mb-server-bootstrap"')
        page.set_content(html,wait_until='commit',timeout=60000)
        page.wait_for_function("typeof state !== 'undefined' && typeof vmUI !== 'undefined'", timeout=25000)
        page.evaluate("() => {state.page='routing';vmUI.routingMode='cadence';render()}")
        page.wait_for_selector('.mbc24-item',timeout=15000)
        page.screenshot(path=str(root/'cadence_ui_smoke.png'),full_page=True)
        print('UI_RENDERED',page.locator('.mbc24-item').count(),'items')
        print('HAS_TIERS',page.locator('.mbc24-pill.A').count(),page.locator('.mbc24-pill.B').count(),page.locator('.mbc24-pill.C').count())
        print('JS_ERRORS',errors[:10])
        assert not errors,errors
        page.get_by_text('Beacon Media').first.click()
        assert page.get_by_text('Record the actual outcome').is_visible()
        print('SELECTED_COMPANY_OK')
        browser.close()
finally:
    process.terminate()
    try:process.wait(timeout=3)
    except:process.kill()
    tmp.cleanup()
