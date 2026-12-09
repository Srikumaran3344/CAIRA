import {test} from 'node:test';
import assert from 'node:assert/strict';
import {callModel,validateOutput,FALLBACKS} from '../src/providers.js';
const valid={title:'Proposal',text:'Public rationale',decision:'continue',citations:[]};
const success=()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(valid)}}]}));
test('all providers try their configured backup without switching provider or credentials',async()=>{
 const original=globalThis.fetch;
 try{for(const [provider,role] of [['GEMINI','thinker'],['GROQ','critic'],['OPENROUTER','auditor']]){
  const seen=[];globalThis.fetch=async(url,opts)=>{seen.push({url,model:JSON.parse(opts.body).model,key:opts.headers.Authorization});return seen.length===1?new Response('{}',{status:503}):success();};
  const primary=provider==='OPENROUTER'?'nvidia/primary:free':'primary';
  const result=await callModel({[provider+'_API_KEY']:'fake',[provider+'_MODEL']:primary},role,'{}');
  assert.deepEqual(seen.map(x=>x.model),[primary,FALLBACKS[provider]]);assert.equal(seen[0].url,seen[1].url);assert.equal(seen[0].key,seen[1].key);assert.equal(result.attemptCount,2);assert.equal(result.fallback.from,primary);
 }}finally{globalThis.fetch=original;}
});
test('unknown Gemini quota retries remain bounded by runner; rejected credentials do not trigger another call',async()=>{
 const original=globalThis.fetch;try{for(const status of [429,401]){let calls=0;globalThis.fetch=async()=>{calls++;return new Response('{}',{status});};await assert.rejects(callModel({GEMINI_API_KEY:'fake',GEMINI_MODEL:'primary'},'thinker','{}'),e=>e.status===status&&e.retryable===(status===429));assert.equal(calls,status===429?3:1);}}finally{globalThis.fetch=original;}
});
test('backup cannot route to a paid OpenRouter model and pause prevents fallback',async()=>{
 const original=globalThis.fetch;try{let calls=0;globalThis.fetch=async()=>{calls++;return new Response('{}',{status:503});};await assert.rejects(callModel({OPENROUTER_API_KEY:'fake',OPENROUTER_MODEL:'nvidia/primary:free',OPENROUTER_FALLBACK_MODEL:'paid'},'auditor','{}'),/must end in :free/);assert.equal(calls,1);
 const controller=new AbortController();calls=0;globalThis.fetch=async()=>{calls++;controller.abort();throw new Error('cancelled');};await assert.rejects(callModel({GEMINI_API_KEY:'fake',GEMINI_MODEL:'primary'},'thinker','{}',undefined,controller.signal));assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
test('solution schema requires complete proposal and explicit constraint audit',()=>{
 assert.throws(()=>validateOutput(valid,'thinker','solution'));
 assert.throws(()=>validateOutput(valid,'auditor','solution'));
 assert.equal(validateOutput({...valid,solutionSummary:'Use permitted algebra.',solution:'Full construction and check.'},'thinker','solution').solution,'Full construction and check.');
 assert.equal(validateOutput({...valid,constraintsSatisfied:false,violations:['Used calculus.']},'auditor','solution').constraintsSatisfied,false);
});

test('primary daily quota plus backup invalid JSON stays recoverable and skips exhausted primary',async()=>{
 const original=globalThis.fetch;const runtime={};const seen=[];let bad=true;
 try{globalThis.fetch=async(_url,options)=>{const body=JSON.parse(options.body);seen.push(body.model);assert.equal(body.response_format.type,'json_schema');assert.equal(body.max_tokens,4096);if(body.model==='primary')return new Response(JSON.stringify({error:{details:[{violations:[{quotaId:'GenerateRequestsPerDayPerProjectPerModel-FreeTier',quotaValue:'20'}]}]}}),{status:429});if(bad)return new Response(JSON.stringify({choices:[{message:{content:'incomplete'}}]}));return success();};
 const env={GEMINI_API_KEY:'fake',GEMINI_MODEL:'primary',GEMINI_FALLBACK_MODELS:'backup'};
 await assert.rejects(callModel(env,'thinker','{}',undefined,undefined,runtime),e=>e.kind==='format'&&e.retryable&&e.failures[0].quotaScope==='day'&&e.failures[0].quotaDetails[0].limit==='20');
 bad=false;const result=await callModel(env,'mentor','{}',undefined,undefined,runtime);assert.deepEqual(seen,['primary','backup','backup']);assert.equal(result.requestedModel,'backup');assert.equal(result.attemptCount,1);
 }finally{globalThis.fetch=original;}
});
test('daily quota across Gemini models stops, while minute quotas honor RetryInfo',async()=>{
 const original=globalThis.fetch;try{for(const [id,retryable,scope]of [['RequestsPerDay',false,'day'],['TokensPerMinute',true,'minute']]){globalThis.fetch=async()=>new Response(JSON.stringify({error:{details:[{violations:[{quotaId:id,quotaValue:'20',secret:'never expose'}]},{retryDelay:'90s'}]}}),{status:429});await assert.rejects(callModel({GEMINI_API_KEY:'fake',GEMINI_MODEL:'primary'},'thinker','{}'),e=>e.retryable===retryable&&e.quotaScope===scope&&e.failures.every(f=>f.retryAfterMs===90000&&!JSON.stringify(f).includes('never expose')));}}finally{globalThis.fetch=original;}
});
test('an older third Gemini model can recover both current models failing',async()=>{
 const original=globalThis.fetch;const seen=[];try{globalThis.fetch=async(_url,options)=>{seen.push(JSON.parse(options.body).model);return seen.length<3?new Response('{}',{status:503}):success();};const result=await callModel({GEMINI_API_KEY:'fake',GEMINI_MODEL:'primary'},'thinker','{}');assert.equal(result.requestedModel,'gemini-3.1-flash-lite');assert.equal(result.attemptCount,3);}finally{globalThis.fetch=original;}
});
test('cooldowns issue no network requests and survive serialized state',async()=>{
 const original=globalThis.fetch;let calls=0;const env={GEMINI_API_KEY:'fake',GEMINI_MODEL:'primary'},runtime={};try{globalThis.fetch=async()=>{calls++;return new Response('{}',{status:503});};await assert.rejects(callModel(env,'thinker','{}',undefined,undefined,runtime));const restored=JSON.parse(JSON.stringify(runtime));await assert.rejects(callModel(env,'mentor','{}',undefined,undefined,restored),e=>e.attemptCount===0&&e.retryAfterMs>0);assert.equal(calls,3);}finally{globalThis.fetch=original;}
});
