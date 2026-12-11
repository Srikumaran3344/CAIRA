import {radialLayout} from './graph-layout.js';
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
const colors={parked:'#c7a47b',needs_evidence:'#f0b957',duplicate:'#8a94b8',root:'#e7f3ee',active:'#7ee2a8',revise:'#bf9df8',terminated:'#fa8e89',candidate:'#f4ce74',queued:'#719de8',growing:'#4fe5e5',paused:'#9daebc'};
const label={parked:'Parked',needs_evidence:'Needs evidence',duplicate:'Overlap',root:'Topic',active:'Active',revise:'Needs revision',terminated:'Terminated',candidate:'Candidate',queued:'Queued',growing:'Growing',paused:'Paused'};
function svg(name,attrs={}){const e=document.createElementNS(NS,name);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,String(v));return e;}
export function createGraph(api){
  let run=null,after=0,stored=new Map(),state=null,loading=false,again=false,positions=[],selected=null,scale=1,tx=0,ty=0,first=true,signature='',detailVersion=0;
  const surface=$('graphSvg'),scene=$('graphScene');
  const transform=()=>{scene.setAttribute('transform',`translate(${tx} ${ty}) scale(${scale})`);const lookup=new Map(positions.map(n=>[n.id,n]));scene.querySelectorAll('[data-node]').forEach(group=>{const n=lookup.get(group.dataset.node),text=group.querySelector('text'),circle=group.querySelector('circle');if(!n)return;circle.setAttribute('r',Math.max(n.id==='root'?13:n.temporary?6:9,4/scale));text.setAttribute('font-size',scale<.65?10/scale:11);text.setAttribute('x',Math.max(16,7/scale));text.textContent=scale<.65?(n.id==='root'?'Topic':n.temporary?'?':'#'+n.cycle):(n.id==='root'?n.title.slice(0,42):n.temporary?'? '+n.title.slice(0,26):`#${n.cycle} ${n.title.slice(0,26)}`);});};
  function fit(){if(!positions.length||!surface.clientWidth)return;const xs=positions.map(n=>n.x),ys=positions.map(n=>n.y);const left=Math.min(...xs)-100,right=Math.max(...xs)+100,top=Math.min(...ys)-70,bottom=Math.max(...ys)+70;scale=Math.min(1.5,Math.max(.025,Math.min(surface.clientWidth/(right-left),surface.clientHeight/(bottom-top))*.86));tx=surface.clientWidth/2-(left+right)/2*scale;ty=surface.clientHeight/2-(top+bottom)/2*scale;transform();}
  function zoom(factor,x=surface.clientWidth/2,y=surface.clientHeight/2){const next=Math.max(.015,Math.min(6,scale*factor));tx=x-(x-tx)*next/scale;ty=y-(y-ty)*next/scale;scale=next;transform();}
  function filter(){const chosen=$('graphFilter').value;scene.querySelectorAll('[data-node]').forEach(e=>{e.style.opacity=chosen==='all'||e.dataset.status===chosen||e.dataset.status==='root'?'1':'.18';});}
  async function inspect(n){selected=n.id;const version=++detailVersion;scene.querySelectorAll('[data-node]').forEach(e=>e.classList.toggle('selected',e.dataset.node===selected));$('graphDetailTitle').textContent=n.title;$('graphDetail').textContent=`${label[n.status]||n.status}\n${n.id==='root'?state.seed:'Loading branch…'}`;
    if(n.id==='root')return;
    if(n.temporary){$('graphDetail').textContent=`${label[n.status]}\n\nQuestion: ${n.title}\n\nParent: ${n.parent||'Topic'}\n\n${n.summary||'No review yet.'}`;return;}
    try{const branch=await api('branch?run='+encodeURIComponent(run)+'&id='+encodeURIComponent(n.id));if(version!==detailVersion)return;$('graphDetail').textContent=`Status: ${label[branch.status]||branch.status}\nPath: ${branch.pathId||'Legacy'}\nPath status: ${branch.pathStatus||'Legacy'}\nCycle: ${branch.cycle}\nBranch: ${branch.id}\nParent: ${branch.parent||'Topic'}\n\n`+Object.entries(branch.outputs).map(([role,o])=>`${role.toUpperCase()} · ${o.model}\n${o.text}`).join('\n\n');}catch(e){if(version===detailVersion)$('graphDetail').textContent=e.message;}
  }
  function draw(){
    if(!state)return;
    const nodes=[...stored.values()];
    for(const [i,task]of (state.frontier||[]).entries())nodes.push({id:task.id||'queue-'+i,parent:task.parent,title:task.question,status:'queued',summary:task.summary,temporary:true});
    if(state.pending)nodes.push({id:state.pending.task.id||'pending',parent:state.pending.task.parent,title:state.pending.task.question,status:state.status==='running'?'growing':'paused',summary:state.pending.task.summary,temporary:true});
    positions=radialLayout(nodes);positions[0].title=state.topic||'Start a research run';scene.replaceChildren();
    const maxDepth=Math.max(...positions.map(n=>n.depth));for(let d=1;d<=Math.min(maxDepth,40);d++)scene.append(svg('circle',{cx:0,cy:0,r:d*170,class:'web-ring'}));
    const byId=new Map(positions.map(n=>[n.id,n]));
    for(const n of positions.slice(1)){const p=byId.get(n.parent)||positions[0];scene.append(svg('line',{x1:p.x,y1:p.y,x2:n.x,y2:n.y,stroke:colors[n.status]||colors.active,'stroke-opacity':.4,'stroke-width':1.4,'vector-effect':'non-scaling-stroke',...(n.temporary?{'stroke-dasharray':'5 5'}:{})}));}
    for(const n of positions){const group=svg('g',{transform:`translate(${n.x} ${n.y})`,'data-node':n.id,'data-status':n.status,tabindex:0,role:'button','aria-label':`${label[n.status]}: ${n.title}`,class:'graph-node'+(n.id===selected?' selected':'')});const title=svg('title');title.textContent=`${label[n.status]} · ${n.title}`;group.append(title,svg('circle',{r:n.id==='root'?13:n.temporary?6:9,fill:colors[n.status]||colors.active,stroke:'#0b171f','stroke-width':2}));if(n.status==='terminated')group.append(svg('path',{d:'M -3 -3 L 3 3 M 3 -3 L -3 3',stroke:'#562323','stroke-width':1.5}));const text=svg('text',{x:16,y:4,fill:'#c4d9df','font-size':11});text.textContent=n.id==='root'?n.title.slice(0,42):n.temporary?'? '+n.title.slice(0,26):`#${n.cycle} ${n.title.slice(0,26)}`;group.append(text);group.onclick=()=>inspect(n);group.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect(n);}};scene.append(group);}
    const counts={};for(const n of nodes)counts[n.status]=(counts[n.status]||0)+1;
    $('graphCounts').textContent=`${stored.size} reviewed branches · ${nodes.length-stored.size} pending questions · ${counts.terminated||0} terminated`;
    $('graphLegend').replaceChildren();for(const [key,color]of Object.entries(colors).filter(([k])=>k!=='root')){const span=document.createElement('span'),dot=document.createElement('i');dot.style.background=color;span.append(dot,document.createTextNode(`${label[key]} ${counts[key]||0}`));$('graphLegend').append(span);}
    if(selected&&!byId.has(selected)){selected=null;detailVersion++;$('graphDetailTitle').textContent='Branch details';$('graphDetail').textContent='The queued question has advanced. Select its completed branch to read the review.';}
    filter();transform();if(first){fit();first=false;}
  }
  async function update(s){state=s;if($('graphView').hidden)return;if(loading){again=true;return;}loading=true;try{if(run!==s.id){run=s.id;after=0;stored.clear();first=true;selected=null;signature='';detailVersion++;$('graphDetailTitle').textContent='Branch details';$('graphDetail').textContent='Select a node to inspect its hypothesis and reviews.';}
      if(run){let more=true;while(more){const batch=await api('graph?run='+encodeURIComponent(run)+'&after='+after);for(const n of batch.nodes){stored.set(n.id,n);after=n.seq;}more=batch.hasMore;}}
      const next=JSON.stringify([run,after,s.status,s.pending?.task,s.frontier]);if(next!==signature){signature=next;draw();}
    }catch(e){$('graphCounts').textContent='Could not refresh graph: '+e.message;}finally{loading=false;if(again){again=false;update(state);}}}
  let drag=null;
  surface.addEventListener('wheel',e=>{e.preventDefault();const rect=surface.getBoundingClientRect();zoom(e.deltaY<0?1.15:1/1.15,e.clientX-rect.left,e.clientY-rect.top);},{passive:false});
  surface.onpointerdown=e=>{if(e.target.closest('[data-node]'))return;drag={x:e.clientX,y:e.clientY,tx,ty};surface.setPointerCapture(e.pointerId);};
  surface.onpointermove=e=>{if(!drag)return;tx=drag.tx+e.clientX-drag.x;ty=drag.ty+e.clientY-drag.y;transform();};surface.onpointerup=surface.onpointercancel=()=>drag=null;
  surface.onkeydown=e=>{if(e.target!==surface)return;const shifts={ArrowLeft:[40,0],ArrowRight:[-40,0],ArrowUp:[0,40],ArrowDown:[0,-40]};if(shifts[e.key]){e.preventDefault();tx+=shifts[e.key][0];ty+=shifts[e.key][1];transform();}};
  $('graphFit').onclick=fit;$('graphPlus').onclick=()=>zoom(1.3);$('graphMinus').onclick=()=>zoom(1/1.3);$('graphFilter').onchange=filter;
  new ResizeObserver(()=>{if(!$('graphView').hidden&&first)fit();}).observe(surface);
  return {update,open:()=>{if(state)update(state);},fit};
}

