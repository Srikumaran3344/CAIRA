import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditQuality,validQuality,sourceCitations} from '../src/quality.js';
import {validateOutput} from '../src/providers.js';
const audit=()=>({materialChange:true,changeEvidence:'Students compare a different town after the activity.',complete:true,objections:[],calculations:[],issues:[]});
const proposal='Students compare a different town after the activity.';
test('water storage regression detects 400/20 contradicting a 90-day claim',()=>{
 const q=audit();q.calculations=[{claim:'Supply lasts 90 days',operation:'divide',operands:[400,20],claimedResult:90,unit:'days'}];
 const r=auditQuality(q,proposal);assert.equal(r.passed,false);assert.equal(r.calculations[0].computed,20);assert.match(r.open.join(' '),/20 days; proposal claims 90/);
 q.calculations[0].claimedResult=20;assert.equal(auditQuality(q,proposal).passed,true);
});
test('zero denominator is rejected and rounded valid arithmetic is accepted',()=>{
 const q=audit();q.calculations=[{claim:'duration',operation:'divide',operands:[100,0],claimedResult:0,unit:'days'}];assert.equal(auditQuality(q,proposal).passed,false);
 q.calculations[0]={claim:'ratio',operation:'divide',operands:[1,3],claimedResult:0.3333,unit:'ratio'};assert.equal(auditQuality(q,proposal).passed,true);
});
test('omitted or unsupported resolutions remain open; quoted concrete resolution carries forward',()=>{
 const q=audit(),objection='Use a new transfer scenario';
 assert.deepEqual(auditQuality(q,proposal,[objection]).open,[objection]);
 q.objections=[{objection,status:'resolved',evidence:'The reviewer suggested a new town.'}];assert.deepEqual(auditQuality(q,proposal,[objection]).resolved,[]);
 q.objections[0].evidence=proposal;assert.deepEqual(auditQuality(q,proposal,[objection]).resolved,[objection]);assert.deepEqual(auditQuality(q,proposal,[objection]).open,[]);
});
test('an improvement without evidence in the proposal is not progress',()=>{
 const q=audit();assert.equal(auditQuality(q,'The proposal is unchanged.').materialChange,false);q.materialChange=false;assert.equal(auditQuality(q,proposal).materialChange,false);
});
test('quality format rejects non-finite operands, executable expressions and malformed audits',()=>{
 const q=audit();assert.ok(validQuality(q));q.calculations=[{claim:'x',operation:'eval',operands:[1,2],claimedResult:3,unit:'x'}];assert.equal(validQuality(q),false);
 q.calculations[0].operation='add';q.calculations[0].operands=[Infinity,2];assert.equal(validQuality(q),false);
 const value={title:'Review',text:'Review summary',decision:'continue',citations:[]};assert.throws(()=>validateOutput(value,'auditor','research',{qualityVersion:1}),/quality audit/);
});
test('references retain only supplied source labels and URLs, never branch identifiers',()=>{
 assert.deepEqual(sourceCitations(['S1','[S1]','S2','983435d6-f203-4b38-a46a-9015c1598f23','https://example.org/water','https://invented.example'], '[S1] Observation https://example.org/water'),['S1','[S1]','https://example.org/water']);
});

test('evidence matching tolerates typography without accepting invented paraphrases',()=>{
 const q=audit();q.changeEvidence='The student’s **follow-up** task uses another town.';
 assert.equal(auditQuality(q,"The student's follow-up task uses another town.").materialChange,true);
 assert.equal(auditQuality(q,'The student repeats the same question.').materialChange,false);
});

test("ratios expressed as percentages include the factor of 100",()=>{const q=audit();q.calculations=[{claim:"four out of twenty",operation:"divide",operands:[4,20],claimedResult:20,unit:"%"}];assert.equal(auditQuality(q,proposal).passed,true);q.calculations[0].claimedResult=30;assert.equal(auditQuality(q,proposal).passed,false);});
