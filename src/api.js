import {buildReport} from './reports.js';
export const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function researchAPI(request,engine) {
  const url=new URL(request.url),action=url.pathname.slice('/api/'.length);
  try {
    if(request.method==='GET') {
      if(action==='reports'){const id=url.searchParams.get('run')||engine.state.id;return json(buildReport(engine.store.export(id),id===engine.state.id?engine.state:null,url.searchParams.get('path')));}
      if(action==='state')return json(engine.snapshot());
      if(action==='graph'){const nodes=engine.store.graph(url.searchParams.get('run')||engine.state.id,Math.max(0,Number(url.searchParams.get('after'))||0));return json({nodes,hasMore:nodes.length===500});}
      if(action==='branch'){const node=engine.store.branch(url.searchParams.get('run')||engine.state.id,url.searchParams.get('id'));return node?json(node):json({error:'Branch not found'},404);}
      if(action==='records'){const kind=url.searchParams.get('kind')||'branch';if(!['branch','message','report','error','change'].includes(kind))return json({error:'Invalid record kind'},400);return json(engine.store.list(url.searchParams.get('run')||engine.state.id,kind,100,Number(url.searchParams.get('before'))||Number.MAX_SAFE_INTEGER));}
      if(action==='export'){const id=url.searchParams.get('run')||engine.state.id;return json({state:id===engine.state.id?engine.state:null,records:engine.store.export(id)});}
    }
    if(request.method!=='POST')return json({error:'Not found'},404);
    const text=await request.text();if(text.length>16000)return json({error:'Request too large'},413);const body=JSON.parse(text||'{}');
    if(action==='start')engine.start(body);
    else if(action==='delete-run')engine.deleteHistory(body);
    else if(action==='clear-history')engine.deleteHistory(body,true);
    else if(action==='reopen')engine.reopen(body.pathId,body.reason);
    else if(action==='limit')engine.setLimit(body.maxCycles);
    else if(action==='pause')engine.pause();
    else if(action==='resume')engine.resume();
    else if(action==='note')engine.note(body.text);
    else if(action==='switch')engine.switchModel(body);
    else return json({error:'Not found'},404);
    return json(engine.snapshot());
  } catch(error){return json({error:error.message},400);}
}
