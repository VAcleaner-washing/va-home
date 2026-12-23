const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const pages=[
 "404.html",
 "about.html",
 "account.html",
 "cart.html",
 "catalog.html",
 "categories/aromadyfuzory-dlya-spalni.html",
 "categories/aromadyfuzory-dlya-vannoi.html",
 "categories/aromadyfuzory-dlya-vitalni.html",
 "categories/hotelni-aromaty-dlya-domu.html",
 "categories/podarunkovi-aromadyfuzory.html",
 "collections.html",
 "compare.html",
 "contacts.html",
 "delivery.html",
 "discovery-set.html",
 "guides/ambroxan.html",
 "guides/aromadyfuzor-bez-rizkoho-zapakhu.html",
 "guides/aromadyfuzor-chy-aromatychna-svichka.html",
 "guides/aromadyfuzor-dlya-vannoi.html",
 "guides/aromadyfuzor-dlya-vitalni.html",
 "guides/aromat-dlya-spalni.html",
 "guides/chomu-aromat-zvuchyt-po-riznomu.html",
 "guides/chomu-dorohyi-aromat-ne-krychyt.html",
 "guides/chomu-noir-ne-pro-temryavu.html",
 "guides/chomu-perestayete-vidchuvaty-aromat.html",
 "guides/chomu-testuyemo-tyzhnyamy.html",
 "guides/derevni-aromadyfuzory.html",
 "guides/hotelni-aromaty-dlya-domu.html",
 "guides/index.html",
 "guides/iso-e-super.html",
 "guides/kvitkovi-aromadyfuzory.html",
 "guides/molekulyarna-kompozytsiya.html",
 "guides/noty-aromatu.html",
 "guides/pislya-vidkryttya-flakona.html",
 "guides/premialnyi-aromadyfuzor-proty-masmarketu.html",
 "guides/premialnyi-aromadyfuzor-u-podarunok.html",
 "guides/svizhi-aromadyfuzory.html",
 "guides/svizhi-chy-tepli-aromaty.html",
 "guides/ukrainskyi-chy-importnyi-aromadyfuzor.html",
 "guides/vechirnii-rytual.html",
 "guides/yak-korystuvatis-dyfuzorom.html",
 "guides/yak-narodzhuyetsya-formula.html",
 "index.html",
 "offer.html",
 "order-status.html",
 "privacy.html",
 "private-preview.html",
 "products/dark-bloom.html",
 "products/doux-moment.html",
 "products/evening-ritual.html",
 "products/forbidden-fruit.html",
 "products/hotel-luxe.html",
 "products/hotel-spring.html",
 "products/linstinct.html",
 "products/mineral-salt.html",
 "products/moss-and-shadow.html",
 "products/old-money.html",
 "products/pure-imagination.html",
 "products/pure-zen.html",
 "products/signature-relax.html",
 "products/silent-temple.html",
 "products/silk-molecule.html",
 "products/the-archive.html",
 "products/velvet-spa.html",
 "products/wild-berry-way.html",
 "room-ritual.html",
 "scent-guide.html",
 "thank-you.html"
];
const oldURL='https://fixture.invalid/css/core.css?v=16.4.24';
const newURL='https://fixture.invalid/css/core.css?v=16.4.25';

test('all shared public menu pages use the new exact stylesheet cache key',()=>{
 assert.equal(pages.length,68);
 assert.equal(JSON.parse(fs.readFileSync('release.json','utf8')).version,'16.4.25');
 for(const page of pages){
  const html=fs.readFileSync(page,'utf8');
  assert.equal((html.match(/css\/core\.css\?v=16\.4\.25/g)||[]).length,1,page);
  assert.ok(!html.includes('css/core.css?v=16.4.24'),page);
  assert.ok(!html.includes('css/core.css?v=16.4.18'),page);
  assert.match(html,/<meta content="16\.4\.25" name="va-home-release"\/>/,page);
 }
 assert.ok(fs.readFileSync('admin/index.html','utf8').includes('css/core.css?v=16.4.18'));
});

function makeHarness(){
 const handlers={}, cached=new Map(), networkCalls=[];
 const response=(body)=>({body,ok:true,type:'basic',headers:{get:()=>''},clone(){return response(body)}});
 cached.set(oldURL,response('old stylesheet'));
 const bucket={match:async req=>cached.get(req.url),put:async(req,res)=>{cached.set(req.url,res)}};
 const self={location:{origin:'https://fixture.invalid'},addEventListener:(name,handler)=>{handlers[name]=handler}};
 const fetch=async req=>{networkCalls.push(req.url);return response('new stylesheet')};
 vm.runInNewContext(fs.readFileSync('service-worker.js','utf8'),{self,URL,fetch,caches:{open:async()=>bucket}});
 function dispatch(url,mode='cors',destination='style'){
  const request={url,method:'GET',headers:{has:()=>false},mode,destination,cache:'default'};
  let result;const pending=[];
  handlers.fetch({request,respondWith:p=>{result=p},waitUntil:p=>pending.push(p)});
  return {result,pending};
 }
 return {dispatch,cached,networkCalls};
}
test('prepopulated old CSS never answers the versioned new URL',async()=>{
 const h=makeHarness();
 const old=h.dispatch(oldURL);
 assert.equal((await old.result).body,'old stylesheet');
 await Promise.all(old.pending);
 // Restore a stale old entry to model a client still holding the previous release.
 h.cached.set(oldURL,{body:'old stylesheet'});
 const fresh=h.dispatch(newURL);
 assert.equal((await fresh.result).body,'new stylesheet');
 await Promise.all(fresh.pending);
 assert.equal(h.cached.get(newURL).body,'new stylesheet');
 assert.equal(h.cached.get(oldURL).body,'old stylesheet');
 assert.ok(h.networkCalls.includes(newURL));
});
test('private navigations are not intercepted by the existing service worker',()=>{
 const h=makeHarness();
 for(const path of ['/admin/','/account.html','/cart.html','/checkout','/thank-you.html','/order-status.html','/private-preview.html']){
  const e=h.dispatch('https://fixture.invalid'+path,'navigate','document');
  assert.equal(e.result,undefined,path);
 }
 assert.deepEqual(h.networkCalls,[]);
});
