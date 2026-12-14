import {auditQuality,sourceCitations} from './quality.js';
// Persistent, bounded-depth exploration. Similarity is advisory, never proof of equivalence.
export const text=(value,limit=1600)=>{const s=String(value||'');if(s.length<=limit)return s;const cut=s.slice(0,limit);const end=Math.max(cut.lastIndexOf('. '),cut.lastIndexOf('\n'));return (end>limit/2?cut.slice(0,end+1):cut)+' …';};
const strings=(v,n=8)=>Array.isArray(v)?v.filter(x=>typeof x==='string'&&x.trim()).slice(0,n).map(x=>text(x,400)):[];
const aliases=[[/\b(points?|scores?|badges?|rewards?)\b/g,' incentive '],[/\b(employees?|staff|workers?)\b/g,' employee '],[/\b(surplus|unused|excess|spare)\b/g,' surplus '],[/\b(exchange|marketplace|trading|redistribution)\b/g,' exchange '],[/\b(reusing|reuse|repurpose|repurposing)\b/g,' reuse ']];
export function fingerprint(value){let s=String(value||'').toLowerCase();for(const [re,to]of aliases)s=s.replace(re,to);return [...new Set(s.match(/[a-z0-9]+/g)||[])].filter(w=>w.length>2&&!['the','and','for','with','that','this','from','into','how','can','could','would','should','use','using','idea','approach','solution','system','proposal','app','web','new'].includes(w)).sort().join(' ');}
export function similarity(a,b){const aa=new Set(fingerprint(a).split(' ').filter(Boolean)),bb=new Set(fingerprint(b).split(' ').filter(Boolean));if(!aa.size||!bb.size)return 0;const overlap=[...aa].filter(x=>bb.has(x)).length;return overlap/(aa.size+bb.size-overlap);}
export function initializeExploration(s,branches=[]){
 if(s.exploration?.version===2)return;
 if(s.exploration?.version===1){upgradeTree(s);return;}
 const paths=[],byNode=new Map();
 for(const node of branches){let path=node.pathId?paths.find(p=>p.id===node.pathId):byNode.get(node.parent);if(!path){path={id:node.pathId||'legacy-'+node.id,title:node.title,status:'active',cycles:0,stagnant:0,score:2,resolved:[],open:[],explored:[],createdCycle:node.cycle,legacy:true};paths.push(path);}byNode.set(node.id,path);const thinker=node.outputs?.thinker||{},audit=node.outputs?.auditor||{};Object.assign(path,{title:node.title,summary:text(node.solutionSummary||thinker.text,700),proposal:node.solution||thinker.solution||thinker.text||'',lastNode:node.id,lastCycle:node.cycle,depth:node.depth||0,review:text(audit.text,1800),status:node.status==='terminated'?'terminated':node.status==='candidate'?'ready':'active',citations:thinker.citations||[]});path.cycles++;}
 s.exploration={version:1,paths,activeId:null,blockUsed:0,blockSize:5,lastId:null,discoveryAttempts:Math.min(3,paths.length),duplicates:[]};
 if(s.pending){const path=byNode.get(s.pending.task.parent);s.pending.task.pathId=path?.id||null;s.pending.task.explorationMode=path?'develop':'discover';}
 s.frontier=[];upgradeTree(s);
}
function taskFor(s,path,mode){return {pathId:path?.id||null,parent:path?.lastNode||null,depth:path?(path.depth||0)+1:0,question:mode==='discover'?`Develop a materially different approach to: ${s.topic}. Change the mechanism or target, not just the name or a feature of a prior idea.`:`Improve ${path.title}. Resolve its open objections and provide the complete updated proposal.`,summary:path?.summary||'',explorationMode:mode};}
function upgradeTree(s){
 const e=s.exploration;Object.assign(e,{version:2,queue:[],blocks:0,focusRoot:null,nextId:null});
 for(const p of e.paths){p.rootId=p.rootId||p.id;if(p.status==='active')e.queue.push({...taskFor(s,p,'develop'),id:crypto.randomUUID(),rootId:p.rootId,priority:p.score||2});}
 if(s.pending){e.queue=e.queue.filter(t=>t.pathId!==s.pending.task.pathId);s.pending.task.rootId=e.paths.find(p=>p.id===s.pending.task.pathId)?.rootId||null;}
 s.frontier=e.queue;
}
const ranked=tasks=>[...tasks].sort((a,b)=>(b.priority||0)-(a.priority||0)||b.depth-a.depth);
export function selectTask(s){
 const e=s.exploration;
 if(e.discoveryAttempts<3)return taskFor(s,null,'discover');
 if(!e.queue.length)return null;
 let chosen=e.queue.find(t=>t.id===e.nextId&&e.blockUsed<e.blockSize);
 if(!chosen){
  const boundary=e.blockUsed>=e.blockSize;
  if(boundary){e.blocks++;e.blockUsed=0;}
  let pool=e.queue;
  const otherRoots=pool.filter(t=>t.rootId!==e.focusRoot);
  if(boundary&&e.blocks%2===0&&otherRoots.length)pool=otherRoots;
  else if(e.focusRoot){
   const same=pool.filter(t=>t.rootId===e.focusRoot&&(!boundary||t.parent!==e.lastNode));
   if(same.length){const depth=Math.max(...same.map(t=>t.depth));pool=same.filter(t=>t.depth===depth);}
   else if(boundary&&otherRoots.length)pool=otherRoots;
  }
  chosen=ranked(pool)[0];
 }
 if(e.focusRoot!==chosen.rootId)e.blockUsed=0;
 e.focusRoot=chosen.rootId;e.activeId=chosen.parentPathId||chosen.pathId;e.nextId=null;
 e.queue=e.queue.filter(t=>t.id!==chosen.id);s.frontier=e.queue;
 return chosen;
}
export function pathContext(s,task,proposal=''){
 const e=s.exploration,current=e.paths.find(p=>p.id===(task.parentPathId||task.pathId));
 const query=proposal||current?.proposal||task.question;
 const others=e.paths.filter(p=>p.id!==current?.id).map(p=>({p,match:Math.max(similarity(query,p.title+' '+p.summary+' '+p.mechanism),...p.explored.map(x=>similarity(query,x.summary)))})).sort((a,b)=>b.match-a.match||b.p.lastCycle-a.p.lastCycle).slice(0,4);
 return {qualityVersion:1,recursive:true,mode:task.explorationMode||'develop',selectedPossibility:task.question,queuedAlternatives:e.queue.filter(t=>t.parent===task.parent).slice(0,3).map(t=>({question:t.question,priority:t.priority})),blockSize:e.blockSize,blockUsed:e.blockUsed,discoveryAttempt:e.discoveryAttempts+1,totalPaths:e.paths.length,currentPath:current?{id:current.id,title:current.title,proposal:current.proposal,mechanism:current.mechanism,resolved:current.resolved,open:current.open.slice(0,8),remainingObjectionCount:Math.max(0,current.open.length-8),review:current.review,quality:current.quality?{issues:current.quality.issues,calculations:current.quality.calculations}:undefined,explored:current.explored.slice(-8),nextTest:current.nextTest}:null,sharedIndex:others.map(({p,match})=>({id:p.id,title:p.title,summary:p.summary,mechanism:p.mechanism,status:p.status,resolved:p.resolved.slice(-3),open:p.open.slice(0,3),explored:[...p.explored].sort((a,b)=>similarity(query,b.summary)-similarity(query,a.summary)||b.cycle-a.cycle).slice(0,1),nextTest:p.nextTest,similarityHint:Number(match.toFixed(2))})),instruction:'Shared entries are prior work, not experimental proof. Reuse conclusions. Explain material differences from similar paths; never rename an existing idea as new. Resolve objections in the actual proposal, not just by claiming they were addressed.'};
}
export function finishPath(s,node,task){
 const e=s.exploration,t=node.outputs.thinker,a=node.outputs.auditor,record=t.pathway||{},assessment=a.assessment||{};
 let path=e.paths.find(p=>p.id===task.pathId);
 const isNew=!path;
 const parent=e.paths.find(p=>p.id===task.parentPathId);
 if(isNew){if(task.explorationMode==='discover')e.discoveryAttempts++;path={id:crypto.randomUUID(),createdCycle:node.cycle,cycles:0,stagnant:parent?.stagnant||0,resolved:[...(parent?.resolved||[])],open:[],explored:[],score:2,status:'active',parentPathId:parent?.id||null,rootId:task.rootId||null};path.rootId=path.rootId||path.id;e.paths.push(path);}

 const proposal=node.solution||t.text,previous=path.proposal||parent?.proposal||'';
 const changed=previous.replace(/\s+/g,' ').trim()!==proposal.replace(/\s+/g,' ').trim();
 const inherited=parent?.open||path.open||[];
 const quality=a.quality?auditQuality(a.quality,proposal,inherited):null;
 const progress=quality?changed&&assessment.progress!==false&&(quality.materialChange||quality.resolved.length>0):((isNew&&!parent)||(changed&&(assessment.progress!==false)&&(record.changes?.length||!t.pathway)));
 if(quality){path.quality=quality;node.quality=quality;if(!quality.passed&&['active','candidate'].includes(node.status))node.status='revise';if(node.status==='candidate'&&(!quality.complete||quality.open.length||assessment.openQuestions?.length))node.status='revise';}
 path.stagnant=(isNew&&!parent)||progress?0:path.stagnant+1;
 path.repairAttempts=task.repair?(parent?.repairAttempts||path.repairAttempts||0)+1:0;
 const resolved=quality?quality.resolved:strings(assessment.resolvedObjections||record.resolvedObjections);
 const open=quality?[...new Set([...quality.open,...strings(assessment.openQuestions)])]:strings(assessment.openQuestions||record.openQuestions);
 path.resolved=[...new Set([...path.resolved,...resolved])].slice(-16);
 path.open=open.length?open:(assessment.openQuestions?[]:[text(a.text,900)]);
 path.explored.push({cycle:node.cycle,changes:strings(record.changes),outcome:progress?'Proposal advanced':'No material progress',summary:text(record.summary||t.solutionSummary||t.text,500)});
 // Complete revision records remain in SQLite.
 // All compact exploration outcomes remain available; only model context is bounded.
 Object.assign(path,{title:t.title,summary:text(record.summary||t.solutionSummary||t.text,700),mechanism:text(record.mechanism||'',500),proposal,lastNode:node.id,lastCycle:node.cycle,depth:node.depth,cycles:path.cycles+1,score:Number.isFinite(assessment.score)?assessment.score:node.status==='candidate'?4:2,nextTest:text(record.nextTest||'',1200),evidenceNeeded:strings(record.evidenceNeeded),review:text(a.text,2400),citations:sourceCitations(Object.values(node.outputs).flatMap(o=>o.citations||[]),s.seed),status:'active'});
 const target=e.paths.find(p=>p.id===assessment.duplicateOf&&p.id!==path.id);
 const overlap=e.paths.filter(p=>p.id!==path.id).map(p=>({id:p.id,score:similarity(path.title+' '+path.summary+' '+path.mechanism,p.title+' '+p.summary+' '+p.mechanism)})).sort((a,b)=>b.score-a.score)[0];
 path.overlapHint=overlap?.score>=.55?overlap:null;
 // Only an explicit audited duplicate with no material distinction parks a path.
 if(target&&!String(assessment.distinction||'').trim()){
  path.status='duplicate';path.duplicateOf=target.id;e.duplicates.push({pathId:path.id,duplicateOf:target.id,cycle:node.cycle,reason:text(assessment.rationale||'Auditor found no materially distinct mechanism.',600)});
 }else if(node.status==='terminated')path.status='terminated';
 else if(node.status==='candidate'&&assessment.outcome!=='needs_evidence')path.status='ready';
 else if(assessment.outcome==='needs_evidence')path.status='needs_evidence';
 else if(path.stagnant>=5){path.status='parked';path.parkReason='Five consecutive refinements produced no verified material improvement.';}
 if(path.status==='duplicate'){node.status='duplicate';node.duplicateOf=path.duplicateOf;}
 else if(path.status==='parked'||path.status==='needs_evidence')node.status=path.status;
 node.selectedPossibilityId=task.id||null;node.pathId=path.id;node.pathStatus=path.status;node.progress=!!progress;
 e.lastNode=node.id;e.activeId=path.id;
 if(task.explorationMode!=='discover')e.blockUsed++;
 path.questionKey=String(task.question||'').toLowerCase().replace(/\s+/g,' ').trim();
 const children=[];
 if(path.status==='active'){
  const order=Array.isArray(a.branchOrder)?a.branchOrder:[0,1,2];
  const seen=new Set();
  for(const [index,question]of (t.avenues||[]).slice(0,3).entries()){
   const key=String(question).toLowerCase().replace(/\s+/g,' ').trim();
   if(!key||seen.has(key))continue;seen.add(key);
   // Only exact repeated questions are suppressed mechanically; semantic overlap is audited.
   if(e.queue.some(q=>q.question.toLowerCase().replace(/\s+/g,' ').trim()===key)||e.paths.some(p=>p.questionKey===key))continue;
   children.push({id:crypto.randomUUID(),pathId:null,parentPathId:path.id,rootId:path.rootId,parent:node.id,depth:(node.depth||0)+1,question:text(question,400),summary:path.summary,explorationMode:'develop',priority:(path.score||0)*4+(order.includes(index)?3-order.indexOf(index):0)});
  }
  if(!children.length&&path.open.length&&path.repairAttempts<3){
   children.push({id:crypto.randomUUID(),pathId:null,parentPathId:path.id,rootId:path.rootId,parent:node.id,depth:(node.depth||0)+1,question:`Repair this proposal without changing its core mechanism. Address these objections in the complete revised proposal: ${path.open.slice(0,2).join('; ')}`.slice(0,1200),summary:path.summary,explorationMode:'develop',repair:true,priority:(path.score||0)*4+3});
  }
  if(!children.length){path.status='parked';path.parkReason=path.open.length?'Three targeted repair attempts produced no new continuation.':'No new non-duplicate questions or actionable objections remain.';node.pathStatus='parked';node.status='parked';}
 }
 e.queue.push(...children);s.frontier=e.queue;
 if(task.explorationMode!=='discover')e.nextId=ranked(children)[0]?.id||null;
 node.parkReason=path.parkReason||null;
 node.childPossibilities=children.map(t=>({id:t.id,question:t.question,priority:t.priority,status:'queued'}));
 return path;
}
export function reopenPath(s,id,reason){const p=s.exploration.paths.find(p=>p.id===id);if(!p)throw new Error('Path not found');if(typeof reason!=='string'||reason.trim().length<10||reason.length>2000)throw new Error('Explain the new evidence or changed conditions (10–2000 characters).');p.status='active';delete p.duplicateOf;p.stagnant=0;p.repairAttempts=0;delete p.parkReason;p.revisitReason=reason.trim();p.open=[...p.open,'User revisit: '+reason.trim()];s.exploration.queue=s.exploration.queue.filter(t=>t.pathId!==p.id);const task={...taskFor(s,p,'develop'),id:crypto.randomUUID(),rootId:p.rootId||p.id,priority:5};s.exploration.queue.push(task);s.frontier=s.exploration.queue;s.exploration.nextId=task.id;s.exploration.activeId=p.id;s.exploration.blockUsed=0;s.exploration.discoveryAttempts=Math.max(3,s.exploration.discoveryAttempts);s.status='paused';}
