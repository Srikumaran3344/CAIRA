// Run after `npx wrangler deploy --dry-run --outdir .wrangler/build`.
// Uses only local Cloudflare emulation and scripted demo responses.
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import assert from 'node:assert/strict';
const password='local-cloudflare-verification-password';
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,scriptPath:'.wrangler/build/worker.js',compatibilityDate:'2026-11-01',durableObjects:{RESEARCH:{className:'ResearchCoordinator',useSQLite:true}},bindings:{APP_PASSWORD:password}}));
async function api(path,body){const response=await mf.dispatchFetch('https://caira.test/api/'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+password,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});const result=await response.json();assert.equal(response.status,200,JSON.stringify(result));return result;}
try {
  assert.equal((await api('state')).status,'idle');
  await api('start',{topic:'Hosted integration test',seed:'[S1] A simulated observation',mode:'demo',purpose:'solution',maxCycles:2});
  let snapshot;const firstDeadline=Date.now()+15000;do{await new Promise(resolve=>setTimeout(resolve,500));snapshot=await api('state');}while(snapshot.status!=='completed'&&Date.now()<firstDeadline);assert.equal(snapshot.cycle,2);assert.equal(snapshot.status,'completed');assert.equal((await api('records?kind=report')).length,2);await api('limit',{maxCycles:0});await api('resume',{});
  const deadline=Date.now()+30000;
  do {await new Promise(resolve=>setTimeout(resolve,1000));snapshot=await api('state');}while(snapshot.cycle<6&&Date.now()<deadline);
  assert.ok(snapshot.cycle>=6,'Durable Object alarms must progress beyond five cycles');
  await api('pause',{});
  const paused=await api('state');await new Promise(resolve=>setTimeout(resolve,1500));
  assert.equal((await api('state')).messages,paused.messages);
  assert.equal(paused.status,'paused');
  assert.ok((await api('export')).records.some(r=>r.kind==='branch'));
  const report=await api('reports');assert.equal(report.paths.length,3);assert.ok(!report.history);const detail=await api('reports?path='+report.paths[0].id);assert.equal(detail.paths.length,1);assert.ok(detail.history.length>0);
  await api('reopen',{pathId:report.paths[0].id,reason:'New pilot measurements justify another comparison.'});assert.equal((await api('state')).status,'paused');
  console.log('PASS: Cloudflare alarms ran '+paused.cycle+' autonomous cycles, extended a completed solution run, retained reports and stopped on pause. No real API calls.');
} finally {await mf.dispose();}
