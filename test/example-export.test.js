import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('example export requires explicit publication and excludes engine configuration',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'caira-example-'));
 try{
  await mkdir(join(dir,'public/examples'),{recursive:true});await writeFile(join(dir,'public/examples/index.json'),'[]');
  const data={state:null,records:[{kind:'run',topic:'Synthetic fixture',purpose:'research',mode:'demo',seed:'Test only'},{kind:'branch',id:'a',title:'Fixture proposal',cycle:1,status:'revise',outputs:{thinker:{text:'Synthetic hypothesis'},auditor:{text:'Test this'}}},{kind:'message',role:'thinker',text:'Synthetic hypothesis',model:'scripted',cycle:1,usage:{privateMetadata:'not for gallery'}}]};
  await writeFile(join(dir,'run.json'),JSON.stringify(data));
  const script=fileURLToPath(new URL('../scripts/prepare-example.mjs',import.meta.url));
  execFileSync(process.execPath,[script,'run.json','fixture'],{cwd:dir});
  assert.deepEqual(JSON.parse(await readFile(join(dir,'public/examples/index.json'),'utf8')),[]);
  execFileSync(process.execPath,[script,'run.json','fixture','--publish-reviewed'],{cwd:dir});
  const result=JSON.parse(await readFile(join(dir,'public/examples/fixture.json'),'utf8'));
  assert.equal(result.report.cycles,1);assert.equal(result.mode,'demo');assert.equal(result.messages[0].usage,undefined);assert.equal(Object.keys(result.details).length,1);
 }finally{await rm(dir,{recursive:true,force:true});}
});
