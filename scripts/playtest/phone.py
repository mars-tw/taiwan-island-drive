# 手機功能實跑：進度備份與升級、唸題目、唸不出來時的示範、返回鍵、來電與切背景、轉向、亂飛
# phone.py <新版資料夾> <尺寸,…> <情境,…|all> [舊版 2.54.0 資料夾]
import sys,json,time,traceback,random; from kit import *; import play
root,vps,names=sys.argv[1],sys.argv[2].split(','),sys.argv[3].split(','); old=sys.argv[4] if len(sys.argv)>4 else None
ok=play.ok; ZH=play.Z; EN="try{localStorage.setItem('island-transport:language:v1','en')}catch{}"
LOCAL="()=>Object.fromEntries(Object.entries(localStorage))"
SECTIONS="()=>JSON.parse(localStorage.getItem('island-transport:student:v2')||'{}')"
BACKUP="()=>JSON.parse(__phone.store['island-transport:student:v2']||'null')"
HAN=r'[\u4e00-\u9fff]'
srv,base=serve(root)
def said(r): return [x['text'] for x in r.js("()=>__phone.spoken")]
def heard(r,since,what,ms=4000):
    """等到又唸了一句（真的走過橋接程式送到手機那一頭）"""
    try: r.p.wait_for_function("n=>__phone.spoken.length>n",arg=since,timeout=ms)
    except Exception: raise AssertionError(f'{what}：沒有聲音')
    return said(r)[-1]
def hand(r,what,ms=5000):
    # 看到和量位置要同一瞬間做，不然電腦慢的時候小手已經示範完收起來了
    try: return r.p.wait_for_function("()=>{const h=document.querySelector('.voice-hand.on')?.getBoundingClientRect();return h?[h.x,h.y,innerWidth,innerHeight]:null}",timeout=ms).json_value()
    except Exception: raise AssertionError(f'{what}：唸不出來，也沒有小手示範')
def drop(old_,new):
    """新版少掉的進度（數字變小、東西不見）"""
    bad=[]
    def walk(a,b,path):
        if isinstance(a,dict):
            if not isinstance(b,dict): bad.append(path); return
            for k,v in a.items(): walk(v,b.get(k),path+'/'+k) if k in b else bad.append(path+'/'+k)
        elif isinstance(a,list):
            if not isinstance(b,list) or len(b)<len(a): bad.append(path)
        elif isinstance(a,bool) or isinstance(a,str): 
            if a!=b: bad.append(f'{path} {a}→{b}')
        elif isinstance(a,(int,float)) and (not isinstance(b,(int,float)) or b<a): bad.append(f'{path} {a}→{b}')
    walk(old_,new,''); return bad
def make_old_save(r):
    """在真的 2.54.0 上玩出一份每一區都有東西的存檔"""
    for n in ('island','safety','album','dispatch','car','train','flight'):
        try: play.ALL[n](r)
        except Exception as e: print('   舊版',n,'玩到',str(e).split('\n')[0][:90],flush=True)
    r.go('flight/index.html?journey=flight-1'); play.flyReady(r); r.wait(800)
    for _ in range(30):
        if r.js(play.FFFLY,120)['mode']!='playing': break
    r.wait(900); r.go(); r.wait(600); r.js("()=>document.getElementById('math-room').mathRoom.open('math')"); r.wait(200)
    r.tap('[data-room="age"]'); r.wait(100); r.tap('[data-room-game="ticket-sum"]'); r.wait(200)
    q=r.js("()=>{const x=document.getElementById('math-room').mathRoom.round;return x.questions[x.index].answer}"); r.tap(f'#math-room [data-answer="{q}"]'); r.wait(150)
    r.go(); r.wait(500); r.tap('#content-start',False); r.wait(200)
    if r.js("()=>!!document.querySelector('#content-r1[open]')"): r.tap('[data-content="crossing"]'); r.wait(200); r.tap('[data-action="begin"]'); r.wait(600); r.tap('#content-back')
