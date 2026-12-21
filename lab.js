"use strict";
const el=id=>document.getElementById(id);
const api=document.documentElement.dataset.api==='on';
const cache=api?'auralis-api-session':'auralis-local-v2';
let state,sid,busy=false,sound=false,rec;
const samples={maya:'I cannot activate Studio on my laptop. Three more employees need access.',dev:'My card was charged twice',ira:'My cloud storage is full',sam:'I need a copy of my invoice'};
const actions={auth:{verify:'Approve demo sign-in',fail:'Decline sign-in'},approve:{approve:'Confirm action',reject:'Decline'},check:{fixed:'Yes, resolved',retry:'Still unresolved'},offer:{lead:'Request a callback',reject:'No thanks'},closed:{reset:'Try another request'}};
async function callApi(path,body){
  const r=await fetch('/api/sessions'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  if(!r.ok)throw Error(r.status);
  return r.json();
}
function add(parent,tag,text,cls=''){
  const o=document.createElement(tag);o.className=cls;o.textContent=text;parent.append(o);return o;
}
function render(){
  const s=state,p=s.profile;
  el('customer').value=s.id;
  el('runtime').textContent=api?'FASTAPI  /  SQLITE':'BROWSER  /  LOCAL MODEL';
  el('stage').textContent=({ask:'LISTENING',auth:'IDENTITY',approve:'APPROVAL',check:'VERIFY RESULT',offer:'FOLLOW-UP',closed:'CLOSED'})[s.stage];
  el('identity').textContent=s.verified?'VERIFIED':'UNVERIFIED';
  for(const id of ['stats','chat','events','actions','records'])el(id).replaceChildren();
  for(const [title,value] of [['Devices',p.slots+'/2'],['Payments',p.charges],['Storage',p.used+'%']]){
    add(add(el('stats'),'div',title),'b',value);
  }
  el('policy').textContent='Marketing permission · '+(s.optout?'withdrawn':p.consent===null?'unknown':p.consent?'yes':'no')+(s.hold?' · Service hold':'');
  for(const [who,t] of s.chat){
    const box=add(el('chat'),'div','',who==='You'?'bubble you':'bubble');
    add(box,'small',who.toUpperCase());box.append(t);
  }
  el('chat').scrollTop=el('chat').scrollHeight;
  if(!s.events.length)add(el('events'),'div','Waiting for a customer request…');
  for(const [v,msg] of [...s.events].reverse())add(el('events'),'div',String(v).padStart(2,'0')+'   '+msg);
  if(!s.records.length)add(el('records'),'div','No records created');
  for(const r of s.records){
    const box=add(el('records'),'div',r.ref+' · '+r.reason);
    add(box,'div',r.owner+' · '+r.status);
    if(r.signal)add(box,'div',r.signal);
    if(r.status==='Open'){
      add(box,'div','Follow up by '+new Date(r.due).toLocaleString());
      add(box,'div','Simulate the receiving team’s outcome');
      for(const outcome of r.signal?['won','lost']:['resolved']){
        add(box,'button',outcome==='won'?'Won (sample)':outcome==='lost'?'Lost':'Specialist resolved').onclick=()=>send('outcome',outcome);
      }
    }else if(r.signal)add(box,'div','Support-sourced sale · ₹'+r.value.toLocaleString('en-IN')+' (simulated)');
  }
  const buttons=actions[s.stage]||{sample:samples[s.id],invoice:'Get my invoice',plan:'Check my subscription'};
  for(const [event,label] of Object.entries(buttons)){
    add(el('actions'),'button',label).onclick=()=>s.stage==='ask'?send('message',label):send(event);
  }
  el('receipt').hidden=!s.receipt;
  document.querySelector('form').style.display=s.stage==='closed'?'none':'flex';
  el('human').hidden=s.stage==='closed';
}
async function send(event,text=''){
  if(busy)return;
  busy=true;
  if(rec)rec.abort();
  el('warning').textContent='';
  el('customer').disabled=true;
  try{
    if(event==='restore'){
      const saved=JSON.parse(sessionStorage.getItem(cache));
      if(!saved)return;
      if(api){sid=saved;state=await callApi('/'+sid)}else state=saved;
    }else if(event==='reset'){
      const id=el('customer').value;
      if(api)({sid,state}=await callApi('',{id}));else state=start(id);
    }else{
      state=api?await callApi('/'+sid,{event,text,version:state.version}):turn(state,event,text);
    }
    render();
    el('msg').value='';
    try{sessionStorage.setItem(cache,JSON.stringify(api?sid:state))}catch{}
    if(sound){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(state.chat.at(-1)[1]))}
  }catch(e){
    if(state)el('customer').value=state.id;
    el('warning').textContent='Could not confirm this step. Refresh to restore the session or start a new one.';
  }finally{busy=false;el('customer').disabled=false}
}
function download(name,text){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
el('export').onclick=()=>download('auralis-log.json',JSON.stringify(state,null,2));
el('receipt').onclick=()=>download('sample-receipt.txt','Fictional receipt\n'+state.receipt);
el('customer').onchange=el('reset').onclick=()=>send('reset');
el('human').onclick=()=>send('human');
document.querySelector('form').onsubmit=e=>{e.preventDefault();if(el('msg').value.trim())send('message',el('msg').value.trim())};
el('sound').disabled=!('speechSynthesis' in window);
el('sound').onclick=()=>{
  sound=!sound;el('sound').textContent=sound?'Voice on':'Voice off';speechSynthesis.cancel();
  if(sound)speechSynthesis.speak(new SpeechSynthesisUtterance(state.chat.at(-1)[1]));
};
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
if(!Speech){el('mic').disabled=true;el('mic').title='Dictation unavailable in this browser'}
el('mic').onclick=()=>{
  if(rec){rec.stop();return}
  rec=new Speech();rec.lang='en-US';el('mic').textContent='Stop';
  rec.onresult=e=>{el('msg').value=e.results[0][0].transcript};
  rec.onerror=()=>el('warning').textContent='Dictation unavailable. Please type your request.';
  rec.onend=()=>{rec=null;el('mic').textContent='Dictate'};
  rec.start();
};
send('restore').then(()=>{if(!state)send('reset')});

// Deterministic examples for comparing autonomous work with exception handling.
el('batch').onclick=()=>{
  const report=el('report');
  report.replaceChildren();
  const cases=[
    ['maya',samples.maya,'verify approve fixed lead'],
    ['dev',samples.dev,'verify approve fixed'],
    ['ira',samples.ira,'verify approve fixed reject'],
    ['maya','Check subscription','verify fixed'],
    ['sam','Get my invoice','verify'],
    ['dev','Application crashes','']
  ];
  let solved=0,leads=0;
  for(const [id,request,path] of cases){
    let session=turn(start(id),'message',request);
    for(const event of path.split(' ').filter(Boolean))session=turn(session,event);
    const item=session.records[0];
    solved+=Number(!!session.resolved);
    leads+=Number(!!item?.signal);
    const row=add(report,'details','');
    row.style.cssText='padding:12px 0;border-bottom:1px solid #ccc;cursor:pointer';
    add(row,'summary',request+' → '+(session.resolved?'Resolved':'Escalated')+(item?' · '+item.owner:''));
    for(const [,m] of session.events)add(row,'div',m);
  }
  add(report,'h3',solved+' resolved automatically · '+(cases.length-solved)+' escalated · '+leads+' opt-in lead');
  add(report,'div','Scripted test inputs with simulated customer approvals. These outcomes do not predict production resolution rates.');
};
