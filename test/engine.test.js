import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ResearchStore} from '../src/store.js';
import {ResearchEngine} from '../src/engine.js';
import {ProviderError} from '../src/providers.js';
import {researchAPI} from '../src/api.js';
function setup(caller,env={}){const db=new DatabaseSync(':memory:');const sql={exec:(q,...a)=>a.length?db.prepare(q).run(...a):db.exec(q),rows:(q,...a)=>db.prepare(q).all(...a),transaction:fn=>{db.exec('BEGIN');try{fn();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}};const store=new ResearchStore(sql);const engine=new ResearchEngine(store,env,caller);return {db,store,engine};}
const start=(engine,mode='demo')=>engine.start({topic:'Test topic',seed:'[S1] controlled observation',mode});
const output=(decision='continue')=>({title:'Testable hypothesis',text:'Correction: distinguish observation from assumption.',decision,citations:['S1'],avenues:['A different test'],model:'test',provider:'TEST'});

test('switching a paused trial model preserves its cycle budget and history',async()=>{
 const {engine,store,db}=setup(async()=>output(),{GROQ_API_KEY:'fake',GROQ_MODEL:'primary'});
 engine.start({topic:'Test',seed:'',purpose:'solution',mode:'live',maxCycles:5});
 for(let i=0;i<4;i++)await engine.tick(Number.MAX_SAFE_INTEGER);
 const id=engine.state.id;engine.pause();engine.switchModel({role:'critic',provider:'GROQ',model:'primary',approved:true,freeConfirmed:true});
 assert.equal(engine.state.cycle,1);assert.equal(engine.state.maxCycles,5);engine.resume();
 for(let i=0;i<20;i++)await engine.tick(Number.MAX_SAFE_INTEGER);
 assert.equal(engine.state.cycle,5);assert.equal(engine.state.status,'completed');assert.equal(store.export(id).filter(r=>r.kind==='branch').length,5);db.close();
});

for(const slug of ['waste-ideas','solar-shading'])test('published '+slug+' retains its graph and can continue safely',async()=>{
 const example=JSON.parse(readFileSync(new URL('../public/examples/'+slug+'.json',import.meta.url),'utf8'));
 const {engine,store,db}=setup(async()=>output());
 engine.startExample(example,'','Review the remaining objections.');
 const original=example.records.filter(r=>r.kind==='branch');
 assert.equal(engine.state.maxCycles,15);
 assert.ok(store.list(engine.state.id,'branch').every(r=>r.seq<=example.records.length));
 assert.deepEqual(store.export(engine.state.id).filter(r=>r.kind==='branch').map(r=>[r.id,r.parent]),original.map(r=>[r.id,r.parent]));
 for(let i=0;i<24;i++)await engine.tick(Number.MAX_SAFE_INTEGER);
 assert.equal(engine.state.cycle,15,JSON.stringify(engine.state.error));
 assert.equal(engine.state.status,'completed');assert.equal(engine.state.calls,20);db.close();
});

test('sample continuation copies branch history and stops after five additional cycles',async()=>{
 const original=setup();start(original.engine);for(let i=0;i<8;i++)await original.engine.tick(Number.MAX_SAFE_INTEGER);
 const records=original.store.export(original.engine.state.id),example={title:'Recorded sample',records};
 const snapshot=JSON.stringify(example),fork=setup();
 assert.throws(()=>fork.engine.startExample(example,'missing'),/valid sample path/);
 assert.equal(fork.engine.state.id,null);
 fork.engine.startExample(example,'','Hi','My question');
 assert.equal(fork.engine.state.cycle,2);assert.equal(fork.engine.state.maxCycles,7);
 assert.notEqual(fork.engine.state.id,original.engine.state.id);
 assert.equal(fork.store.export(fork.engine.state.id).filter(r=>r.kind==='branch').length,2);
 fork.engine.caller=async()=>output();
 for(let i=0;i<24;i++)await fork.engine.tick(Number.MAX_SAFE_INTEGER);
 assert.equal(fork.engine.state.cycle,7,JSON.stringify(fork.engine.state.error));assert.equal(fork.engine.state.status,'completed');
 assert.equal(fork.engine.state.calls,20);assert.equal(JSON.stringify(example),snapshot);
 original.db.close();fork.db.close();
});

test('OpenRouter response failures stop after one repeated model pass and preserve completed roles',async()=>{
 let failures=0;const {engine,store,db}=setup(async(_env,role)=>{if(role!=='auditor')return output();failures++;throw new ProviderError('Unreadable API response',{provider:'OPENROUTER',role,kind:'transport',retryable:true,attemptCount:2,diagnostics:{httpStatus:200,responseType:'html',responseCharacters:50}});});
 start(engine,'live');for(let i=0;i<5;i++)await engine.tick(Number.MAX_SAFE_INTEGER);
 assert.equal(failures,2);assert.equal(engine.state.status,'blocked');assert.equal(engine.state.messages,3);assert.equal(engine.state.calls,7);assert.ok(engine.state.pending.outputs.critic);assert.match(engine.state.error.message,/preserve API credits/);assert.equal(store.load().error.diagnostics.responseType,'html');await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(failures,2);db.close();
});
test('300 autonomous cycles continue without browser, retain all history, and bound context',async()=>{const {engine,store,db}=setup();start(engine);for(let i=0;i<1200;i++)await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(engine.state.cycle,300);assert.equal(engine.state.messages,1200);assert.equal(engine.state.status,'running');assert.equal(store.export(engine.state.id).filter(r=>r.kind==='branch').length,300);assert.ok(engine.state.frontier.length>24);assert.equal(engine.state.exploration.paths.length,300);assert.ok(engine.state.memory.length<=16);await engine.tick(Number.MAX_SAFE_INTEGER);assert.ok(engine.context('mentor').length<32000);db.close();});
test('quota stop never retries or switches until explicit action',async()=>{let calls=0;const {engine,db}=setup(async()=>{calls++;throw new ProviderError('Rate limit reached',{kind:'quota',status:429,role:'thinker',provider:'GEMINI'});},{GROQ_API_KEY:'fake',GROQ_MODEL:'free-test'});start(engine,'live');await engine.tick();await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(calls,1);assert.equal(engine.state.status,'blocked');assert.throws(()=>engine.switchModel({role:'thinker',provider:'GROQ',model:'free-test',approved:false,freeConfirmed:true}));engine.switchModel({role:'thinker',provider:'GROQ',model:'free-test',approved:true,freeConfirmed:true});assert.equal(engine.state.status,'paused');assert.equal(engine.state.selections.thinker.provider,'GROQ');db.close();});
test('pause aborts in-flight request and resumes the unfinished role',async()=>{let seen=[];const {engine,db}=setup((_env,role,_context,_pick,signal)=>new Promise((resolve,reject)=>{seen.push(role);signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')));}));start(engine,'live');const pending=engine.tick();engine.pause();await pending;assert.equal(engine.state.status,'paused');assert.equal(engine.state.messages,0);engine.caller=async(_env,role)=>{seen.push(role);return output();};engine.resume();await engine.tick();assert.deepEqual(seen,['thinker','thinker']);assert.ok(engine.state.pending.outputs.thinker);db.close();});
test('partial cycle survives restart; ambiguous in-flight recovery requires explicit resume',async()=>{const {engine,store,db}=setup();start(engine);await engine.tick();const restored=new ResearchEngine(store);restored.recover();await restored.tick(Number.MAX_SAFE_INTEGER);assert.equal(restored.state.messages,2);assert.ok(restored.state.pending.outputs.mentor);restored.state.inflight={role:'critic'};store.commit(restored.state);const interrupted=new ResearchEngine(store);interrupted.recover();assert.equal(interrupted.state.status,'blocked');assert.equal(interrupted.state.error.kind,'interrupted');db.close();});
test('candidate reports and terminated branches do not end autonomous exploration',async()=>{let n=0;const {engine,store,db}=setup(async(_env,role)=>{n++;return output(role==='auditor'?'candidate':'continue');});start(engine,'live');for(let i=0;i<4;i++)await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(engine.state.candidates,1);assert.equal(engine.state.status,'running');assert.equal(store.list(engine.state.id,'report').length,1);engine.caller=async()=>output('terminate');for(let i=0;i<8;i++)await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(engine.state.cycle,3);assert.equal(engine.state.status,'running');assert.ok(n===4);db.close();});
test('transient errors retry twice, then block with completed role preserved',async()=>{let count=0;const {engine,db}=setup(async()=>{count++;if(count===1)return output();throw new ProviderError('Bad JSON',{kind:'format',retryable:true});});start(engine,'live');for(let i=0;i<4;i++)await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(engine.state.status,'blocked');assert.equal(count,4);assert.equal(engine.state.messages,1);assert.ok(engine.state.pending.outputs.thinker);db.close();});
test('concurrent ticks cannot duplicate calls and switching during a call is rejected',async()=>{let finish,calls=0;const {engine,db}=setup(()=>new Promise(resolve=>{calls++;finish=resolve;}));start(engine,'live');const first=engine.tick();await engine.tick();assert.equal(calls,1);assert.throws(()=>engine.switchModel({}));finish(output());await first;assert.equal(engine.state.messages,1);db.close();});
test('model correction enters next branch context and rejected termination is revised',async()=>{const {engine,store,db}=setup(async(_env,role)=>output(role==='auditor'?'terminate':'continue'));start(engine,'live');for(let i=0;i<5;i++)await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(store.list(engine.state.id,'branch')[0].status,'revise');assert.match(engine.context('mentor'),/distinguish observation/);db.close();});

test('cycle limit stops at a complete cycle and can extend the same persisted run',async()=>{const {engine,store,db}=setup();engine.start({topic:'Solve',seed:'',purpose:'solution',mode:'demo',maxCycles:2});const id=engine.state.id;for(let i=0;i<12;i++)await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(engine.state.cycle,2);assert.equal(engine.state.messages,8);assert.equal(engine.state.status,'completed');assert.throws(()=>engine.resume());const restored=new ResearchEngine(store);restored.setLimit(3);restored.resume();for(let i=0;i<4;i++)await restored.tick(Number.MAX_SAFE_INTEGER);assert.equal(restored.state.id,id);assert.equal(restored.state.cycle,3);assert.equal(store.list(id,'report').length,3);assert.equal(restored.state.status,'completed');restored.setLimit(0);restored.resume();await restored.tick(Number.MAX_SAFE_INTEGER);assert.equal(restored.state.status,'running');assert.throws(()=>restored.setLimit(3));db.close();});
test('limit can change during a run but never discard an unfinished cycle',async()=>{const {engine,db}=setup();start(engine);await engine.tick();engine.setLimit(1);for(let i=0;i<3;i++)await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(engine.state.status,'completed');assert.equal(engine.state.messages,4);for(const value of [-1,1.5,'bad',1000001])assert.throws(()=>engine.setLimit(value));db.close();});
test('constraint failures prevent candidate approval and every solution revision is retained',async()=>{const {engine,store,db}=setup(async(_env,role,context)=>{const c=JSON.parse(context);assert.equal(c.originalConstraints,'Only algebra; no calculus.');return {...output(role==='auditor'?'candidate':'continue'),solutionSummary:'Algebra proposal',solution:'Full solution steps.',constraintsSatisfied:false,violations:['Uses calculus']};});engine.start({topic:'Solve a problem',seed:'Only algebra; no calculus.',purpose:'solution',mode:'live',maxCycles:2});for(let i=0;i<8;i++)await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(engine.state.candidates,0);const reports=store.list(engine.state.id,'report');assert.equal(reports.length,2);assert.ok(reports.every(r=>['revise','parked'].includes(r.status)&&r.solution==='Full solution steps.'));assert.equal(reports[0].seed,'Only algebra; no calculus.');db.close();});
test('approved solution candidate preserves full proposal and audit',async()=>{const {engine,store,db}=setup(async(_env,role)=>({...output(role==='auditor'?'candidate':'continue'),solutionSummary:'A feasible approach',solution:'Detailed answer.',constraintsSatisfied:true,violations:[]}));engine.start({topic:'Solve',seed:'',purpose:'solution',mode:'live',maxCycles:1});for(let i=0;i<4;i++)await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(engine.state.candidates,1);assert.equal(store.list(engine.state.id,'report')[0].label,'Reviewed solution candidate');db.close();});

test('20 cycles complete through actual provider adapter after mixed Gemini quota and format failures (mock HTTP)',async()=>{
 const original=globalThis.fetch;let geminiCalls=0;const geminiModels=[];
 try{globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);if(url.includes('googleapis')){geminiCalls++;geminiModels.push(body.model);if(geminiCalls===1)return new Response(JSON.stringify({error:{details:[{violations:[{quotaId:'RequestsPerDay',quotaValue:'20'}]}]}}),{status:429});if(geminiCalls===2)return new Response(JSON.stringify({choices:[{message:{content:'bad JSON'}}]}));if(geminiCalls===3)return new Response('{}',{status:503});}const response={...output(),text:'Updated test proposal '+geminiCalls,quality:{materialChange:true,changeEvidence:JSON.parse(body.messages.at(-1).content).currentCycle.thinker?.text||'Updated test proposal '+geminiCalls,complete:false,objections:[],calculations:[],issues:[]},avenues:['Scenario at step '+geminiCalls],pathway:{summary:'Test approach',mechanism:'Mock mechanism',changes:['Updated test '+geminiCalls],resolvedObjections:[],openQuestions:['Test in field'],nextTest:'Pilot comparison',evidenceNeeded:[]},assessment:{progress:true,score:3,duplicateOf:'',distinction:'',resolvedObjections:[],openQuestions:['Test in field'],outcome:'develop',rationale:'Changed test'}};return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(response)}}]}));};
 const {engine,store,db}=setup(undefined,{GEMINI_API_KEY:'fake',GEMINI_MODEL:'primary',GROQ_API_KEY:'fake',GROQ_MODEL:'groq',OPENROUTER_API_KEY:'fake',OPENROUTER_MODEL:'nvidia/test:free'});
 engine.start({topic:'20 cycle test',seed:'[S1] observation',mode:'live',maxCycles:20});
 for(let i=0;i<90&&engine.state.status==='running';i++)await engine.tick(Number.MAX_SAFE_INTEGER);
 assert.equal(engine.state.status,'completed');assert.equal(engine.state.cycle,20);assert.equal(engine.state.messages,80);assert.equal(geminiModels.filter(m=>m==='primary').length,1);assert.ok(engine.state.calls>80);assert.equal(store.list(engine.state.id,'branch').length,20);db.close();
 }finally{globalThis.fetch=original;}
});
test('Gemini minute limit waits automatically; manual pause prevents the retry',async()=>{let calls=0;const {engine,db}=setup(async()=>{calls++;throw new ProviderError('Minute quota',{provider:'GEMINI',kind:'quota',status:429,quotaScope:'minute',retryable:true,retryAfterMs:90000});});start(engine,'live');const before=Date.now();await engine.tick();assert.equal(engine.state.status,'running');assert.ok(engine.state.nextAt>=before+90000);await engine.tick();assert.equal(calls,1);engine.pause();await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(calls,1);db.close();});
test('unclassified Gemini 429 stops after bounded recovery rather than retrying forever',async()=>{let calls=0;const {engine,db}=setup(async()=>{calls++;throw new ProviderError('Unknown quota',{provider:'GEMINI',kind:'quota',status:429,quotaScope:'unknown',retryable:true});});start(engine,'live');for(let i=0;i<6;i++)await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(calls,4);assert.equal(engine.state.status,'blocked');db.close();});


