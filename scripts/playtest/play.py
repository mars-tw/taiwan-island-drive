# 開車、開火車、開飛機、安全課、調度課、小島旅程、圖鑑：從新玩家開始真觸控走到完成
# play.py <根目錄> <尺寸,…> <情境,…|all>
import sys,json,time,traceback; from kit import *
if __name__=='__main__': root,vps,names=sys.argv[1],sys.argv[2].split(','),sys.argv[3].split(',')
FFCAR="n=>{const g=window.__islandDrive.game,raf=window.requestAnimationFrame,rr=g.renderer.render;window.requestAnimationFrame=()=>0;g.renderer.render=()=>{};let t=g.lastTime||performance.now();for(let i=0;i<n;i++){t+=50;g.frame(t)}g.renderer.render=rr;window.requestAnimationFrame=raf;return g.getState()}"
FFFLY="n=>{const g=window.__flightSchool.game,raf=window.requestAnimationFrame,w=g.world,rr=w.render;window.requestAnimationFrame=()=>0;w.render=()=>{};let t=g.last;for(let i=0;i<n&&g.mode==='playing';i++){t+=95;g.frame(t)}w.render=rr;window.requestAnimationFrame=raf;g.last=performance.now();return g.getState()}"
FFTRAIN="n=>{const T=window.__trainSchool;for(let i=0;i<n;i++)T.game.update(1/60);return T.game.getState()}"
Z="try{localStorage.getItem('island-transport:language:v1')||localStorage.setItem('island-transport:language:v1','zh-Hant')}catch{}"
def ok(c,m):
    if not c: raise AssertionError(m)
def carReady(r): r.p.wait_for_function("()=>window.__islandDrive&&!document.querySelector('#start-button').disabled",timeout=120000)
def flyReady(r): r.p.wait_for_function("()=>window.__flightSchool&&(!document.querySelector('#start').disabled||window.__flightSchool.game.mode!=='menu')",timeout=120000)
def trainReady(r): r.p.wait_for_function("()=>window.__trainSchool&&document.getElementById('asset-loading').hidden",timeout=120000)
def drive(r,limit=60):
    for _ in range(limit):
        s=r.js(FFCAR,40)
        if s['phase']=='finished': return s
        if s['phase']=='paused': raise AssertionError('開到一半自己暫停')
        # 星星在左或右就轉向，照孩子的玩法
        lat=r.js("()=>{const g=window.__islandDrive.game,n=(g.starLayout||[]).find(s=>!g.collected.has(s.id)&&s.z>g.physics.distance+2);return n?n.lateral-g.physics.lateral:0}")
        if abs(lat)>1.2: r.js("([v,n])=>{const g=window.__islandDrive.game;g.input.steer=v;}",[-1 if lat>0 else 1,0]); r.js(FFCAR,4)
    raise AssertionError('開不到終點 '+json.dumps(s)[:200])
