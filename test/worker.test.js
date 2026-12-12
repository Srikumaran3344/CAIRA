import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker,{validateOutput} from '../src/worker.js';
const password='a-test-password-at-least-20-chars';
const request=(body,token=password)=>new Request('https://caira.test/api/step',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
test('API denies unauthenticated requests before accessing providers',async()=>{const res=await worker.fetch(request({role:'thinker',context:'x'},'wrong'),{APP_PASSWORD:password});assert.equal(res.status,401);});
test('API rejects oversized context and invalid roles',async()=>{for(const body of [{role:'admin',context:'x'},{role:'thinker',context:'x'.repeat(32001)}])assert.equal((await worker.fetch(request(body),{APP_PASSWORD:password})).status,400);});
test('auditor cannot use a paid OpenRouter model',async()=>{const res=await worker.fetch(request({role:'auditor',context:'x'}),{APP_PASSWORD:password,OPENROUTER_API_KEY:'fake',OPENROUTER_MODEL:'paid-model'});assert.equal(res.status,400);});
test('malformed model results cannot enter branch decisions',()=>{assert.throws(()=>validateOutput({title:'x',text:'y',decision:'proven',citations:[]}));assert.throws(()=>validateOutput({title:'x',text:'y',decision:'continue',citations:[{}]}));assert.equal(validateOutput({title:'x',text:'y',decision:'revise',citations:[]}).decision,'revise');});
test('successful model output includes actual provider metadata',async()=>{const original=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({title:'Test',text:'Unverified hypothesis',decision:'continue',citations:[]})}}]}));try{const response=await worker.fetch(request({role:'thinker',context:'seed'}),{APP_PASSWORD:password,GEMINI_API_KEY:'fake',GEMINI_MODEL:'test-model'});assert.equal(response.status,200);assert.equal((await response.json()).provider,'GEMINI');}finally{globalThis.fetch=original;}});

test('private deletion endpoints require creator credentials and same-origin requests',async()=>{
 for(const action of ['delete-run','clear-history']){
  const url='https://caira.test/api/'+action;
  assert.equal((await worker.fetch(new Request(url,{method:'POST',body:'{}'}),{APP_PASSWORD:password})).status,401);
  assert.equal((await worker.fetch(new Request(url,{method:'POST',headers:{Authorization:'Bearer '+password,Origin:'https://other.test'},body:'{}'}),{APP_PASSWORD:password})).status,403);
 }
});