def upgrade(r):
    """2.54.0 玩過的手機裝上新版：進度一樣不少，備份馬上補上；之後網頁存檔不見也接得回來"""
    ok(old,'要給舊版資料夾'); srv.root=old; make_old_save(r); r.go(); r.wait(500)
    before=r.js(SECTIONS); ok(r.js(BACKUP) is None,'2.54.0 不應該有備份（真機上寫不進去）')
    out=os.environ.get('SAVE_OUT')
    if out: open(out,'w',encoding='utf8',newline='\n').write(json.dumps(before,ensure_ascii=False,indent=1)+'\n')
    print('   2.54.0 存檔有',', '.join(sorted(before['sections'])),'編號',before['revision'],flush=True)
    srv.root=root; r.errs.clear(); r.go(); r.wait(900); now=r.js(SECTIONS); ok(not drop(before['sections'],now['sections']),f"升級後少了 {drop(before['sections'],now['sections'])[:6]}")
    b=r.js(BACKUP); ok(b and not drop(before['sections'],b['sections']),'升級後第一次打開，備份沒有馬上補上')
    stars=str(sum(before['sections']['rewards'][k] for k in('car','train','flight'))); ok(r.js("()=>document.getElementById('star-total').textContent")==stars,'首頁星星數不對')
    for page in ('car/index.html','train/index.html','flight/index.html',''): r.go(page); r.wait(700)
    now=r.js(SECTIONS); ok(not drop(before['sections'],now['sections']),f"走過每一頁後少了 {drop(before['sections'],now['sections'])[:6]}")
    # 手機把網頁資料清掉，只剩備份
    r.js("()=>localStorage.clear()"); r.go(); r.p.wait_for_function("n=>document.getElementById('star-total')?.textContent===n",arg=stars,timeout=8000); now=r.js(SECTIONS); ok(not drop(before['sections'],now['sections']),f"接回來少了 {drop(before['sections'],now['sections'])[:6]}")
    ok(r.js("()=>sessionStorage.getItem('island-restored')")=='1','接回來之後沒有重開這一頁')
    # 接回來以後繼續玩，新進度蓋得過備份，再清一次也接回最新的
    r.js("()=>document.getElementById('math-room').mathRoom.open('math')"); r.wait(200); r.tap('[data-room="age"]'); r.wait(300); a=r.js(SECTIONS)['sections']['mathRoom']['ageBand']; r.js("()=>localStorage.clear()"); r.go(); r.wait(900); ok(r.js(SECTIONS)['sections']['mathRoom']['ageBand']==a,'第二次接回的不是最新的')
def backups(r):
    """空的、壞掉的、比較舊的備份，都不能蓋掉現在的進度"""
    good={'schemaVersion':2,'revision':40,'sections':{'rewards':{'car':7,'train':5,'flight':3,'best':{'car:car-1':3}}}}; K='island-transport:student:v2'
    def boot(local,backup):
        r.go('support.html'); r.js("([k,v,s])=>{localStorage.clear();sessionStorage.clear();if(v)localStorage.setItem(k,v);window.name=JSON.stringify(s)}",[K,json.dumps(local) if local else None,{K:backup} if backup is not None else {}]); r.go(); r.wait(900)
        return r.js("()=>document.getElementById('star-total').textContent"),r.js(BACKUP)
    old_={**good,'revision':3,'sections':{'rewards':{'car':1,'train':0,'flight':0,'best':{}}}}
    for name,local,backup,stars in (('沒有備份',good,None,'15'),('空的備份',good,json.dumps({'schemaVersion':2,'revision':0,'sections':{}}),'15'),('編號很大但是空的',good,json.dumps({'schemaVersion':2,'revision':9999,'sections':{'rewards':{}}}),'15'),('壞掉的備份',good,'{"schemaVersion":2,"rev','15'),('比較舊的備份',good,json.dumps(old_),'15'),('一樣的備份',good,json.dumps(good),'15'),('只剩備份',None,json.dumps(good),'15'),('備份比較新',old_,json.dumps(good),'15')):
        s,b=boot(local,backup); ok(s==stars,f'{name}：星星變成 {s}'); ok(b and b['sections'].get('rewards',{}).get('car')==7,f'{name}：備份沒有跟上 {b}')
    s,b=boot(good,json.dumps({'schemaVersion':3,'revision':99,'sections':{'rewards':{'car':50}}})); ok(s=='15' and b['schemaVersion']==3,'更新版留下的備份被動到了')
AGE="a=>{const k='island-transport:student:v2',s=JSON.parse(localStorage.getItem(k)||'{\"schemaVersion\":2,\"revision\":0,\"sections\":{}}');s.sections.mathRoom={...s.sections.mathRoom,ageBand:a};localStorage.setItem(k,JSON.stringify(s))}"
def rooms(r,one):
    """三種年齡，每一個遊戲都打開一次"""
    seen=set()
    for age in ('small','medium','large'):
        r.js(AGE,age); r.go(); r.wait(600)
        for cat in ('math','observe','build','life'):
            r.js("c=>document.getElementById('math-room').mathRoom.open(c)",cat); r.wait(150)
            for g in r.js("()=>[...document.querySelectorAll('#math-room .room-cards:first-of-type [data-room-game]:not(.room-card-later)')].map(e=>e.dataset.roomGame)"):
                if g in seen: continue
                seen.add(g); one(g)
                r.js("()=>{document.querySelector('#rail-play[open] .rp-back')?.click();document.querySelector('#math-lesson[open] #math-back')?.click()}"); r.wait(200)
                if r.js("()=>document.getElementById('math-room').mathRoom.view")!='home': r.js("()=>document.querySelector('#math-room [data-room=\"back\"]')?.click()"); r.wait(150)
        r.js("()=>document.getElementById('math-room').mathRoom.close()"); r.wait(150)
    ok(len(seen)>=26,f'只開到 {len(seen)} 種'); print('    遊戲室',len(seen),'種',flush=True)
