import {sampleView} from './sample-view.js';
import {reportBody,reportHTML} from './report-view.js';
import {createGraph} from './graph.js';
const $=id=>document.getElementById(id);
const visitor=(location.pathname==='/'&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname))||new URLSearchParams(location.search).get('visitor')==='1';
let sample=null,sampleSlug='',sampleEdits={},sampleAdapter=null;
const graph=createGraph((path)=>api(path));
function workspace(view){$('desktop').hidden=view==='graph';$('graphView').hidden=view!=='graph';$('chatsTab').setAttribute('aria-selected',view==='chats');$('graphTab').setAttribute('aria-selected',view==='graph');if(view==='graph')graph.open();else arrange();}
$('chatsTab').onclick=()=>workspace('chats');$('graphTab').onclick=()=>workspace('graph');
let token=visitor?(sessionStorage.getItem('caira-public-trial')||''):'',state=null,polling=false,lastSignature='',z=5,recordKind='branch',recordItems=[],selectedRecord=null,reportData=null;
const deliveredAlerts=new Set();
const windows=['lab','critic','auditor'];
const defaultProviders={thinker:'GEMINI',mentor:'GEMINI',critic:'GROQ',auditor:'OPENROUTER'};
let layout;
try{layout=JSON.parse(localStorage.getItem('caira-layout-v2'));}catch{}
const defaultLayout=()=>Object.fromEntries(windows.map((id,i)=>[id,{x:i/3,y:0,w:1/3,h:1}]));
if(!layout||!windows.every(id=>layout[id]&&['x','y','w','h'].every(k=>Number.isFinite(layout[id][k]))))layout=defaultLayout();
function persistLayout(){localStorage.setItem('caira-layout-v2',JSON.stringify(layout));}
function place(id){const d=$('desktop'),r=layout[id],w=d.clientWidth,h=d.clientHeight;if(!w||!h)return;r.w=Math.min(1,Math.max(Math.min(166/w,1),r.w));r.h=Math.min(1,Math.max(Math.min(140/h,1),r.h));r.x=Math.max(0,Math.min(1-r.w,r.x));r.y=Math.max(0,Math.min(1-r.h,r.y));Object.assign($(id).style,{left:r.x*w+'px',top:r.y*h+'px',width:Math.max(0,r.w*w-6)+'px',height:Math.max(0,r.h*h-6)+'px'});}
function arrange(){windows.forEach(place);}
function preset(id,value){if(value==='full')layout[id]={x:0,y:0,w:1,h:1};if(value==='left')layout[id]={x:0,y:0,w:.5,h:1};if(value==='right')layout[id]={x:.5,y:0,w:.5,h:1};if(value==='quarter')layout[id]={x:0,y:0,w:.5,h:.5};$(id).style.zIndex=++z;place(id);persistLayout();}
for(const id of windows){
  const panel=$(id);
  panel.addEventListener('pointerdown',()=>panel.style.zIndex=++z);
  panel.querySelector('.size').onchange=e=>{preset(id,e.target.value);e.target.value='custom';};
  for(const [selector,resize]of [['.titlebar',false],['.grip',true]]){
    const handle=panel.querySelector(selector);
    handle.addEventListener('pointerdown',e=>{if(e.target.closest('select'))return;e.preventDefault();const start={...layout[id]},x=e.clientX,y=e.clientY;handle.setPointerCapture(e.pointerId);
      const move=event=>{const dx=(event.clientX-x)/$('desktop').clientWidth,dy=(event.clientY-y)/$('desktop').clientHeight;layout[id]=resize?{...start,w:start.w+dx,h:start.h+dy}:{...start,x:start.x+dx,y:start.y+dy};place(id);};
      const end=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',end);persistLayout();};
      handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end);
    });
    if(resize)handle.onkeydown=e=>{if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();layout[id].w+=(e.key==='ArrowRight'?.03:e.key==='ArrowLeft'?-.03:0);layout[id].h+=(e.key==='ArrowDown'?.03:e.key==='ArrowUp'?-.03:0);place(id);persistLayout();};
  }
}
new ResizeObserver(arrange).observe($('desktop'));
$('reset').onclick=()=>{layout=defaultLayout();arrange();persistLayout();};
document.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>preset(b.dataset.focus,'full'));
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
async function api(path,body){if(visitor&&sample&&path!=='start'){
 if(path==='note'){sampleEdits.notes=[...(sampleEdits.notes||[]),body.text];saveSample();return sampleAdapter.state;}
 if(body!==undefined)throw new Error('Recorded sample: use Continue sample to run AI on your own copy.');
 return sampleAdapter.request(path);
 }const response=await fetch((visitor?'/trial-api/':'/api/')+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});const value=await response.json();if(!response.ok){if(response.status===401)token='';throw new Error(value.error||'Server request failed');}if(visitor&&path==='start'){sample=null;sampleAdapter=null;sessionStorage.removeItem('caira-sample-slug');token=value.token;sessionStorage.setItem('caira-public-trial',token);return value.state;}return value;}
