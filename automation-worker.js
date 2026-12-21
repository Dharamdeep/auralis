'use strict';
importScripts('engine.js');
// Fictional customers supply the approvals. The engine still enforces every gate.
const fixtures=[
 ['maya','My team cannot activate Studio on my laptop','verify approve fixed lead'],
 ['ira','Storage full','verify approve fixed reject'],
 ['dev','Charged twice','verify approve fixed'],
 ['maya','Invoice please','verify fixed'],
 ['sam','Cannot activate Studio on my laptop','fail'],
 ['maya','My team cannot activate Studio on my laptop','verify approve fixed reject'],
 ['maya','My laptop cannot activate','verify approve fixed'],
 ['maya','I need a human',''],
 ['ira','Storage full','verify approve fixed lead'],
 ['maya','My team cannot activate Studio on my laptop no offers','verify approve fixed']
];
onmessage=({data})=>{
  let resolved=0,leads=0,handoffs=0;
  for(let i=data.start;i<data.end;i++){
    const [customer,request,path]=fixtures[i%fixtures.length];
    let s=turn(start(customer),'message',request);
    for(const action of path.split(' ').filter(Boolean))s=turn(s,action);
    if(s.stage!=='closed')throw Error('Unexpected workflow state');
    if(s.resolved)resolved++;
    else handoffs++;
    if(s.records.some(r=>r.signal))leads++;
  }
  postMessage({resolved,leads,handoffs});
};
