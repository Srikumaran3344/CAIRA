import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trialInput,publicRoute,PublicBudget,budgetHook} from '../src/public-trial.js';

test('twenty trial starts can use unlimited shared requests without bypassing admission limit',async()=>{
 let usage;const storage={get:async()=>usage,put:async(_k,v)=>{usage=v;}};
 const budget=new PublicBudget({storage:{transaction:fn=>fn(storage)}},{PUBLIC_DAILY_TRIALS:'20',PUBLIC_DAILY_REQUESTS:'unlimited'});
 const request=path=>budget.fetch(new Request('https://internal/'+path));
 for(let i=0;i<20;i++)assert.equal((await request('admit')).status,200);
 assert.equal((await request('admit')).status,429);
 for(let i=0;i<450;i++)assert.equal((await request('call')).status,200);
 assert.equal(usage.calls,450);assert.equal(usage.trials,20);
 const stopped=new PublicBudget({storage:{transaction:fn=>fn(storage)}},{PUBLIC_DAILY_REQUESTS:'0'});
 assert.equal((await stopped.fetch(new Request('https://internal/call'))).status,429);
});

test('guest model changes allow configured choices only and remain token scoped',async()=>{
 const token='01234567-1234-4123-8123-012345678901';let forwarded;
 const env={PUBLIC_TRIAL_ENABLED:'true',GROQ_API_KEY:'fake',GROQ_MODEL:'primary',GROQ_FALLBACK_MODELS:'backup',PUBLIC_TRIAL:{idFromName:t=>{assert.equal(t,token);return t;},get:()=>({fetch:async r=>{forwarded=await r.json();assert.equal(new URL(r.url).searchParams.has('run'),false);return new Response('{}');}})}};
 const send=(body,auth=true)=>publicRoute(new Request('https://site/trial-api/switch?run=private',{method:'POST',headers:auth?{Authorization:'Bearer '+token}:{},body:JSON.stringify(body)}),env);
 const choice={role:'critic',provider:'GROQ',model:'primary',approved:true,freeConfirmed:true};
 assert.equal((await send(choice,false)).status,401);
 assert.equal((await send({...choice,model:'unconfigured-paid-model'})).status,400);
 assert.equal((await send({...choice,approved:false})).status,400);
 assert.equal((await send({...choice,provider:'OPENROUTER'})).status,400);
 assert.equal((await send({...choice,maxCycles:100,run:'private'})).status,200);assert.deepEqual(forwarded,choice);
 assert.equal((await send({...choice,model:'backup'})).status,200);
});

