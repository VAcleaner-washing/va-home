
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict'), {test}=require('node:test');
const js=fs.readFileSync('js/admin.js','utf8');
const a=js.indexOf('function isCardOrder'),b=js.indexOf('function toast(',a);
const rules=vm.runInNewContext(js.slice(a,b)+'\n;({archivedOrder,needsAttention,attentionOrderGuidance,orderScopeRows,orderListStatus,smartFilterMatch})');
const order=(id,status,payment_status,extra={})=>Object.freeze({id,status,payment_status,payment_method:'card_online',created_at:'2020-01-01',...extra});
const rows=Object.freeze([
 order('old','awaiting_payment','pending'),order('expired-active','awaiting_payment','expired'),
 order('in-transit','shipped','paid',{tracking_number:'TEST'}),
 order('cancelled-expired','cancelled','expired'),order('delivered','completed','paid'),
 order('cancelled-paid','cancelled','paid'),order('refunded','cancelled','refunded'),
 order('mismatch','completed','expired'),order('shipped-refunded','shipped','refunded'),
 order('completed-refunded','completed','refunded'),order('delivered-refunded','delivered','refunded')
]);
test('scope archives only terminal orders and never hides an old or expired active order',()=>{
 assert.equal(rules.orderScopeRows(rows,'active').map(o=>o.id).join(','),'old,expired-active,in-transit');
 assert.equal(rules.orderScopeRows(rows,'archive').map(o=>o.id).join(','),'cancelled-expired,delivered,cancelled-paid,refunded,mismatch,shipped-refunded,completed-refunded,delivered-refunded');
 assert.equal(rules.orderListStatus(rows[7]),'completed');assert.equal(rows[7].status,'completed');
 for(const i of [9,10])assert.equal(rules.orderListStatus(rows[i]),'completed');
});
test('archived discrepancies surface in Attention, not as automatic fulfilment actions',()=>{
 for(const i of [5,7,8,9,10]){assert.equal(rules.needsAttention(rows[i]),true);assert.equal(rules.smartFilterMatch(rows[i],'payment'),true);assert.equal(rules.attentionOrderGuidance(rows[i]).action,null);}
 for(const i of [3,4,6])assert.equal(rules.needsAttention(rows[i]),false);
 assert.equal(rules.needsAttention(rows[1]),true);
});
