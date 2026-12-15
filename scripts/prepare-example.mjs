import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {buildReport} from '../src/reports.js';
const [input,slug,...flags]=process.argv.slice(2);
if(!input||!/^[a-z0-9][a-z0-9-]{0,60}$/.test(slug||''))throw new Error('Usage: node scripts/prepare-example.mjs <export.json> <example-slug> [--publish-reviewed]');
const exported=JSON.parse(await readFile(input,'utf8'));
if(!Array.isArray(exported.records))throw new Error('Use Download run JSON from the creator workspace.');
const run=exported.records.find(r=>r.kind==='run');if(!run)throw new Error('Missing run metadata.');
const report=buildReport(exported.records,exported.state);
if(!report.cycles)throw new Error('Complete at least one cycle before preparing an example.');
const example={title:run.topic,mode:run.mode||'unknown',description:'Creator-selected original run. Model outputs are unverified; this is a recorded example, not a live session.',report,details:Object.fromEntries(report.pathIndex.map(p=>[p.id,buildReport(exported.records,exported.state,p.id)])),messages:exported.records.filter(r=>r.kind==='message').map(({role,text,solution,model,cycle,time})=>({role,text,solution,model,cycle,time}))};
example.records=exported.records.filter(r=>['run','branch','message','path','report'].includes(r.kind)).map(r=>{
 if(r.kind==='message')return {kind:r.kind,seq:r.seq,role:r.role,title:r.title,text:r.text,solution:r.solution,solutionSummary:r.solutionSummary,cycle:r.cycle,time:r.time,model:r.model,provider:r.provider};
 if(r.kind==='run')return {kind:'run',topic:r.topic,seed:r.seed,purpose:r.purpose,mode:r.mode,created:r.created,maxCycles:r.maxCycles};
 const copy=structuredClone(r);delete copy.usage;delete copy.providerRuntime;if(copy.outputs)for(const o of Object.values(copy.outputs)){delete o.usage;delete o.limits;delete o.fallback;}return copy;
});
const output=JSON.stringify(example,null,2);
let secrets=[];try{secrets=(await readFile('.dev.vars','utf8')).split(/\r?\n/).filter(l=>/^(?:[A-Z_]*API_KEY|APP_PASSWORD)=/.test(l)).map(l=>l.slice(l.indexOf('=')+1).trim().replace(/^['"]|['"]$/g,'')).filter(v=>v.length>=12&&!v.startsWith('replace-with-'));}catch(e){if(e.code!=='ENOENT')throw e;}
if(secrets.some(s=>output.includes(s))||/AIza[\w-]{30,}|sk-or-v1-[a-f0-9]{32,}|gsk_[A-Za-z0-9]{30,}/i.test(output))throw new Error('Possible credential in example; publication refused.');
await mkdir('tmp/examples',{recursive:true});
await writeFile('tmp/examples/'+slug+'.json',output);
if(!flags.includes('--publish-reviewed'))console.log('Prepared tmp/examples/'+slug+'.json. Review all prompts, notes, reports and conversation for private information. To publish this exact export after review, rerun with --publish-reviewed.');
else{
 await mkdir('public/examples',{recursive:true});
 await writeFile('public/examples/'+slug+'.json',output);
 const index=JSON.parse(await readFile('public/examples/index.json','utf8'));
 await writeFile('public/examples/index.json',JSON.stringify([...index.filter(x=>x.slug!==slug),{slug,title:example.title}],null,2));
 console.log('Added reviewed example to public/examples. Run npm.cmd run check:publish, then deploy to make it public.');
}