def voice(r):
    """每一個要聽題目的地方，都真的把句子送到手機去唸"""
    han=play.__dict__.get('LANG')!='en'
    def check(text,where):
        import re
        ok(bool(re.search(HAN,text))==han,f'{where} 唸錯語言：{text}'); print('   ',where,'→',text[:60],flush=True)
    r.go(); r.wait(700); n=len(said(r)); r.tap('#island-go'); check(heard(r,n,'小島旅程'),'小島旅程'); n=len(said(r)); r.tap('[data-island="listen"]'); heard(r,n,'小島旅程再聽'); r.tap('[data-island="home"]'); r.wait(200)
    def one(g):
        n=len(said(r)); r.tap(f'#math-room [data-room-game="{g}"]'); check(heard(r,n,'遊戲室 '+g),'遊戲室 '+g)
        if r.js("()=>document.getElementById('math-room').mathRoom.view")!='play': return
        n=len(said(r)); r.tap('#math-room [data-room="speak"]'); heard(r,n,g+' 喇叭'); n=len(said(r)); r.tap('#math-room [data-room="hint"]'); heard(r,n,g+' 想一想')
        n=len(said(r)); r.js("()=>{__phone.background();__phone.foreground()}"); r.wait(120); r.tap('#math-room [data-room="unpause"]'); heard(r,n,g+' 休息回來')
    rooms(r,one)
    n=len(said(r)); r.js("()=>document.getElementById('safety-start').click()"); check(heard(r,n,'安全課'),'安全課'); n=len(said(r)); r.tap('#safety-begin'); heard(r,n,'安全課開始'); n=len(said(r)); r.hold('#safety-brake',1500); heard(r,n,'安全課煞車'); r.js("()=>document.querySelector('#safety-back').click()"); r.wait(200)
    r.js("()=>document.getElementById('content-start').click()"); r.wait(200); n=len(said(r)); r.tap('[data-content="crossing"]'); check(heard(r,n,'海岸課'),'海岸課'); r.js("()=>document.getElementById('content-back').click()")
    r.go('train/index.html?journey=train-1'); play.trainReady(r); check(heard(r,0,'火車一進來'),'火車')
    n=len(said(r)); r.tap('#child-prepare'); heard(r,n,'火車按了第一顆'); n=len(said(r)); r.js("()=>{__phone.background();__phone.foreground()}"); r.wait(200); r.tap('#resume'); heard(r,n,'火車休息回來')
    r.go('flight/index.html?journey=flight-1'); play.flyReady(r); check(heard(r,0,'飛機',12000),'飛機'); n=len(said(r)); r.js("()=>{__phone.background();__phone.foreground()}"); r.wait(200); r.tap('#continue'); heard(r,n,'飛機休息回來',9000)
    r.go('car/index.html?journey=car-1'); play.carReady(r); r.wait(300); r.js(play.FFCAR,70); r.tap('#auto-throttle')
    for _ in range(260):
        r.js(play.FFCAR,2); r.wait(70)
        if said(r) or r.js("()=>window.__islandDrive.game.phase")!='running': break
    check(heard(r,0,'開車轉彎',300),'開車')
def silent(r):
    """手機沒有語音：每個地方都有小手示範，第一次還有一張請大人幫忙的紙條；小手不會停在答案上"""
    r.go(); r.wait(700); r.tap('#island-go'); hand(r,'小島旅程',8000); ok(r.js("()=>{const n=document.querySelector('.voice-note');return n&&n.getBoundingClientRect().right<=innerWidth&&n.getBoundingClientRect().left>=0}"),'沒有請大人幫忙的紙條，或超出畫面'); r.shot(f'silent-island-{r.vp}'); r.js("()=>document.querySelector('[data-island=home]').click()"); r.wait(200)
    def one(g):
        r.tap(f'#math-room [data-room-game="{g}"]'); hand(r,'遊戲室 '+g); r.wait(900)
        pos=r.js("()=>{const h=document.querySelector('.voice-hand')?.getBoundingClientRect();return h?[h.x,h.y,innerWidth,innerHeight]:null}"); ok(pos is None or -40<pos[0]<pos[2] and -40<pos[1]<pos[3],f'{g} 小手跑出畫面 {pos}')
        if g in('count','order','cargo','mosaic','maze','switch-platform','boarding'): r.shot(f'silent-{g}-{r.vp}')
    rooms(r,one)
    r.js("()=>document.getElementById('safety-start').click()"); hand(r,'安全課'); r.wait(500); r.shot(f'silent-safety-{r.vp}'); r.tap('#safety-begin'); hand(r,'安全課煞車'); r.js("()=>document.querySelector('#safety-back').click()"); r.wait(150)
    r.js("()=>document.getElementById('content-start').click()"); r.wait(200); r.tap('[data-content="crossing"]'); hand(r,'海岸課'); r.js("()=>document.getElementById('content-back').click()")
    r.go('train/index.html?journey=train-1'); play.trainReady(r); hand(r,'火車',8000); r.wait(700); r.shot(f'silent-train-{r.vp}')
