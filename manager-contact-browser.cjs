const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const main=fs.readFileSync('js/main.js','utf8');
const start=main.indexOf('  function renderHeader('),end=main.indexOf('  function ',main.indexOf('  function renderFooter(',start)+20);
const helpers=main.slice(main.indexOf('  const NAV_ITEMS'),start);
const admin=fs.readFileSync('js/admin.js','utf8');
const render=admin.slice(admin.indexOf('function renderSettings(){'),admin.indexOf('function auditEntityLabel'));
const url='https://t.me/AnanassyAnn';
const css=fs.readFileSync('css/core.css','utf8')+'\n'+fs.readFileSync('css/site-info.css','utf8');
const contacts=fs.readFileSync('contacts.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'').replace('</head>','<style>'+css+'</style></head>');

// The public drawer must retain all six destinations and paired, accessible rows.
async function verifyDrawer(browser, engine) {
 const html='<!doctype html><html lang="uk"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/core.css"><link rel="stylesheet" href="/css/site-home.css"><link rel="stylesheet" href="/css/responsive-core.css"><script defer src="/js/main.js"></script></head><body><div data-active="home" data-root="" id="site-header"></div><main id="main-content"></main><div id="site-footer" data-root=""></div></body></html>';
 const fixture='http://vahome-fixture.test';
 const allowed=new Map([
  ['/css/core.css','text/css'],['/css/site-home.css','text/css'],
  ['/css/responsive-core.css','text/css'],['/js/main.js','text/javascript']
 ]);
 const destinations=['account.html','tel:+380953919569','mailto:vahome.aroma@gmail.com','guides/yak-korystuvatis-dyfuzorom.html','https://instagram.com/va_home.aroma','https://t.me/AnanassyAnn'];
 for(const [width,height] of [[320,568],[390,667],[390,844],[440,956],[768,1024],[1023,768],[1440,900]]) {
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  try {
   await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin!==fixture)return r.abort();
    if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html});
    if(allowed.has(u.pathname))return r.fulfill({contentType:allowed.get(u.pathname),body:fs.readFileSync(u.pathname.slice(1),'utf8')});
    return r.abort();
   });
   await p.goto(fixture+'/',{waitUntil:'load'});
   const menu=p.locator('#mobileMenu'), footer=menu.locator('.mobile-menu__footer'), links=footer.locator('a'), toggle=p.locator('#burgerToggle');
   assert.deepEqual(await links.evaluateAll(es=>es.map(e=>e.getAttribute('href'))),destinations);
   if(width>=1024) {
    assert.equal(await menu.evaluate(e=>getComputedStyle(e).display),'none');
   } else {
    await toggle.click();
    await p.locator('#mobileMenu.is-open').waitFor();
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    // Give tall phones more reading room without changing compact/desktop layouts.
    const spacing=await menu.evaluate(e=>{
     const n=e.querySelector('.mobile-menu__nav'), links=[...n.querySelectorAll('a')];
     const gap=parseFloat(getComputedStyle(n).rowGap), rem=parseFloat(getComputedStyle(document.documentElement).fontSize);
     const pitch=links[1].getBoundingClientRect().top-links[0].getBoundingClientRect().top;
     return {gap,rem,pitch,count:links.length,scroll:e.scrollHeight-e.clientHeight,svh:CSS.supports('height','1svh')};
    });
    assert.equal(spacing.count,8);
    if(width<=760){
     const expected=spacing.svh?Math.min(.85*spacing.rem,Math.max(.35*spacing.rem,.04*height-1.4*spacing.rem)):.35*spacing.rem;
     assert.ok(Math.abs(spacing.gap-expected)<.2,engine+' '+width+'x'+height+' expected adaptive gap '+JSON.stringify(spacing));
     if(height>=844)assert.ok(spacing.scroll<=1,engine+' '+width+'x'+height+' unexpected drawer scrolling');
    }

    const g=await footer.evaluate(f=>{
     const rect=e=>{const r=e.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom,h:r.height}};
     return {footer:rect(f),nav:rect(f.previousElementSibling),links:[...f.querySelectorAll('a')].map(a=>({box:rect(a),align:getComputedStyle(a).textAlign,scroll:a.scrollWidth,client:a.clientWidth}))};
    });
    const ls=g.links, label=engine+' '+width+'x'+height;
    for(const i of [0,2,4]) {
     assert.ok(Math.abs(ls[i].box.t-ls[i+1].box.t)<1,label+' paired row '+i);
     assert.ok(Math.abs(ls[i].box.l-ls[0].box.l)<1&&ls[i].align==='left',label+' left '+i);
     assert.ok(Math.abs(ls[i+1].box.r-ls[1].box.r)<1&&ls[i+1].align==='right',label+' right '+i);
     assert.ok(ls[i].box.r<=ls[i+1].box.l,label+' horizontal separation '+i);
    }
    assert.ok(g.nav.b<=g.footer.t+1,label+' navigation overlap');
    for(let i=0;i<ls.length;i++) {
     assert.ok(ls[i].box.h>=43.9&&ls[i].scroll<=ls[i].client+1,label+' touch/overflow '+i);
     const a=links.nth(i);
     await a.scrollIntoViewIfNeeded();
     assert.ok(await a.evaluate(e=>{
      const r=e.getBoundingClientRect(), x=r.left+r.width/2, y=Math.max(0,Math.min(innerHeight-1,r.top+r.height/2));
      const t=document.elementFromPoint(x,y);
      return !!t&&e.contains(t);
     }),label+' hit target '+i);
    }
    await p.locator('#mobileMenuClose').click();
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    await toggle.click();
    await p.locator('#mobileMenu.is-open').waitFor();
    await p.locator('#mobileMenuClose').click();
   }
   console.log(engine,width,height,'PASS public drawer footer');
  } finally { await p.close(); }
 }
}

