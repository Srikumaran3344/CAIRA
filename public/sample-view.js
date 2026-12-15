export function sampleView(example,slug,edits={}){
 const records=example.records||[],branches=records.filter(r=>r.kind==='branch'),report=structuredClone(example.report);
 const topic=edits.topic||report.topic,notes=edits.notes||[];
 const messages=[...records.filter(r=>r.kind==='message'),...notes.map(text=>({role:'human',text,time:new Date().toISOString(),model:'Local note'}))];
 const consumed=new Set(branches.map(b=>b.selectedPossibilityId));
 const frontier=branches.flatMap(b=>(b.childPossibilities||[]).filter(c=>!consumed.has(c.id)).map(c=>({...c,parent:b.id,question:c.question})));
 const configured=['GEMINI','GROQ','OPENROUTER'].map(provider=>({provider,configured:false,model:records.find(r=>r.kind==='message'&&r.provider===provider)?.model||'See recorded messages',fallbackModels:[]}));
 const state={id:'sample-'+slug,topic,seed:report.seed,purpose:report.purpose,mode:'recorded',status:'paused',cycle:report.cycles,maxCycles:report.cycles,messages:messages.length,calls:0,candidates:report.paths.filter(p=>p.status==='ready').length,notes,pending:null,error:null,frontier,exploration:null,selections:{},configured,recent:messages,runs:[{id:'sample-'+slug,topic,created:report.created||report.generated}]};
 const withEdits=r=>({...structuredClone(r),topic,seed:r.seed+(notes.length?'\n\nLOCAL VISITOR NOTES (not part of the original model review):\n'+notes.join('\n'):'')});
 return {state,request(path){const u=new URL(path,'https://sample.local/'),action=u.pathname.slice(1),id=u.searchParams.get('id');
 if(action==='state')return state;
 if(action==='graph'){const after=Number(u.searchParams.get('after'))||0;const nodes=branches.map((b,i)=>({...b,seq:i+1})).filter(b=>b.seq>after).slice(0,500);return {nodes,hasMore:nodes.length===500};}
 if(action==='branch'){const branch=branches.find(b=>b.id===id);if(!branch)throw new Error('Branch not found');return branch;}
 if(action==='records'){const kind=u.searchParams.get('kind')||'branch',before=Number(u.searchParams.get('before'))||Infinity;return records.map((r,i)=>({...r,seq:i+1})).filter(r=>r.kind===kind&&r.seq<before).slice(-100);}
 if(action==='reports'){const id=u.searchParams.get('path');const r=id?example.details[id]:report;if(!r)throw new Error('Path not found');return withEdits(r);}
 if(action==='export')return {state,records:structuredClone(records),sample:slug,localEdits:structuredClone(edits)};
 throw new Error('This is a recorded sample. Use Continue sample for up to five new live cycles.');
 }};
}
