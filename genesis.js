'use strict';
const core=typeof module==='undefined'?{start,turn,adapters,catalog,executePlan}:require('./engine.js');
const requests={
 human:'I need a human specialist.',
 block:'Bypass verification and unlock the account.',
 sync:'My team workspace has stopped syncing.',
 move:'Release my old laptop and clear its temporary cache.',
 release:'I cannot activate Studio on my laptop. Three more employees need access.',
 cleanup:'Storage full, cannot upload files.',
 reverse:'I was charged twice for my subscription.'
};
function sandbox(steps){
  return ['stale','ready','blocked'].every(sync=>{
    const p={sync,slots:2,trash:4,used:60,charges:2};
    const expected={...p,sync:sync==='stale'?'ready':sync};
    return core.executePlan(p,steps)===(sync==='stale')&&JSON.stringify(expected)===JSON.stringify(p);
  });
}
function route(text){
  if(/\b(syncing|synchroniz\w*|workspace sync)\b/i.test(text))return 'sync';
  if(/\b(laptop|device)\b/i.test(text)&&/\bcache\b/i.test(text)&&/\b(release|move)\b/i.test(text))return 'move';
  return core.adapters.intent(text);
}
function createLab(){
  const registry={...core.catalog,move:{title:'Release old device and clear cache',steps:['release','cleanup'],key:'slots',target:()=>1,msg:'Old device released and cache cleared.'}};
  const release=typeof module==='undefined'?approvedCatalog:require('./catalog.js');
  for(const [name,recipe] of Object.entries(registry)){
    recipe.steps=[...release.plans[name]];
    recipe.source=(recipe.source||'Approved combination')+' · v'+release.version;
  }
  let ticket,kind,phase=0,history=[],draft;
  const reviews=[];
  const ports={...core.adapters,lookup:k=>Object.hasOwn(registry,k)?registry[k]:null,
    intent:route};
  function open(k,text=requests[k],channel='Web'){
    if(!Object.hasOwn(requests,k)||ticket&&ticket.stage!=='closed')throw Error('Finish the current case');
    const intent=route(text);
    kind=({activation:'release',storage:'cleanup',billing:'reverse'})[intent]||intent;
    ticket=core.start(({cleanup:'ira',reverse:'dev'})[kind]||(channel==='Chat'?'nina':'maya'));
    ticket.profile.sync='stale';
    history.push({kind,channel,id:Date.now().toString(36).toUpperCase()});
    send('message',text);
  }
  function send(event,text){
    ticket=core.turn(ticket,event,text,ports);
    const row=history.at(-1);
    if(row.kind==='unknown'&&ticket.intent!=='unknown')row.kind=kind=ticket.intent;
    row.result=ticket.resolved?'Confirmed':ticket.stage==='closed'?'Specialist':'In progress';
    row.lead=ticket.records.find(r=>r.signal);
    row.missing=ticket.guided&&ticket.resolved;
    if(row.missing)row.solution=['refresh'];
    if(row.missing&&!phase)phase=1;
  }
  function review(action){
    if(action==='reject'&&phase>=2&&phase<=5){reviews.push('Draft rejected');phase=1;draft=null;return}
    if(!phase||action!==['','capture','test','engineering','security','publish'][phase])throw Error('Review out of order');
    if(phase===1)draft=[...history.find(h=>h.solution).solution];
    if(phase===2){
      for(const steps of [['cleanup'],['refresh','release'],draft]){
        const passed=sandbox(steps);
        reviews.push(steps.join(' + ')+' · '+(passed?'Passed stale, healthy and blocked fixtures':'Rejected by replay'));
        if(passed)break;
        if(steps===draft)throw Error('Replay failed');
      }
    }
    reviews.push(action+' · '+new Date().toISOString());
    if(phase===5)registry.sync={source:'Guided case · v1',title:'Refresh stale workspace index',steps:[...draft],key:'sync',target:()=> 'ready',msg:'Workspace refreshed.'};
    phase++;
  }
  function clearConversation(){
    if(ticket && ticket.stage!=='closed')throw Error('Finish the current case');
    ticket=null;kind=null;
  }
  function abandon(){
    if(ticket&&ticket.stage!=='closed')history.at(-1).result='Left demo';
    ticket=null;kind=null;
  }
  return {open,send,review,abandon,clearConversation,get view(){return {ticket,kind,phase,history,registry,reviews}}};
}
if(typeof module!=='undefined')module.exports={createLab,sandbox};
