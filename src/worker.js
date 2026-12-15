import {callModel,validateOutput,ROLES} from './providers.js';
import {json,researchAPI} from './api.js';
import {ResearchEngine} from './engine.js';
import {ResearchStore} from './store.js';
import {publicRoute,budgetHook} from './public-trial.js';
export {PublicBudget} from './public-trial.js';
export {validateOutput};
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(url.pathname.startsWith('/trial-api/'))return publicRoute(request,env);
    if(url.pathname==='/')return env.ASSETS.fetch(new Request(new URL('/index.html',url),request));
    if(url.pathname==='/showcase.html')return Response.redirect(new URL('/',url),302);
    if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
    if(!env.APP_PASSWORD||env.APP_PASSWORD.length<20||env.APP_PASSWORD==='replace-with-a-long-random-password')return json({error:'Set a unique APP_PASSWORD of at least 20 characters on the server.'},503);
    if(request.headers.get('Authorization')!=='Bearer '+env.APP_PASSWORD)return json({error:'Incorrect app password.'},401);
    if(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin)return json({error:'Origin rejected'},403);
    if(url.pathname==='/api/step'&&request.method==='POST') {
      try {const raw=await request.text();if(raw.length>40000)return json({error:'Context too large'},413);const body=JSON.parse(raw);if(!ROLES.includes(body.role)||typeof body.context!=='string'||body.context.length>32000)return json({error:'Invalid role or context'},400);return json(await callModel(env,body.role,body.context));}
      catch(error){return json({error:error.message},error.kind==='configuration'?400:error.status===429?429:502);}
    }
    if(!env.RESEARCH)return json({error:'The autonomous research binding is not configured. See README.md.'},503);
    return env.RESEARCH.get(env.RESEARCH.idFromName('personal-research')).fetch(request);
  }
};
export class ResearchCoordinator {
  constructor(ctx,env) {
    this.ctx=ctx;
    const sql={exec:(query,...args)=>ctx.storage.sql.exec(query,...args),rows:(query,...args)=>[...ctx.storage.sql.exec(query,...args)],transaction:fn=>ctx.storage.transactionSync(fn)};
    this.engine=new ResearchEngine(new ResearchStore(sql),env);
    this.engine.recover();
  }
  async schedule(){if(this.engine.state.status==='running')await this.ctx.storage.setAlarm(Math.max(Date.now()+1000,this.engine.state.nextAt));else await this.ctx.storage.deleteAlarm();}
  async fetch(request){const response=await researchAPI(request,this.engine);if(request.method==='POST')await this.schedule();return response;}
  async alarm(){await this.engine.tick();await this.schedule();}
}

export class PublicTrial extends ResearchCoordinator {
  constructor(ctx,env){super(ctx,{...env,beforeProviderRequest:budgetHook(env)});}
  async fetch(request){
    const action=new URL(request.url).pathname;
    if(this.engine.state.created&&Date.now()-Date.parse(this.engine.state.created)>86400000)return json({error:'This trial has expired. Start a new trial if daily capacity is available.'},410);
    if(action==='/api/start'&&this.engine.state.id)return json({error:'This trial already has a run.'},409);
    if(action==='/api/start'){
      const {trialInput}=await import('./public-trial.js');
      try{const body=await request.json();if(body.example){this.engine.startExample(body.example,body.pathId,body.note,body.topic);await this.schedule();return json(this.engine.snapshot());}const input=trialInput(body);request=new Request(request.url,{method:'POST',body:JSON.stringify(input)});}catch(error){return json({error:error.message},400);}
    }else if(!this.engine.state.id)return json({error:'Trial not found'},404);
    return super.fetch(request);
  }
  async schedule(){
    if(!this.engine.state.created)return;
    const expiry=Date.parse(this.engine.state.created)+86400000;
    await this.ctx.storage.setAlarm(this.engine.state.status==='running'?Math.min(expiry,Math.max(Date.now()+1000,this.engine.state.nextAt)):expiry);
  }
  async alarm(){
    if(Date.now()>=Date.parse(this.engine.state.created)+86400000){await this.ctx.storage.deleteAll();return;}
    await super.alarm();
  }
}