test('sample trials import only catalogued server assets and discard client overrides',async()=>{
 let admitted=0,received;
 const env={PUBLIC_TRIAL_ENABLED:'true',ASSETS:{fetch:async r=>new Response(JSON.stringify(new URL(r.url).pathname.endsWith('index.json')?[{slug:'approved'}]:{title:'Published',records:[]}))},PUBLIC_BUDGET:{idFromName:x=>x,get:()=>({fetch:async()=>{admitted++;return new Response('{}');}})},PUBLIC_TRIAL:{idFromName:x=>x,get:()=>({fetch:async r=>{received=await r.json();return new Response('{}');}})}};
 const start=body=>publicRoute(new Request('https://site/trial-api/start',{method:'POST',body:JSON.stringify(body)}),env);
 assert.equal((await start({exampleSlug:'private'})).status,400);assert.equal(admitted,0);
 assert.equal((await start({exampleSlug:'../private'})).status,400);
 assert.equal((await start({exampleSlug:'approved',note:'',topic:'',pathId:'',maxCycles:999,example:{title:'Injected'}})).status,200);
 assert.equal(received.example.title,'Published');assert.equal(received.maxCycles,undefined);assert.equal(admitted,1);
});
test('trial ignores client cycle, mode and model overrides',()=>{const input=trialInput({topic:'Test',seed:'',purpose:'solution',maxCycles:999,mode:'demo',selections:{}});assert.equal(input.maxCycles,5);assert.equal(input.mode,'live');assert.equal(input.delayMs,20000);assert.equal(input.selections,undefined);assert.throws(()=>trialInput({topic:'Test',seed:'',purpose:'research'}));});
test('public route blocks extensions and cannot access private workspace',async()=>{let calls=0;const env={PUBLIC_TRIAL_ENABLED:'true',PUBLIC_TRIAL:{idFromName:t=>t,get:()=>({fetch:async r=>{calls++;assert.equal(new URL(r.url).searchParams.has('run'),false);return new Response('{}');}})}};for(const action of ['limit','reopen','export','step'])assert.equal((await publicRoute(new Request('https://site/trial-api/'+action,{method:'POST'}),env)).status,403);assert.equal(calls,0);assert.equal((await publicRoute(new Request('https://site/trial-api/state'),env)).status,401);await publicRoute(new Request('https://site/trial-api/reports?run=private',{headers:{Authorization:'Bearer 01234567-1234-4123-8123-012345678901'}}),env);assert.equal(calls,1);});
test('daily admission and actual request counters persist and reset on UTC day',async()=>{let value;const storage={get:async()=>value,put:async(k,v)=>{value=v;}};const ctx={storage:{transaction:fn=>fn(storage)}};const budget=new PublicBudget(ctx,{PUBLIC_DAILY_TRIALS:'1',PUBLIC_DAILY_REQUESTS:'2'});const request=path=>budget.fetch(new Request('https://internal/'+path));assert.equal((await request('admit')).status,200);assert.equal((await request('admit')).status,429);assert.equal((await request('call')).status,200);assert.equal((await request('call')).status,200);assert.equal((await request('call')).status,429);value.day='2000-01-01';assert.equal((await request('admit')).status,200);assert.equal(value.calls,0);});
test('budget exhaustion produces a non-retryable error before provider requests',async()=>{const env={PUBLIC_BUDGET:{idFromName:x=>x,get:()=>({fetch:async()=>new Response('{}',{status:429})})}};await assert.rejects(budgetHook(env)(),error=>error.kind==='configuration'&&!error.retryable);});
test('public trials are explicitly disabled until configured',async()=>{assert.equal((await publicRoute(new Request('https://site/trial-api/start',{method:'POST'}),{})).status,503);});

test('public trial routes cannot delete selected runs or clear history',async()=>{
 for(const action of ['delete-run','clear-history']){
  const response=await publicRoute(new Request('https://site/trial-api/'+action,{method:'POST',body:JSON.stringify({confirmation:'CLEAR ALL HISTORY'})}),{PUBLIC_TRIAL_ENABLED:'true'});
  assert.equal(response.status,403);
 }
});

test('visitor records and exports are token-scoped; notes forward only bounded text',async()=>{
 const token='01234567-1234-4123-8123-012345678901';const seen=[];
 const env={PUBLIC_TRIAL_ENABLED:'true',PUBLIC_TRIAL:{idFromName:t=>{assert.equal(t,token);return t;},get:()=>({fetch:async r=>{seen.push({url:new URL(r.url),body:r.method==='POST'?await r.json():null});return new Response('{}');}})}};
 for(const action of ['records?kind=branch&run=private','export?run=private','graph?run=private','branch?id=other&run=private']){
  assert.equal((await publicRoute(new Request('https://site/trial-api/'+action),env)).status,401);
  assert.equal((await publicRoute(new Request('https://site/trial-api/'+action,{headers:{Authorization:'Bearer '+token}}),env)).status,200);
  assert.equal(seen.at(-1).url.searchParams.has('run'),false);
 }
 const note=body=>publicRoute(new Request('https://site/trial-api/note?run=private',{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify(body)}),env);
 assert.equal((await note({text:'Try a different town.',maxCycles:500,run:'private'})).status,200);assert.deepEqual(seen.at(-1).body,{text:'Try a different town.'});
 assert.equal((await note({text:'x'.repeat(3001)})).status,400);
});
