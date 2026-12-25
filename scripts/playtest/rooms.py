# 數學遊戲室每一種玩法真的玩完一輪：rooms.py <根目錄> <尺寸> <年齡,年齡> [玩法,玩法]
import sys,json,time; from kit import *
root,vps,ages=sys.argv[1],sys.argv[2].split(','),sys.argv[3].split(','); only=set(sys.argv[4].split(',')) if len(sys.argv)>4 else None
ROUND="()=>{const r=document.getElementById('math-room').mathRoom?.round;if(!r)return null;const q=r.questions[r.index];return {game:r.game,index:r.index,solved:r.solved,finished:r.finished,q,rot:r.rotations,shares:r.shares,mp:r.explorer?.mazePosition,cells:r.discovery?.mosaicCells,found:r.found?[...r.found]:null}}"
def bfs(q,start):
    cols,D=q['columns'],{'up':(-1,0,1),'right':(0,1,2),'down':(1,0,4),'left':(0,-1,8)}; todo=[(start,[])]; seen={start}
    while todo:
        at,path=todo.pop(0)
        if at==q['finish']: return path
        r,c=divmod(at,cols)
        for n,(dr,dc,bit) in D.items():
            if q['walls'][at]&bit: continue
            to=(r+dr)*cols+c+dc
            if not(0<=r+dr<q['rows'] and 0<=c+dc<cols) or to in seen: continue
            seen.add(to); todo.append((to,path+[n]))
def solve(r,st):
    q=st['q'];g=q['game'];T=lambda s:(r.tap('#math-room '+s),r.wait(60))
    if g in('count','compare','pattern','clock','ticket-sum','bag-drop','empty-seats','missing-car'): T(f'[data-answer="{q["answer"]}"]')
    elif g=='order': [T(f'[data-order="{n}"]') for n in q['answer']]; T('#order-submit')
    elif g=='boarding': [T(f'[data-digit="{d}"]') for d in str(q['answer'])]; T('#boarding-submit')
    elif g=='cargo':
        n=q['answer']
        while n>=5 and r.js("()=>!!document.querySelector('#math-room [data-load=\"5\"]:not(:disabled)')"): T('[data-load="5"]'); n-=5
        for _ in range(n): T('[data-load="1"]')
        T('#cargo-submit')
    elif g=='tracks':
        for i,t in enumerate(q['tiles']):
            if t['kind']!='empty' and i in q['path']:
                for _ in range((t['solution']-st['rot'][i])%4): T(f'[data-rotate="{i}"]')
        T('#tracks-submit')
    elif g=='sharing':
        for i,n in enumerate(q['answer']):
            for _ in range(n): T(f'[data-share="{i}"]')
        T('#sharing-submit')
    elif g=='treasure':
        for i,x in enumerate(q['items']):
            if x==q['target']: T(f'[data-find="{i}"]')
    elif g=='luggage':
        for i,it in enumerate(q['items']):
            T(f'[data-luggage-item="{i}"]'); T(f'[data-luggage-bin="{q["answer"][i]}"]')
        T('#luggage-submit')
    elif g=='maze': [T(f'[data-maze-direction="{d}"]') for d in bfs(q,st['mp'])]
    elif g=='program':
        for d in bfs(q,q['start']): T(f'[data-program-direction="{d}"]')
        T('#program-run'); r.p.wait_for_function("()=>document.getElementById('math-room').mathRoom.round.solved",timeout=20000)
    elif g=='balance':
        n=q['target'];ws=sorted(q['allowedWeights'],reverse=True)
        best={0:[]}
        for v in range(1,n+1):
            o=[best[v-w]+[w] for w in ws if v-w in best]
            if o: best[v]=min(o,key=len)
        for w in best[n]: T(f'[data-balance-weight="{w}"]')
        T('#balance-check')
    elif g=='mosaic':
        for c in q['palette']:
            ix=[i for i,x in enumerate(q['answer']) if x==c['id']]
            if ix: T(f'[data-mosaic-color="{c["id"]}"]'); [T(f'[data-mosaic-cell="{i}"]') for i in ix]
        T('#mosaic-submit')
    elif g=='differences': [T(f'[data-difference-cell="{i}"]') for i in q["differences"]]
    elif g=='tickets':
        W=[w['value'] for w in q['wallet']]
        def assign(k,used):
            if k==len(q['tickets']): return []
            def pick(i,left):
                if left==0: yield []
                for j in range(i,len(W)):
                    if j not in used and W[j]<=left:
                        for rest in pick(j+1,left-W[j]): yield [j]+rest
            for s1 in pick(0,q['tickets'][k]['fare']):
                rest=assign(k+1,used|set(s1))
                if rest is not None: return [s1]+rest
        for k,ws in enumerate(assign(0,set())):
            if len(q['tickets'])>1: T(f'[data-ticket-select="{k}"]')
            for w in ws: T(f'[data-ticket-pay="{w}"]')
        T('#tickets-check')
    else: raise Exception('不會玩 '+g)
