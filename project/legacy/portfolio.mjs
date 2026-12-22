// A label stores one representative portfolio for its objective vector.
const empty = {cost:0, value:0, risk:0, time:0, ids:[]};
function add(s,p) {
  return {cost:s.cost+p.cost, value:s.value+p.value, risk:s.risk+p.risk,
    time:Math.max(s.time,p.time), ids:[...s.ids,p.id]};
}
function covers(a,b) {
  return a.value>=b.value && a.risk<=b.risk && a.time<=b.time;
}
export function front(states) {
  const kept=[];
  for(const s of states) {
    if(kept.some(a=>covers(a,s))) continue;
    for(let i=kept.length-1;i>=0;i--) if(covers(s,kept[i])) kept.splice(i,1);
    kept.push(s);
  }
  return kept.sort((a,b)=>a.value-b.value || a.risk-b.risk || a.time-b.time);
}
// F_i(b) = max(F_prev(b), v_i + F_prev(b-c_i)). Descending b prevents reuse.
export function knapsack({projects,B,T}) {
  const best=Array(B+1).fill(empty);
  for(const p of projects) if(p.time<=T)
    for(let b=B;b>=p.cost;b--) {
      const take=add(best[b-p.cost],p);
      if(take.value>best[b].value) best[b]=take;
    }
  return best[B];
}
export function solve({projects,B,T},width=Infinity,band=1) {
  let states=[empty];
  for(const p of projects) {
    if(p.time>T) continue;
    // Same spend and maximum time imply identical feasible continuations.
    const cells=new Map();
    for(const s of states.concat(states.filter(s=>s.cost+p.cost<=B).map(s=>add(s,p)))) {
      const key=s.cost+','+s.time;
      if(!cells.has(key)) cells.set(key,[]);
      cells.get(key).push(s);
    }
    const budgets=new Map();
    for(const cell of cells.values()) for(const s of front(cell)) {
      // Optional beam compression only. Never round the actual cost.
      const key=Math.floor(s.cost/band);
      if(!budgets.has(key)) budgets.set(key,[]);
      budgets.get(key).push(s);
    }
    states=[];
    for(const bucket of budgets.values()) {
      if(bucket.length>width) bucket.sort((a,b)=>b.value-a.value || a.risk-b.risk || a.time-b.time);
      states.push(...bucket.slice(0,width));
    }
  }
  return front(states);
}
// Independent oracle enumerates every subset.
export function enumerate({projects,B,T}) {
  const all=[];
  // Bit i marks inclusion of project i.
  for(let mask=0;mask<2**projects.length;mask++) {
    let s=empty;
    projects.forEach((p,i)=>{if(mask & (1<<i)) s=add(s,p);});
    if(s.cost<=B && s.time<=T) all.push(s);
  }
  return all.filter((s,i)=>!all.some((a,j)=>j!==i && covers(a,s) && (!covers(s,a)||j<i)));
}
export function metrics(found,reference) {
  const vec=s=>[-s.value,s.risk,s.time];
  const truth=reference.map(vec);
  const lo=[0,1,2].map(i=>Math.min(...truth.map(v=>v[i])));
  const hi=[0,1,2].map(i=>Math.max(...truth.map(v=>v[i])));
  const norm=v=>v.map((x,i)=>(x-lo[i])/(hi[i]-lo[i]||1));
  const ref=truth.map(norm), pts=found.map(s=>norm(vec(s)));
  // Exact union of axis-aligned boxes up to the common reference (1.1)^3.
  function volume(points,d) {
    if(!points.length) return 0;
    if(d===2) return Math.max(0,1.1-Math.min(...points.map(p=>p[d])));
    const edges=[...new Set(points.map(p=>p[d]).filter(x=>x<1.1)),1.1].sort((a,b)=>a-b);
    return edges.slice(0,-1).reduce((v,x,i)=>v+(edges[i+1]-x)*volume(points.filter(p=>p[d]<=x),d+1),0);
  }
  // Mean reference-to-nearest-found distance after common normalization.
  return {hvRatio:volume(pts,0)/volume(ref,0),igd:ref.reduce((s,r)=>s+
    Math.min(...pts.map(p=>Math.hypot(...p.map((x,i)=>x-r[i])))),0)/ref.length};
}
