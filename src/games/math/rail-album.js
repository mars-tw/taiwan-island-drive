import './rail-album.css';
import {coach,stopCoach} from '../../shared/coach.js';
import data from './data/trains.json';
import { appUrl } from '../../shared/paths.js';
import { getLanguage } from '../../shared/i18n.js';
import { registerNativeOverlay, speakNative, stopNativeSpeech } from '../../shared/native.js';
import { readSettings } from '../../shared/settings.js';
import { progressStorage } from '../../shared/student-save.js';
import { playChime } from '../../shared/celebrate.js';

const names = [['all','全部','All'],['thsr','高鐵','High speed'],['tra','台鐵','TRA'],['forest','森林','Forest'],['tourism','觀光','Scenic'],['heritage','歷史','History'],['bullet','新幹線','Japan'],['maglev','磁浮','Maglev'],['stars','收藏','Stars']];
const key = 'island-transport:rail-album:v1';
const byId = new Map(data.trains.map(t=>[t.id,t]));
const text=(zh,en)=>getLanguage().startsWith('en')?en:zh;
const el=(tag,cls,s)=>{const node=document.createElement(tag);node.className=cls;if(s!==undefined)node.textContent=s;return node;};
function button(label,click) {
  const b=el('button','rail-btn',label);b.type='button';b.onclick=click;return b;
}
function realPhoto(t) {
  const photo=t.referencePhoto;
  if(photo?.status!=='verified')return el('div','rail-missing',text('實車照待確認','Photo pending'));
  const img=el('img','rail-photo');img.src=appUrl('art/trains/'+photo.path.split('/').pop());
  img.alt=photo.description;img.loading='lazy';img.decoding='async';
  img.onerror=()=>img.replaceWith(el('span','rail-missing',text('照片未載入','No photo')));
  return img;
}
const title=t=>t.displayCardLabel||t.cardLabel||t.name;
function load(){
  try{const d=JSON.parse(progressStorage.getItem(key)||'{}');return {stars:new Set((Array.isArray(d.stars)?d.stars:[]).filter(k=>byId.has(k))),seen:new Set((Array.isArray(d.seen)?d.seen:[]).filter(k=>byId.has(k)))};}catch{return {stars:new Set(),seen:new Set()};}
}
export function createAlbum() {
  const dlg=el('dialog','rail-book');dlg.id='rail-book';document.body.append(dlg);
  let shelf,filter='all',current='',offset=0,returnTo,chapter=[];
  const save=()=>{try{progressStorage.setItem(key,JSON.stringify({seen:[...shelf.seen],stars:[...shelf.stars]}));}catch{/* session keeps working */}};
  const stop=()=>{stopCoach();void stopNativeSpeech()};
  const dismiss=()=>current?grid():dlg.close();
  registerNativeOverlay({isOpen:()=>dlg.open,close:dismiss});
  dlg.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  dlg.addEventListener('close',()=>{stop();returnTo?.focus({preventScroll:true});});
  function header(label){
    const h=el('header','rail-head');const close=button(current?text('‹ 圖鑑','‹ Album'):text('‹ 回家','‹ Home'),dismiss);
    h.append(close,el('h2','',label),el('b','rail-progress',shelf.seen.size+' / '+data.trains.length));
    dlg.replaceChildren(h);dlg.setAttribute('aria-label',label);return close;
  }
  function grid(){
    stop();const last=current;current='';
    header(text('真實火車圖鑑','Real trains'));
    const tabs=el('div','rail-tabs');
    for(const [id,zh,en] of names){
      const b=button(text(zh,en),()=>{filter=id;offset=0;grid()});
      b.setAttribute('aria-pressed',String(filter===id));tabs.append(b);
    }
    const list=el('div','rail-grid');
    chapter=data.trains.filter(t=>filter==='all'||(filter==='stars'?shelf.stars.has(t.id):t.category===filter));
    if(!chapter.length)list.append(el('p','',text('點照片，再按星星收藏喜歡的火車。','Open a train and tap its star.')));
    for(const t of chapter){
      const b=button('',()=>{offset=list.scrollTop;detail(t)});
      b.dataset.train=t.id;b.className='rail-card';
      b.append(realPhoto(t),el('strong','',(shelf.stars.has(t.id)?'★ ':shelf.seen.has(t.id)?'✓ ':'')+title(t)));
      if(t.referencePhoto?.view==='interior')b.append(el('small','',text('車內','Inside')));
      list.append(b);
    }
    dlg.append(tabs,list);
    list.scrollTop=offset;
    tabs.querySelector('[aria-pressed="true"]').scrollIntoView({block:'nearest',inline:'nearest'});
    if(last)list.querySelector('[data-train="'+last+'"]')?.focus({preventScroll:true});
  }
  function detail(t){
    stop();current=t.id;shelf.seen.add(t.id);save();
    const back=header(title(t)),pane=el('div','rail-detail'),paper=el('article','rail-notes');
    const index=chapter.indexOf(t),photo=t.referencePhoto;
    const intro=t.displayIntro||t.intro,fact=t.displayFact||t.fact,note=t.displayNote||t.note;
    const listen=button(text('▶ 聽介紹','▶ Listen in Chinese'),()=>{
      if(readSettings().muted)return;
      coach('rail/'+t.id,true,()=>{
        if(dlg.open && current===t.id && !readSettings().muted)
          void speakNative([intro,fact,note].filter(Boolean).join('。'),{lang:'zh-TW',rate:0.84});
      });
    });
    listen.disabled=readSettings().muted;
    const star=button('',()=>{shelf.stars.has(t.id)?shelf.stars.delete(t.id):shelf.stars.add(t.id);save();mark();if(!readSettings().muted)playChime('tap');});
    function mark(){
      star.textContent=shelf.stars.has(t.id)?text('★ 已收藏','★ Saved'):text('☆ 收藏','☆ Save');
      star.setAttribute('aria-pressed',String(shelf.stars.has(t.id)));
    }
    mark();
    const controls=el('div','rail-actions');controls.append(listen,star);
    paper.append(controls,el('b','',t.operator+' · '+(t.displayModel||t.model)),el('p','',intro),el('p','',fact));
    if(note)paper.append(el('p','',note));
    if(photo?.status==='verified'){
      paper.append(el('p','rail-caption',photo.description));
      const credit=el('details','rail-credits');
      credit.append(el('summary','',text('照片與資料來源','Credits')),el('p','',[photo.fileTitle,photo.author,photo.licenseName,photo.licenseUrl,photo.sourceUrl,photo.modifications,...(t.sources||[])].filter(Boolean).join('\n')));
      paper.append(credit);
    }
    pane.append(realPhoto(t),paper);
    const arrows=el('nav','rail-actions');
    arrows.append(button(text('‹ 上一輛','‹ Prev'),()=>detail(chapter[(index+chapter.length-1)%chapter.length])),el('b','',index+1+' / '+chapter.length),button(text('下一輛 ›','Next ›'),()=>detail(chapter[(index+1)%chapter.length])));
    dlg.append(pane,arrows);
    back.focus({preventScroll:true});
  }
  return ()=>{if(dlg.open)return;returnTo=document.activeElement;shelf=load();offset=0;filter='all';dlg.showModal();grid();coach("album",true);};
}
