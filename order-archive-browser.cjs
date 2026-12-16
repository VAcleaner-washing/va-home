
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const read=p=>fs.readFileSync(p,'utf8');
const js=read('js/admin.js'), take=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
const html=read('admin/index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'').replace('</head>','<style>'+read('css/core.css')+'\n'+read('css/site-admin.css')+'</style></head>');
const script=take('const statusLabels=','let orders=')+take('const $=s=>','const repeatStatusLabels=')+take('function isCardOrder','function toast(')+take('function renderFocusFilters','function renderStats')+take('function orderSort','async function quickStatus')+take('  ["#orderSearch","#orderStatusFilter","#orderSort"]','  ["#reviewSearch"');
(async()=>{
 const make=(id,status,payment_status,created_at)=>({id,client_order_id:id,status,payment_status,created_at,payment_method:'card_online',customer_name:'Синтетична заявка',customer_phone:'000',items:[],total_amount:100});
 const fixture=[make('OLD','awaiting_payment','pending','2020-01-01'),make('ACTIVE','shipped','paid','2026-12-10'),make('CANCELLED','cancelled','expired','2026-12-11'),make('DELIVERED','completed','paid','2026-12-15'),make('CHECK','cancelled','paid','2026-12-16')];
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{for(const width of [320,390,440,1280]){
   const page=await browser.newPage({viewport:{width,height:840},hasTouch:width<800,isMobile:width<800});
   await page.route('**/*',r=>r.abort());await page.setContent(html);
   await page.evaluate(({script,fixture})=>{
    const boot=new Function('orders',script+'\nconst renderStats=()=>renderFocusFilters(),openOrder=id=>window.openedOrder=id,quickStatus=()=>{throw Error("Synthetic settings must not write")};let currentOrderScope="active",currentOrderSmartFilter="all";document.querySelector("#dashboardView").hidden=false;document.querySelector("#loginView").hidden=true;document.querySelector("#ordersTab").hidden=false;renderOrders();');
    boot(fixture);
   },{script,fixture});
   const bar=page.locator('#orderScopeFilters'),archive=bar.locator('[data-order-scope=archive]'),active=bar.locator('[data-order-scope=active]');
   const ids=()=>page.locator('#ordersList [data-order]').evaluateAll(nodes=>nodes.map(n=>n.dataset.order));
   assert.deepEqual((await ids()).sort(),['ACTIVE','OLD']);
   assert.equal(await active.getAttribute('aria-pressed'),'true');
   assert.equal(await active.locator('strong').textContent(),'2');
   assert.equal(await archive.locator('strong').textContent(),'3');
   assert.equal(await bar.evaluate(el=>{const b=el.getBoundingClientRect();return b.width>0&&b.left>=0&&b.right<=innerWidth+1&&[...el.querySelectorAll('button')].every(button=>button.getBoundingClientRect().height>=44)}),true);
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
   await active.click();
   assert.deepEqual(await ids(),['OLD','ACTIVE']);
   await page.close();
  }}finally{await browser.close();}
 }
 console.log('Archive controls, sizing, filters, details and no terminal writes: 8/8 Chromium/WebKit cases');
})().catch(error=>{console.error(error);process.exitCode=1});