srv,base=serve(root)
with sync_playwright() as p:
    b=browser(p)
    for vp in vps:
        for age in ages:
            r=Run(b,base,vp,init="try{localStorage.getItem('island-transport:language:v1')||localStorage.setItem('island-transport:language:v1','zh-Hant')}catch{}"); r.go(); r.wait(500)
            r.js("a=>{const k='island-transport:student:v2',s=JSON.parse(localStorage.getItem(k)||'{\"schemaVersion\":2,\"revision\":0,\"sections\":{}}');s.sections.mathRoom={ageBand:a};localStorage.setItem(k,JSON.stringify(s))}",age); r.go(); r.wait(500)
            r.js("()=>document.getElementById('math-room').mathRoom.open('math')"); r.wait(200); bad=[]; done=[]
            cats=['math','observe','build','life']
            for cat in cats:
                r.tap(f'[data-room-tab="{cat}"]'); r.wait(120)
                games=r.js("()=>[...document.querySelectorAll('#math-room [data-room-game]:not(.room-card-later)')].map(e=>e.dataset.roomGame)")
                for g in games:
                    if only and g not in only: continue
                    try:
                        t0=time.time(); r.tap(f'[data-room-game="{g}"]'); r.wait(200)
                        if r.js("()=>document.getElementById('math-room').mathRoom.view")!='play' : 
                            r.js("()=>{document.querySelector('#rail-play[open] .rp-back')?.click();document.querySelector('#math-lesson[open] #math-back')?.click()}"); r.wait(200)
                            if r.js("()=>document.getElementById('math-room').mathRoom.view")!='home': r.tap('#math-room [data-room=\"back\"]'); r.wait(150)
                            r.tap(f'[data-room-tab="{cat}"]'); r.wait(100); continue
                        before=(r.student()['sections']['mathRoom'].get('stamps') or {}).get(g,0)
                        for n in range(9):
                            st=r.js(ROUND)
                            if n==0:
                                # 先答錯一次、看提示
                                if r.js("()=>!!document.querySelector('#math-room [data-room=\"hint\"]')"): r.tap('#math-room [data-room="hint"]'); r.wait(50)
                                w=[c for c in (st['q'].get('choices') or []) if c!=st['q']['answer']]
                                if w and r.js(f"()=>!!document.querySelector('#math-room [data-answer=\"{w[0]}\"]')"): r.tap(f'#math-room [data-answer="{w[0]}"]'); r.wait(60)
                                ov=r.js("()=>{const o=[];const bod=document.querySelector('#math-room .room-body');if(bod&&bod.scrollWidth>bod.clientWidth+1)o.push('橫向超出 '+bod.scrollWidth+'>'+bod.clientWidth);for(const e of document.querySelectorAll('#math-room button')){const q=e.getBoundingClientRect();if(q.width&&(q.right>innerWidth+1||q.left<-1))o.push('按鈕超出畫面 '+(e.id||JSON.stringify(e.dataset)))}return o}")
                                bad+= [f'{g}: {o}' for o in ov]
                            solve(r,st); r.wait(80); s2=r.js(ROUND)
                            if not s2['solved']: bad.append(f'{g} 第 {n+1} 題答對卻沒過 {json.dumps(st["q"],ensure_ascii=False)[:160]}'); break
                            r.tap('#math-room [data-room="next"]'); r.wait(90); v=r.js("()=>document.getElementById('math-room').mathRoom.view")
                            if v=='finish': break
                        after=r.student()['sections']['mathRoom']['stamps'].get(g,0)
                        if after!=before+1: bad.append(f'{g} 章數 {before}→{after}')
                        # 完成後連點「回去」，不能多蓋章
                        r.tap('#math-room [data-room="back"]'); r.wait(120); done.append(f'{g}({n+1}題 {time.time()-t0:.0f}s)')
                    except Exception as e:
                        bad.append(f'{g} 例外 {str(e)[:260]}'); r.shot(f'room-{vp}-{age}-{g}')
                        r.go(); r.wait(500); r.js("c=>document.getElementById('math-room').mathRoom.open(c)",cat); r.wait(200)
            print(f'== {vp} {age} 玩完 {len(done)} 種；錯誤 {len(r.errs)}；外連 {len(set(r.ext))}',flush=True); print('  ',' '.join(done)); 
            for x in bad+list(dict.fromkeys(r.errs)): print('  -',x,flush=True)
            r.close()
    b.close()
