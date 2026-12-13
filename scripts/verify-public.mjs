import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import assert from 'node:assert/strict';
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,scriptPath:'.wrangler/build/worker.js',compatibilityDate:'2026-11-01',durableObjects:{RESEARCH:{className:'ResearchCoordinator',useSQLite:true},PUBLIC_TRIAL:{className:'PublicTrial',useSQLite:true},PUBLIC_BUDGET:{className:'PublicBudget',useSQLite:true}},bindings:{APP_PASSWORD:'isolated-public-test-password',PUBLIC_TRIAL_ENABLED:'true',PUBLIC_DAILY_TRIALS:'2',PUBLIC_DAILY_REQUESTS:'2'}}));
async function call(path,body,token){const response=await mf.dispatchFetch('https://caira.test/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:response.status,data:await response.json()};}
try{
 const one=await call('trial-api/start',{topic:'Visitor one',seed:'No private data',purpose:'solution',maxCycles:100});assert.equal(one.status,200);assert.equal(one.data.state.maxCycles,5);assert.equal(one.data.state.mode,'live');
 const two=await call('trial-api/start',{topic:'Visitor two',seed:'No private data',purpose:'solution'});assert.equal(two.status,200);assert.notEqual(one.data.token,two.data.token);
 assert.equal((await call('trial-api/state',undefined,one.data.token)).data.topic,'Visitor one');
 assert.equal((await call('trial-api/state',undefined,two.data.token)).data.topic,'Visitor two');
 assert.equal((await call('trial-api/limit',{maxCycles:100},one.data.token)).status,403);
 assert.equal((await call('trial-api/step',{},one.data.token)).status,403);
 assert.equal((await call('api/state',undefined,one.data.token)).status,401);
 assert.equal((await call('trial-api/start',{topic:'Extra run',seed:'Test',purpose:'solution'})).status,429);
 assert.equal((await call('trial-api/pause',{},one.data.token)).status,200);
 assert.equal((await call('trial-api/reports?run='+two.data.state.id,undefined,one.data.token)).data.topic,'Visitor one');
 const exported=await call('trial-api/export?run='+two.data.state.id,undefined,one.data.token);assert.equal(exported.data.state.topic,'Visitor one');assert.ok(exported.data.records.every(r=>r.topic!=='Visitor two'));
 assert.equal((await call('trial-api/note',{text:'Visitor one private note'},one.data.token)).status,200);
 const messages=await call('trial-api/records?kind=message&run='+two.data.state.id,undefined,one.data.token);assert.ok(messages.data.some(r=>r.text==='Visitor one private note'));
 const otherMessages=await call('trial-api/records?kind=message',undefined,two.data.token);assert.ok(!otherMessages.data.some(r=>r.text==='Visitor one private note'));
 for(const action of ['delete-run','clear-history','switch','reopen'])assert.equal((await call('trial-api/'+action,{},one.data.token)).status,403);
 console.log('PASS: isolated public sessions, immutable five-cycle limit, private API protection, daily admission cap and scoped reports. No API keys or real model calls.');
}finally{await mf.dispose();}