test('deleting an archived run removes only its records and survives restart',async()=>{
 const {engine,store,db}=setup();start(engine);for(let i=0;i<4;i++)await engine.tick(Number.MAX_SAFE_INTEGER);const old=engine.state.id;engine.pause();start(engine);await engine.tick();const current=engine.state.id;
 engine.deleteHistory({run:old,confirmation:'DELETE RUN'});
 assert.equal(store.export(old).length,0);assert.ok(store.export(current).length>0);assert.equal(engine.state.status,'running');assert.equal(new ResearchEngine(store).state.id,current);assert.deepEqual(store.runs().map(r=>r.id),[current]);db.close();
});
test('deleting the current run clears its pending state but preserves settings and older runs',async()=>{
 const {engine,store,db}=setup();start(engine);const old=engine.state.id;engine.pause();start(engine);await engine.tick();const current=engine.state.id;engine.state.selections={thinker:{provider:'GEMINI',model:'test'}};
 engine.deleteHistory({run:current,confirmation:'DELETE RUN'});await engine.tick(Number.MAX_SAFE_INTEGER);
 assert.equal(store.export(current).length,0);assert.ok(store.export(old).length>0);assert.equal(engine.state.id,null);assert.equal(engine.state.status,'idle');assert.equal(engine.state.pending,null);assert.deepEqual(engine.state.frontier,[]);assert.equal(new ResearchEngine(store).state.selections.thinker.model,'test');db.close();
});
test('clear history requires confirmation, deletes all runs atomically, and permits a fresh run',async()=>{
 const {engine,store,db}=setup();start(engine);await engine.tick();engine.pause();start(engine);await engine.tick();
 assert.throws(()=>engine.deleteHistory({},true),/Confirm/);assert.equal(store.runs().length,2);
 assert.throws(()=>engine.deleteHistory({run:'unknown',confirmation:'DELETE RUN'}),/Run not found/);assert.equal(store.runs().length,2);
 engine.deleteHistory({confirmation:'CLEAR ALL HISTORY'},true);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM records').get().n,0);assert.equal(store.load().id,null);assert.equal(new ResearchEngine(store).state.status,'idle');
 start(engine);await engine.tick();assert.equal(store.runs().length,1);assert.equal(engine.state.messages,1);db.close();
});
test('deletion pauses an in-flight call and cannot be undone by its late response',async()=>{
 let finish;const {engine,store,db}=setup(()=>new Promise(resolve=>{finish=resolve;}));start(engine,'live');const id=engine.state.id;const pending=engine.tick();
 assert.throws(()=>engine.deleteHistory({confirmation:'CLEAR ALL HISTORY'},true),/Wait until it stops/);assert.equal(engine.state.status,'pausing');assert.ok(store.export(id).length);
 finish(output());await pending;assert.equal(engine.state.status,'paused');engine.deleteHistory({confirmation:'CLEAR ALL HISTORY'},true);await engine.tick(Number.MAX_SAFE_INTEGER);assert.equal(store.export(id).length,0);assert.equal(store.load().id,null);db.close();
});
test('history deletion rolls back records if saving replacement state fails',()=>{
 const {engine,store,db}=setup();start(engine);const id=engine.state.id;
 db.exec("CREATE TRIGGER reject_reset BEFORE UPDATE ON state BEGIN SELECT RAISE(ABORT, 'test failure'); END;");
 assert.throws(()=>engine.deleteHistory({confirmation:'CLEAR ALL HISTORY'},true),/test failure/);assert.equal(engine.state.id,id);assert.ok(store.export(id).length);db.close();
});

