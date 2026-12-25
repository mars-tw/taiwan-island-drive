# 商店截圖：用打包好的手機版實拍，不修圖。store_shots.py <資料夾> <輸出資料夾>
# iPhone 1206×2622、iPad 2064×2752（App Store），Android 手機 1080×2160、平板 1600×2560（Google Play）
import sys,time; from kit import *; import play
root,out=sys.argv[1],sys.argv[2]
SIZES={'iphone':(402,874,3,'ios'),'ipad':(1032,1376,2,'ios'),'android':(360,720,3,'android'),'android-tablet':(800,1280,2,'android')}
only=sys.argv[3].split(',') if len(sys.argv)>3 else list(SIZES)
srv,base=serve(root); os.makedirs(out,exist_ok=True)
def ride(r,js,n): r.js(js,n); r.wait(900)
def home(r): r.go(); r.wait(1800)
def album(r): r.go(); r.wait(900); r.tap('#open-rail-book'); r.wait(1800)
def flight(r): r.go('flight/index.html?journey=flight-1'); play.flyReady(r); r.wait(400); r.js(play.FFFLY,30); r.wait(1500)
def car(r):
    r.go('car/index.html?journey=car-1'); play.carReady(r); r.wait(300); r.js(play.FFCAR,75); r.tap('#auto-throttle'); r.js(play.FFCAR,90); r.wait(1500)
def train(r):
    r.go('train/index.html?journey=train-1'); play.trainReady(r); r.wait(300)
    for k in ('#child-prepare','#child-go'): r.tap(k); r.wait(200)
    r.js(play.FFTRAIN,900); r.wait(1500)
def island(r): r.go(); r.wait(800); r.tap('#island-go'); r.wait(1500); r.tap('#island-trip [data-pick="0"]'); r.wait(900)
def room(r):
    r.go(); r.wait(700); r.js("()=>document.getElementById('math-room').mathRoom.open('math')"); r.wait(300); r.tap('[data-room-game="count"]'); r.wait(1500)
SHOTS=[home,flight,car,train,room,album,island]
with sync_playwright() as p:
    b=browser(p)
    for name in only:
        w,h,dpr,phone=SIZES[name]; VP[name]=(w,h)
        for i,fn in enumerate(SHOTS):
            r=Run(b,base,name,phone=phone,dpr=dpr,init=play.Z+";try{localStorage.setItem('island-transport:language:v1','zh-Hant')}catch{}"); t=time.time()
            fn(r); r.js("()=>{document.querySelectorAll('.academy-celebrate,.voice-hand,.voice-look,.voice-note').forEach(e=>e.remove())}"); f=f'{out}/{name}-{i+1}.png'; r.p.screenshot(path=f,timeout=120000)
            from PIL import Image; im=Image.open(f).convert('RGB'); assert im.size==(w*dpr,h*dpr),im.size; im.save(f,optimize=True)
            print(name,i+1,fn.__name__,im.size,f'{time.time()-t:.0f}s','錯誤 '+str(r.errs[:3]) if r.errs else '',flush=True); r.close()
    b.close()
