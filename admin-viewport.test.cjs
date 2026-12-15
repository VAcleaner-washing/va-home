const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/js/admin.js','utf8');
const init=source.slice(source.indexOf('function initAdminStandaloneViewport(){'),source.indexOf('function initManualViewport(){'));
function harness({standalone=true,iphone=true,width=440,height=956}={}){
 const props=new Map(),classes=new Set(),queue=new Map();let timer=0;
 const events=()=>({listeners:new Map(),addEventListener(event,fn){if(!this.listeners.has(event))this.listeners.set(event,[]);this.listeners.get(event).push(fn)},emit(event){for(const fn of this.listeners.get(event)||[])fn()}});
 const mobile={...events(),matches:width<=820},display={...events(),matches:standalone};
 const document={...events(),hidden:false,activeElement:{matches:()=>false},documentElement:{clientHeight:height},body:{classList:{toggle:(key,on)=>on?classes.add(key):classes.delete(key)},style:{setProperty:(k,v)=>props.set(k,v),getPropertyValue:k=>props.get(k),removeProperty:k=>props.delete(k)}}};
 const viewport={...events(),height,scale:1};
 const window={...events(),innerWidth:width,innerHeight:height,screen:{width,height},visualViewport:viewport,matchMedia:q=>q.includes('max-width')?mobile:display};
 const context={window,document,navigator:{standalone,userAgent:iphone?'iPhone':'Android'},setTimeout:fn=>{queue.set(++timer,fn);return timer},clearTimeout:id=>queue.delete(id)};
 vm.createContext(context);vm.runInContext(init+'\ninitAdminStandaloneViewport();',context);
 const resize=(h)=>{window.innerHeight=h;document.documentElement.clientHeight=h;viewport.height=h;viewport.emit('resize')};
 return {window,document,viewport,mobile,display,props,classes,resize,flush:()=>{for(const [id,fn] of [...queue]){queue.delete(id);fn()}}};
}
const h=x=>x.props.get('--admin-app-height');
test('foreground restores full height despite stale keyboard-sized measurements',()=>{
 const x=harness();assert.equal(h(x),'956px');
 x.document.hidden=true;x.document.emit('visibilitychange');x.resize(590);assert.equal(h(x),'956px');
 x.document.hidden=false;x.document.emit('visibilitychange');assert.equal(h(x),'956px');
 x.flush();assert.equal(h(x),'956px');x.resize(956);assert.equal(h(x),'956px');
});
test('real keyboard follows visual viewport and restores height without blurring input',()=>{
 const x=harness();const focus={matches:()=>true};x.document.activeElement=focus;x.viewport.height=580;x.viewport.emit('resize');assert.equal(h(x),'580px');
 x.document.activeElement={matches:()=>false};x.document.emit('focusout');assert.equal(h(x),'956px');
 assert.equal(x.classes.has('admin-standalone-viewport'),true);
});
test('orientation change does not reuse portrait height',()=>{
 const x=harness();x.window.innerWidth=700;x.window.screen.width=700;x.window.screen.height=440;x.resize(440);x.window.emit('orientationchange');assert.equal(h(x),'440px');
});
test('ordinary Safari and desktop are unchanged',()=>{
 const x=harness({standalone:false});assert.equal(h(x),undefined);
 const y=harness({width:1280,height:720});assert.equal(h(y),undefined);
});
test('repeated foreground events settle after delayed viewport correction',()=>{
 const x=harness();x.resize(600);x.window.emit('focus');x.window.emit('pageshow');assert.equal(h(x),'956px');x.resize(926);x.flush();assert.equal(h(x),'926px');
});
test('CSS puts nav in normal app grid only in standalone mobile; cache URLs match',()=>{
 const css=fs.readFileSync(__dirname+'/css/site-admin.css','utf8'),html=fs.readFileSync(__dirname+'/admin/index.html','utf8'),worker=fs.readFileSync(__dirname+'/admin/service-worker.js','utf8');
 assert.match(css,/\.admin-body\.admin-standalone-viewport \.admin2-app\{\s*position:relative;display:grid;grid-template-rows:minmax\(0,1fr\) auto/);
 assert.match(css,/\.admin-body\.admin-standalone-viewport \.admin2-mobile-nav\{\s*position:relative;inset:auto/);
 for(const [path,version] of [['/css/site-admin.css','16.4.19'],['/js/admin.js','16.4.20'],['/admin/pwa.js','16.4.20'],['/js/config.js','16.4.20']]){assert.ok(html.includes(path+'?v='+version));assert.ok(worker.includes(path+'?v='+version))}
});