def car(r):
    """新玩家：首頁→交通工具→開汽車→自動油門→終點→下一關→暫停→回選單→選車選路線→再開"""
    r.go(); r.wait(700); r.tap('.math-home-tool:has-text' if 0 else 'body>.academy-nav button:last-of-type',False)
    r.js("()=>0"); r.go('car/index.html?journey=car-1'); carReady(r); r.wait(300)
    ok(r.js("()=>window.__islandDrive.game.phase") in('countdown','running'),'任務沒有自動出發'); r.js(FFCAR,70)
    r.shot(f'car-hud-{r.vp}'); r.tap('#auto-throttle'); s=drive(r); r.wait(300); r.shot(f'car-finish-{r.vp}')
    ok(r.js("()=>!document.querySelector('#finish-overlay').classList.contains('hidden')"),'沒有結算'); st=r.student(); ok(st['sections']['passport']['ratings'].get('car-1'),'護照沒記'); stars=st['sections']['rewards']['car']
    # 切背景再回來，結算還在，星星不會再加一次
    r.js("()=>window.__shell&&(__shell.bg(),__shell.fg())"); r.wait(200); ok(r.js("()=>!document.querySelector('#finish-overlay').classList.contains('hidden')"),'切背景後結算不見'); ok(r.student()['sections']['rewards']['car']==stars,'星星重複加')
    r.tap('#journey-next'); r.wait(900); carReady(r); ok('car-2' in r.p.url,'下一關沒開 '+r.p.url)
    r.js(FFCAR,70); r.tap('#auto-throttle'); r.js(FFCAR,60); r.hold('[data-input=left]',250); r.hold('[data-input=right]',250); r.hold('[data-input=brake]',250)
    r.tap('#pause-button'); r.wait(200); r.shot(f'car-pause-{r.vp}'); d=r.js("()=>window.__islandDrive.game.physics.distance"); r.wait(300); ok(d==r.js("()=>window.__islandDrive.game.physics.distance"),'暫停還在動')
    r.tap('#camera-button',False); r.tap('#resume-button'); r.wait(200); ok(r.js("()=>window.__islandDrive.game.phase")=='running','繼續沒反應')
    r.tap('#auto-throttle'); r.js(FFCAR,20); r.js("()=>window.__shell&&(__shell.bg(),__shell.fg())"); r.wait(150); ok(r.js("()=>window.__islandDrive.game.phase")=='paused','切背景沒暫停')
    r.tap('#resume-button'); r.wait(100); r.tap('#pause-button'); r.wait(100); r.tap('#back-button'); r.wait(400); ok(r.js("()=>window.__islandDrive.game.phase")=='menu','回不到選單'); r.shot(f'car-menu-{r.vp}')
    for sel in ('[data-map=taipei]','[data-vehicle=van]','[data-paint="#cf725b"]','[data-map=alishan]','[data-vehicle=suv]','[data-map=kenting]','[data-vehicle=rally]','[data-map=coast]'):
        r.tap(sel); r.wait(60)
    r.p.wait_for_function("()=>!document.querySelector('#start-button').disabled",timeout=60000); g=r.js("()=>{const g=window.__islandDrive.game;return [g.mapId,g.vehicleId,g.color]}"); ok(g==['coast','rally','#cf725b'],f'連點後選到的不對 {g}')
    r.tap('#settings-button'); r.wait(150); ok(r.js("()=>document.getElementById('settings-dialog').open"),'設定沒開'); r.shot(f'car-settings-{r.vp}'); r.tap('#settings-dialog [data-close]'); r.wait(100); ok(not r.js("()=>document.getElementById('settings-dialog').open"),'設定關不掉')
    r.tap('#source-button',False); r.wait(150)
    if r.js("()=>document.getElementById('source-dialog').open"): r.shot(f'car-about-{r.vp}'); r.tap('#source-dialog [data-close]'); r.wait(100)
    r.tap('#start-button'); r.tap('#start-button',False); r.wait(100); r.js(FFCAR,70); r.tap('#auto-throttle'); r.js(FFCAR,40); ok(r.js("()=>window.__islandDrive.game.physics.distance")>5,'選完車開不動')