def leave(r):
    """返回鍵、來電、切背景、轉向：每個地方都停在原來的地方，回得來、出得去"""
    B=lambda:(r.js("()=>__phone.back()"),r.wait(350))
    for page,ready,phase,resume,menu in (('car/index.html?journey=car-1',play.carReady,"()=>window.__islandDrive.game.phase",'#resume-button','running'),('train/index.html?journey=train-1',play.trainReady,"()=>window.__trainSchool.game.paused?'paused':'running'",'#resume','running'),('flight/index.html?journey=flight-1',play.flyReady,"()=>window.__flightSchool.game.mode",'#continue','playing')):
        r.go(page); ready(r); r.wait(300)
        if 'car' in page: r.js(play.FFCAR,70)
        ok(r.js("()=>['appStateChange','pause','resume','backButton'].every(n=>__phone.listening(n)===1)"),page+' 手機事件沒接上')
        ok(r.js(phase)==menu,f'{page} 沒在開 {r.js(phase)}')
        r.js("()=>__phone.background()"); r.wait(250); ok(r.js(phase)=='paused',page+' 來電或切背景沒暫停'); r.js("()=>__phone.foreground()"); r.wait(500); ok(r.js(phase)=='paused',page+' 回來自己動了'); r.tap(resume); r.wait(250); ok(r.js(phase)==menu,page+' 繼續沒反應')
        w,h=r.w,r.h; r.p.set_viewport_size({'width':h,'height':w}); r.wait(500); ok(r.js("()=>document.documentElement.scrollWidth<=innerWidth+1"),page+' 轉向後超出畫面'); ok(r.js(phase)==menu,page+' 轉向後停了'); r.p.set_viewport_size({'width':w,'height':h}); r.wait(400)
        B(); ok(r.js(phase)=='paused',page+' 返回鍵沒暫停'); ok(page.split('?')[0] in r.p.url,'第一下就離開了'); B(); r.wait(700); ok(r.p.url.rstrip('/')==base.rstrip('/') or r.p.url==base+'index.html',f'第二下沒回首頁 {r.p.url}'); B(); ok(r.js("()=>__phone.minimized")==1,'首頁按返回沒有離開')
def wild(r):
    """真的畫面上亂飛：手指亂拖、亂按，四關都要走到結束；返航一分鐘內停好"""
    rnd=random.Random(7)
    for j in ('flight-1','flight-2','flight-3','flight-4'):
        r.go(f'flight/index.html?journey={j}'); play.flyReady(r); r.wait(300); c=r.ctx.new_cdp_session(r.p); a=r.at('#child-action'); steps=0
        while steps<220:
            x,y=a['x']+rnd.uniform(-60,60),a['y']+rnd.uniform(-45,45); c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':a['x'],'y':a['y'],'id':1}]}); c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y,'id':1}]})
            s=r.js(play.FFFLY,rnd.randint(10,50)); c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); steps+=1
            if s['mode']!='playing': break
            if steps==4: r.shot(f'wild-{j}-{r.vp}')
        c.detach(); ok(s['mode']=='result' and s['mission']['complete'],f"{j} 亂飛 {s['time']:.0f} 秒沒飛完 {s['mission']['passed']}/{s['mission']['total']}"); print(f"    {j} 亂飛 {s['time']:.0f} 秒飛完",flush=True)
    r.wait(300); r.tap('#home'); r.wait(200); r.tap('[data-lesson=treasure]'); r.tap('#start'); r.wait(200); s=r.js(play.FFFLY,80); t=s['time']; r.tap('#return-home'); shots=0
    while True:
        s=r.js(play.FFFLY,6); r.wait(60)
        if s['pilot'].get('cloud') and not shots: r.wait(600); r.shot(f'return-cloud-{r.vp}'); shots=1
        if s['mode']!='playing' or s['time']-t>70: break
    r.wait(400); r.shot(f'return-done-{r.vp}'); ok(s['mode']=='result' and s['time']-t<60,f"返航 {s['time']-t:.0f} 秒 {s['mode']}"); print(f"    返航 {s['time']-t:.0f} 秒停好",flush=True); r.tap('#replay'); r.wait(200); ok(r.js("()=>window.__flightSchool.game.mode")=='playing','再練一次沒反應')