function status(text){$('status').textContent=text;$('status').title=text;}
function alertUser(text,key){if(deliveredAlerts.has(key))return;deliveredAlerts.add(key);if('Notification'in window&&Notification.permission==='granted')new Notification('CAIRA research update',{body:text});}
function render(s){
  graph.update(s);
  state=s;$('dot').className=s.status;$('counter').textContent=s.cycle+(s.maxCycles?' / '+s.maxCycles:' / ∞')+' cycles · '+s.messages+' AI messages · '+s.calls+' API attempts · '+s.candidates+' candidates';
  const activity=s.inflight?' · '+s.inflight.role+' responding':s.status==='running'?(s.error?' · cooling down · retry in ':' · next call ')+Math.max(0,Math.ceil((s.nextAt-Date.now())/1000))+'s':'';
  status(s.status.toUpperCase()+(s.exploration?.activeId?' · focused path · '+s.exploration.blockUsed+'/5 cycles':s.exploration&&s.exploration.discoveryAttempts<3?' · exploring alternatives '+s.exploration.discoveryAttempts+'/3':'')+activity+(s.topic?' · '+s.topic:' · Start a research run'));
  $('limitOpen').disabled=!s.id;
  $('pause').disabled=!['running','pausing'].includes(s.status);$('resume').disabled=!s.id||['running','pausing'].includes(s.status);$('inject').disabled=!['paused','blocked','completed','exhausted'].includes(s.status);
  if(visitor){for(const id of ['modelsOpen','treeOpen','reportsOpen'])$(id).disabled=false;$('resume').disabled=!s.id||['running','pausing','completed','exhausted'].includes(s.status)||s.cycle>=s.maxCycles;$('setupForm').querySelector('[type=submit]').disabled=!sample&&['running','pausing'].includes(s.status);$('continueSample').hidden=!sample;$('returnTrial').hidden=!token||!sample;if(sample){$('resume').disabled=true;$('pause').disabled=true;$('counter').textContent='RECORDED SAMPLE · '+s.cycle+' cycles · local edits only';}}
  if(visitor){$('retry').disabled=!!sample||s.cycle>=s.maxCycles;if(!sample&&s.trialStartCycle)$('counter').textContent=(s.cycle-s.trialStartCycle)+' / 5 new cycles · '+s.trialStartCycle+' recorded cycles · '+s.calls+' API attempts';}
  $('quota').hidden=!s.error;$('quotaText').textContent=s.error?.message||'';
  if(s.status==='blocked')alertUser(s.error?.message||'Research stopped',s.error?.time||s.status);
  if(s.status==='exhausted')alertUser('All paths are finished or parked. Review outcomes, or reopen a path with new evidence.','exhausted-'+s.id+'-'+s.cycle);
  if(s.status==='completed')alertUser(visitor?'Trial limit reached. Your results are ready to inspect and download.':'Cycle limit reached. Extend it and Resume to continue.','completed-'+s.id+'-'+s.cycle);
  if(s.candidates>0)alertUser('A reviewed candidate has been archived. Check its report.','candidate-'+s.id+'-'+s.candidates);
  const signature=s.id+':'+s.messages+':'+s.recent.at(-1)?.seq;
  if(signature!==lastSignature){
    lastSignature=signature;
    for(const id of windows){const box=$(id).querySelector('.messages'),bottom=box.scrollHeight-box.scrollTop-box.clientHeight<90,scroll=box.scrollTop;box.replaceChildren();
      const messages=s.recent.filter(m=>(['critic','auditor'].includes(m.role)?m.role:'lab')===id);
      if(!messages.length){const p=document.createElement('p');p.className='empty';p.textContent='Waiting for research. Start a run to see the models develop and review hypotheses here. Drag this header to move the panel, or drag its lower-right corner to resize.';box.append(p);}
      for(const m of messages){const el=document.createElement('div');el.className='message';const title=document.createElement('strong');title.textContent=m.role.toUpperCase()+' · '+(m.title||'Human note');const meta=document.createElement('small');meta.textContent=(m.model||'Human')+(m.fallback?' · backup used after '+m.fallback.from+' failed':'')+(m.cycle?' · Cycle '+m.cycle:'')+' · '+new Date(m.time).toLocaleTimeString();el.append(title,document.createTextNode((m.solutionSummary?m.solutionSummary+'\n\n'+m.solution+'\n\n':'')+m.text),meta);box.append(el);}box.scrollTop=bottom?box.scrollHeight:scroll;
    }
  }
}
async function refresh(){if((!token&&!sample)||polling)return;polling=true;try{render(await api('state'));}catch(error){status(error.message+' — the server may still be researching. Reconnect to check.');}finally{polling=false;}}
async function action(name,body={}){try{render(await api(name,body));return true;}catch(error){status(error.message);return false;}}
$('settings').onclick=()=>{$('setupError').textContent='';$('setup').showModal();};
$('unlock').onclick=async()=>{token=$('password').value;try{render(await api('state'));$('setupError').textContent='Connected. You can close this dialog to monitor the current run.';}catch(e){$('setupError').textContent=e.message;}};
$('setupForm').onsubmit=async e=>{e.preventDefault();if(!token)token=$('password').value;try{render(await api('start',{purpose:$('purpose').value,maxCycles:Number($('maxCycles').value),topic:$('topic').value,seed:$('seed').value,mode:$('mode').value,delayMs:Number($('delay').value)*1000}));$('setup').close();}catch(error){$('setupError').textContent=error.message;}};
$('purpose').onchange=()=>{const solution=$('purpose').value==='solution';$('topicLabel').textContent=solution?'What problem or topic would you like to solve?':'Research topic';$('seedLabel').textContent=solution?'Limitations, allowed concepts and starting thoughts (optional)':'Seed evidence with source labels';$('seed').required=!solution;if($('topic').value==='Why do objects fall?')$('topic').value='';if($('seed').value.startsWith('[S1] Personal observation:'))$('seed').value='';};
$('limitOpen').onclick=()=>{$('editMaxCycles').value=state.maxCycles||0;$('limitProgress').textContent=state.cycle+' cycles completed'+(state.pending?' · one cycle in progress':'');$('limitError').textContent='';$('limits').showModal();};
$('limitForm').onsubmit=async e=>{e.preventDefault();try{render(await api('limit',{maxCycles:Number($('editMaxCycles').value)}));$('limits').close();}catch(error){$('limitError').textContent=error.message;}};
$('pause').onclick=()=>action('pause');
$('resume').onclick=()=>action('resume');
$('inject').onclick=async()=>{if(await action('note',{text:$('note').value}))$('note').value='';};
$('notify').onclick=async()=>{if(!('Notification'in window)){status('Browser notifications are unavailable. In-app alerts remain enabled.');return;}const permission=await Notification.requestPermission();status(permission==='granted'?'Alerts enabled while this page is open.':'In-app alerts remain enabled.');};
function populateModel(){const config=state?.configured.find(p=>p.provider===$('provider').value);if(visitor){$('modelId').replaceChildren();for(const model of new Set([config?.model,...(config?.fallbackModels||[])].filter(Boolean))){const option=document.createElement('option');option.value=model;option.textContent=model;$('modelId').append(option);}}else $('modelId').value=config?.model||'';}
function modelDialog(){
  if(visitor)$('switchForm').hidden=!!sample||!state?.id;
  $('modelError').textContent=state?.error?.message||'Pause the run to change a role model.';
  $('provider').replaceChildren();for(const p of state?.configured||[]){const option=document.createElement('option');option.value=p.provider;option.textContent=p.provider+(p.configured?'':' — key not configured');option.disabled=!p.configured;$('provider').append(option);}
  $('currentModels').replaceChildren();for(const role of ['thinker','mentor','critic','auditor']){const pick=state?.selections[role]||{provider:defaultProviders[role],model:state?.configured.find(c=>c.provider===defaultProviders[role])?.model};const p=document.createElement('div');p.textContent=role+': '+pick.provider+' / '+(pick.model||'not configured')+' → backups: '+(state?.configured.find(c=>c.provider===pick.provider)?.fallbackModels?.join(' → ')||'disabled');$('currentModels').append(p);}
  if(state?.error?.role)$('role').value=state.error.role;
  const configured=state?.configured.find(p=>p.configured);if(configured)$('provider').value=configured.provider;
  populateModel();$('freeConfirm').checked=false;$('switchError').textContent='';$('models').showModal();
}
$('modelsOpen').onclick=modelDialog;$('recover').onclick=modelDialog;$('provider').onchange=populateModel;
$('retry').onclick=async()=>{if(await action('resume'))$('models').close();};
$('switchForm').onsubmit=async e=>{e.preventDefault();try{render(await api('switch',{role:$('role').value,provider:$('provider').value,model:$('modelId').value,approved:true,freeConfirmed:$('freeConfirm').checked}));$('switchError').textContent='Approved and saved. Click Resume same models to continue with this configuration.';$('freeConfirm').checked=false;}catch(error){$('switchError').textContent=error.message;}};
function recordText(r){if(!r.solution)return JSON.stringify(r,null,2);return r.solutionSummary+'\n\n'+r.solution+'\n\nReview: '+r.status+' · Cycle '+r.cycle+'\nConstraint audit: '+(r.constraintsSatisfied===true&&!r.violations?.length?'Passed model review':'Needs revision')+'\n'+(r.violations||[]).join('\n')+'\n\nOriginal limitations / starting thoughts:\n'+(r.seed||'See run details')+'\n\nReviews and history:\n'+JSON.stringify(r.outputs,null,2);}
function download(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function loadRecords(older=false){if(recordKind==='report'){await loadReport();return;}try{selectedRecord=null;$('downloadRecord').disabled=true;$('detail').textContent='Choose a revision or report.';const run=$('archiveRun').value||state.id;const before=older&&recordItems.length?'&before='+recordItems[0].seq:'';const rows=await api('records?kind='+recordKind+'&run='+encodeURIComponent(run)+before);recordItems=older?[...rows,...recordItems]:rows;$('recordList').replaceChildren();for(const r of [...recordItems].reverse()){const b=document.createElement('button');b.textContent=(r.status||r.label||recordKind)+' · '+(r.solutionSummary||r.title||'Report')+' · Cycle '+r.cycle+(r.parent?' · parent '+r.parent.slice(0,6):'');b.onclick=()=>{selectedRecord=r;$('detail').textContent=recordText(r);$('downloadRecord').disabled=false;};$('recordList').append(b);}$('older').disabled=rows.length<100;}catch(error){$('detail').textContent=error.message;}}
function recordsDialog(kind){$('deleteError').textContent='';recordKind=kind;$('reportActions').hidden=kind!=='report';$('reportPreview').hidden=kind!=='report';$('detail').hidden=kind==='report';$('older').hidden=kind==='report';$('reopenForm').hidden=true;$('downloadRecord').textContent=kind==='report'?'Download selected path report':'Download selected record';selectedRecord=null;recordItems=[];$('detail').textContent='Choose a record. Every branch and review is retained on the server.';$('downloadRecord').disabled=true;$('recordsTitle').textContent=kind==='branch'?'Branch archive':'Reports and archived runs';$('archiveRun').replaceChildren();for(const run of state?.runs||[]){const option=document.createElement('option');option.value=run.id;option.textContent=run.topic+' · '+new Date(run.created).toLocaleString();$('archiveRun').append(option);}if(state?.id)$('archiveRun').value=state.id;$('records').showModal();loadRecords();}
$('treeOpen').onclick=()=>recordsDialog('branch');$('reportsOpen').onclick=()=>recordsDialog('report');$('archiveRun').onchange=()=>loadRecords();$('older').onclick=()=>loadRecords(true);
async function deleteHistory(all){
 const run=$('archiveRun').value;
 if(!all&&!run){$('deleteError').textContent='Choose a run to delete.';return;}
 const label=$('archiveRun').selectedOptions[0]?.textContent||'this run';
 const warning=all?'Permanently delete ALL private research history, including every chat, branch and report? The current run will stop.':'Permanently delete '+label+' and all its chats, branches and reports? If this is the current run, it will stop.';
 if(!window.confirm(warning+' Download a backup first if needed. This cannot be undone.'))return;
 $('deleteRun').disabled=true;$('clearHistory').disabled=true;$('deleteError').textContent='';
 try{
  const next=await api(all?'clear-history':'delete-run',{run,confirmation:all?'CLEAR ALL HISTORY':'DELETE RUN'});
  reportVersion++;reportData=null;selectedRecord=null;recordItems=[];
  $('paper').replaceChildren();$('reportPreview').replaceChildren();$('recordList').replaceChildren();$('detail').textContent='';
  render(next);$('records').close();status(all?'All private research history cleared.':'Selected run deleted.');
 }catch(error){$('deleteError').textContent=error.message;}
 finally{$('deleteRun').disabled=false;$('clearHistory').disabled=false;}
}
$('deleteRun').onclick=()=>deleteHistory(false);$('clearHistory').onclick=()=>deleteHistory(true);
$('downloadRecord').onclick=()=>{if(recordKind==='report'){if(reportData?.detail)downloadHTML(reportData,'caira-path-report.html');return;}if(selectedRecord)download(selectedRecord,'caira-'+recordKind+'-'+selectedRecord.seq+'.json');};
$('export').onclick=async()=>{try{download(await api('export?run='+encodeURIComponent($('archiveRun').value)),'caira-research.json');}catch(error){$('detail').textContent=error.message;}};
function downloadHTML(data,name){const url=URL.createObjectURL(new Blob([reportHTML(data)],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
let reportVersion=0;
async function loadReport(pathId){
 const version=++reportVersion;selectedRecord=null;$('downloadRecord').disabled=true;$('pathHistory').disabled=true;$('reopenForm').hidden=true;
 try{const run=$('archiveRun').value||state.id;const data=await api('reports?run='+encodeURIComponent(run)+(pathId?'&path='+encodeURIComponent(pathId):''));if(version!==reportVersion)return;reportData=data;
 $('reportPreview').innerHTML=reportBody(data);$('recordList').replaceChildren();
 for(const path of data.pathIndex){const b=document.createElement('button');b.textContent=path.title+' · '+path.status+' · '+path.cycles+' cycles'+(path.duplicateOf?' · overlaps earlier path':'');b.onclick=()=>loadReport(path.id);$('recordList').append(b);}
 $('downloadRecord').disabled=!data.detail;$('pathHistory').disabled=!data.detail;$('downloadReport').textContent=data.detail?'Download path report HTML':'Download overview HTML';
 $('reopenForm').hidden=visitor||!data.detail||run!==state.id;$('reopenError').textContent='';$('reopenReason').value='';
 }catch(error){$('reportPreview').textContent=error.message;}
}
$('overviewReport').onclick=()=>loadReport();
$('downloadReport').onclick=()=>{if(reportData)downloadHTML(reportData,reportData.detail?'caira-path-report.html':'caira-overview.html');};
$('pathHistory').onclick=()=>{if(reportData?.detail){$('reportPreview').innerHTML=reportBody({...reportData,includeHistory:true});}};
$('reopenForm').onsubmit=async e=>{e.preventDefault();try{render(await api('reopen',{pathId:reportData.paths[0].id,reason:$('reopenReason').value}));$('reopenError').textContent='Path reopened. Close this dialog and Resume to continue.';}catch(error){$('reopenError').textContent=error.message;}};
$('report').onclick=async()=>{try{let data;if(recordKind==='report')data=reportData;else{const run=$('archiveRun').value||state.id;const overview=await api('reports?run='+encodeURIComponent(run));const path=selectedRecord?.pathId||overview.pathIndex.find(p=>p.lastCycle===selectedRecord?.cycle)?.id;data=path?await api('reports?run='+encodeURIComponent(run)+'&path='+encodeURIComponent(path)):overview;}if(!data)throw new Error('Load a report first.');$('paper').innerHTML='<main>'+reportBody(data)+'</main>';window.print();}catch(error){status(error.message);}};
async function connect(){if(visitor){await loadSamples();const saved=sessionStorage.getItem('caira-sample-slug');if(saved){try{await openSample(saved);return;}catch{sessionStorage.removeItem('caira-sample-slug');}}if(token)await refresh();else{$('examplesDialog').showModal();status('Explore a sample or start a new five-cycle trial.');}return;}try{const response=await fetch('/api/local-session');const session=await response.json();if(session.token)token=session.token;}catch{}if(token)await refresh();else{$('setup').showModal();status('Enter APP_PASSWORD to connect.');}}
function saveSample(){localStorage.setItem('caira-sample-edits-'+sampleSlug,JSON.stringify(sampleEdits));sampleAdapter=sampleView(sample,sampleSlug,sampleEdits);lastSignature='';}
async function openSample(slug){
 const response=await fetch('/examples/'+encodeURIComponent(slug)+'.json');if(!response.ok)throw new Error('Sample unavailable.');
 sample=await response.json();sampleSlug=slug;try{sampleEdits=JSON.parse(localStorage.getItem('caira-sample-edits-'+slug))||{};}catch{sampleEdits={};}
 sampleAdapter=sampleView(sample,slug,sampleEdits);sessionStorage.setItem('caira-sample-slug',slug);render(sampleAdapter.state);
 $('sampleEdits').hidden=false;$('sampleTopic').value=sampleAdapter.state.topic;$('sampleNotes').value=(sampleEdits.notes||[]).join('\n');$('sampleInfo').textContent=sample.description+' Recorded mode: '+sample.report.purpose+'.';
 $('samplePath').replaceChildren();for(const p of sample.report.pathIndex){const o=document.createElement('option');o.value=p.id;o.textContent=p.title+' · '+p.status;$('samplePath').append(o);}
 if(sampleEdits.pathId)$('samplePath').value=sampleEdits.pathId;
 $('examplesDialog').close();
}
async function loadSamples(){try{const items=await (await fetch('/examples/index.json')).json();$('sampleList').replaceChildren();for(const item of items){const b=document.createElement('button');b.textContent=item.title;b.onclick=()=>openSample(item.slug).catch(e=>$('sampleError').textContent=e.message);$('sampleList').append(b);}if(!items.length)$('sampleList').textContent='Full recorded examples are being prepared. You can start a live trial now.';}catch{$('sampleList').textContent='Examples unavailable. You can start a live trial.';}}
$('examplesOpen').onclick=()=>$('examplesDialog').showModal();
$('sampleNew').onclick=()=>{$('examplesDialog').close();$('setup').showModal();};
$('sampleEdits').onsubmit=e=>{e.preventDefault();sampleEdits={topic:$('sampleTopic').value,notes:[$('sampleNotes').value].filter(Boolean),pathId:$('samplePath').value};saveSample();render(sampleAdapter.state);$('sampleInfo').textContent='Saved only in this browser. Original sample unchanged.';};
$('resetSample').onclick=()=>{if(!confirm('Reset your local edits? The original recorded sample stays available.'))return;localStorage.removeItem('caira-sample-edits-'+sampleSlug);openSample(sampleSlug);};
$('continueSample').onclick=async()=>{if(!sample)return;if(!confirm('Create your own live continuation for up to five additional cycles? This sends your edits and sample context to the configured AI providers.'))return;try{const next=await api('start',{exampleSlug:sampleSlug,pathId:sampleEdits.pathId||$('samplePath').value,note:(sampleEdits.notes||[]).join('\n'),topic:sampleEdits.topic||sample.report.topic});render(next);}catch(e){status(e.message);}};
$('returnTrial').onclick=async()=>{sample=null;sampleAdapter=null;sessionStorage.removeItem('caira-sample-slug');await refresh();};
if(visitor){
 document.title='CAIRA Visitor Workspace';
 for(const id of ['limitOpen','modelsOpen','treeOpen','reportsOpen','resume','pause','inject'])$(id).disabled=true;
 document.querySelector('.brand span').textContent='Visitor research workspace · 5-cycle trial';
 $('settings').textContent='New run / Settings';$('examplesOpen').hidden=false;$('reportsOpen').textContent='Reports / Downloads';
 for(const id of ['password','mode','delay','maxCycles'])$(id).closest('label').hidden=true;
 $('unlock').hidden=true;$('mode').value='live';$('maxCycles').value='5';$('seed').maxLength=3000;
 $('topic').value='';$('seed').value='';
 const intro=$('setupForm').querySelector('p');intro.textContent='Explore the full workspace: three resizable chat panels, interactive branch graph and downloadable reports. Each trial is limited to five cycles to preserve free API credits. Provider limits may stop it earlier. Your input is sent to Gemini, Groq and OpenRouter; do not include private information. This trial expires after 24 hours.';
 for(const p of $('setupForm').querySelectorAll('p.muted'))p.hidden=true;
 $('setupForm').querySelector('[type=submit]').textContent='Start live trial · up to 5 cycles';
 $('setupForm').querySelector('h2').textContent='Your live AI trial';
 $('limits').querySelector('h2').textContent='Trial cycle limit';
 $('editMaxCycles').value='5';$('editMaxCycles').readOnly=true;
 $('editMaxCycles').closest('label').firstChild.textContent='Fixed maximum cycles';
 $('limitForm').querySelector('[type=submit]').hidden=true;
 $('limitForm').querySelectorAll('p')[1].textContent='Five cycles per trial preserve the shared free API allowance. Extending runs is available only in the creator workspace. You can inspect and download your results after the limit is reached.';
 const trialModel=document.createElement('select');trialModel.id='modelId';trialModel.required=true;$('modelId').replaceWith(trialModel);
 $('modelId').closest('label').firstChild.textContent='Configured trial model';
 $('freeConfirm').parentElement.lastChild.textContent='I approve using this configured model for my trial.';
 $('models').querySelector('h2').textContent='Models used in this trial';
 $('models').querySelectorAll('p')[1].textContent='Pause your live trial, choose a role, provider and configured model, then approve the change and Resume. Switching affects only your trial and does not reset its five-cycle allowance or shared daily budget. Recorded examples remain unchanged.';
 $('deleteRun').parentElement.hidden=true;$('deleteError').previousElementSibling.hidden=true;
 document.querySelector('.footnote').textContent='Private trial · expires after 24 hours';

}
await connect();arrange();
setInterval(()=>refresh(),2500);

