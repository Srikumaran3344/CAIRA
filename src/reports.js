import {sourceCitations} from './quality.js';
import {initializeExploration} from './exploration.js';
export function buildReport(records,liveState,pathId){
 const run=records.find(r=>r.kind==='run')||{};
 const nodes=records.filter(r=>r.kind==='branch');
 let paths;
 if(liveState?.exploration)paths=liveState.exploration.paths;
 else {const latest=new Map();for(const r of records.filter(r=>r.kind==='path'))latest.set(r.id,r);paths=[...latest.values()];if(!paths.length){const temporary={};initializeExploration(temporary,nodes);paths=temporary.exploration.paths;}}
 // Legacy histories lack path IDs; infer only ancestry, never invent semantic equivalence.
 const membership=new Map();for(const p of paths)if(p.lastNode)membership.set(p.lastNode,p.id);
 for(let i=nodes.length-1;i>=0;i--){const n=nodes[i];if(n.parent&&membership.has(n.id)&&!membership.has(n.parent))membership.set(n.parent,membership.get(n.id));}
 const selected=pathId?paths.find(p=>p.id===pathId):null;
 if(pathId&&!selected)throw new Error('Path not found in this run');
 const all=paths.map(p=>({id:p.id,parentPathId:p.parentPathId||null,title:p.title,summary:p.summary||'',mechanism:p.mechanism||'',proposal:p.proposal||'',status:p.status,parkReason:p.parkReason||null,duplicateOf:p.duplicateOf||null,overlapHint:p.overlapHint||null,cycles:p.cycles,firstCycle:p.createdCycle,lastCycle:p.lastCycle,score:p.score,resolved:p.resolved||[],open:p.open||[],nextTest:p.nextTest||'',evidenceNeeded:p.evidenceNeeded||[],citations:sourceCitations(p.citations||[],run.seed||liveState?.seed||''),review:p.review||'',legacy:!!p.legacy}));
 const expanded=new Set(all.filter(p=>!p.duplicateOf).map(p=>p.parentPathId).filter(Boolean));
 const outcomePaths=all.filter(p=>!p.duplicateOf&&!expanded.has(p.id));
 const consumed=new Set(nodes.map(n=>n.selectedPossibilityId));const queuedCount=nodes.flatMap(n=>n.childPossibilities||[]).filter(p=>!consumed.has(p.id)).length;
 const latestCycle=Math.max(0,...nodes.map(n=>n.cycle||0));
 const base={version:1,topic:run.topic||liveState?.topic||'CAIRA run',purpose:run.purpose||liveState?.purpose||'research',seed:run.seed||liveState?.seed||'',created:run.created||liveState?.created,generated:new Date().toISOString(),cycles:latestCycle,status:liveState?.status||'archived',strategy:'Initial alternatives followed by recursively branching, priority-guided depth-first exploration in blocks of up to five cycles. Unselected children are saved for backtracking; every second block gives another available root approach a turn. Earlier runs may contain linear refinement history.',queuedCount,pathCount:all.length,duplicateCount:all.filter(p=>p.duplicateOf).length,paths:outcomePaths,pathIndex:all,detail:!!selected,limitations:'AI-generated proposals and model reviews. No experiments, external literature search, or independent validation were performed by CAIRA. Candidate status does not establish correctness or novelty.'};
 if(selected){const ancestry=new Set([selected.id]);let parent=selected.parentPathId;while(parent&&!ancestry.has(parent)){ancestry.add(parent);parent=paths.find(p=>p.id===parent)?.parentPathId;}base.paths=all.filter(p=>p.id===selected.id);base.history=nodes.filter(n=>ancestry.has(n.pathId)||(!n.pathId&&membership.get(n.id)===selected.id)).map(n=>({cycle:n.cycle,title:n.title,status:n.status,progress:n.progress,proposal:n.solution||n.outputs?.thinker?.text||'',changes:n.outputs?.thinker?.pathway?.changes||[],reviews:Object.entries(n.outputs||{}).map(([role,o])=>({role,text:o.text,decision:o.decision,citations:o.citations||[]}))}));}
 return base;
}
