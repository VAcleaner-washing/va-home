const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const url='https://t.me/AnanassyAnn';
test('manager contact links are exact and preserve existing contacts',()=>{
 const files=['contacts.html','js/main.js','js/admin.js','js/config.js'];
 for(const f of files){const s=read(f);assert.ok(s.includes(url),f);assert.ok(!s.includes('https://t.me/vahome_aroma'),f);}
 for(const f of ['contacts.html','js/main.js']){const s=read(f);assert.ok(s.includes('https://instagram.com/va_home.aroma'));assert.ok(s.includes('tel:+380953919569'));assert.ok(s.includes('mailto:vahome.aroma@gmail.com'));}
 assert.match(read('contacts.html'),/contact-card reveal" href="https:\/\/t\.me\/AnanassyAnn" rel="noopener noreferrer" target="_blank"/);
 assert.match(read('js/admin.js'),/Telegram · менеджер.*@AnanassyAnn/);
 assert.equal(JSON.parse(read('release.json')).version,'16.4.20');
});
