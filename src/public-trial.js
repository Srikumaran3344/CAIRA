import {json} from './api.js';
import {ProviderError,configurations,ROLES} from './providers.js';

export const TRIAL_CYCLES=5;
export const dailyLimit=(value,fallback)=>Number.isSafeInteger(Number(value))&&Number(value)>=0?Number(value):fallback;
export function trialInput(body){
  if(typeof body.topic!=='string'||!body.topic.trim()||body.topic.length>500||typeof body.seed!=='string'||body.seed.length>3000||!['research','solution'].includes(body.purpose)||(body.purpose==='research'&&!body.seed.trim()))throw new Error('Enter a topic and up to 3000 characters of evidence or constraints.');
  return {topic:body.topic,seed:body.seed,purpose:body.purpose,mode:'live',maxCycles:TRIAL_CYCLES,delayMs:20000};
}
export async function publicRoute(request,env){
  const url=new URL(request.url),action=url.pathname.slice('/trial-api/'.length);
  if(env.PUBLIC_TRIAL_ENABLED!=='true')return json({error:'Live trials are not enabled. Explore a recorded run instead.'},503);
  if(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin)return json({error:'Origin rejected'},403);
  if(action==='start'&&request.method==='POST'){
    let body;try{const raw=await request.text();if(raw.length>5000)return json({error:'Request too large'},413);const input=JSON.parse(raw);
      if(input.exampleSlug){
        if(!/^[a-z0-9][a-z0-9-]{0,60}$/.test(input.exampleSlug))throw new Error('Invalid sample.');
        const catalog=await (await env.ASSETS.fetch(new Request(new URL('/examples/index.json',url)))).json();
        if(!catalog.some(x=>x.slug===input.exampleSlug))throw new Error('Sample not found.');
        const example=await (await env.ASSETS.fetch(new Request(new URL('/examples/'+input.exampleSlug+'.json',url)))).json();
        if(typeof input.note!=='string'||input.note.length>3000||typeof input.topic!=='string'||input.topic.length>500||typeof input.pathId!=='string'||input.pathId.length>100)throw new Error('Invalid sample edits.');
        body={example,note:input.note,topic:input.topic,pathId:input.pathId};
      }else body=trialInput(input);}catch(error){return json({error:error.message},400);}
    const budget=env.PUBLIC_BUDGET.get(env.PUBLIC_BUDGET.idFromName('global'));
    const admitted=await budget.fetch(new Request('https://internal/admit',{method:'POST'}));if(!admitted.ok)return admitted;
    const token=crypto.randomUUID();
    const result=await env.PUBLIC_TRIAL.get(env.PUBLIC_TRIAL.idFromName(token)).fetch(new Request('https://internal/api/start',{method:'POST',body:JSON.stringify(body)}));
    if(!result.ok)return result;
    return json({token,state:await result.json()});
  }
  if(!((request.method==='GET'&&['state','reports','graph','branch','records','export'].includes(action))||(request.method==='POST'&&['pause','resume','note','switch'].includes(action))))return json({error:'Public trials cannot extend cycles, delete history or start another run in the same session.'},403);
  const token=request.headers.get('Authorization')?.replace(/^Bearer /,'');
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token||''))return json({error:'Start a trial first.'},401);
  let body='{}';
  if(action==='switch'){
    try{const raw=await request.text();if(raw.length>2000)return json({error:'Request too large'},413);const input=JSON.parse(raw),config=configurations(env).find(c=>c.provider===input.provider&&c.configured);
      if(!ROLES.includes(input.role)||!config||![config.model,...config.fallbackModels].filter(Boolean).includes(input.model)||input.approved!==true||input.freeConfirmed!==true)return json({error:'Choose a configured trial model and confirm the change.'},400);
      body=JSON.stringify({role:input.role,provider:input.provider,model:input.model,approved:true,freeConfirmed:true});
    }catch{return json({error:'Invalid model change'},400);}
  }
  if(action==='note'){
    try{const raw=await request.text();if(raw.length>16000)return json({error:'Note too large'},413);const input=JSON.parse(raw);if(typeof input.text!=='string'||!input.text.trim()||input.text.length>3000)return json({error:'Enter a note up to 3000 characters.'},400);body=JSON.stringify({text:input.text});}catch{return json({error:'Invalid note'},400);}
  }
  url.pathname='/api/'+action;url.searchParams.delete('run');
  return env.PUBLIC_TRIAL.get(env.PUBLIC_TRIAL.idFromName(token)).fetch(new Request(url,{method:request.method,...(request.method==='POST'?{body}:{})}));
}
export class PublicBudget {
  constructor(ctx,env){this.ctx=ctx;this.env=env;}
  async fetch(request){
    const action=new URL(request.url).pathname;
    return this.ctx.storage.transaction(async storage=>{
      const day=new Date().toISOString().slice(0,10);let usage=await storage.get('usage');if(usage?.day!==day)usage={day,trials:0,calls:0};
      const key=action==='/admit'?'trials':'calls';
      const limit=key==='trials'?dailyLimit(this.env.PUBLIC_DAILY_TRIALS,2):this.env.PUBLIC_DAILY_REQUESTS==='unlimited'?Infinity:dailyLimit(this.env.PUBLIC_DAILY_REQUESTS,60);
      if(usage[key]>=limit)return json({error:'Public trial capacity is exhausted for today to preserve free API credits. Please explore a recorded run or try after 00:00 UTC.'},429);
      usage[key]++;await storage.put('usage',usage);return json({ok:true});
    });
  }
}
export function budgetHook(env){return async()=>{
  const response=await env.PUBLIC_BUDGET.get(env.PUBLIC_BUDGET.idFromName('global')).fetch(new Request('https://internal/call',{method:'POST'}));
  if(!response.ok)throw new ProviderError('Public daily API request budget reached. Explore recorded runs or return after 00:00 UTC.',{kind:'configuration',retryable:false});
};}
