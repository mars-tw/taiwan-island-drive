import { isNativeBuild } from './native.js';

export function linkPolicy(href,base,{native=false,download=false}={}){
 try{const url=new URL(href,base),origin=new URL(base);if(!['http:','https:','capacitor:','ionic:','mailto:','tel:'].includes(url.protocol))return {kind:'blocked',url:url.href};const external=url.protocol!==origin.protocol||url.host!==origin.host;const file=download||/\/downloads\/|\.(zip|blend|glb|apk|aab|ipa)(?:$|\?)/i.test(url.pathname);return {kind:external?'external':file?'download':'internal',url:url.href,nativeBlocked:native&&(external||file)};}catch{return {kind:'blocked',url:String(href||'')};}
}

// In the installed game keep navigation inside the packaged pages. No
// interception of buttons, form controls, motion permissions or difficulty.
export function installLocalLinks() {
  if (typeof document === 'undefined') return;
  const native = isNativeBuild();
  function blocked(link) {
    const rule = linkPolicy(link.getAttribute('href'), document.baseURI,
      {native, download:link.hasAttribute('download')});
    return rule.kind === 'blocked' || rule.nativeBlocked;
  }
  function check(link) {
    if (!link.matches('a[href]') || !blocked(link)) return;
    link.removeAttribute('href');
    link.removeAttribute('download');
    link.removeAttribute('target');
    link.setAttribute('aria-disabled','true');
    link.removeAttribute('tabindex');
  }
  function scan(el) {
    if (el.nodeType !== 1) return;
    check(el);
    el.querySelectorAll('a[href]').forEach(check);
  }
  scan(document.body);
  new MutationObserver(records => {
    for (const r of records) {
      if (r.type === 'attributes') check(r.target);
      else r.addedNodes.forEach(scan);
    }
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['href','download','target']});
  for (const eventName of ['click','auxclick','contextmenu']) {
    document.addEventListener(eventName, event => {
      const link = event.target.closest?.('a[href]');
      if (link && blocked(link)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },true);
  }
}