def train(r):
    """新玩家：照亮起來的按鈕開四關，結算、切背景、離開"""
    for n,j in enumerate(('train-1','train-2','train-3','train-4')):
        r.go(f'train/index.html?journey={j}'); trainReady(r); r.wait(200); q=None; same=0
        if n==0: r.shot(f'train-hud-{r.vp}')
        for k in range(400):
            s=r.js("()=>{const g=window.__trainSchool.game;return {a:g.childHint(),s:g.getState()}}")
            if s['s']['completed']: break
            if s['a']['action'] and s['a']['action']!=q: r.tap('#'+s['a']['action']); q=s['a']['action']; same=0
            else:
                r.js(FFTRAIN,45); same+=1
                if same>14: q=None; same=0
        ok(s['s']['completed'],f'{j} 照提示走不完 {json.dumps(s,ensure_ascii=False)[:300]}'); r.wait(500); ok(r.js("()=>document.getElementById('result-dialog').open"),'沒有結算'); 
        if n==0: r.shot(f'train-result-{r.vp}')
        ok(r.student()['sections']['passport']['ratings'].get(j),'護照沒記 '+j); stars=r.student()['sections']['rewards']['train']
        r.js("()=>window.__shell&&(__shell.bg(),__shell.fg())"); r.wait(400)
        ok(r.js("()=>document.getElementById('result-dialog').open"),'切到背景再回來，結算不見了，駕駛台按什麼都沒反應'); ok(r.student()['sections']['rewards']['train']==stars,'星星重複加')
    r.tap('#replay'); r.wait(200); ok(not r.js("()=>window.__trainSchool.game.completed"),'再練一次沒反應'); r.tap('#pause'); r.wait(150); r.shot(f'train-pause-{r.vp}')
    # 打包後樣式順序變掉時，橫放的場景只剩一條、暫停按鈕被切掉；要整個看得到才算過
    cut=r.js("()=>{const s=document.querySelector('.scene').getBoundingClientRect();return [...document.querySelectorAll('#pause-overlay b,#pause-overlay button')].filter(e=>e.getClientRects().length).filter(e=>{const q=e.getBoundingClientRect();return q.top<Math.max(0,s.top)-1||q.bottom>Math.min(innerHeight,s.bottom)+1}).map(e=>e.textContent)}"); ok(not cut,f'火車暫停畫面被切掉 {cut}')
    r.tap('#resume'); r.wait(120); r.tap('#settings'); r.wait(150); r.shot(f'train-settings-{r.vp}')
    for sel in ('[data-route=forest]','[data-lesson=lesson3]','#child-mode'): r.tap('#settings-dialog '+sel); r.wait(60)
    r.tap('#start-lesson'); r.wait(300); ok(not r.js("()=>document.getElementById('settings-dialog').open") and r.js("()=>!window.__trainSchool.game.childMode"),'開始這一課沒反應'); r.shot(f'train-advanced-{r.vp}')
    for sel in ('#power','#doors','[data-direction="1"]','#brake-down','#brake-down','#throttle-up','#throttle-up','#horn','#view','#sound','#sound','#emergency','#emergency'): r.tap(sel); r.wait(60)
    if r.at('#help').get('err'): return  # 小螢幕沒有放「說明」這顆
    r.tap('#help'); r.wait(150); ok(r.js("()=>document.getElementById('help-dialog').open"),'說明沒開'); r.shot(f'train-help-{r.vp}'); r.tap('#help-dialog .dialog-close'); r.wait(100); ok(not r.js("()=>document.getElementById('help-dialog').open"),'說明關不掉')
