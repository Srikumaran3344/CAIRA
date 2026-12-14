import {test} from 'node:test';
import assert from 'node:assert/strict';
import {callModel,validateOutput,FALLBACKS,readProviderEnvelope,groqReviewContext} from '../src/providers.js';
const valid={title:'Proposal',text:'Public rationale',decision:'continue',citations:[]};
const success=()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(valid)}}]}));
const audit={...valid,constraintsSatisfied:true,violations:[],assessment:{progress:true,score:3,duplicateOf:'',distinction:'',resolvedObjections:[],openQuestions:['Needs testing'],outcome:'develop',rationale:'The proposed correction addresses the objection.'}};
const auditContext=JSON.stringify({purpose:'solution',exploration:{mode:'develop'}});

test('unreadable envelopes expose safe diagnostics without response content',async()=>{
 for(const [body,type,label]of [['','application/json','json'],['<html>private upstream details</html>','text/html','html'],[': OPENROUTER PROCESSING','text/event-stream','event-stream']]){
  await assert.rejects(readProviderEnvelope(new Response(body,{headers:{'Content-Type':type}}),{provider:'OPENROUTER'}),e=>e.kind==='transport'&&e.diagnostics.responseType===label&&e.diagnostics.responseCharacters===body.length&&!e.message.includes('private upstream details'));
 }
});
test('body timeout is a network error and manual pause is preserved',async()=>{
 const response={status:200,headers:new Headers({'Content-Type':'application/json'}),text:async()=>{throw new Error('Interrupted secret body');}};
 const timeout=new AbortController();timeout.abort(new DOMException('Timeout','TimeoutError'));
 await assert.rejects(readProviderEnvelope(response,{provider:'OPENROUTER'},undefined,timeout.signal),e=>e.kind==='network'&&/timed out while downloading/.test(e.message)&&!e.message.includes('secret'));
 const pause=new AbortController();pause.abort(new Error('manual pause'));
 await assert.rejects(readProviderEnvelope(response,{},pause.signal,timeout.signal),/manual pause/);
});
test('HTTP 200 provider error objects retain quota classification',async()=>{
 const original=globalThis.fetch;try{
  globalThis.fetch=async(_url,options)=>{assert.equal(JSON.parse(options.body).stream,false);return new Response(JSON.stringify({error:{code:429,message:'requests per day'}}));};
  await assert.rejects(callModel({OPENROUTER_API_KEY:'fake',OPENROUTER_MODEL:'test:free',OPENROUTER_FALLBACK_MODELS:''},'auditor','{}'),e=>e.status===429&&e.kind==='quota'&&!e.retryable);
 }finally{globalThis.fetch=original;}
});

test('Nemotron Ultra uses forced structured function output and retains the full audit checks',async()=>{
 const original=globalThis.fetch;try{
  globalThis.fetch=async(_url,options)=>{const body=JSON.parse(options.body);assert.equal(body.max_tokens,8192);assert.deepEqual(body.reasoning,{effort:'low',exclude:true});assert.equal(body.response_format,undefined);assert.equal(body.tool_choice.function.name,'submit_caira_review');assert.ok(body.tools[0].function.parameters.required.includes('assessment'));assert.ok(body.tools[0].function.parameters.required.includes('constraintsSatisfied'));return new Response(JSON.stringify({choices:[{finish_reason:'tool_calls',message:{content:null,reasoning:'Private model text not to persist',tool_calls:[{type:'function',function:{name:'submit_caira_review',arguments:JSON.stringify(audit)}}]}}]}));};
  const result=await callModel({OPENROUTER_API_KEY:'fake',OPENROUTER_MODEL:'nvidia/nemotron-3-ultra-550b-a55b:free'},'auditor',auditContext);assert.equal(result.assessment.score,3);assert.equal(result.constraintsSatisfied,true);assert.ok(!JSON.stringify(result).includes('Private model text'));
 }finally{globalThis.fetch=original;}
});
test('truncated Ultra response falls back to Super VL JSON schema without accepting partial output',async()=>{
 const original=globalThis.fetch;let calls=0;try{
  globalThis.fetch=async(_url,options)=>{calls++;const body=JSON.parse(options.body);if(calls===1)return new Response(JSON.stringify({choices:[{finish_reason:'length',message:{content:JSON.stringify(audit)}}]}));assert.equal(body.model,'nvidia/nemotron-3.5-super-vl:free');assert.equal(body.response_format.type,'json_schema');assert.equal(body.response_format.json_schema.strict,true);assert.equal(body.provider.allow_fallbacks,false);return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(audit)}}]}));};
  const result=await callModel({OPENROUTER_API_KEY:'fake',OPENROUTER_MODEL:'nvidia/nemotron-3-ultra-550b-a55b:free'},'auditor',auditContext);assert.equal(result.attemptCount,2);assert.match(result.fallback.reason,/not a daily quota/);
 }finally{globalThis.fetch=original;}
});
test('malformed or incomplete function arguments never bypass auditor validation',async()=>{
 const original=globalThis.fetch;try{for(const [args,issue] of [['{','json'],[JSON.stringify(valid),'schema']]){
  globalThis.fetch=async()=>new Response(JSON.stringify({choices:[{finish_reason:'tool_calls',message:{tool_calls:[{function:{name:'submit_caira_review',arguments:args}}]}}]}));
  await assert.rejects(callModel({OPENROUTER_API_KEY:'fake',OPENROUTER_MODEL:'nvidia/nemotron-3-ultra-550b-a55b:free',OPENROUTER_FALLBACK_MODELS:''},'auditor',auditContext),e=>e.kind==='format'&&e.formatIssue===issue);
 }}finally{globalThis.fetch=original;}
});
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