def mash(r):
    """連點不能闖進下一個畫面；數數、裝箱、按數字這些要快的，一下都不能少"""
    # 每一下的時間（點的那一刻／程式收到的那一刻）和落點，沒過的時候印出來看
    r.ctx.add_init_script("{const L=window.__taps=[];for(const t of ['pointerdown','click'])addEventListener(t,e=>{const b=e.target.closest?.('button,a,summary')||e.target;L.push(`${t} ${Math.round(e.timeStamp)}/${Math.round(performance.now())} ${b.id||JSON.stringify(b.dataset||{})||b.tagName} ${e.isTrusted?'':'程式'}${e.detail}`);if(L.length>24)L.shift()},true)}")
    O=lambda:r.js("()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.id)"); room="()=>document.getElementById('math-room').mathRoom.view"
    for gap in (120,220,320,440):
        def home(): r.go(); r.wait(900)
        def fresh(): r.js("()=>localStorage.removeItem('island-transport:student:v2')"); r.js("()=>{window.name=''}"); r.js("()=>{__phone.onStore=null}"); home()
        home(); all_=r.js("()=>{const b=[...document.querySelectorAll('.math-home-tool')];b.forEach((e,i)=>e.dataset.t=i);return b.map(e=>e.textContent)}")
        T=lambda name:f'[data-t="{[i for i,x in enumerate(all_) if name in x][0]}"]'
        mark=lambda:r.js("()=>document.querySelectorAll('.math-home-tool').forEach((e,i)=>e.dataset.t=i)")
        r.mash(T('全部遊戲'),gap); ok(O()==['math-room'] and r.js(room)=='home',f'{gap} 全部遊戲闖進遊戲 {r.js(room)}')
        home(); mark(); r.mash(T('火車圖鑑'),gap); ok(O()==['rail-book'] and r.js("()=>document.querySelectorAll('.rail-card').length")==59,f'{gap} 圖鑑闖進某一台車')
        home(); mark(); r.mash(T('交通工具'),gap); ok(not O(),f'{gap} 交通工具闖進 {O()}')
        home(); r.tap('#home-settings'); r.wait(700); m=r.js("()=>document.getElementById('music-toggle').getAttribute('aria-pressed')"); x=r.js("()=>{const b=[...document.querySelectorAll('#family-dialog button')].find(e=>/×|✕|關/.test(e.textContent+e.getAttribute('aria-label')));b.dataset.x=1;return b.textContent}"); r.mash('[data-x="1"]',gap); ok(not O() and r.js("()=>document.getElementById('music-toggle').getAttribute('aria-pressed')")==m,f'{gap} 關設定時動到音樂')
        home(); mark(); r.mash(T('開飛機'),gap,3); play.flyReady(r); r.wait(300); ok(r.js("()=>window.__flightSchool.game.mode")=='playing' and r.js("()=>window.__flightSchool.game.lesson")=='treasure',f'{gap} 開飛機沒有直接出發')
        r.js(play.FFFLY,30); r.wait(200); r.mash('#return-home',gap); ok(r.js("()=>{const p=window.__flightSchool.game.guidance.pilot;return p.returning||p.stage==='parked'}"),f'{gap} 返航被連點取消')
        r.go('flight/index.html?journey=flight-1'); play.flyReady(r); r.wait(300)
        for _ in range(40):
            if r.js(play.FFFLY,120)['mode']!='playing': break
        r.wait(900); r.mash('#journey-next',gap,5); play.flyReady(r); r.p.wait_for_function("()=>window.__flightSchool.game.mode==='playing'",timeout=60000); ok(r.js("()=>window.__flightSchool.game.lesson")=='mail','第二關不是送信'); ok('flight-2' in r.p.url,r.p.url)
        for _ in range(40):
            if r.js(play.FFFLY,120)['mode']!='playing': break
        r.wait(600); ok(r.student()['sections']['passport']['ratings'].get('flight-2'),f'{gap} 連點下一關後，第二關沒有記進護照')
        r.go('car/index.html?journey=car-1'); play.carReady(r); r.wait(200); r.js(play.FFCAR,70); r.tap('#pause-button'); r.wait(700); before=r.js("()=>window.__islandDrive.getSelected()"); r.mash('#back-button',gap); ok(r.js("()=>window.__islandDrive.getSelected()")==before and r.js("()=>window.__islandDrive.game.phase")=='menu',f'{gap} 回選車時換了東西')
        r.go('train/index.html?journey=train-1'); play.trainReady(r); r.wait(300); r.mash('#pause',gap); ok(r.js("()=>window.__trainSchool.game.paused"),f'{gap} 火車暫停被連點解除'); r.tap('#resume'); r.wait(200); q=None; same=0
        for _ in range(300):
            s=r.js("()=>{const g=window.__trainSchool.game;return {a:g.childHint().action,d:g.completed}}")
            if s['d']: break
            if s['a'] and s['a']!=q: r.tap('#'+s['a']); q=s['a']; same=0
            else:
                r.js(play.FFTRAIN,45); same+=1
                if same>14: q=None; same=0
        r.wait(900); r.mash('#journey-next',gap,5); play.trainReady(r); r.wait(500); ok('train-2' in r.p.url and not r.js("()=>window.__trainSchool.game.controls.power"),f'{gap} 下一關自己動了')
        # 遊戲室：答對的那一下連點，不能跳過「下一題」；下一題連點，不能替孩子選答案
        fresh(); r.js("()=>document.getElementById('math-room').mathRoom.open('math')"); r.wait(700); r.tap('[data-room-game="ticket-sum"]'); r.wait(700); R="()=>{const x=document.getElementById('math-room').mathRoom.round;return {i:x.index,s:x.solved,a:x.questions[x.index].answer,n:x.attempts}}"
        s=r.js(R); ok(s['i']==0 and not s['s'],f'{gap} 測試沒有從第一題開始 {s}'); r.mash(f'#math-room [data-answer="{s["a"]}"]',gap); s=r.js(R); ok(s['i']==0 and s['s'],f'{gap} 答對後連點跳過了 {s}'); r.mash('#math-room [data-room="next"]',gap); s=r.js(R); ok(s['i']==1 and not s['s'] and s['n']==0,f'{gap} 下一題連點選了答案 {s}')
    # 要快的：每 90 毫秒一下，一下都不能少
    r.js(AGE,'large'); r.go(); r.wait(600); r.js("()=>document.getElementById('math-room').mathRoom.open('life')"); r.wait(700); r.tap('[data-room-game="cargo"]'); r.wait(700); a=r.at('#math-room [data-load="1"]')
    for _ in range(6): r.p.touchscreen.tap(a['x'],a['y']); r.wait(90)
    r.wait(200); ok(r.js("()=>document.getElementById('math-room').mathRoom.round.cargo")==6,'快快裝箱漏了')