def flight(r):
    """新玩家：四關任務、暫停、返航、七種玩法、手動模式"""
    for n,j in enumerate(('flight-1','flight-2','flight-3','flight-4')):
        r.go(f'flight/index.html?journey={j}'); flyReady(r); r.wait(400); ok(r.js("()=>window.__flightSchool.game.mode")=='playing','任務沒有自動出發 '+j)
        if n==0: r.shot(f'fly-hud-{r.vp}'); r.hold('#child-left',200); r.hold('#child-right',200); r.tap('#pause'); r.wait(150); r.shot(f'fly-pause-{r.vp}'); r.tap('#continue'); r.wait(150)
        for _ in range(60):
            s=r.js(FFFLY,120)
            if s['mode']!='playing': break
        r.wait(400); ok(s['mode']=='result' and s['mission']['complete'],f"{j} 助飛飛不完 {s['mode']} {json.dumps(s['mission'],ensure_ascii=False)[:260]}")
        if n==0: r.shot(f'fly-result-{r.vp}')
        ok(r.student()['sections']['passport']['ratings'].get(j),'護照沒記 '+j); stars=r.student()['sections']['rewards']['flight']; r.js("()=>window.__shell&&(__shell.bg(),__shell.fg())"); r.wait(200); ok(r.js("()=>!document.getElementById('overlay').hidden"),'切背景後結算不見'); ok(r.student()['sections']['rewards']['flight']==stars,'星星重複加')
    r.tap('#home'); r.wait(300); ok(r.js("()=>window.__flightSchool.game.mode")=='menu','回不到飛行計畫'); r.shot(f'fly-menu-{r.vp}')
    for les in ('treasure','mail','tour','takeoff','navigation','landing','free'):
        if les in('takeoff','navigation','landing','free') and not r.js("()=>document.querySelector('.extra-activities').open"): r.tap('.extra-activities summary'); r.wait(150)
        r.tap(f'[data-lesson={les}]'); r.wait(80); r.tap('#start'); r.wait(200); ok(r.js("()=>window.__flightSchool.game.mode")=='playing','沒起飛 '+les)
        for _ in range(60):
            s=r.js(FFFLY,120)
            if s['mode']!='playing' or les=='free' and s['time']>60: break
        if les=='free':
            r.tap('#return-home'); r.wait(100)
            for _ in range(90):
                s=r.js(FFFLY,120)
                if s['mode']!='playing' or s['pilot']['stage']=='parked': break
            ok(s['pilot']['stage']=='parked' and s['mode']=='result',f"返航沒停好、或停好了沒有下一步 {s['pilot']['stage']} {s['mode']} {s['mission']['message']}"); r.wait(300); r.shot(f'fly-parked-{r.vp}')
        else: ok(s['mode']=='result' and s['mission']['complete'],f"{les} 助飛沒完成：{s['mission']['message']} {s['mode']} t={s['time']:.0f}")
        r.wait(150); r.tap('#home'); r.wait(250)
    r.tap('.parent-settings summary'); r.wait(150); r.shot(f'fly-settings-{r.vp}'); r.p.select_option('#pilot-choice','parent'); r.wait(150); r.tap('#start'); r.wait(300); r.shot(f'fly-manual-{r.vp}')
    for sel in ('#instrument-toggle','#view','#flaps','#mute','#mute','#view','#instrument-toggle','#rudder-left','#rudder-right'):
        if sel in('#view','#mute') and r.w<=650 and r.at(sel).get('err'): continue  # 窄的直向手機本來就收起這兩顆（mobile-controls.css，2.54.0 也是）；其他尺寸一定要在
        r.tap(sel); r.wait(80)
    r.hold('#joystick',200); r.hold('#brake',200); r.tap('#pause'); r.wait(120); r.tap('#home'); r.wait(150)
def island(r):
    r.go(); r.wait(700); r.shot(f'home-{r.vp}'); done0=0
    for trip in range(2):
        r.tap('#island-go'); r.wait(350)
        for _ in range(14):
            s=r.student()['sections']['islandTrip']
            if s['stage']==3: break
            v=next(i for i in range(9) if i not in s['tickets']) if s['stage']==0 else s['length'] if s['stage']==1 else s['signal']
            if trip and s['stage']==1:
                r.js("()=>window.__shell&&(__shell.bg(),__shell.fg())"); r.wait(200); ok(r.js("()=>document.getElementById('island-trip').open"),'切到背景回來，小島旅程被關掉')
            r.wait(420); r.tap(f'#island-trip [data-pick="{v}"]'); r.wait(80)
        ok(s['stage']==3 and s['done']==trip+1,f'小島旅程走不完 {s}'); r.shot(f'island-done-{r.vp}'); r.tap('#island-trip [data-island="home"]'); r.wait(200); ok(not r.js("()=>document.getElementById('island-trip').open"),'回家沒反應')
