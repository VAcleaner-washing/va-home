
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const read=p=>fs.readFileSync(p,'utf8');
const screenshot=(page,engine,width,state)=>process.env.CI ? page.screenshot({path:`order-ui-evidence/${engine}-${width}-${state}.png`}) : Promise.resolve();
if(process.env.CI)fs.mkdirSync('order-ui-evidence',{recursive:true});
const js=read('js/admin.js'), take=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
const html=read('admin/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'').replace('</head>','<style>'+read('css/core.css')+'\n'+read('css/site-admin.css')+'</style></head>');
const script=take('const statusLabels=','let orders=')+take('const $=s=>','const repeatStatusLabels=')+take('function isCardOrder','function toast(')+take('function renderFocusFilters','function renderStats')+take('function orderSort','async function quickStatus')+take('  $("#orderToggleSearch")?.addEventListener','  ["#reviewSearch"');
(async()=>{
 const make=(id,status,payment_status,created_at)=>({id,client_order_id:id,status,payment_status,created_at,payment_method:'card_online',customer_name:'Синтетична заявка',customer_phone:'000',items:[],total_amount:100});
 const fixture=[make('OLD','awaiting_payment','pending','2020-01-01'),make('ACTIVE','shipped','paid','2026-12-10'),make('CANCELLED','cancelled','expired','2026-12-11'),make('DELIVERED','completed','paid','2026-12-15'),make('CHECK','cancelled','paid','2026-12-16')];
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{for(const width of [320,390,440,1280]){
   const page=await browser.newPage({viewport:{width,height:840},hasTouch:width<800,isMobile:width<800});
   await page.route('**/*',r=>r.abort());await page.setContent(html);
   await page.evaluate(({script,fixture})=>{
    const boot=new Function('orders',script+'\nconst renderStats=()=>renderFocusFilters(),openOrder=id=>window.openedOrder=id,quickStatus=()=>{throw Error("Synthetic settings must not write")};let currentOrderScope="active",currentOrderSmartFilter="all";document.querySelector("#dashboardView").hidden=false;document.querySelector("#loginView").hidden=true;document.querySelectorAll(".admin2-view").forEach(panel=>panel.hidden=panel.id!=="ordersTab");renderOrders();');
    boot(fixture);
   },{script,fixture});
   assert.deepEqual(await page.locator('.admin2-view:visible').evaluateAll(nodes=>nodes.map(n=>n.id)),['ordersTab']);
   const bar=page.locator('#orderScopeFilters'),archive=bar.locator('[data-order-scope=archive]'),active=bar.locator('[data-order-scope=active]');
   const ids=()=>page.locator('#ordersList [data-order]').evaluateAll(nodes=>nodes.map(n=>n.dataset.order));
   assert.deepEqual((await ids()).sort(),['ACTIVE','OLD']);
   assert.equal(await active.getAttribute('aria-pressed'),'true');
   assert.equal(await active.locator('strong').textContent(),'2');
   assert.equal(await archive.locator('strong').textContent(),'3');
   assert.equal(await bar.evaluate(el=>{const b=el.getBoundingClientRect();return b.width>0&&b.left>=0&&b.right<=innerWidth+1&&[...el.querySelectorAll('button')].every(button=>button.getBoundingClientRect().height>=44)}),true);
   await screenshot(page,engine.name(),width,'active-default');
   if(width<800){
    const searches=page.locator('#orderToggleSearch'),filters=page.locator('#orderToggleFilters'),toolbar=page.locator('#orderToolbar');
    assert.equal(await toolbar.isVisible(),false);
    assert.equal(await page.locator('#orderFocusFilters').isVisible(),false);
    assert.equal(await searches.getAttribute('aria-expanded'),'false');
    await filters.focus();await page.keyboard.press('Enter');
    assert.equal(await filters.getAttribute('aria-expanded'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await filters.getAttribute('aria-expanded'),'false');
    assert.equal(await filters.evaluate(el=>el===document.activeElement),true);
    await searches.click(); assert.equal(await page.locator('#orderSearch').isVisible(),true);
    assert.equal(await page.locator('#orderSort').isVisible(),false);
    await page.locator('#orderSearch').fill('OLD'); assert.deepEqual(await ids(),['OLD']);
    await page.locator('#orderSearch').press('Escape'); assert.equal(await searches.getAttribute('aria-expanded'),'false');
    assert.equal(await page.locator('#orderSearchActive').isVisible(),true);
    await searches.click();await page.locator('#orderClearSearch').click();
    assert.equal(await page.locator('#orderSearchActive').isVisible(),false);
    await filters.click(); assert.equal(await page.locator('#orderFocusFilters').isVisible(),true);
    assert.equal(await searches.getAttribute('aria-expanded'),'true');
    await screenshot(page,engine.name(),width,'both-open');
   }else{
    assert.equal(await page.locator('#orderMobileControls').isVisible(),false);
    assert.equal(await page.locator('#orderSearch').isVisible(),true);
    assert.equal(await page.locator('#orderStatusFilter').isVisible(),true);
   }
   await archive.click();
   assert.deepEqual((await ids()).sort(),['CANCELLED','CHECK','DELIVERED']);
   assert.equal(await archive.getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#ordersList [data-quick-status]').count(),0);
   await page.locator('[data-smart-filter=attention]').click();
   assert.deepEqual(await ids(),['CHECK']);
   await page.locator('#ordersList [data-order=CHECK]').click();
   assert.equal(await page.evaluate(()=>window.openedOrder),'CHECK');
   await page.locator('[data-smart-filter=all]').click();
   await page.locator('#orderStatusFilter').selectOption('completed');
   assert.deepEqual(await ids(),['DELIVERED']);
   await page.locator('#orderStatusFilter').selectOption('');
   await page.locator('#orderSearch').fill('CANCELLED');
   assert.deepEqual(await ids(),['CANCELLED']);
   await page.locator('#orderSearch').fill('');
   await page.locator('#orderSort').selectOption('oldest');
   assert.deepEqual(await ids(),['CANCELLED','DELIVERED','CHECK']);
   if(width<800){
    const filters=page.locator('#orderToggleFilters'),searches=page.locator('#orderToggleSearch');
    assert.equal(await page.locator('#orderFilterCount').textContent(),'1');
    await filters.click();assert.equal(await page.locator('#orderSort').isVisible(),false);
    assert.equal(await page.locator('#orderSearch').isVisible(),true);
    await filters.click();await page.locator('#orderClearFilters').click();
    assert.equal(await page.locator('#orderFilterCount').isVisible(),false);
    await page.locator('#orderSort').selectOption('oldest');
    await searches.click();await filters.click();
    assert.equal(await page.locator('#orderToolbar').isVisible(),false);
    assert.equal(await archive.getAttribute('aria-pressed'),'true');
   }
   await page.evaluate(()=>{document.querySelector('#admin2Main').scrollTop=0;window.scrollTo(0,0)});
   if(width<800)assert.ok(await page.locator('#ordersList [data-order]').first().evaluate(el=>el.getBoundingClientRect().top<innerHeight-150),'first archive card fits in initial viewport');
   await screenshot(page,engine.name(),width,'archive');
   await active.click();
   assert.deepEqual(await ids(),['OLD','ACTIVE']);
   await page.close();
  }}finally{await browser.close();}
 }
 console.log('Archive controls, sizing, filters, details and no terminal writes: 8/8 Chromium/WebKit cases');
})().catch(error=>{console.error(error);process.exitCode=1});