(async()=>{for(const engine of [chromium,webkit]){const b=await engine.launch();try{await verifyDrawer(b,engine.name());for(const width of [320,390,1280]){
 const p=await b.newPage({viewport:{width,height:900}});await p.route('**/*',r=>r.abort());await p.setContent(contacts);
 await p.evaluate('(()=>{'+helpers+main.slice(start,end)+';document.querySelector("#site-header").innerHTML=renderHeader("","contacts");document.querySelector("#site-footer").innerHTML=renderFooter("");document.querySelectorAll(".reveal").forEach(e=>e.classList.add("is-visible"));})()');
 const card=p.locator('.contact-card[href="'+url+'"]');assert.equal(await card.count(),1);assert.equal(await card.locator('strong').innerText(),'Менеджер VA HOME');assert.equal(await p.locator('.footer-col--contact a[href="'+url+'"]').count(),1);assert.equal(await p.locator('.mobile-menu__footer a[href="'+url+'"]').count(),1);
 let g=await card.evaluate(e=>({width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right,scroll:e.scrollWidth,client:e.clientWidth}));assert.ok(g.right<=width+1&&g.scroll<=g.client+2,JSON.stringify(g));
 await p.setContent('<style>'+fs.readFileSync('css/site-admin.css','utf8')+'</style><div id="settingsGrid"></div>');
 await p.evaluate('(()=>{const $=s=>document.querySelector(s),paymentSettings=[],orders=[],repeatCampaigns=[],esc=x=>x,shortDate=()=>"—",renderAdminAudit=()=>{},refreshPushSettings=()=>Promise.resolve();'+render+';renderSettings()})()');
 const a=p.locator('#settingsGrid a[href="'+url+'"]');assert.equal(await a.count(),1);assert.equal(await a.innerText(),'@AnanassyAnn ↗');assert.equal(await a.getAttribute('target'),'_blank');
 console.log(engine.name(),width,'PASS contacts, footer/menu, admin link');await p.close();
 }}finally{await b.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
