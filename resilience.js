'use strict';
const el=id=>document.getElementById(id);
let local=false, active;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function api(path,data){
  const r=await fetch(path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
  if(!r.ok)throw Error('Request failed · '+r.status);
  return r.json();
}
async function submit(s,action){
  return api('turn',{session_id:s.session_id,expected_version:s.version,action});
}
async function poll(s){
  for(let i=0;i<80;i++){
    s=await api('case/'+s.session_id);
    if(!['running','evaluating'].includes(s.stage))return s;
    await wait(125);
  }
  throw Error('Still pending. Check the worker before retrying.');
}
async function runLocal(type){
  const id=crypto.randomUUID();
  async function session(channel){
    const args={expected_version:0,text:'Restore access for my team',channel,consent:type!=='no',
      fault:['timeout','false-success','outage'].includes(type)?type:'none',customer:id};
    for(let i=0;i<200;i++){
      args.customer=id+'-'+i;
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(args.customer));
      const bucket=new Uint8Array(bytes).reduce((n,v)=>(n*256+v)%10,0);
      if((bucket===0)===(type==='holdout'))break;
    }
    let s=await api('turn',args);
    if(s.stage==='identity')s=await submit(s,'verify');
    if(s.stage==='approval')s=await poll(await submit(s,'approve'));
    if(s.stage==='confirmation')s=await poll(await submit(s,'confirm'));
    return poll(s);
  }
  const s=await session('Chat');
  return type==='repeat'&&s.stage==='offer'?session('Email'):s;
}
function simulate(type){
  const events=[],attempts=[],state={attempts},s={state,events};
  const log=event=>events.push({event});
  const transfer=reason=>{
    s.stage='handoff';state.handoff={reason,attempts,transcript:['Restore access for my team']};
    log('SPECIALIST_QUEUE');return s;
  };
  if(type==='outage')return transfer('service paused');
  log('INTENT_CAPTURED');log('DEMO_IDENTITY_VERIFIED');log('REPAIR_APPROVED');
  let account={slots:2,active:false};
  for(const step of approvedCatalog.plans.restore){
    const before_state={...account},expected={...account,...(step==='release'?{slots:1}:{active:true})};
    if(step==='release'||!['false-success','timeout'].includes(type))account=expected;
    const status=account===expected?'verified':type==='timeout'?'uncertain':'mismatch';
    attempts.push({step,before_state,expected,actual:account,status});
    if(status!=='verified'){
      log(status.toUpperCase());
      account=attempts[0].before_state;
      attempts.push({step:'undo-release',actual:account,status:'verified'});
      return transfer(status);
    }
    log('READ_BACK_'+step.toUpperCase());
  }
  log('RESOLUTION_VERIFIED');
  state.repeat=type==='repeat';
  const decision=state.repeat||type==='no'?'suppressed':type==='holdout'?'holdout':'offer';
  state.commercial={decision,score:state.repeat?70:80,holdout:type==='holdout'};
  log(decision.toUpperCase());
  s.stage=decision==='offer'?'offer':'closed';
  return s;
}
function render(s){
  active=s;
  const st=s.state;
  el('trace').replaceChildren(...s.events.map(x=>{
    const li=document.createElement('li');li.textContent=x.event.replaceAll('_',' ');return li;
  }));
  el('evidence').textContent=JSON.stringify(st.handoff||st,null,2);
  el('choice').hidden=s.stage!=='offer';
  el('outcome').textContent=st.handoff?'Specialist handoff':st.repeat?'Repeat contact detected':s.events.at(-1).event.replaceAll('_',' ');
  el('result').textContent=st.handoff?'No offer. '+st.handoff.reason+' · '+(st.attempts.some(a=>a.step==='undo-release')?'Device release reversed.':'No further action.'):
    s.stage==='offer'?'Eligible for a team plan. Would you like a callback?':s.events.at(-1).event==='LEAD_ROUTED'?'Demo lead assigned to sales for follow-up within 24 hours.':'No lead created.';
}
async function execute(action){
  el('run').disabled=el('scenario').disabled=true;
  el('choice').hidden=true;el('result').textContent='Processing…';
  try{
    if(action==='run'){
      const type=el('scenario').value;
      render(local?await runLocal(type):simulate(type));
    }else if(local)render(await poll(await submit(active,action)));
    else{
      active.events.push({event:action==='callback'?'LEAD_ROUTED':'SUPPRESSED'});
      active.stage='closed';render(active);
    }
  }catch(e){el('result').textContent=e.message}
  finally{el('run').disabled=el('scenario').disabled=false}
}
el('run').onclick=()=>execute('run');
el('yes').onclick=()=>execute('callback');
el('no').onclick=()=>execute('decline');
el('scenario').onchange=()=>{el('choice').hidden=true;el('result').textContent='Run the selected scenario to update the evidence.'};
if(['localhost','127.0.0.1'].includes(location.hostname)){
  el('run').disabled=true;
  api('desk/status').then(r=>{if(r.spine){local=true;el('mode').textContent='Local Python workers · PostgreSQL · synthetic accounts'}}).catch(()=>{}).finally(()=>el('run').disabled=false);
}