SIG="""()=>{const s=JSON.parse(localStorage.getItem('island-transport:student:v2')||'{}').sections||{},m=document.getElementById('math-room')?.mathRoom,q=m?.round,d=s.academy?.dispatch?.active,c=document.getElementById('content-r1'),v=id=>{const e=document.getElementById(id);return !!e&&!e.hidden&&e.getClientRects().length>0};
return JSON.stringify({page:location.pathname,open:[...document.querySelectorAll('dialog[open]')].map(x=>x.id),room:m?.view,round:m?.view==='play'&&q?[q.game,q.index,q.solved,q.attempts,q.tone,q.order.length,q.cargo,q.boardingInput]:null,paused:!!document.querySelector('.math-paused'),dispatch:document.querySelector('#math-lesson[open]')?[d?.phase,d?.front,d?.rear]:null,safety:document.querySelector('#safety-lesson[open]')?['safety-begin','safety-next','safety-finish'].filter(v).concat(document.getElementById('safety-hint').textContent.length>0):null,coast:c?.open?[c.dataset.kind,c.dataset.stage,c.dataset.phase]:null,rail:document.querySelector('#rail-play[open]')?.dataset.level||null,music:document.getElementById('music-toggle')?.getAttribute('aria-pressed'),rides:!document.body.hasAttribute('data-math-home'),book:document.querySelectorAll('.rail-card').length})}"""
def single(r):
    """連點跟只按一下，結果要一模一樣：每一個會打開、關掉、換畫面的按鈕"""
    mk="()=>document.querySelectorAll('.math-home-tool').forEach(e=>e.dataset.t=e.textContent)"
    T=lambda n:f'[data-t="{n}"]'; rm=lambda s:'#math-room '+s; G=lambda g:rm(f'[data-room-game="{g}"]')
    allg=[T('全部遊戲')]; cat=lambda c:allg+[rm(f'[data-room-tab="{c}"]')]
    solve="()=>{const q=document.getElementById('math-room').mathRoom.round;return `#math-room [data-answer=\"${q.questions[q.index].answer}\"]`}"
    X="()=>{const b=[...document.querySelectorAll('#family-dialog button')].find(e=>/×/.test(e.textContent));b.dataset.x=1;return '[data-x=\"1\"]'}"
    cases={'首頁 全部遊戲':([],allg[0]),'首頁 圖鑑':([],T('火車圖鑑')),'首頁 交通工具':([],T('交通工具')),'首頁 出發':([],'#island-go'),'首頁 設定':([],'#home-settings'),'首頁 學生證':([],'body>.academy-nav [data-open-passport]'),'設定 ×':(['#home-settings'],X),'設定好了':(['#home-settings'],'.done-button'),'首頁圖卡':([],'[data-quick-math]'),
     '遊戲室 車票加一加':(allg,G('ticket-sum')),'遊戲室 上車下車':(allg,G('boarding')),'遊戲室 時刻表':(allg,G('platform-timetable')),'遊戲室 海風站':(allg,G('boarding-count')),'遊戲室 分車':(allg,G('dispatch')),'遊戲室 數數看':(allg,G('count')),'遊戲室 迷宮':(cat('build'),G('maze')),'遊戲室 裝箱':(cat('life'),G('cargo')),'遊戲室 集章冊':(allg,rm('[data-room="stamps"]')),
     '集章冊 回去':(allg+[rm('[data-room="stamps"]')],rm('[data-room="back"]')),'題目 回遊戲室':(allg+[G('count')],rm('[data-room="back"]')),'題目 暫停':(allg+[G('count')],rm('[data-room="pause"]')),'暫停 回學院':(allg+[G('count'),rm('[data-room="pause"]')],'#math-room .math-paused [data-room="close"]'),'暫停 繼續玩':(allg+[G('count'),rm('[data-room="pause"]')],rm('[data-room="unpause"]')),
     '答對':(allg+[G('ticket-sum')],solve),'下一題':(allg+[G('ticket-sum'),solve],rm('[data-room="next"]')),'海風站 回去':(allg+[G('boarding-count')],'#rail-play .rp-back'),'分車 知道了':(allg+[G('dispatch')],'[data-dispatch="learn"]'),'分車 回去':(allg+[G('dispatch')],'#math-back'),'分車 暫停':(allg+[G('dispatch')],'#math-pause'),
     '安全課':([T('交通工具')],'#safety-start'),'安全課 開始這一站':([T('交通工具'),'#safety-start'],'#safety-begin'),'海岸課':([T('交通工具')],'#content-start'),'海岸課 路口':([T('交通工具'),'#content-start'],'[data-content="crossing"]'),'海岸課 一起出發':([T('交通工具'),'#content-start','[data-content="crossing"]'],'[data-action="begin"]'),'圖鑑 一張':([T('火車圖鑑')],'.rail-card'),'圖鑑 回去':([T('火車圖鑑'),'.rail-card'],'.rail-head .rail-btn')}
    bad=[]; r.go()
    for name,(trail,sel) in cases.items():
        if len(bad)>=5: print('    已經五種不一樣，先不往下試',flush=True); break
        def go():
            r.js("()=>localStorage.removeItem('island-transport:student:v2')"); r.js("()=>{window.name=''}"); r.js("()=>{__phone.onStore=null}"); r.go(); r.js(AGE,'medium'); r.js("()=>sessionStorage.removeItem('island-last-tap')"); r.go(); r.wait(700); r._tap=None; r.js(mk)
            for s in trail: s=r.js(s) if s.startswith('()') else s; r.tap(s); r.wait(750)
            return r.js(sel) if sel.startswith('()') else sel
        try:
            s=go(); r.tap(s); r.wait(1700); want=json.loads(r.js(SIG))
            for gap in (120,250,440):
                s=go(); r.mash(s,gap,3); r.wait(900); got=json.loads(r.js(SIG))
                if got!=want: bad.append(f'{name} {gap}：'+'、'.join(f'{k} {want[k]}→{got[k]}' for k in want if want[k]!=got[k])[:200]); print('    - '+bad[-1],flush=True)
        except Exception as e: bad.append(f'{name} 例外 {str(e)[:160]}'); print('    - '+bad[-1],flush=True)
    ok(not bad,f'{len(bad)} 種連點跟只按一下不一樣'); print(f'    {len(cases)} 個按鈕 × 3 種間隔都跟只按一下一樣',flush=True)