def album(r):
    r.go(); r.wait(700); r.tap('#open-rail-book'); r.wait(500); r.shot(f'album-{r.vp}'); n=r.js("()=>document.querySelectorAll('.rail-card').length"); ok(n==59,f'圖鑑 {n} 張')
    for i in range(9): r.js("i=>document.querySelectorAll('.rail-tabs button')[i].scrollIntoView({inline:'center'})",i); r.tap(f'.rail-tabs button:nth-of-type({i+1})'); r.wait(120)
    r.tap('.rail-tabs button:nth-of-type(1)'); r.wait(150); r.tap('.rail-card'); r.wait(350); r.shot(f'album-one-{r.vp}')
    r.tap('.rail-notes .rail-btn[aria-pressed]'); r.wait(100); ok(len(r.student()['sections']['railAlbum']['stars'])==1,'收藏沒記')
    for _ in range(4): r.tap('nav.rail-actions .rail-btn:last-of-type'); r.wait(150)
    bad=r.js("async()=>{const out=[];for(const i of document.querySelectorAll('.rail-photo')){await i.decode().catch(()=>out.push(i.src))}return out}"); ok(not bad,f'照片壞 {bad}')
    r.tap('.rail-head .rail-btn'); r.wait(200); r.tap('.rail-head .rail-btn'); r.wait(200); ok(not r.js("()=>document.getElementById('rail-book').open"),'圖鑑關不掉')
def dispatch(r):
    r.go(); r.wait(600); r.js("()=>document.getElementById('math-room').mathRoom.open('math')"); r.wait(200); r.tap('[data-room-game="dispatch"]'); r.wait(300)
    for turn in range(2):
        for _ in range(60):
            a=r.student()['sections']['academy']['dispatch']['active']
            if a['phase']=='done': break
            r.p.wait_for_function("()=>document.getElementById('math-lesson').dataset.inTransit!=='true'",timeout=8000)
            btn=r.js("()=>[...document.querySelectorAll('#math-lesson [data-dispatch]:not(:disabled)')].map(b=>b.dataset.dispatch)")
            ph=a['phase']; total=r.js("()=>document.querySelectorAll('#math-lesson [data-passenger]').length")
            go='learn' if 'learn' in btn else 'add' if ph=='load' and 'add' in btn and a['front']<total else 'check' if ph!='split' else None
            if ph=='split':
                want=r.js("()=>document.querySelector('#dispatch-title').textContent"); import re
                r._w=int(re.findall(r'\d+',want)[-1]); go='check' if a['rear']==r._w else 'to-rear' if a['rear']<r._w else 'to-front'
            if ph=='subtract':
                c=[b for b in btn if b not in('check','start')]; r.shot(f'dispatch-sub-{r.vp}')
                go=next((b for b in c if b.endswith(str(a['front']))),None) or 'check'
            r.tap(f'#math-lesson [data-dispatch="{go}"]'); r.wait(150)
            if turn==1 and _==3: r.js("()=>window.__shell&&(__shell.bg(),__shell.fg())"); r.wait(200); ok(r.js("()=>document.getElementById('math-lesson').open"),'切到背景回來，調度課被關掉'); r.tap('#math-resume'); r.wait(150)
        ok(a['phase']=='done',f'調度做不完 {a} {btn} {getattr(r,"_w",None)}'); r.wait(300); r.shot(f'dispatch-done-{r.vp}')
        if turn==0: r.tap('#math-lesson [data-dispatch="start"]'); r.wait(200)
    r.tap('#math-back'); r.wait(200)
