# 把每個按鈕、選單、關閉鍵都用真觸控按過。用法：crawl.py <根目錄> <頁> <尺寸,尺寸> [秒數] [zh|en]
import sys,re,time,json; from kit import *
root,path,vps=sys.argv[1],sys.argv[2],sys.argv[3].split(','); budget=float(sys.argv[4]) if len(sys.argv)>4 else 240; lang=sys.argv[5] if len(sys.argv)>5 else 'zh'
SCAN="""()=>{const open=[...document.querySelectorAll('dialog[open]')],cx=document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('dialog[open]');const top=cx||open.at(-1)||document.body;const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'&&+c.opacity>.05&&!e.closest('[inert]')};
const css=e=>{if(e.id)return '#'+CSS.escape(e.id);const d=Object.entries(e.dataset).filter(([k])=>!/i18n/.test(k))[0];const par=e.parentElement?.closest('[id]');let s=e.tagName.toLowerCase();if(d)return (par?'#'+CSS.escape(par.id)+' ':'')+s+'[data-'+d[0].replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+'="'+CSS.escape(d[1])+'"]';let q=e,o=[];while(q&&q!==document.body&&!q.id){o.unshift(q.tagName.toLowerCase()+':nth-of-type('+([...q.parentElement.children].filter(x=>x.tagName===q.tagName).indexOf(q)+1)+')');q=q.parentElement}return (q?.id?'#'+CSS.escape(q.id):'body')+' > '+o.join(' > ')};
const els=[...top.querySelectorAll('button,a[href],summary,input[type=checkbox],select')].filter(vis);const over=[];
if(document.documentElement.scrollWidth>innerWidth+1)over.push('整頁橫向超出 '+document.documentElement.scrollWidth);
const items=els.map(e=>{const r0=e.getBoundingClientRect();e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y),t=(e.getAttribute('aria-label')||e.innerText||e.title||'').trim().replace(/\\s+/g,' ').slice(0,40);const lab=e.closest('label');const ok=!!h&&(e.contains(h)||(lab&&lab.contains(h))||h.contains(e));return {s:css(e),t,tag:e.tagName,dis:!!e.disabled,href:e.getAttribute('href'),w:Math.round(r.width),h:Math.round(r.height),ok,hit:ok?'':(h?h.tagName+'#'+h.id+'.'+String(h.className).slice(0,40):'畫面外 '+Math.round(x)+','+Math.round(y)),clip:e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow!=='visible'&&e.tagName==='BUTTON'}});
return {top:top.id||top.className||top.tagName,view:top.dataset?.view||'',n:open.length,items,over}}"""
srv,base=serve(root); t00=time.time()
with sync_playwright() as p:
    b=browser(p)
    for vp in vps:
        r=Run(b,base,vp,init="try{if(!localStorage.getItem('x-lang')){localStorage.setItem('x-lang','1');localStorage.setItem('island-transport:language:v1','%s')}}catch{}"%('en' if lang=='en' else 'zh-Hant'))
        seen={}; probs={}; taps=0; T=time.time()
        def fresh(trail):
            r.p.goto('about:blank'); r.p.goto(base+path); r.wait(500)
            for s in trail:
                if not r.tap(s,False): return False
                r.wait(330)
            return True
        def sig(st): return st['top']+'|'+st['view']+'|'+','.join(sorted(re.sub(r'\d+','#',i['s']) for i in st['items']))
        def note(k,trail): probs.setdefault(k,' > '.join(trail) or '(開場)')
        def explore(trail,depth):
            global taps
            st=r.js(SCAN); g=sig(st)
            if g in seen: return
            seen[g]=trail
            for o in st['over']: note(o,trail)
            for i in st['items']:
                if not i['ok']: note(f"點不到 {i['s']}「{i['t']}」{i['hit']}",trail)
                if min(i['w'],i['h'])<40 and i['tag'] in('BUTTON','SUMMARY') : note(f"太小 {i['w']}x{i['h']} {i['s']}「{i['t']}」",trail)
                if i['clip']: note(f"字被切 {i['s']}「{i['t']}」",trail)
                if not i['t'] and i['tag']!='SELECT' and i['tag']!='INPUT': note('沒有名稱 '+i['s'],trail)
            if st['n'] and not any(re.search('回|關|×|‹|←|Close|Back|Home|Leave|back|close',i['t']) for i in st['items']): note('對話框沒有離開的按鈕 '+st['top'],trail)
            if depth>=5: return
            groups={}
            for i in st['items']:
                if i['dis'] or not i['ok'] or i['tag']=='SELECT': continue
                k=re.sub(r'"[^"]*"|\(\d+\)|\d+','#',i['s'])
                if groups.get(k,0)>=(3 if depth<2 else 2) and not i['s'].startswith('#'): continue
                groups[k]=groups.get(k,0)+1
                if time.time()-T>budget: note('時間到，後面沒走完',trail); return
                if i['href'] and not i['href'].startswith('#') and i['tag']=='A' and 'room' not in i['s'] and 'back' not in i['s']: continue
                n=len(r.errs)
                if not r.tap(i['s'],False): note(f"重走時點不到 {i['s']}",trail); fresh(trail); continue
                r.wait(330)
                if len(r.errs)>n: note('錯誤 '+r.errs[-1],trail+[i['s']])
                if r.p.url.split('?')[0].rstrip('/')!=(base+path).split('?')[0].rstrip('/'):
                    fresh(trail); continue
                s2=r.js(SCAN)
                if sig(s2)!=g:
                    explore(trail+[i['s']],depth+1)
                    if not fresh(trail): note('走不回來',trail); return
        taps=0; fresh([]); explore([],0)
        print(f'== {path or "首頁"} {vp} {lang} 狀態 {len(seen)} 個，錯誤 {len(r.errs)}，外部連線 {len(set(r.ext))}，{time.time()-T:.0f} 秒',flush=True)
        for k,v in probs.items(): print('  -',k,' @ ',v[-260:],flush=True)
        for e in dict.fromkeys(r.errs): print('  ! ',e,flush=True)
        for e in list(dict.fromkeys(r.ext))[:6]: print('  外部 ',e,flush=True)
        r.close()
    b.close()
