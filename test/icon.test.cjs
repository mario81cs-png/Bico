'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {app}=require('../app.cjs'),{memory}=require('../lib/storage.cjs'),{once}=require('node:events');
test('the tab and shortcut icons are public assets but the installed app still asks for login',async t=>{
 const server=app({store:memory(),credentials:{mario:'mario-test-long-123',diana:'diana-test-long-456'},secure:false});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port;
 const r=await fetch(base+'/login');assert.match(r.headers.get('content-security-policy'),/manifest-src 'self'/);
 assert.match(await r.text(),/link rel="icon" href="\/bico-icon-32.png"/);
 const m=await fetch(base+'/bico.webmanifest');assert.match(m.headers.get('content-type'),/application\/manifest\+json/);
 const deck=await m.json();assert.equal(deck.short_name,'Bico');assert.equal(deck.start_url,'/');
 for(const icon of deck.icons){const r=await fetch(base+icon.src),png=Buffer.from(await r.arrayBuffer());assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes);}
 const reg=await fetch(base+'/instalar-bico.js');assert.match(await reg.text(),/register\('\/bico-sw.js'/);
 assert.equal((await fetch(base+'/',{redirect:'manual'})).headers.get('location'),'/login');
 assert.equal((await fetch(base+'/api/state')).status,401);
});
