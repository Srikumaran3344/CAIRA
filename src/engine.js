import {initializeExploration,selectTask,pathContext,finishPath,reopenPath} from './exploration.js';
import {ROLES,DEFAULT_PROVIDERS,callModel,configurations} from './providers.js';
export const emptyState=()=>({id:null,status:'idle',topic:'',seed:'',mode:'demo',purpose:'research',maxCycles:0,cycle:0,calls:0,messages:0,candidates:0,frontier:[],memory:[],notes:[],pending:null,selections:{},providerRuntime:{},exploration:null,nextAt:0,error:null,inflight:null,delayMs:5000});
const cycleLimit=value=>{const n=Number(value??0);if(!Number.isSafeInteger(n)||n<0||n>1000000)throw new Error('Cycle limit must be a whole number from 0 to 1000000 (0 = unlimited).');return n;};
const short=(x,n=1800)=>String(x||'').slice(0,n);
export class ResearchEngine {
  constructor(store,env={},caller=callModel){this.store=store;this.env=env;this.caller=caller;this.state={...emptyState(),...store.load()};if(this.state.id)initializeExploration(this.state,this.state.exploration?[]:store.export(this.state.id).filter(r=>r.kind==='branch'));this.busy=false;this.controller=null;}
  recover(){if(this.state.inflight){this.state.status='blocked';this.state.error={kind:'interrupted',message:'Server stopped during a provider request. Its outcome is unknown; resume explicitly to retry that role.'};this.state.inflight=null;this.store.commit(this.state);}}
  snapshot(){return {...this.state,exploration:this.state.exploration?{...this.state.exploration,paths:this.state.exploration.paths.map(({proposal,explored,...summary})=>summary)}:null,configured:configurations(this.env),recent:this.state.id?this.store.list(this.state.id,'message',120):[],runs:this.store.runs()};}
  start(input) {
    if(this.busy||['running','pausing'].includes(this.state.status))throw new Error('Pause the current run before starting another.');
    if(typeof input.topic!=='string'||!input.topic.trim()||input.topic.length>500||typeof input.seed!=='string'||(input.purpose!=='solution'&&!input.seed.trim())||input.seed.length>8000||!['live','demo'].includes(input.mode))throw new Error('Enter a topic (up to 500 characters), seed evidence (up to 8000), and valid mode.');
    const purpose=input.purpose??'research';if(!['research','solution'].includes(purpose))throw new Error('Choose Research or Solutions.');const maxCycles=cycleLimit(input.maxCycles);
    this.state={...emptyState(),purpose,maxCycles,id:crypto.randomUUID(),topic:input.topic,seed:input.seed,mode:input.mode,status:'running',created:new Date().toISOString(),delayMs:input.mode==='demo'?500:Math.max(3000,Math.min(60000,Number(input.delayMs)||5000))};
    initializeExploration(this.state);this.state.frontier=[];
    this.store.commit(this.state,[{kind:'run',data:{topic:input.topic,seed:input.seed,mode:input.mode,purpose,maxCycles,created:this.state.created}}]);
  }
  startExample(example,pathId,note='',topic=''){
    if(this.state.id||this.busy)throw new Error('A trial already exists.');
    const records=example.records||[],run=records.find(r=>r.kind==='run');
    if(!run||!records.some(r=>r.kind==='branch'))throw new Error('This example has no full branch export.');
    const cycle=Math.max(...records.filter(r=>r.kind==='branch').map(r=>r.cycle||0));
    const s={...emptyState(),id:crypto.randomUUID(),topic:topic||run.topic,seed:run.seed,purpose:run.purpose||'research',mode:'live',status:'paused',created:new Date().toISOString(),cycle,maxCycles:cycle+5,trialStartCycle:cycle,delayMs:20000,messages:records.filter(r=>r.kind==='message').length};
    const latest=new Map();for(const r of records)if(r.kind==='path')latest.set(r.id,{...structuredClone(r),explored:[]});
    for(const r of records)if(r.kind==='branch'&&latest.has(r.pathId))latest.get(r.pathId).explored.push({cycle:r.cycle,changes:r.outputs?.thinker?.pathway?.changes||[],outcome:r.progress?'Proposal advanced':'No material progress',summary:short(r.outputs?.thinker?.pathway?.summary||r.solutionSummary||r.title,500)});
    if(latest.size)s.exploration={version:1,paths:[...latest.values()],discoveryAttempts:3,blockSize:5,blockUsed:0,duplicates:[]};
    initializeExploration(s,records.filter(r=>r.kind==='branch'));
    const consumed=new Set(records.filter(r=>r.kind==='branch').map(r=>r.selectedPossibilityId));
    const savedQueue=records.filter(r=>r.kind==='branch').flatMap(r=>r.childPossibilities||[]).filter(q=>!consumed.has(q.id));
    if(savedQueue.length){s.exploration.queue=structuredClone(savedQueue);s.frontier=s.exploration.queue;}
    const chosen=pathId?s.exploration.paths.find(p=>p.id===pathId):s.exploration.paths.at(-1);if(!chosen)throw new Error('Select a valid sample path.');
    reopenPath(s,chosen.id,note?'Visitor guidance: '+note:'Revisit this sample and address its current unresolved objections.');
    if(note)s.notes=[note];s.status='running';this.state=s;
    this.store.commit(s,records.map(({kind,seq,...data})=>({kind,data:kind==='run'?{...data,topic:s.topic,mode:'live',created:s.created,maxCycles:s.maxCycles,sourceExample:example.title}:data})));
  }
  pause(){this.state.status=this.busy?'pausing':'paused';this.store.commit(this.state);this.controller?.abort();}
  deleteHistory({run,confirmation},all=false){
    if(confirmation!==(all?'CLEAR ALL HISTORY':'DELETE RUN'))throw new Error('Confirm permanent deletion first.');
    if(!all&&(typeof run!=='string'||!run||!this.store.hasRun(run)))throw new Error('Run not found. Refresh the archive.');
    const reset=all||run===this.state.id;
    if(reset&&this.busy){this.pause();throw new Error('Pausing the current request. Wait until it stops, then delete again.');}
    const next=reset?{...emptyState(),selections:this.state.selections,delayMs:this.state.delayMs}:this.state;
    this.store.deleteHistory(all?null:run,next);this.state=next;
  }
  setLimit(value){const n=cycleLimit(value);if(!this.state.id)throw new Error('Start a run first.');if(n&&n<this.state.cycle+(this.state.pending?1:0))throw new Error('Limit cannot be below completed cycles or the cycle in progress.');this.state.maxCycles=n;if(n&&this.state.cycle>=n&&!this.busy)this.state.status='completed';this.store.commit(this.state,[{kind:'change',data:{type:'cycleLimit',maxCycles:n,time:new Date().toISOString()}}]);}
  resume(){if(this.state.status==='exhausted')throw new Error('All paths are finished or parked. Reopen a path with new evidence in Reports before resuming.');if(!this.state.id)throw new Error('Start a run first.');if(this.busy)throw new Error('Wait for the current request to stop.');if(this.state.maxCycles&&this.state.cycle>=this.state.maxCycles)throw new Error('Increase the cycle limit before resuming.');this.state.status='running';this.state.error=null;this.state.nextAt=0;if(this.state.pending)this.state.pending.retries=0;this.store.commit(this.state);}
  reopen(id,reason){if(this.busy||['running','pausing'].includes(this.state.status))throw new Error('Pause before reopening a path.');reopenPath(this.state,id,reason);this.store.commit(this.state,[{kind:'change',data:{type:'reopenPath',pathId:id,reason,time:new Date().toISOString()}}]);}
  note(text){if(!['paused','blocked','completed','exhausted'].includes(this.state.status))throw new Error('Pause before adding a note.');if(typeof text!=='string'||!text.trim()||text.length>3000)throw new Error('Enter a note up to 3000 characters.');this.state.notes.push(text);this.state.notes=this.state.notes.slice(-8);this.store.commit(this.state,[{kind:'message',data:{role:'human',text,time:new Date().toISOString()}}]);}
  switchModel({role,provider,model,approved,freeConfirmed}) {
    if(this.busy||!['paused','blocked'].includes(this.state.status))throw new Error('Pause before changing models.');
    if(approved!==true||freeConfirmed!==true)throw new Error('Explicit approval and confirmation of free API access are required.');
    if(!ROLES.includes(role)||!['GEMINI','GROQ','OPENROUTER'].includes(provider)||typeof model!=='string'||!model.trim()||model.length>180||!this.env[`${provider}_API_KEY`])throw new Error('Choose a configured provider, valid role and model ID.');
    if(provider==='OPENROUTER'&&!model.endsWith(':free'))throw new Error('OpenRouter requires an explicit :free model.');
    const previous=this.state.selections[role]||{provider:DEFAULT_PROVIDERS[role],model:this.env[`${DEFAULT_PROVIDERS[role]}_MODEL`]};
    this.state.selections[role]={provider,model:model.trim()};this.state.error=null;this.state.status='paused';if(this.state.pending)this.state.pending.retries=0;
    this.store.commit(this.state,[{kind:'change',data:{role,previous,next:this.state.selections[role],approved:true,time:new Date().toISOString()}}]);
  }
  context(role){const s=this.state,p=s.pending;return JSON.stringify({exploration:pathContext(s,p.task,p.outputs.thinker?.solution||p.outputs.thinker?.text),purpose:s.purpose,originalConstraints:s.purpose==='solution'?s.seed:undefined,topic:s.topic,seed:s.seed,humanNotes:s.notes.map(x=>short(x,500)),researchMemory:s.memory.slice(-6).map(m=>({...m,correction:short(m.correction,350),critic:short(m.critic,250)})),branch:p.task,cycle:s.cycle+1,currentCycle:Object.fromEntries(Object.entries(p.outputs).map(([k,v])=>[k,{title:v.title,solutionSummary:v.solutionSummary,solution:v.solution,constraintsSatisfied:v.constraintsSatisfied,violations:v.violations,avenues:v.avenues,branchOrder:v.branchOrder,text:k==='thinker'?v.text:short(v.text,1800),pathway:v.pathway,assessment:v.assessment,decision:v.decision,citations:v.citations.slice(0,5).map(c=>short(c,100))}])),formatCorrection:p.retries?'Previous response failed. Return exactly the requested JSON fields, concise text, no markdown.':undefined,task:role});}
  demo(role){const c=this.state.cycle+1;const path=this.state.pending.task.pathId;const n=this.state.exploration.paths.find(p=>p.id===path);return {branchOrder:[0,1,2],pathway:{summary:`Demo path ${n?.createdCycle||c}: prototype revision ${c}`,mechanism:`Scripted mechanism ${n?.createdCycle||c}`,changes:[`Added test case ${c}`],resolvedObjections:[],openQuestions:['Requires real-world testing'],nextTest:`Demo comparison ${c}`,evidenceNeeded:['Real measurements']},assessment:{progress:true,score:3,duplicateOf:'',distinction:'',resolvedObjections:[],openQuestions:['Requires real-world testing'],outcome:'develop',rationale:'Scripted demo advances a test plan.'},...(this.state.purpose==='solution'?{solutionSummary:'Demo proposal: test a small solution within the supplied limits.',solution:'Scripted example only. List the constraints, construct a small trial, check its result, and refine it. This is not a generated answer to your problem. Revision '+c,constraintsSatisfied:false,violations:['Scripted demo has not evaluated your constraints.']}:{}),role,title:`${role} exploration ${this.state.cycle+1}`,text:`DEMO cycle ${c} — ${this.state.pending.task.question}\n${role==='thinker'?'Propose a measurable alternative and compare it with the existing explanation.':role==='mentor'?'Ask which observation would distinguish these explanations. Label assumptions.':role==='critic'?'A missing controlled comparison needs revision, not rejection.': 'Retain the correction in research memory and explore the next test.'}`,decision:role==='critic'||role==='auditor'?'revise':'continue',avenues:role==='thinker'?[`Cycle ${c}: change the mechanism`,`Cycle ${c}: test a different environmental assumption`,`Cycle ${c}: compare an alternative intervention`]:[],citations:[],provider:'DEMO',model:'scripted demonstration',time:new Date().toISOString()};}
  async tick(now=Date.now()) {
    if(this.busy||this.state.status!=='running'||now<this.state.nextAt)return;
    if(this.state.maxCycles&&this.state.cycle>=this.state.maxCycles){this.state.status='completed';this.store.commit(this.state);return;}
    this.busy=true;const s=this.state;
    try {
      if(!s.pending){const task=selectTask(s);if(!task){s.status='exhausted';s.error=null;this.store.commit(s);return;}s.pending={task,outputs:{},retries:0};}
      const role=ROLES.find(r=>!s.pending.outputs[r]);
      this.controller=new AbortController();s.inflight={role,started:new Date().toISOString()};s.calls++;this.store.commit(s);
      const output=s.mode==='demo'?this.demo(role):await this.caller(this.env,role,this.context(role),s.selections[role],this.controller.signal,s.providerRuntime);
      s.calls+=((output.attemptCount??1)-1);s.inflight=null;s.pending.outputs[role]=output;s.pending.retries=0;s.messages++;
      const records=[{kind:'message',data:{...output,role,cycle:s.cycle+1}}];
      if(output.fallback)records.push({kind:'change',data:{type:'automaticFallback',role,provider:output.provider,...output.fallback,time:output.time}});
      if(role==='auditor'){
        const p=s.pending;let decision=output.decision;
        if(decision==='terminate'&&p.outputs.critic.decision!=='terminate')decision='revise';
        if(decision==='candidate'&&!ROLES.every(r=>['candidate','continue'].includes(p.outputs[r].decision)))decision='revise';
        if(s.purpose==='solution'&&(output.constraintsSatisfied!==true||output.violations?.length))decision='revise';
        const node={purpose:s.purpose,solutionSummary:p.outputs.thinker.solutionSummary,solution:p.outputs.thinker.solution,constraintsSatisfied:output.constraintsSatisfied,violations:output.violations,id:crypto.randomUUID(),parent:p.task.parent,depth:p.task.depth,title:p.outputs.thinker.title,status:decision==='terminate'?'terminated':decision==='continue'?'active':decision,outputs:p.outputs,cycle:s.cycle+1,created:new Date().toISOString(),novelty:'Unverified; independent evidence and literature review required.'};
        records.push({kind:'branch',data:node});s.cycle++;
        const lesson={branch:node.id,decision:node.status,correction:short(output.text,650),critic:short(p.outputs.critic.text,450)};s.memory.push(lesson);s.memory=s.memory.slice(-16);
        const path=finishPath(s,node,p.task);records.push({kind:'path',data:structuredClone({...path,explored:undefined})});
        if(node.status==='candidate')s.candidates++;
        if(s.purpose==='solution')records.push({kind:'report',data:{...node,topic:s.topic,seed:s.seed,notes:[...s.notes],label:node.status==='candidate'?'Reviewed solution candidate':'Solution revision'}});
        if(node.status==='candidate'&&s.purpose!=='solution'){records.push({kind:'report',data:{...node,topic:s.topic,seed:s.seed,notes:s.notes,label:'Candidate hypothesis — not a verified discovery'}});}
        if(s.purpose!=='solution'&&s.cycle%10===0)records.push({kind:'report',data:{label:'Research checkpoint',cycle:s.cycle,topic:s.topic,memory:s.memory,time:new Date().toISOString()}});
        s.pending=null;
      }
      if(!s.pending&&s.maxCycles&&s.cycle>=s.maxCycles)s.status='completed';
      if(s.status==='pausing')s.status='paused';
      s.nextAt=Date.now()+Math.max(s.delayMs,s.mode==='live'&&output.provider==='GEMINI'?20000:0);s.error=null;this.store.commit(s,records);
    } catch(error) {
      s.inflight=null;s.calls+=((error.attemptCount??1)-1);
      if(this.controller?.signal.aborted){s.status='paused';s.error=null;this.store.commit(s,[{kind:'event',data:{type:'cancelled',message:'Manual pause cancelled the local request. Provider usage may still count.',time:new Date().toISOString()}}]);}
      else {
        const retries=(s.pending?.retries||0)+1;if(s.pending)s.pending.retries=retries;
        s.error={kind:error.kind||'internal',message:error.message,role:error.role||ROLES.find(r=>!s.pending?.outputs[r]),provider:error.provider,status:error.status,retryAfter:error.retryAfter,quotaScope:error.quotaScope,quotaDetails:error.quotaDetails,diagnostics:error.diagnostics,formatIssue:error.formatIssue,failures:error.failures,time:new Date().toISOString()};
        const gemini=error.provider==='GEMINI';
        const temporary=gemini&&(error.status>=500||error.kind==='network'||(error.status===429&&error.quotaScope==='minute'));
        const retryLimit=error.provider==='OPENROUTER'?1:gemini&&error.status===429?3:2;
        if(error.retryable&&(temporary||retries<=retryLimit)){const backoff=gemini?Math.min(300000,30000*2**Math.min(retries-1,4)):Math.min(30000,5000*2**retries);const wait=Math.max(backoff,error.retryAfterMs||0);s.nextAt=Date.now()+wait;s.error.message+=` Cooling down; automatic retry in ${Math.ceil(wait/1000)} seconds. Pause remains available.`;} 
        else {s.status='blocked';if(error.provider==='OPENROUTER'&&error.retryable)s.error.message+=' Automatic retries stopped to preserve API credits. The unfinished cycle is saved.';}
        this.store.commit(s,[{kind:'error',data:s.error}]);
      }
    } finally {this.busy=false;this.controller=null;}
  }
}