def small(r):
    """這一輪順手修的：交通工具的 ♪ ▶ 按得到、設定的字夠大、圖鑑用語"""
    r.go(); r.wait(800); r.js("()=>document.querySelectorAll('.math-home-tool').forEach(e=>e.dataset.t=e.textContent)"); r.tap('[data-t="交通工具"]'); r.wait(800); r.shot(f'rides-{r.vp}')
    for s in ('#music-toggle','#coach-listen','#home-settings','.language-toggle'): a=r.at(s); ok(a.get('ok') and a['w']>=44 and a['x']+a['w']/2<=r.w+1,f'交通工具畫面按不到 {s} {a}')
    r.tap('#home-settings'); r.wait(700); tiny=r.js("()=>[...document.querySelectorAll('#family-dialog small,#family-dialog p,#family-dialog span')].filter(e=>e.getClientRects().length&&e.textContent.trim()&&parseFloat(getComputedStyle(e).fontSize)<13).map(e=>getComputedStyle(e).fontSize+' '+e.textContent.slice(0,12))"); r.shot(f'settings-{r.vp}'); ok(not tiny,f'設定的字太小 {tiny}')
    # 標題和學生證的字不能被切掉（英文比較長）
    cut="s=>{const e=[...document.querySelectorAll(s)].find(x=>x.getClientRects().length);if(!e)return '找不到 '+s;const b=e.getBoundingClientRect(),k=[...e.querySelectorAll('span')].filter(x=>x.getClientRects().length).some(x=>x.getBoundingClientRect().bottom>b.bottom+1);return e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+2||k?`${s} 被切掉：${e.textContent.trim()}`:''}"
    find="g=>{const m=document.getElementById('math-room').mathRoom;for(const c of ['math','build','life']){m.open(c);const b=[...document.querySelectorAll('#math-room [data-room-game]')].find(e=>e.dataset.roomGame===g);if(b){b.click();return true}}return false}"
    for g,s in (('boarding-count','#rail-play h1'),('platform-timetable','#rail-play h1'),('order','#math-room .room-bar-title'),('dispatch','#math-lesson .passport-open')):
        r.go(); r.wait(700); ok(r.js(find,g),f'找不到遊戲 {g}'); r.wait(1500); r.shot(f'title-{g}-{r.vp}'); bad=r.js(cut,s); ok(not bad,bad)
    r.go(); r.wait(700); r.js("()=>document.getElementById('safety-start').click()"); r.wait(1200); r.shot(f'title-safety-{r.vp}'); bad=r.js(cut,'#safety-lesson .passport-open'); ok(not bad,bad)
    r.go('car/index.html'); play.carReady(r); r.wait(700); r.shot(f'carmenu-{r.vp}')
    if r.vp=='tab':
        blank=r.js("()=>{const p=document.querySelector('.vehicle-panel'),b=p.getBoundingClientRect(),k=[...p.children].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());return b.height-(Math.max(...k.map(x=>x.bottom))-Math.min(...k.map(x=>x.top)))}"); ok(blank<60,f'選車的白框空了 {blank}')
