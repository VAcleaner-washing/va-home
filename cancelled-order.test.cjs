const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/admin.js','utf8');
const between=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const fixture=(overrides={})=>({id:56,status:'cancelled',payment_method:'card_online',payment_status:'expired',tracking_number:'20400000000123',...overrides});
function harness(order,payment='paid'){
 const requests=[],calls=[];
 const fields={'#editStatus':{value:order.status},'#editNote':{value:' test note '},'#editPayment':{value:payment}};
 if(order.status!=='cancelled'&&order.payment_status!=='refunded')fields['#editTracking']={value:' new TTN '};
 const ctx={activeOrder:order,$:s=>fields[s],canSetOrderStatus:()=>true,premiumConfirm:async()=>true,adminOrderRequest:async body=>{requests.push(JSON.parse(JSON.stringify(body)));return {order}},applyUpdatedOrder:()=>{},renderOrders:()=>{},renderOrderDialog:()=>{},announceOrderResult:()=>{},toast:(...x)=>calls.push(x)};
 vm.createContext(ctx);vm.runInContext(between('function isCardOrder','function cardPaymentUi')+'\n'+between('async function saveOrder(){','function promoStatus'),ctx);
 return {run:()=>ctx.saveOrder(),requests,calls};
}
test('cancelled card order writes note only, no status/TTN or payment mutation',async()=>{
 const x=harness(fixture());await x.run();assert.deepEqual(x.requests,[{action:'update',order_id:56,admin_note:'test note'}]);assert.equal(x.calls.length,0);
});
test('refunded card order cannot submit a new TTN even if raw status was shipped',async()=>{
 const x=harness(fixture({status:'shipped',payment_status:'refunded'}));await x.run();assert.deepEqual(x.requests,[{action:'update',order_id:56,admin_note:'test note'}]);
});
test('cancelled bank order preserves manual payment correction but omits TTN and status',async()=>{
 const x=harness(fixture({payment_method:'bank_transfer',payment_status:'paid'}),'refunded');await x.run();assert.deepEqual(x.requests,[{action:'update',order_id:56,admin_note:'test note',payment_status:'refunded'}]);
});
test('regular shipped card order still saves tracking and note',async()=>{
 const x=harness(fixture({status:'shipped',payment_status:'paid'}));await x.run();assert.deepEqual(x.requests,[{action:'update',order_id:56,admin_note:'test note',status:'shipped',tracking_number:'new TTN'}]);
});