test('private history API confirms deletion and returns refreshed archive state',async()=>{
 const {engine,store,db}=setup();start(engine);const first=engine.state.id;engine.pause();start(engine);
 const call=(action,body)=>researchAPI(new Request('https://site/api/'+action,{method:'POST',body:JSON.stringify(body)}),engine);
 assert.equal((await call('delete-run',{run:first})).status,400);
 const selected=await call('delete-run',{run:first,confirmation:'DELETE RUN'});assert.equal(selected.status,200);assert.equal((await selected.json()).runs.length,1);
 const cleared=await call('clear-history',{confirmation:'CLEAR ALL HISTORY'});assert.equal(cleared.status,200);const result=await cleared.json();assert.equal(result.id,null);assert.deepEqual(result.recent,[]);assert.deepEqual(result.runs,[]);
 assert.equal((await researchAPI(new Request('https://site/api/reports'),engine)).status,200);assert.equal(store.runs().length,0);db.close();
});

test('numerically inconsistent candidate is downgraded, persisted and supplied to next reviewer',async()=>{
 const {engine,store,db}=setup(async(_env,role)=>({...output(role==='auditor'?'candidate':'continue'),text:'The 400 litre tank at 20 litres per day lasts 90 days.',quality:role==='auditor'?{materialChange:true,changeEvidence:'The 400 litre tank at 20 litres per day lasts 90 days.',complete:true,objections:[],calculations:[{claim:'tank duration',operation:'divide',operands:[400,20],claimedResult:90,unit:'days'}],issues:[]}:undefined}));
 start(engine,'live');for(let i=0;i<4;i++)await engine.tick(Number.MAX_SAFE_INTEGER);
 assert.equal(engine.state.candidates,0);const branch=store.list(engine.state.id,'branch')[0];assert.equal(branch.status,'revise');assert.equal(branch.quality.calculations[0].computed,20);assert.equal(branch.progress,true);
 const restored=new ResearchEngine(store);assert.match(restored.state.exploration.paths[0].open.join(' '),/Arithmetic mismatch/);db.close();
});

test('review context retains the end of the thinker proposal and structured change checklist',async()=>{
 const {engine,db}=setup(async()=>({...output(),text:'A'.repeat(2500)+' Final claim: 400 / 20 = 20 days.',pathway:{changes:['Corrected duration'],openQuestions:[]}}));start(engine,'live');await engine.tick();
 const context=JSON.parse(engine.context('critic'));assert.match(context.currentCycle.thinker.text,/20 days\.$/);assert.deepEqual(context.currentCycle.thinker.pathway.changes,['Corrected duration']);assert.equal(context.exploration.qualityVersion,1);db.close();
});
