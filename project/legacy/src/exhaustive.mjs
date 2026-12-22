// Both solvers return one feasible portfolio of maximum NPV.
export function exhaustive({projects,B,T}) {
  const eligible=projects.filter(p=>p.time<=T);
  let best={value:0,ids:[]};
  const ids=[];
  function visit(i,cost,value) {
    if(i===eligible.length) {
      if(value>best.value) best={value,ids:[...ids]};
      return;
    }
    visit(i+1,cost,value);
    const p=eligible[i];
    if(cost+p.cost<=B) {
      ids.push(p.id);
      visit(i+1,cost+p.cost,value+p.value);
      ids.pop();
    }
  }
  visit(0,0,0);
  return best;
}
