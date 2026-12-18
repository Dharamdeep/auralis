'use strict';
const core=typeof module==='undefined'?{start,turn,adapters,catalog,executePlan}:require('./engine.js');
const requests={
 sync:'My team workspace has stopped syncing.',
 move:'Release my old laptop and clear its temporary cache.',
 release:'I cannot activate my new laptop.',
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
function createLab(){
  const registry={...core.catalog,move:{title:'Release old device and clear cache',steps:['release','cleanup'],key:'slots',target:()=>1,msg:'Old device released and cache cleared.'}};
  let ticket,kind,phase=0,history=[],draft;
  const ports={...core.adapters,lookup:k=>Object.hasOwn(registry,k)?registry[k]:null,
    intent:text=>['sync','move'].includes(kind)?kind:core.adapters.intent(text)};
  function open(k){
    if(!Object.hasOwn(requests,k)||ticket&&ticket.stage!=='closed')throw Error('Finish the current case');
    kind=k;
    ticket=core.start(({cleanup:'ira',reverse:'dev'})[k]||'maya');
    ticket.profile.sync='stale';
    history.push({kind});
    send('message',requests[k]);
  }
  function send(event,text){
    ticket=core.turn(ticket,event,text,ports);
    const row=history.at(-1);
    row.result=ticket.resolved?'Confirmed':ticket.stage==='closed'?'Specialist':'In progress';
    row.lead=ticket.records.find(r=>r.signal);
    row.missing=ticket.guided&&ticket.resolved;
    if(row.missing)row.solution=['refresh'];
    if(row.missing&&!phase)phase=1;
  }
  function review(action){
    if(action==='reject'&&phase>=2&&phase<=5){phase=1;draft=null;return}
    if(!phase||action!==['','capture','test','engineering','security','publish'][phase])throw Error('Review out of order');
    if(phase===1)draft=[...history.find(h=>h.solution).solution];
    if(phase===2&&!sandbox(draft))throw Error('Replay failed');
    if(phase===5)registry.sync={source:'Guided case · v1',title:'Refresh stale workspace index',steps:[...draft],key:'sync',target:()=> 'ready',msg:'Workspace refreshed.'};
    phase++;
  }
  return {open,send,review,get view(){return {ticket,kind,phase,history,registry}}};
}
if(typeof module!=='undefined')module.exports={createLab,sandbox};
else {
  let lab=createLab();
  const $=id=>document.getElementById(id);
  const button=(event,label)=>'<button data-event="'+event+'">'+label+'</button>';
  const controls={auth:[['verify','Verify demo identity'],['fail','Fail verification']],approve:[['approve','Approve repair'],['reject','Decline']],check:[['fixed','Yes, resolved'],['retry','Still broken']],offer:[['lead','Request callback'],['reject','No thanks']],closed:[]};
  function draw(){
    const {ticket:t,phase:n,registry,history,kind}=lab.view;
    const free=!t||t.stage==='closed';
    $('pick').disabled=!free;
    $('conversation').innerHTML=t?t.chat.map(([who,msg])=>'<p><b>'+who+'</b> '+msg+'</p>').join(''):'Choose a request to begin.';
    $('actions').innerHTML=free?button('open',n===6&&$('pick').value==='sync'?'Send repeat request':'Start request'):controls[t.stage].map(pair=>button(...pair)).join('');
    if(t&&['auth','approve','check'].includes(t.stage)&&!t.team&&!t.optout){
      $('actions').insertAdjacentHTML('beforeend',button('expand','Add context · Three colleagues need access'));
    }
    $('signal').textContent=!t?'Waiting for a conversation':t.hold||t.optout?'Sales follow-up suppressed':t.team?'Shared access · potential team plan':t.space?'Storage capacity · check usage after repair':'No sales signal yet';
    $('leads').innerHTML=history.map((h,i)=>h.lead?'<p>Case '+(i+1)+' · '+h.lead.reason+'<br>'+h.lead.signal+'<br>'+h.lead.owner+' · '+h.lead.status+' · due '+new Date(h.lead.due).toLocaleString()+'</p>':'').join('')||'No callbacks requested.';
    $('trace').textContent=t?t.events.map(([,m])=>m).join('\n'):'Waiting for a request';
    $('catalog').innerHTML=Object.entries(registry).map(([k,r])=>'<div>'+(r.source||'Approved combination')+'<br><b>'+r.title+'</b><br>'+r.steps.join(' → ')+' · verify '+r.key+(k==='move'?' + used':'')+'</div>').join('');
    const stages=['Choose workspace sync, verify identity and try the agent’s instructions. Confirm success to capture the solution.','Customer confirmed that refreshing the index worked. Capture the steps as a candidate for automation.','Guided solution captured. Replay on stale, healthy and blocked accounts.','Three checks passed. Only a stale index changed.','Engineering approved the repair. Security review is pending.','Both reviews passed. Release for future requests in this tab.','Version 1 released. Send another sync request and verify identity again.'];
    $('factory').innerHTML='<p>'+stages[n]+'</p>'+(n&&n<6?button(['','capture','test','engineering','security','publish'][n],['','Capture guided fix','Test draft','Approve as engineering','Approve as security','Publish repair'][n]):'')+(n>=2&&n<=5?button('rejectDraft','Reject draft'):'');
    $('history').innerHTML=history.map((h,i)=>'<p>#'+(i+1)+' · '+h.kind+' / '+h.result+'</p>').join('');
    const counts=Object.keys(requests).map(k=>[k,history.filter(h=>h.kind===k).length]).sort((a,b)=>b[1]-a[1]);
    const [key,total]=counts[0];
    $('prevent').textContent=total<2?'Repeat a request to flag a recurring issue.':total+' requests · '+key+'. Service owner review — '+({sync:'inspect index invalidation after workspace changes.',move:'review device migration defaults.',release:'check whether retired devices retain seats.',cleanup:'review cache expiry.',reverse:'check duplicate payment retries.'})[key];
  }
  $('pick').innerHTML=Object.entries(requests).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
  $('pick').value='release';
  $('pick').onchange=draw;
  document.addEventListener('click',e=>{
    const a=e.target.dataset.event;
    if(!a)return;
    if(a==='reset'){lab=createLab();$('pick').value='release'}
    else if(a==='expand')lab.send('message','Three colleagues need access too.');
    else if(a==='open')lab.open($('pick').value);
    else if(['capture','test','engineering','security','publish','rejectDraft'].includes(a))lab.review(a==='rejectDraft'?'reject':a);
    else lab.send(a);
    draw();
  });
  draw();
}
