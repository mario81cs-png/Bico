'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {app}=require('../app.cjs'),{memory}=require('../lib/storage.cjs'),{once}=require('node:events');
test('the deployed page serves its matching pastel CSS and agenda behavior with fresh asset names',async t=>{
 const credentials={mario:'mario-test-long-123',diana:'diana-test-long-456'};
 const server=app({store:memory(),credentials,secure:false});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port;
 const login=await fetch(base+'/login',{method:'POST',body:new URLSearchParams({usuario:'mario',contraseña:credentials.mario}),redirect:'manual'});
 const headers={cookie:login.headers.get('set-cookie').split(';')[0]};
 const html=await (await fetch(base+'/',{headers})).text();
 assert.match(html,/href="citas-171.css"/);assert.match(html,/src="citas-192.js"/);
 assert(html.indexOf('id="agenda"')<html.indexOf('id="play"'));
 const css=await fetch(base+'/citas-171.css');assert.equal(css.status,200);
 assert.match(await css.text(),/\.weekly-agenda summary\{[^}]*#dde9d6[^}]*border-radius:999px/);
 const js=await fetch(base+'/citas-192.js',{headers});assert.equal(js.status,200);
 assert.match(await js.text(),/Ver agenda y marcar favoritos/);
 assert.equal((await fetch(base+'/citas-192.js',{redirect:'manual'})).status,303);
});
