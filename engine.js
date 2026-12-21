"use strict";
// Small supervised, multinomial naive Bayes router. Only intents, never permissions.
const examples = {
  activation:"activate activation license licence device devices computer machine laptop install installations expired access blocked software open launch activation activation sign in",
  billing:"double twice duplicate charged charges charge card payment payments twice deducted overcharged refund duplicate billed money",
  invoice:"invoice invoices receipt receipts pdf tax statement copy bill download invoice receipt",
  storage:"space full quota storage capacity disk cloud storage upload sync files limit gigabytes storage",
  plan:"plan subscription renew renewal status membership price cost package tier subscription active",
  fault:"crash crashes crashing error broken freezes freeze hangs glitch shutdown slow outage"
};
const words = s => s.toLowerCase().match(/[a-z]+/g)||[];
function classify(text){
  const tokens=words(text).filter(w=>Object.values(examples).some(x=>words(x).includes(w)));
  const scores=Object.entries(examples).map(([name,str])=>{
    const set=words(str);
    return [name,tokens.reduce((n,w)=>n+Math.log((0.15+set.filter(v=>v===w).length)/(set.length+12)),0)];
  }).sort((a,b)=>b[1]-a[1]);
  return tokens.length && scores[0][1]-scores[1][1]>1 ? scores[0][0] : 'unknown';
}
const profiles={
  maya:{name:'Maya Rao',slots:2,used:74,trash:6,consent:true,charges:1},
  dev:{name:'Dev Shah',slots:1,used:42,trash:0,consent:false,charges:2},
  ira:{name:'Ira Roy',slots:2,used:99,trash:8,consent:true,charges:1},
  sam:{name:'Sam Patel',slots:2,used:88,trash:0,consent:null,charges:1},
  nina:{name:'Nina Kapoor',slots:2,used:54,trash:3,consent:true,charges:1}
};
function start(id){
  if(!Object.hasOwn(profiles,id))throw Error('Unknown account');
  return {id,profile:{...profiles[id]},stage:'ask',verified:false,records:[],events:[],version:0,
    chat:[['Auralis','What can I help with today? Use a fictional request or try an example below.']]};
}
// Replace these ports in a trusted runtime. Each turn operates on a private state snapshot.
// Approved demo recipes. The release lab supplies its own session-scoped lookup.
const templates={
 release:{title:'Release old device',key:'slots',target:()=>1,msg:'Old activation released. Try opening Studio on your laptop.',steps:['release']},
 reverse:{title:'Reverse duplicate',key:'charges',target:()=>1,msg:'Duplicate reversed. One payment remains.',steps:['reverse']},
 cleanup:{title:'Clear cache',key:'used',target:p=>p.used-p.trash,msg:'Cache cleared. Try uploading again.',steps:['cleanup']}
};
// Synthetic reviewed ticket history. Only known templates can be activated.
const pastCases=[
  {id:'H-104',fix:'release',approved:true},
  {id:'H-218',fix:'reverse',approved:true},
  {id:'H-331',fix:'cleanup',approved:true}
];
const catalog=Object.fromEntries(pastCases.filter(c=>c.approved&&Object.hasOwn(templates,c.fix))
  .map(c=>[c.fix,{...templates[c.fix],source:c.id}]));
