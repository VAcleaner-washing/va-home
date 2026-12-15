// Isolated browser test using the real admin shell and CSS. No auth/backend calls.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const source=fs.readFileSync('js/admin.js','utf8');
const init=source.slice(source.indexOf('function initAdminStandaloneViewport(){'),source.indexOf('function initManualViewport(){'));
const css=fs.readFileSync('css/core.css','utf8')+'\n'+fs.readFileSync('css/site-admin.css','utf8');
let html=fs.readFileSync('admin/index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'').replace('<section hidden="" id="dashboardView">','<section id="dashboardView">');
html=html.replace('</head>','<style>'+css+'</style></head>');
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{
   for(const width of [320,390,440]){
    const page=await browser.newPage({viewport:{width,height:956},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});
    await page.route('**/*',r=>r.abort());await page.setContent(html);
    await page.evaluate(()=>{document.getElementById('loginView')?.setAttribute('hidden','');Object.defineProperty(navigator,'standalone',{value:true});Object.defineProperty(window.screen,'width',{value:innerWidth});Object.defineProperty(window.screen,'height',{value:956})});
    await page.evaluate('(()=>{'+init+'\ninitAdminStandaloneViewport();})()');
    const geometry=()=>page.evaluate(()=>{const nav=document.querySelector('.admin2-mobile-nav').getBoundingClientRect(),main=document.querySelector('.admin2-main').getBoundingClientRect();return {bottom:nav.bottom,top:nav.top,mainBottom:main.bottom,position:getComputedStyle(document.querySelector('.admin2-mobile-nav')).position}});
    const initial=await geometry();assert.equal(initial.position,'relative');assert.ok(Math.abs(initial.bottom-956)<=1,JSON.stringify(initial));assert.ok(initial.mainBottom<=initial.top+1);
    await page.evaluate(()=>{Object.defineProperty(window,'innerHeight',{configurable:true,value:590});Object.defineProperty(document.documentElement,'clientHeight',{configurable:true,value:590});Object.defineProperty(window.visualViewport,'height',{configurable:true,value:590});window.dispatchEvent(new Event('pageshow'));});
    const resume=await geometry();assert.deepEqual(resume,initial);
    await page.evaluate(()=>{delete window.innerHeight;delete document.documentElement.clientHeight;delete window.visualViewport.height;window.dispatchEvent(new Event('resize'))});
    assert.deepEqual(await geometry(),initial);
    console.log(engine.name(),width,'PASS stable bottom after stale geometry');
    await page.close();
   }
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
