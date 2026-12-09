import http from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import {ResearchStore} from '../src/store.js';
import {ResearchEngine} from '../src/engine.js';
import {researchAPI,json} from '../src/api.js';
const env={};
try {for(const line of (await readFile('.dev.vars','utf8')).split(/\r?\n/)){const match=line.match(/^([A-Z_]+)=(.*)$/);if(match)env[match[1]]=match[2].trim().replace(/^"(.*)"$/,'$1');}}catch(error){if(error.code!=='ENOENT')throw error;}
await mkdir('.caira',{recursive:true});
const db=new DatabaseSync('.caira/research.sqlite');db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
const sql={exec:(q,...a)=>a.length?db.prepare(q).run(...a):db.exec(q),rows:(q,...a)=>db.prepare(q).all(...a),transaction:fn=>{db.exec('BEGIN IMMEDIATE');try{fn();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}};
const engine=new ResearchEngine(new ResearchStore(sql),env);engine.recover();
const localToken=randomBytes(32).toString('hex');
const hasPassword=!!env.APP_PASSWORD&&env.APP_PASSWORD!=='replace-with-a-long-random-password';
if(hasPassword&&env.APP_PASSWORD.length<20)throw new Error('APP_PASSWORD must be at least 20 characters.');
const password=hasPassword?env.APP_PASSWORD:localToken;
const files={'/showcase.html':['showcase.html','text/html'],'/showcase.js':['showcase.js','text/javascript'],'/showcase.css':['showcase.css','text/css'],'/examples/index.json':['examples/index.json','application/json'],'/report-view.js':['report-view.js','text/javascript'],'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css'],'/graph.js':['graph.js','text/javascript'],'/graph-layout.js':['graph-layout.js','text/javascript']};
let lastError='';
const timer=setInterval(()=>{engine.tick().then(()=>{if(engine.state.status==='blocked'&&engine.state.error?.time!==lastError){lastError=engine.state.error?.time;console.error('CAIRA STOPPED: '+engine.state.error?.message);}}).catch(error=>{engine.state.status='blocked';engine.state.error={kind:'storage',message:'Research storage failed. Stop and check available disk space.'};console.error('CAIRA storage error:',error.message);});},250);
const server=http.createServer(async(req,res)=>{
  try {
    const host=req.headers.host;
    if(!['localhost:8787','127.0.0.1:8787'].includes(host)){res.writeHead(403);res.end('Host rejected');return;}
    const url=new URL(req.url,'http://'+host);
    let result;
    if(req.headers.origin&&req.headers.origin!==url.origin)result=json({error:'Origin rejected'},403);
    else if(url.pathname==='/api/local-session'&&req.method==='GET')result=json(hasPassword?{passwordRequired:true}:{token:localToken});
    else if(url.pathname.startsWith('/trial-api/'))result=json({error:'Public live trials run on the Cloudflare deployment. Use the creator workspace for local live testing.'},503);
    else if(url.pathname.startsWith('/api/')){
      if(req.headers.authorization!=='Bearer '+password)result=json({error:'Unlock with your APP_PASSWORD.'},401);
      else {
        let body='';for await(const chunk of req){body+=chunk;if(body.length>16000)break;}
        if(body.length>16000)result=json({error:'Request too large'},413);
        else if(!hasPassword&&url.pathname==='/api/start'&&JSON.parse(body||'{}').mode==='live')result=json({error:'Set APP_PASSWORD and API configuration in .dev.vars, then restart before using live mode.'},400);
        else result=await researchAPI(new Request(url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body})}),engine);
      }
    } else {
      const file=files[url.pathname]||(/^\/examples\/[a-z0-9][a-z0-9-]{0,60}\.json$/.test(url.pathname)?[url.pathname.slice(1),'application/json']:null);result=file?new Response(await readFile(new URL('../public/'+file[0],import.meta.url)),{headers:{'Content-Type':file[1],'Cache-Control':'no-store'}}):new Response('Not found',{status:404});
    }
    res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
  }catch(error){res.writeHead(500);res.end(JSON.stringify({error:'Local server error. Check the server terminal.'}));console.error(error.message);}
});
server.listen(8787,'127.0.0.1',()=>console.log('CAIRA autonomous research: http://localhost:8787 — history in .caira/research.sqlite'));
process.on('SIGINT',()=>{clearInterval(timer);engine.pause();server.close();setTimeout(()=>process.exit(0),300);});

