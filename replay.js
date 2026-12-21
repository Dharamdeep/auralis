// Run isolated scenarios through the same transition function as the lab.
const runtime = typeof module === 'undefined' ? {start,turn,adapters} : require('./engine.js');
const scenarios = [
  ['Studio activation','maya','I cannot activate Studio on my laptop. Three more employees need access.'],
  ['Duplicate payment','dev','My card was charged twice'],
  ['Storage cleanup','ira','My cloud storage is full'],
  ['Failed identity','sam','I need a tax invoice'],
  ['Unknown issue','maya','Purple stripes across the screen'],
  ['Technical fault','dev','My app crashes']
];
function replay(index, mode='normal', result='won'){
  const [name,id,request]=scenarios[index];
  let state=runtime.start(id);
  const trace=[];
  const log=(layer,title,detail,payload={})=>trace.push({layer,title,detail,payload});
  const base=runtime.adapters;
  const ports={
    ...base,
    intent(text){
      const intent=base.intent(text);
      log(1,'Identify the request','The local classifier selects a workflow. Ambiguous requests get a clarification.',{intent});
      return intent;
    },
    identity(s,event){
      const verified=base.identity(s,event);
      log(2,verified?'Identity confirmed':'Identity blocked',verified?'The demo account can be queried.':'Stop before reading account facts or taking action.',{verified});
      return verified;
    },
    diagnose(s,key){
      const value=base.diagnose(s,key);
      log(s.executed?5:3,s.executed?'Read back the result':'Inspect account data',s.executed?'Compare the new value with the expected state.':'The workflow checks a synthetic service record before proposing a change.',{key,value});
      return value;
    },
    apply(s,op){
      const accepted=mode==='stale'?true:base.apply(s,op);
      log(4,'Execute the approved action',mode==='stale'?'Fault injected. The adapter reports success without changing the record.':'The gateway checks the session, pending approval and allowed operation.',{op,accepted});
      return accepted;
    },
    profile(s){
      const p=base.profile(s);
      if(mode==='withdraw')p.consent=false;
      log(6,'Check commercial permission','A complaint, missing consent or opt-out blocks the offer.',{permission:p.consent,serviceHold:!!s.hold,teamRequest:!!s.team});
      return p;
    },
    record(s,type,reason){
      const ref=base.record.call(this,s,type,reason);
      const item=s.records.at(-1);
      log(7,type==='Lead'?'Route a requested callback':'Hand off to a specialist',reason,{ref,owner:item.owner,status:item.status,dueHours:24});
      return ref;
    }
  };
  function send(event,text=''){
    const before=state.stage;
    state=runtime.turn(state,event,text,ports);
    log(({auth:2,approve:4,check:5,offer:6,closed:7})[state.stage]??1,
      event==='outcome'?'Record sales outcome':'Workflow · '+state.stage,
      event==='outcome'?'Only a simulated win contributes revenue.':state.chat.at(-1)[1],
      {before,event,after:state.stage,version:state.version});
  }
  log(0,name,request,{channel:'text',account:id});
  send('message',request);
  if(state.stage==='ask')send('message',request);
  if(state.stage==='auth')send('verify');
  if(state.stage==='approve')send(mode==='decline'?'reject':'approve');
  if(state.stage==='check')send(mode==='dispute'?'retry':'fixed');
  if(state.stage==='offer')send(result==='decline'?'reject':'lead');
  if(state.records[0]?.signal && result!=='open')send('outcome',result);
  const item=state.records[0];
  log(8,'Audit the outcome',item?.reason||'Closed without a sales record.',{
    confirmed:!!state.resolved,owner:item?.owner||'None',status:item?.status||'Closed',
    simulatedRevenueINR:item?.value||0,events:state.events});
  return {state,trace};
}
if(typeof module!=='undefined')module.exports={replay,scenarios};
