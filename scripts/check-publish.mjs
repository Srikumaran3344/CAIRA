import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const git = args => execFileSync('git', args, {encoding:'utf8'}).trim();
const files = git(['ls-files','--cached','--others','--exclude-standard','-z']).split('\0').filter(Boolean);
const issues = [];
const privatePath = /(^|\/)(node_modules|\.caira|\.wrangler|tmp)\/|(^|\/)(\.dev\.vars(?:\..*)?|\.env(?:\..*)?)$|\.(sqlite(?:-shm|-wal)?|db|pem|key)$/i;
const examples = /(^|\/)(\.dev\.vars\.example|\.env\.example)$/;
let localSecrets = [];
try {
  localSecrets = readFileSync('.dev.vars','utf8').split(/\r?\n/)
    .filter(line => /^(?:[A-Z_]*API_KEY|APP_PASSWORD)=/.test(line))
    .map(line => line.slice(line.indexOf('=')+1).trim().replace(/^['"]|['"]$/g,''))
    .filter(value => value.length >= 12 && !value.startsWith('replace-with-'));
} catch (error) { if (error.code !== 'ENOENT') throw error; }
const patterns = [/AIza[\w-]{30,}/, /sk-or-v1-[a-f0-9]{32,}/i, /gsk_[A-Za-z0-9]{30,}/, /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/];
for (const file of files) {
  if (privatePath.test(file) && !examples.test(file)) { issues.push(file+': private/generated file is publishable'); continue; }
  let content;
  try { content = readFileSync(file,'utf8'); } catch(error) { if(error.code==='ENOENT')continue; throw error; }
  if (localSecrets.some(value => content.includes(value)) || patterns.some(pattern => pattern.test(content)))
    issues.push(file+': possible credential detected (value withheld)');
}
for (const file of ['.dev.vars','.caira/research.sqlite','.env','.dev.vars.backup','tmp/check.txt']) {
  try { git(['check-ignore','--no-index',file]); } catch { issues.push(file+': missing ignore rule'); }
}
if (issues.length) { console.error('Publication check failed:\n'+issues.join('\n')); process.exitCode=1; }
else console.log(`PASS: ${files.length} tracked/publishable files checked; local credentials and private data are excluded. Review the staged diff and commit history separately before publishing.`);
