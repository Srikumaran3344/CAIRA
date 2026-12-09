// Deterministic radial tree: ancestry remains truthful; ring lines are only guides.
export function radialLayout(nodes) {
  const root={id:'root',title:'Research topic',status:'root',x:0,y:0,depth:0};
  const map=new Map([['root',root],...nodes.map(n=>[n.id,{...n}])]);
  const children=new Map([...map.keys()].map(id=>[id,[]]));
  for(const n of nodes){const parent=n.parent&&map.has(n.parent)&&n.parent!==n.id?n.parent:'root';children.get(parent).push(n.id);map.get(n.id).parent=parent;}
  const ordered=[root],seen=new Set(['root']);
  for(let i=0;i<ordered.length;i++){const n=ordered[i];for(const id of children.get(n.id)||[]){if(seen.has(id))continue;seen.add(id);const child=map.get(id);child.depth=n.depth+1;ordered.push(child);}}
  // Malformed/orphaned cyclic data is still inspectable instead of hanging layout.
  for(const [id,n] of map){if(!seen.has(id)){n.parent='root';n.depth=1;children.get('root').push(id);ordered.push(n);seen.add(id);}}
  const weights=new Map();for(const n of [...ordered].reverse()){const kids=(children.get(n.id)||[]).filter(id=>map.get(id).depth===n.depth+1);weights.set(n.id,Math.max(1,kids.reduce((sum,id)=>sum+(weights.get(id)||1),0)));}
  const sectors=new Map([['root',[-Math.PI/2,Math.PI*1.5]]]);
  for(const n of ordered){const [a,b]=sectors.get(n.id)||[-Math.PI,Math.PI];if(n.id!=='root'){const angle=(a+b)/2;n.x=Math.cos(angle)*n.depth*170;n.y=Math.sin(angle)*n.depth*170;}const kids=(children.get(n.id)||[]).filter(id=>map.get(id).depth===n.depth+1);const total=kids.reduce((sum,id)=>sum+(weights.get(id)||1),0);let start=a;for(const id of kids){const end=start+(b-a)*(weights.get(id)||1)/total;sectors.set(id,[start,end]);start=end;}}
  return ordered;
}
