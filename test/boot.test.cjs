'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events');
const {start}=require('../lib/boot.cjs');
test('listener starts while database connection is still blocked',async t=>{
 let release,started=0;
 const connected=new Promise(r=>release=r);
 const server=start({port:0,host:'127.0.0.1',signals:false,wakeWait:50,log:{info(){},error(){}},connect:async()=>{started++;await connected;return {store:{close(){}},handler:(_,res)=>res.end('ready')};}});
 t.after(()=>new Promise(r=>server.close(r)));
 await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port;
 const before=await fetch(url);assert.equal(before.status,503);assert.match(await before.text(),/Bico está iniciando/);assert.equal(started,1);
 release();await new Promise(r=>setImmediate(r));
 const after=await fetch(url);assert.equal(await after.text(),'ready');
});
test('primer acceso tras dormir: espera a la base y entra directo',async t=>{
 const server=start({port:0,host:'127.0.0.1',signals:false,wakeWait:2000,log:{info(){},error(){}},connect:async()=>{await new Promise(r=>setTimeout(r,300));return {store:{close(){}},handler:(_,res)=>res.end('ready')};}});
 t.after(()=>new Promise(r=>server.close(r)));
 await once(server,'listening');
 const r=await fetch('http://127.0.0.1:'+server.address().port+'/');assert.equal(r.status,200);assert.equal(await r.text(),'ready');
});
test('si la base tarda demasiado, el navegador ve una página que reintenta sola',async t=>{
 const server=start({port:0,host:'127.0.0.1',signals:false,wakeWait:50,log:{info(){},error(){}},connect:()=>new Promise(()=>{})});
 t.after(()=>new Promise(r=>server.close(r)));
 await once(server,'listening');
 const r=await fetch('http://127.0.0.1:'+server.address().port+'/',{headers:{accept:'text/html'}});
 assert.equal(r.status,503);assert.match(r.headers.get('content-type'),/text\/html/);const html=await r.text();
 assert.match(html,/Bico está espertando/);assert.match(html,/location\.reload/);
});