test('new quality contract reaches strict provider schema and survives output validation',async()=>{
 const original=globalThis.fetch;const quality={materialChange:true,changeEvidence:'A different town is used for transfer.',complete:false,objections:[],calculations:[],issues:[]};
 try{globalThis.fetch=async(_url,options)=>{const body=JSON.parse(options.body);assert.ok(body.response_format.json_schema.schema.required.includes('quality'));assert.match(body.messages[0].content,/claimed duration/);return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({...audit,quality})}}]}));};
 const result=await callModel({GEMINI_API_KEY:'fake',GEMINI_MODEL:'test',GEMINI_FALLBACK_MODELS:''},'auditor',JSON.stringify({purpose:'solution',exploration:{qualityVersion:1}}),{provider:'GEMINI',model:'test'});assert.deepEqual(result.quality,quality);
 }finally{globalThis.fetch=original;}
});

test('Groq critic compression preserves full current proposal and constraints while omitting unrelated history',()=>{
 const proposal='Details '.repeat(1000)+'Final numerical claim';
 const c={topic:'Solar cells',seed:'[S1] supplied evidence',originalConstraints:'[S1] supplied evidence',humanNotes:['Keep temperature fixed'],currentCycle:{thinker:{text:proposal},mentor:{text:'Check units'}},researchMemory:['old memory'],exploration:{currentPath:{proposal:'old proposal'.repeat(1000),open:['Check load'],resolved:['Same area'],review:'Earlier correction'},sharedIndex:[{proposal:'unrelated'.repeat(1000)}]}};
 const result=JSON.parse(groqReviewContext(JSON.stringify(c)));assert.equal(result.currentCycle.thinker.text,proposal);assert.equal(result.seed,c.seed);assert.deepEqual(result.humanNotes,c.humanNotes);assert.deepEqual(result.exploration.currentPath.open,['Check load']);assert.equal(result.exploration.sharedIndex,undefined);assert.equal(result.researchMemory,undefined);assert.ok(JSON.stringify(result).length<JSON.stringify(c).length/2);
});
test('Groq 413 reports safe token counts and does not retry an unchanged oversized request',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{globalThis.fetch=async(_url,options)=>{calls++;const body=JSON.parse(options.body);assert.equal(body.max_tokens,1800);assert.ok(!body.messages[0].content.includes('Thinker MUST return pathway'));return new Response(JSON.stringify({error:{message:'Request too large in organization private-org on tokens per minute (TPM): Limit 8000, Requested 8200, please reduce your message size',code:'rate_limit_exceeded'}}),{status:413});};
 await assert.rejects(callModel({GROQ_API_KEY:'fake',GROQ_MODEL:'test'},'critic','{}'),e=>e.status===413&&e.kind==='request_size'&&!e.retryable&&e.sizeDetails.limit===8000&&e.sizeDetails.requested===8200&&!e.message.includes('private-org'));assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});
