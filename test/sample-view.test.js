import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampleView} from '../public/sample-view.js';

test('sample edits stay separate from recorded reports and preserve graph ancestry',()=>{
 const example={report:{topic:'Original',seed:'Evidence',purpose:'research',cycles:2,paths:[]},details:{p:{topic:'Original',seed:'Evidence',detail:true}},messages:[],records:[{kind:'branch',id:'a',cycle:1},{kind:'branch',id:'b',parent:'a',cycle:2}]};
 const before=structuredClone(example);
 const view=sampleView(example,'example',{topic:'My question',notes:['Test locally']});
 assert.equal(view.request('reports').topic,'My question');
 assert.match(view.request('reports?path=p').seed,/LOCAL VISITOR NOTES/);
 assert.equal(view.request('graph').nodes[1].parent,'a');
 assert.equal(view.request('branch?id=b').id,'b');
 assert.equal(view.request('records?kind=branch').length,2);
 assert.deepEqual(example,before);
 assert.throws(()=>view.request('resume'),/recorded sample/);
});