def once(r):
    """安裝包玩一次：帶著 2.54.0 的存檔打開、題目會唸、開一次飛機、進度還在"""
    save=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../tests/native/fixtures/save-2.54.0.json'),encoding='utf8')); K='island-transport:student:v2'
    r.go('support.html'); r.js("([k,v])=>{localStorage.clear();sessionStorage.clear();localStorage.setItem(k,v)}",[K,json.dumps(save)])
    def kept(when):
        lost=drop(save['sections'],r.js(SECTIONS)['sections']); ok(not lost,f'{when} 少了 {lost[:5]}'); ok(not (b:=drop(save['sections'],(r.js(BACKUP) or {}).get('sections',{}))),f'{when} 備份少了 {b[:5]}')
    r.go(); r.wait(1500); stars=str(sum(save['sections']['rewards'][k] for k in('car','train','flight'))); ok(r.js("()=>document.getElementById('star-total').textContent")==stars,'星星數不對'); kept('更新後第一次打開'); r.shot(f'once-home-{r.vp}'); print('    舊存檔還在，星星',stars,flush=True)
    r.js("()=>document.querySelectorAll('.math-home-tool').forEach(e=>e.dataset.t=e.textContent)"); r.tap('[data-t="全部遊戲"]'); r.wait(900); n=len(said(r)); r.tap('[data-room-game="ticket-sum"]'); print('    題目唸了：',heard(r,n,'車票加一加'),flush=True); r.wait(600); r.shot(f'once-room-{r.vp}')
    r.go(); r.wait(1200); r.js("()=>document.querySelectorAll('.math-home-tool').forEach(e=>e.dataset.t=e.textContent)"); r.tap('[data-t="交通工具"]'); r.wait(900); r.shot(f'once-rides-{r.vp}')
    r.go(); r.wait(1200); r.js("()=>document.querySelectorAll('.math-home-tool').forEach(e=>e.dataset.t=e.textContent)"); r.tap('[data-t="開飛機"]'); play.flyReady(r); print('    飛機唸了：',heard(r,0,'飛機',12000),flush=True)
    for _ in range(80):
        f=r.js(play.FFFLY,120)
        if f['mode']!='playing': break
    r.wait(700); ok(f['mode']=='result' and f['mission']['complete'],'飛機沒有飛完'); r.shot(f'once-fly-{r.vp}'); print('    飛機飛完：',f['mission']['message'],flush=True)
    r.go(); r.wait(1000); kept('飛完回首頁')
ALL={'once':(once,{}),'mash':(mash,{}),'single':(single,{}),'small':(small,{}),'upgrade':(upgrade,{}),'backups':(backups,{}),'voice':(voice,{}),'voice-ios':(voice,{'phone':'ios'}),'silent':(silent,{'voices':[]}),'leave':(leave,{}),'leave-ios':(leave,{'phone':'ios'}),'wild':(wild,{})}
if __name__=='__main__':
    os.makedirs(W,exist_ok=True)
    with sync_playwright() as p:
        b=browser(p); fail=0; lang=os.environ.get('PLAYTEST_LANG','zh'); play.LANG=lang
        for vp in vps:
            for n in (ALL if names==['all'] else names):
                fn,options=ALL[n]; srv.root=root; r=Run(b,base,vp,init=EN if lang=='en' else ZH,**options); t=time.time()
                try: fn(r); msg='過'
                except Exception as e:
                    if n=='mash':
                        try: print('    '+'\n    '.join(r.js('()=>window.__taps||[]')),flush=True)
                        except Exception: pass
                    fail+=1; msg='沒過 '+str(e).split('\n')[0][:420]+' @'+str([x.lineno for x in traceback.extract_tb(e.__traceback__) if x.filename.endswith(('phone.py','play.py'))][-2:])
                    try: r.shot(f'FAIL-{n}-{vp}')
                    except Exception: pass
                errs=[e for e in dict.fromkeys(r.errs)]
                print(f'{vp} {lang} {n} {msg}（{time.time()-t:.0f} 秒）'+(f' 錯誤 {errs[:6]}' if errs else '')+(f' 外連 {set(r.ext)}' if r.ext else ''),flush=True); fail+=bool(r.ext); r.close()
        b.close(); print('沒過',fail); sys.exit(bool(fail))
