// Real admin markup, CSS, confirmation and order renderer; network blocked and all writes mocked.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const source=fs.readFileSync('js/admin.js','utf8');
const between=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const css=fs.readFileSync('css/core.css','utf8')+'\n'+fs.readFileSync('css/site-admin.css','utf8');
const html=fs.readFileSync('admin/index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,'').replace('</head>','<style>'+css+'</style></head>');
const actualHandlers=source.split('\n').find(line=>line.includes('$("#adminConfirmCancel")?.addEventListener'));
const script=between('const statusLabels=','let orders=')+between('const $=s=>','const repeatStatusLabels=')+between('let confirmResolver=','async function getAdminAccessToken')+between('function isCardOrder','function orderPriority')+between('function paymentEventLabel','async function loadOrderPaymentHistory')+between('function orderPaymentPanel','function captureOrderDetailReturnState')+between('async function saveOrderStatusImmediately','async function refreshCardPaymentStatus')+between('async function saveOrder(){','function promoStatus')+between('async function copyText','async function requireAdmin')+actualHandlers;
const mocks=`
let activeOrder,activeOrderAttempts=[],activeOrderEvents=[],requests=[],clipboardWrites=[],clipboardFeedback=[];
Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>clipboardWrites.push(value)}});
const applyUpdatedOrder=data=>{activeOrder={...data}},renderOrders=()=>{},announceOrderResult=()=>{},toast=text=>clipboardFeedback.push(text),sendStatusEmail=()=>{},refreshCardPaymentStatus=()=>{},syncDeliveryStatus=()=>{};
const adminOrderRequest=async payload=>{requests.push({...payload});return {order:{...activeOrder,...('status'in payload?{status:payload.status}:{}),...('tracking_number'in payload?{tracking_number:payload.tracking_number}:{}),...('admin_note'in payload?{admin_note:payload.admin_note}:{})}}};
window.testOrder={set(order){activeOrder=order;renderOrderDialog();if(!$("#orderDialog").open)$("#orderDialog").showModal()},requests,clipboardWrites,clipboardFeedback,confirm:premiumConfirm};
`;
const fixture={id:7,client_order_id:'TEST',customer_name:'Test',customer_email:'synthetic-'+ 'verylong'.repeat(12) + '@example.invalid',customer_phone:'000',created_at:'2026-12-15T10:00:00Z',total_amount:150,items:[],status:'awaiting_payment',payment_method:'card_online',payment_status:'expired',tracking_number:'20400000000123'};
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{for(const width of [320,390,440,1280]){
   const mobile=width<800;
   const page=await browser.newPage({viewport:{width,height:mobile?844:640},isMobile:mobile,hasTouch:mobile});
   await page.route('**/*',r=>r.abort());await page.setContent(html);
   await page.evaluate('(()=>{'+script+'\n'+mocks+'})()');
   await page.evaluate(order=>window.testOrder.set(order),fixture);
   const rows=page.locator('.admin-detail-copy-row');
   assert.equal(await rows.count(),2);
   for(const [i,name] of ['Копіювати телефон','Копіювати email'].entries()){
    const row=rows.nth(i),button=row.getByRole('button',{name,exact:true});
    const fit=await row.evaluate(el=>{
     const value=el.querySelector('strong'),button=el.querySelector('button'),outer=el.getBoundingClientRect(),v=value.getBoundingClientRect(),b=button.getBoundingClientRect();
     return b.width>=44&&b.height>=44&&b.left>=v.right+4&&b.right<=outer.right+1&&v.top<=b.bottom&&value.scrollWidth<=value.clientWidth+1;
    });
    assert.ok(fit,`copy aligned without clipping at ${width}`);
    await button.click();
   }
   assert.deepEqual(await page.evaluate(()=>window.testOrder.clipboardWrites),[fixture.customer_phone,fixture.customer_email]);
   assert.deepEqual(await page.evaluate(()=>window.testOrder.clipboardFeedback),['Телефон скопійовано','Email скопійовано']);
   assert.equal(await page.getByRole('link',{name:'Подзвонити',exact:true}).getAttribute('href'),'tel:'+fixture.customer_phone);
   assert.equal(await page.getByRole('link',{name:'Написати',exact:true}).getAttribute('href'),'mailto:'+fixture.customer_email);
   await page.locator('#editStatus').selectOption('cancelled');
   await page.locator('#adminConfirmDialog').waitFor({state:'visible'});
   assert.equal((await page.locator('#adminConfirmCancel').textContent()).trim(),'Не скасовувати');
   assert.equal((await page.locator('#adminConfirmAccept').textContent()).trim(),'Скасувати замовлення');
   const geometry=await page.locator('.admin2-confirm-actions').evaluate(el=>{const box=el.getBoundingClientRect();return [...el.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(b);const lines=[...range.getClientRects()].filter(x=>x.width>0);return {w:r.width,h:r.height,within:r.left>=box.left-1&&r.right<=box.right+1,textFits:lines.every(x=>x.left>=r.left-1&&x.right<=r.right+1&&x.top>=r.top-1&&x.bottom<=r.bottom+1)};});});
   assert.ok(geometry.every(b=>b.h>=48&&b.within&&b.textFits),JSON.stringify(geometry));
   await page.locator('#adminConfirmCancel').click();
   assert.equal(await page.locator('#editStatus').inputValue(),'awaiting_payment');assert.equal(await page.evaluate(()=>window.testOrder.requests.length),0);
   await page.locator('#editStatus').selectOption('cancelled');await page.locator('#adminConfirmAccept').click();
   await page.locator('.admin-cancelled-shipping').waitFor({state:'visible'});
   assert.equal(await page.locator('#editTracking').count(),0);assert.equal(await page.locator('#syncDeliveryBtn').count(),0);
   assert.match(await page.locator('.admin-cancelled-shipping').innerText(),/20400000000123/);
   assert.equal((await page.locator('#saveOrderBtn').textContent()).trim(),'Зберегти примітку');
   await page.locator('#editNote').fill('local note');await page.locator('#saveOrderBtn').click();
   assert.deepEqual(await page.evaluate(()=>window.testOrder.requests),[{action:'update',order_id:7,status:'cancelled'},{action:'update',order_id:7,admin_note:'local note'}]);
   await page.evaluate(order=>window.testOrder.set({...order,status:'shipped',payment_status:'paid'}),fixture);
   assert.equal(await page.locator('#editTracking').count(),1);assert.equal(await page.locator('#syncDeliveryBtn').count(),1);
   assert.equal((await page.locator('#saveOrderBtn').textContent()).trim(),'Зберегти ТТН і примітку');
   console.log(engine.name(),width,'PASS confirmation geometry, cancel/accept, note-only payload, restored active delivery controls');await page.close();
  }}finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
