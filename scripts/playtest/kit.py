# 實跑打包好的手機版：開靜態伺服器、無頭瀏覽器、真觸控、假手機（真的 Capacitor 橋接程式，見 tests/helpers/phone-shell.js）、抓錯誤。
# 先打包：node node_modules/vite/bin/vite.js build --mode native --outDir <暫存>/nb --emptyOutDir
# 再跑：python scripts/playtest/play.py <暫存>/nb phone,land,tab all　截圖放 PLAYTEST_OUT（沒設就放系統暫存）
import os,sys,time,glob,json,threading,http.server,subprocess,tempfile
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
W=os.environ.get('PLAYTEST_OUT') or os.path.join(tempfile.gettempdir(),'island-playtest')
EXE=os.environ.get('PLAYTEST_CHROME') or sorted(glob.glob(os.path.expanduser('~/AppData/Local/ms-playwright/chromium-*/chrome-win64/chrome.exe')))[-1]
VP={'small':(360,640),'phone':(390,844),'land':(844,390),'landS':(667,375),'tab':(820,1180),'tabL':(1180,820)}
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.webp':'image/webp','.m4a':'audio/mp4','.glb':'model/gltf-binary','.sbt':'application/octet-stream','.woff2':'font/woff2'}
    def log_message(self,*a): pass
    def end_headers(self): self.send_header('Cache-Control','no-store'); super().end_headers()
class S(http.server.ThreadingHTTPServer):
    daemon_threads=True
    def handle_error(self,*a): pass
def serve(root,port=0):
    """回傳 (伺服器, 網址)。伺服器.root 換成別的資料夾，就是同一支手機裝上另一版。"""
    s=S(('127.0.0.1',port),lambda *a,**k:H(*a,directory=s.root,**k)); s.root=root
    threading.Thread(target=s.serve_forever,daemon=True).start(); return s,f'http://127.0.0.1:{s.server_address[1]}/'
_shells={}
def shell(platform='android',**options):
    """假手機：回傳頁面載入前要先跑的程式。voices／prefs／ttsReadyAfter 等設定見 phone-shell.js 的 phoneSide()。"""
    key=json.dumps([platform,options],sort_keys=True)
    if key not in _shells:
        code="import('./tests/helpers/phone-shell.js').then(m=>process.stdout.write(m.pageScript(JSON.parse(process.argv[1]))))"
        _shells[key]=subprocess.run(['node','-e',code,json.dumps({'platform':platform,**options})],cwd=ROOT,capture_output=True,check=True).stdout.decode('utf8')+"\nwindow.__shell={bg(){__phone.background()},fg(){__phone.foreground()},back(){__phone.back()},get min(){return __phone.minimized},get spoken(){return __phone.spoken}};"
    return _shells[key]
class Run:
    def __init__(s,b,base,vp='phone',phone='android',init='',dpr=1,**options):
        w,h=VP[vp]; s.w,s.h,s.vp,s.base=w,h,vp,base; s.errs=[]; s.ext=[]
        s.ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,has_touch=True,is_mobile=True,locale='zh-TW')
        if phone: s.ctx.add_init_script(shell(phone,**options))
        if init: s.ctx.add_init_script(init)
        s.p=s.ctx.new_page(); s.p.set_default_timeout(20000)
        s.p.on('pageerror',lambda e:s.errs.append('PAGE '+str(e)[:300])); s.p.on('console',lambda m:s.errs.append(m.type+' '+m.text[:300]) if m.type in('error','warning') and 'GPU stall' not in m.text else None)
        s.p.on('request',lambda r:s.ext.append(r.url) if not r.url.startswith((base,'data:','blob:','about:')) else None)
        s.p.on('requestfailed',lambda r:s.errs.append('REQFAIL '+r.url[-80:]+' '+str(r.failure)) if 'ERR_ABORTED' not in str(r.failure) else None)
        s.p.on('response',lambda r:s.errs.append(f'HTTP{r.status} '+r.url[-80:]) if r.status>=400 else None)
        s.p.on('dialog',lambda d:(s.errs.append('DIALOG '+d.message),d.dismiss()))
    def go(s,path=''):
        s.p.goto(s.base+path,timeout=90000); return s
    def js(s,c,a=None): return s.p.evaluate(c,a)
    def wait(s,ms): s.p.wait_for_timeout(ms); return s
    def at(s,sel):
        """按鈕中心點；被別的東西蓋住、在畫面外就回報"""
        return s.js("""sel=>{const e=typeof sel==='string'?[...document.querySelectorAll(sel)].find(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden'):sel;if(!e)return {err:'找不到 '+sel};const look=()=>{const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return {x,y,w:r.width,h:r.height,dis:!!e.disabled,ok:!!h&&(e.contains(h)||h.contains(e)&&h.closest('button,a,label,summary')===e.closest('button,a,label,summary')),hit:h?h.tagName+'#'+h.id+'.'+h.className:null}};e.scrollIntoView({block:'nearest',inline:'nearest'});let a=look();/* 被貼在下面的按鈕蓋住就再捲一點，跟手指會做的一樣 */if(!a.ok){e.scrollIntoView({block:'center',inline:'nearest'});a=look()}return a}""",sel)
    def tap(s,sel,must=True):
        a=s.at(sel)
        for _ in range(12 if must else 0):  # 電腦忙的時候畫面會慢一兩格才換好，跟孩子一樣等看到了再按
            if not a.get('err') and a['ok'] and not a['dis']: break
            s.wait(250); a=s.at(sel)
        if a.get('err') or not a['ok']:
            if must: raise AssertionError(f'點不到 {sel}: {a}')
            return False
        # 遊戲不收「同一個位置緊接著、但東西已經換了」的連點（src/shared/tap-guard.js）；照順序玩的測試就跟人一樣停一下
        near=getattr(s,'_tap',None)
        if near and near[2]!=sel and abs(near[0]-a['x'])<33 and abs(near[1]-a['y'])<33 and time.time()-near[3]<.68: s.wait(int((.7-(time.time()-near[3]))*1000)+20)
        s.p.touchscreen.tap(a['x'],a['y']); s._tap=(a['x'],a['y'],sel,time.time()); return True
    def mash(s,sel,gap,n=4):
        """孩子連點：手指停在同一個位置，每隔 gap 毫秒點一下，不管畫面換成什麼"""
        a=s.at(sel); assert a.get('ok'),f'點不到 {sel}: {a}'
        for _ in range(n): s.p.touchscreen.tap(a['x'],a['y']); s.wait(gap)
        s._tap=(a['x'],a['y'],sel,time.time()); s.wait(700)
    def hold(s,sel,ms):
        a=s.at(sel); assert a.get('ok'),f'按不到 {sel}: {a}'
        c=s.ctx.new_cdp_session(s.p); q=[{'x':a['x'],'y':a['y'],'id':1}]
        c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':q}); s.wait(ms); c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); c.detach()
    def shot(s,name,**k):
        os.makedirs(W+'/shots',exist_ok=True); s.p.screenshot(path=f'{W}/shots/{name}.png',timeout=150000,**k)
    def student(s): return s.js("()=>JSON.parse(localStorage.getItem('island-transport:student:v2')||'null')")
    def close(s): s.ctx.close()
def browser(p): return p.chromium.launch(headless=True,executable_path=EXE,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio','--autoplay-policy=no-user-gesture-required'])