def safety(r):
    r.go(); r.wait(600); r.tap('body>.academy-nav .math-home-tool:last-of-type',False); r.wait(300); r.js("()=>document.getElementById('safety-start').click()"); r.wait(400); r.shot(f'safety-{r.vp}')
    for stage in range(3):
        r.tap('#safety-begin'); r.wait(150)
        if stage<2: r.hold('#safety-brake',2600)
        for _ in range(40):
            s=r.js("()=>({next:!document.querySelector('#safety-next').hidden,done:!document.querySelector('#safety-finish').hidden,sig:document.querySelector('#safety-signal').textContent,door:document.querySelector('#safety-door').hidden?null:document.querySelector('#safety-door').textContent,hint:document.querySelector('#safety-hint').textContent})")
            if s['next'] or s['done']: break
            if stage==1 and s['door'] and ('打開' in s['hint'] or '點開門' in s['hint'] or s['sig']=='停穩了 · 可以開門' or s['sig']=='朋友上車了'): r.tap('#safety-door')
            elif stage==2 and r.js("()=>!document.querySelector('#safety-wait').hidden") and '空了' not in s['sig']: r.tap('#safety-wait')
            elif '可以出發' in s['hint'] or '空了' in s['sig'] or '關好' in s['sig']: r.tap('#safety-depart')
            r.wait(350)
        ok(s['next'] or s['done'],f'安全課第 {stage+1} 站過不了 {s}'); 
        if stage==0: r.js("()=>window.__shell&&(__shell.bg(),__shell.fg())"); r.wait(200); ok(r.js("()=>document.getElementById('safety-lesson').open"),'切到背景回來，安全課被關掉')
        if stage<2: r.tap('#safety-next'); r.wait(200)
    r.shot(f'safety-done-{r.vp}'); r.tap('#safety-finish'); r.wait(200); ok(not r.js("()=>document.getElementById('safety-lesson').open"),'安全課關不掉')
def back(r):
    """Android 返回鍵：每一種畫面都按，不會卡住、不會關錯層"""
    r.go(); r.wait(700); B=lambda:(r.js("()=>__shell.back()"),r.wait(250)); O=lambda:r.js("()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.id)")
    for sel in ('#island-go','#open-rail-book','body>.academy-nav [data-open-passport]','#home-settings'):
        r.tap(sel); r.wait(300); ok(O(),'沒開 '+sel); B(); ok(not O(),f'{sel} 返回鍵關不掉 {O()}')
    r.tap('body>.academy-nav .math-home-tool'); r.wait(200); r.tap('[data-room-game="count"]'); r.wait(150); B(); ok(r.js("()=>document.getElementById('math-room').mathRoom.view")=='home','遊戲中按返回沒回遊戲室'); B(); ok(not O(),'遊戲室關不掉')
    r.js("()=>document.getElementById('math-room').mathRoom.open('math')"); r.tap('[data-room-game="dispatch"]'); r.wait(300); r.tap('#math-lesson [data-open-passport]'); r.wait(300); ok(O().__len__()==2,f'護照沒疊上去 {O()}'); B(); ok(O()==['math-lesson'],f'返回鍵關錯層，剩 {O()}'); B(); r.wait(200); B()
    ok(not O(),f'關不完 {O()}'); u=r.p.url; r.js("()=>{window.__mark=1}"); B(); r.wait(500); ok(r.js("()=>window.__mark===1"),'首頁按返回變成重新載入'); ok(r.js("()=>__shell.min")==1,'首頁按返回沒有離開')
ALL={'car':car,'train':train,'flight':flight,'island':island,'album':album,'dispatch':dispatch,'safety':safety,'back':back}
if __name__=='__main__':
    srv,base=serve(root)
    with sync_playwright() as p:
        b=browser(p); fail=0
        for vp in vps:
            for n in (ALL if names==['all'] else names):
                r=Run(b,base,vp,init=Z); t=time.time()
                try: ALL[n](r); msg='過'
                except Exception as e:
                    fail+=1; msg='沒過 '+str(e).split('\n')[0][:420]+' @'+str([x.lineno for x in traceback.extract_tb(e.__traceback__) if 'play.py' in x.filename][-1:]); 
                    try: r.shot(f'FAIL-{n}-{vp}')
                    except Exception: pass
                print(f'{vp} {n} {msg}（{time.time()-t:.0f} 秒）'+(f' 錯誤 {list(dict.fromkeys(r.errs))[:5]}' if r.errs else '')+(f' 外連 {set(r.ext)}' if r.ext else ''),flush=True); r.close()
        b.close(); print('沒過',fail)
