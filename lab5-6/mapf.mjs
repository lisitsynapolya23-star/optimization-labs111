// Node.js, no dependencies. Cells are row-major integer indices.
export function model(rows, starts, goals, T) {
  const w = rows[0].length, cells = rows.join('');
  const steps = Array.from(cells, (c, i) => c === '#' ? [] :
    [i-w, i%w ? i-1 : -1, i%w < w-1 ? i+1 : -1, i+w, i]
      .filter(j => j >= 0 && j < cells.length && cells[j] === '.'));
  const dist = goals.map(g => {
    const d = Array(cells.length).fill(Infinity), q = [g];
    d[g] = 0;
    for (const u of q) for (const v of steps[u]) if (d[v] === Infinity) {
      d[v] = d[u]+1;
      q.push(v);
    }
    return d;
  });
  const base = starts.map((s,i) => {
    const p = [s];
    while (s !== goals[i]) {
      s = steps[s].find(v => dist[i][v] < dist[i][s]);
      if (s === undefined) throw Error('Disconnected individual route');
      p.push(s);
    }
    return p;
  });
  return {rows, starts, goals, T, steps, dist, base};
}
const at = (p,t) => p[Math.min(t,p.length-1)];
const conflict = (a,b,c,d) => b === d || (a === d && b === c);
const changed = (p,q) => p.length !== q.length || p.some((v,t) => v !== q[t]);
export function score(m,paths) {
  const times = paths.map(p => p.length-1);
  return [Math.max(...times), times.reduce((a,b)=>a+b,0),
    paths.filter((p,i)=>changed(p,m.base[i])).length];
}
export function valid(m, paths) {
  if (paths.length !== m.starts.length) return false;
  return paths.every((p,i) => p[0] === m.starts[i] && p.at(-1) === m.goals[i] &&
    p.length <= m.T+1 && p.slice(0,-1).every((v,t) =>
      v !== m.goals[i] && m.steps[v].includes(p[t+1])) &&
    paths.slice(0,i).every(q => {
      for (let t=1;t<=m.T;t++) if (conflict(at(p,t-1),at(p,t),at(q,t-1),at(q,t))) return false;
      return p[0] !== q[0];
    }));
}
export function front(m, solutions) {
  const unique = new Map();
  for (const paths of solutions) {
    if (!valid(m,paths)) throw Error('Invalid solution');
    const f = score(m,paths);
    unique.set(f.join(), {f,paths});
  }
  const all = [...unique.values()];
  return all.filter(a => !all.some(b => a !== b && b.f.every((v,i)=>v<=a.f[i])))
    .sort((a,b)=>a.f[0]-b.f[0] || a.f[1]-b.f[1] || a.f[2]-b.f[2]);
}
export function exact(m, makespanOnly=false) {
  let layer = [{pos:m.starts, mask:0n, cost:0, prev:null}];
  const solutions = [];
  let expanded = 0;
  for (let t=0;t<=m.T;t++) {
    const next = new Map();
    for (const state of layer) {
      const {pos,mask,cost} = state;
      const active = pos.filter((v,i)=>v!==m.goals[i]).length;
      if (!active) {
        const paths = pos.map(()=>[]);
        for (let s=state;s;s=s.prev) s.pos.forEach((v,i)=>paths[i].push(v));
        paths.forEach((p,i)=>{p.reverse(); p.length=p.indexOf(m.goals[i])+1;});
        solutions.push(paths);
        if (makespanOnly) return {front:front(m,solutions),expanded};
        continue;
      }
      if (t===m.T) continue;
      expanded++;
      function extend(dest,flags) {
        const i=dest.length;
        if (i===pos.length) {
          const key=dest.join()+':'+flags;
          if (!next.has(key) || next.get(key).cost>cost+active)
            next.set(key,{pos:dest,mask:flags,cost:cost+active,prev:state});
          return;
        }
        for (const v of pos[i]===m.goals[i] ? [pos[i]] : m.steps[pos[i]]) {
          if (m.dist[i][v]>m.T-t-1 || dest.some((u,j)=>conflict(pos[i],v,pos[j],u))) continue;
          extend([...dest,v], makespanOnly || v===at(m.base[i],t+1) ? flags : flags | (1n<<BigInt(i)));
        }
      }
      extend([],mask);
    }
    layer=next.values();
  }
  return {front:front(m,solutions),expanded};
}
// Time-expanded BFS with reservations, including the occupied goal after arrival.
function reserve(m,i,plans) {
  const q=[[m.starts[i]]], seen=new Set();
  for (const p of q) {
    const u=p.at(-1), t=p.length-1;
    if (u===m.goals[i]) {
      if (plans.every(q=>{for(let s=t;s<=m.T;s++) if(at(q,s)===u)return false; return true;})) return p;
      continue;
    }
    for (const v of m.steps[u]) {
      const key=[v,t+1].join();
      if (m.dist[i][v]>m.T-t-1 || seen.has(key) ||
        plans.some(q=>conflict(u,v,at(q,t),at(q,t+1)))) continue;
      seen.add(key);
      q.push([...p,v]);
    }
  }
}
export function beam(m,width) {
  let states=[Array(m.starts.length).fill(null)], expanded=0;
  for (let depth=0;depth<m.starts.length;depth++) {
    const next=new Map();
    for (const plans of states) for (let i=0;i<plans.length;i++) if (!plans[i]) {
      expanded++;
      const p=reserve(m,i,plans.filter(Boolean));
      if (!p) continue;
      const child=plans.slice(); child[i]=p;
      next.set(JSON.stringify(child),child);
    }
    // Rank partial schedules by optimistic completion with individual shortest paths.
    const rank=p=>score(m,p.map((v,i)=>v??m.base[i]));
    states=[...next.values()].sort((a,b)=>{
      const x=rank(a), y=rank(b);
      return x[0]-y[0] || x[1]-y[1] || x[2]-y[2];
    }).slice(0,width);
  }
  return {front:front(m,states),expanded};
}