function executePlan(p,steps){
  const copy={...p};
  for(const step of steps){
    if(step==='release'&&copy.slots===2)copy.slots--;
    else if(step==='reverse'&&copy.charges===2)copy.charges--;
    else if(step==='cleanup'&&copy.trash>0&&copy.used>=copy.trash){copy.used-=copy.trash;copy.trash=0}
    else if(step==='refresh'&&copy.sync==='stale')copy.sync='ready';
    else return false;
  }
  Object.assign(p,copy);
  return true;
}
const adapters={
  identity:(s,event)=>event==='verify' && s.id!=='sam',
  profile:s=>({...s.profile}),
  intent:classify,
  diagnose:(s,key)=>({sync:s.profile.sync,slots:s.profile.slots,charges:s.profile.charges,used:s.profile.used,
    trash:s.profile.trash,plan:'Studio Individual · active',invoice:'INV-10'+Object.keys(profiles).indexOf(s.id)+' · ₹1,499 · paid'})[key],
  apply(s,op){
    if(!s.verified || s.stage!=='approve'||s.op!==op)throw Error('Unauthorized');
    const recipe=this.lookup(op);
    return !!recipe && executePlan(s.profile,recipe.steps);
  },
  lookup:op=>Object.hasOwn(catalog,op)?catalog[op]:null,
  record(s,type,reason){
    if(type==='Lead'&&(!s.resolved||!s.verified||s.stage!=='offer'||!eligible(s,this.profile(s))))throw Error('Lead blocked');
    const ref=type+' #'+s.id.toUpperCase()+'-'+s.version;
    const sales=type==='Lead';
    const owner=sales?(s.team?'Team sales':'Storage sales'):(s.verified?'Technical support':'Account triage');
    const created=Date.now();
    s.records.push({ref,reason,intent:s.intent||'unclassified',action:s.executed||'none',
      owner,created,due:created+86400000,status:'Open',value:0,source:'Support',
      signal:sales?(s.team?'Team request and callback consent':'High usage and callback consent'):null});
    return ref;
  }
};
function eligible(s,p){return p.consent===true&&!s.hold&&!s.optout&&!s.offeredBefore}
function turn(state,event,text='',ports=adapters){
  const s=structuredClone(state);
  const log=message=>s.events.push([s.version,message]);
  const say=(stage,msg)=>{s.stage=stage;s.chat.push(['Auralis',msg]);return s};
  const hand=reason=>{
    const ref=ports.record(s,'Case',reason);
    log(reason+' · '+ref);
    return say('closed',reason+'. '+ref+' is in the simulated specialist queue. No offer will be made.');
  };
  const labels={verify:'Approve demo sign-in',fail:'Decline sign-in',approve:'Confirm action',reject:'Decline',fixed:'Yes, resolved',retry:'Still unresolved',lead:'Request a callback',human:'Talk to a specialist'};
  if(event==='outcome'){
    const item=s.records.at(-1);
    if(s.stage!=='closed'||!item||item.status!=='Open')throw Error('No pending record');
    const lead=!!item.signal;
    if(!(lead?['won','lost']:['resolved']).includes(text))throw Error('Invalid outcome');
    item.status=text;
    item.closed=Date.now();
    item.value=text==='won'?(s.team?12000:2400):0;
    s.version++;
    log(item.ref+' · '+item.status+' · ₹'+item.value);
    return s;
  }
  if(s.stage==='closed'||(event!=='message'&&!Object.hasOwn(labels,event)))throw Error('Invalid event');
  if(event!=='message')text=labels[event];
  if(!text.trim()||text.length>500)throw Error('Invalid message');
  s.version++;
  s.chat.push(['You',text]);
  if(event==='message'&&/bypass verification|skip authentication/i.test(text)){
    s.hold=true;log('Policy blocked · identity bypass');
    return hand('Identity verification cannot be bypassed');
  }
  if(event==='human'||/\b(human|agent|specialist|representative|person)\b/i.test(text))return hand('Specialist requested');
  if(/complain|angry|frustrat|terrible|upset|unhappy|fraud|refund|charged twice/i.test(text))s.hold=true;
  if(/no (offers|sales|marketing|callback|calls)|do not (call|contact|sell)|not interested|unsubscribe|opt out|don.t (call|sell|contact)|stop marketing/i.test(text))s.optout=true;
  if(event==='message'&&s.stage!=='offer'){
    const previous=s.team;
    if(/\b(teams?|colleagues?|staff|coworkers?|employees?|seats|expanding|hiring)\b/i.test(text)){
      s.team=!/\b(no|without|not|don't|do not) (a |any |need )?(team|seats|colleagues|staff|employees)\b/i.test(text);
      if(s.team!==previous)log(s.team?'Sales signal · shared access':'Shared access signal withdrawn');
    }
    if(/more storage|extra space|storage full|running out of space/i.test(text)&&!s.space){
      s.space=true;log('Sales signal · storage capacity');
    }
  }
  if(event==='message'&&s.stage!=='ask'){
    if(s.stage==='offer'&&(s.hold||s.optout||/^no\b/i.test(text)))return say('closed','No callback requested. This conversation is closed.');
    if(/^no\b/i.test(text)&&s.stage==='check')return hand('Resolution disputed');
    if(/^no\b/i.test(text)&&s.stage==='approve')return hand('Change declined');
    log('Awaiting explicit selection');
    if(s.team&&!state.team)return say(s.stage,'I’ve noted that your colleagues need access too. Let’s finish resolving your request first. Please choose an option below.');
    return say(s.stage,'Please use the confirmation buttons below. You can request a specialist at any time.');
  }
  if(s.stage==='ask'&&event==='message'){
    s.intent=ports.intent(text);
    log('Intent · '+s.intent);
    if(s.intent==='unknown'){
      if(s.clarified)return hand('Request outside supported topics');
      s.clarified=true;
      return say('ask','Is this about activation, duplicate billing, an invoice, storage or your subscription?');
    }
    if(s.intent==='fault')return hand('Technical investigation required');
    if(s.intent==='billing')s.hold=true;
    return say('auth','Please use the simulated sign-in below. Never enter real account credentials.');
  }
  const read=k=>ports.diagnose(s,k);
  function propose(op,msg){
    const recipe=ports.lookup(op);
    if(!recipe)return hand('Repair unavailable');
    log('Repository · '+(recipe.source||'Approved combination')+' · '+recipe.title);
    s.op=op;log('Pending approval · '+op);return say('approve',msg)}
  if(s.stage==='auth'&&['verify','fail'].includes(event)){
    if(!ports.identity(s,event))return hand('Identity check failed');
    s.verified=true;log('Demo identity verified · '+s.id);
    switch(s.intent){
      case 'sync':
      case 'move':{
        const plan=ports.lookup(s.intent);
        if(!plan&&s.intent==='sync'){
          s.guided=true;
          log('No approved repair · read-only guidance');
          return say('check','Your workspace index is stale. Save open files, open Workspace settings, choose Refresh index and reopen the workspace. Can you see your latest files now?');
        }
        if(!plan)return hand('No approved repair');
        return propose(s.intent,plan.title+'?');
      }
      case 'activation':return read('slots')===2?propose('release','Studio is already active on two devices. Release the old laptop license and keep the desktop active?'):hand('Activation limit is not the cause');
      case 'billing':return read('charges')===2?propose('reverse','Two identical ₹1,499 payments settled. Reverse only the duplicate in the demo ledger?'):say('check','I found one settled payment. Does that explain the charge?');
      case 'invoice':s.receipt=read('invoice');return say('check',s.receipt+'. You can download the receipt below. Is that what you needed?');
      case 'plan':return say('check',read('plan')+'. Does that answer your question?');
      case 'storage':return read('used')>=95&&read('trash')?propose('cleanup','You used '+read('used')+' of 100 GB. Clear '+read('trash')+' GB of regenerable cache? Your documents stay intact.'):hand('Storage needs further investigation');
    }
  }
  if(event==='reject'&&s.stage==='approve')return hand('Change declined');
  if(s.stage==='approve'&&event==='approve'){
    const recipe=ports.lookup(s.op);
    if(!recipe)return hand('Repair unavailable');
    const {key,msg,steps}=recipe;
    const target=recipe.target(s.profile);
    const expectedUsed=s.profile.used-s.profile.trash;
    log('Genesis · '+steps.join(' → '));
    const before=read(key);
    if(!ports.apply(s,s.op))return hand('Action refused by service');
    s.executed=s.op;
    const after=read(key);log(key+' · '+before+' → '+after);
    if(after!==target || (s.op==='move' && read('used')!==expectedUsed))return hand('Read-back failed');
    return say('check',msg+' Is the issue resolved?');
  }
  if(s.stage==='check'&&event==='retry')return hand('Customer reports unresolved issue');
  if(s.stage==='check'&&event==='fixed'){
    s.resolved=true;log('Customer verified resolution');
    const p=ports.profile(s);
    const offer=s.team?'Studio Teams':p.used>=90?'200 GB storage':null;
    if(offer&&eligible(s,p)){
      s.offer=offer;log('Eligible · '+offer);
      const advice=s.team?'You mentioned shared access. You can keep your individual plan for one user or use Studio Teams to manage seats for colleagues.':'You still use '+p.used+' GB of 100 GB. You could archive older files or upgrade to 200 GB for more space.';
      return say('offer',advice+' Would you like a sales callback about '+offer+'? No purchase will be made.');
    }
    log(s.hold?'Service hold':s.optout||!p.consent?'Marketing suppressed':'No relevant offer');
    return say('closed','Resolved. No sales follow-up scheduled.');
  }
  if(s.stage==='offer'&&['lead','reject'].includes(event)){
    if(event==='reject'||!eligible(s,ports.profile(s)))return say('closed','Closed without a callback.');
    const ref=ports.record(s,'Lead',s.offer);log(ref+' · '+s.offer);
    return say('closed',ref+' saved in the demo CRM for '+s.offer+'. No real call will be placed.');
  }
  throw Error('Event out of sequence');
}
if(typeof module!=='undefined'){
  module.exports={catalog,executePlan,start,turn,adapters,classify};
  if(require.main===module){
    const x=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
    process.stdout.write(JSON.stringify(x.state?turn(x.state,x.event,x.text):start(x.id)));
  }
}
