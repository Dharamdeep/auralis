"use strict";
// Presentation layer only. All case transitions use the existing assurance policy.
(function(){
const core=typeof module!=="undefined"?require("./assurance.js"):{createCase,allowed,act,commercial,genesis};
const order=["lost_ack","no_apply","unavailable","normal","crash","conflict"];
const descriptions={
 lost_ack:"Imagine a payment is deducted, but the app times out. We must not repeat the payment.",
 no_apply:"The request times out before making any change. Auralis must establish that before trying again.",
 unavailable:"The enterprise system applied a change, but cannot provide reliable confirmation. A human must take over.",
 normal:"The enterprise system applies the requested change and provides valid evidence.",
 crash:"The worker stops after the system applies the change, before the worker records completion.",
 conflict:"The provider gives conflicting evidence about whether the requested change succeeded."
};
const nextScenario=scenario=>order[(order.indexOf(scenario)+1)%order.length];
function guide(c){
 const rows=[["✓","Authorization checked","The approved demo automation is reserved for this case."]];
 const g={state:"Ready",status:"Ready to run the automation",explanation:"Run the approved fix and observe what happens.",action:"dispatch",label:"Run automation",takeaway:"Check the result before doing anything twice.",rows};
 if(c.attempts){
  rows.push(["✓","Automation requested",c.attempts===1?"One attempt sent to the simulated enterprise system.":c.attempts+" attempts, using the same operation key."]);
  if(c.scenario!=="normal")rows.push(["!","Unexpected interruption",c.scenario==="crash"?"The worker stopped before recording completion.":"The expected acknowledgement was not received."]);
 }
 if(c.state==="unknown"||c.state==="inflight"){
  Object.assign(g,{state:c.state==="unknown"?"Unknown":"Interrupted",status:"The outcome is uncertain — retry blocked",explanation:"A missing response does not mean the fix failed. Check with the enterprise system first.",action:"reconcile",label:"Check what actually happened",takeaway:"Never blindly retry an uncertain action."});
  rows.push(["→","Verify independently","Ask the provider for evidence using the original operation key."]);
 }
 if(c.state==="not_applied"){
  Object.assign(g,{state:"Not applied",status:"Confirmed: no change was made",explanation:"The simulated provider confirms final absence. A safe retry can now use the original operation key.",action:"dispatch",label:"Retry safely",takeaway:"Retry only after trustworthy evidence that the first action did not happen."});
  rows.push(["✓","Independent check","No change confirmed by the simulated provider."],["→","Safe retry permitted","Reuse the original operation key."]);
 }
 if(c.state==="verified"){
  if(c.scenario==="no_apply")rows.push(["✓","Independent check before retry","The first attempt made no change; the retry used the same key."]);
  rows.push(["✓","Result verified","The provider evidence matches the expected result. Actual changes: "+c.effects+"."]);
  if(!c.confirmed){
   Object.assign(g,{state:"Verified",status:c.attempts>1?"Safe retry succeeded — only one change":"Fix verified — no duplicate change",explanation:"Provider evidence confirms the result. Now obtain customer confirmation before closing the support journey.",action:"confirm",label:"Customer confirms resolution",takeaway:"An execution response alone is not proof of resolution."});
   rows.push(["→","Confirm with customer","Check whether the customer's problem is resolved."]);
  }else{
   Object.assign(g,{state:"Verified",status:"Resolution confirmed",explanation:"The fix was independently verified and the customer confirmed resolution.",action:null,label:"",takeaway:c.attempts>1?"Two attempts, one actual change.":"One actual change. No duplicate execution."});
   rows.push(["✓","Customer confirmed","Resolution has been confirmed. Commercial activity remains consent-gated."]);
  }
 }
 if(c.state==="handoff"){
  rows.push(["!","Independent check inconclusive","Reliable or consistent evidence could not be obtained."],["✓","Automation stopped","No retry or customer closure; commercial activity remains suppressed."]);
  if(c.owner){
   Object.assign(g,{state:"Handoff accepted",status:"A specialist has accepted the case",explanation:"The case is still unresolved. The synthetic specialist owns the next investigation.",action:null,label:"",takeaway:"When evidence is uncertain, stop and involve a human."});
   rows.push(["✓","Human ownership confirmed",c.owner+" accepted the simulated handoff."]);
  }else{
   const fallback=c.queue==="oncall";
   Object.assign(g,{state:"Handoff",status:"Human help required — automation stopped",explanation:fallback?"The specialist missed the simulated SLA. An on-call operator must accept the case.":"Auralis has queued the unresolved case. A named specialist must acknowledge it.",action:fallback?"fallback-ack":"ack",label:fallback?"On-call accepts case":"Specialist accepts case",takeaway:"No reliable evidence means no automatic retry or closure."});
   rows.push(["→","Await human acknowledgement",fallback?"Fallback on-call queue.":"Specialist queue."]);
  }
 }
 return g;
}
if(typeof module!=="undefined"){module.exports={guide,nextScenario};return;}
const el=id=>document.getElementById(id);
if(!el("lab-scenario"))return;
let c;
const extras=[["Grant offer consent","grant"],["Revoke consent","revoke"],["QA review","qa"],["Risk review","risk"],["Simulate missed SLA","escalate"]];
function row(title,detail,symbol){
 const li=document.createElement("li"),mark=document.createElement("span"),box=document.createElement("div"),b=document.createElement("strong"),s=document.createElement("span");
 mark.className="symbol";mark.textContent=symbol;mark.setAttribute("aria-hidden","true");b.textContent=title;s.textContent=detail;box.append(b,s);li.append(mark,box);return li;
}
function render(){
 const g=guide(c);
 for(const [key,val] of Object.entries({state:g.state,effects:c.effects,attempts:c.attempts,status:g.status,explanation:g.explanation,takeaway:g.takeaway,queue:c.queue??"—",owner:c.owner??"—",commercial:core.commercial(c),genesis:core.genesis(c),"scenario-note":descriptions[c.scenario]}))el("lab-"+key).textContent=val;
 el("lab-steps").replaceChildren(...g.rows.map(([symbol,title,detail])=>row(title,detail,symbol)));
 const primary=el("lab-action");primary.textContent=g.label;primary.hidden=!g.action;primary.disabled=!g.action||!core.allowed(c,g.action);
 primary.onclick=()=>{if(g.action&&core.allowed(c,g.action)){core.act(c,g.action);render();}};
 const next=el("lab-next");next.hidden=!!g.action;next.classList.toggle("primary",!g.action);
 el("lab-extra-actions").replaceChildren();
 for(const [label,a] of extras){
  const b=document.createElement("button");b.textContent=label;b.disabled=!core.allowed(c,a);b.onclick=()=>{core.act(c,a);render();};el("lab-extra-actions").append(b);
 }
 el("lab-history").replaceChildren(...c.events.map(([event,detail])=>{const li=document.createElement("li"),b=document.createElement("strong"),s=document.createElement("span");b.textContent=event;s.textContent=detail;li.append(b,s);return li;}));
}
function start(){c=core.createCase(el("lab-scenario").value);el("lab-technical").open=false;render();}
el("lab-scenario").onchange=start;
el("lab-reset").onclick=start;
el("lab-next").onclick=()=>{el("lab-scenario").value=nextScenario(c.scenario);start();};
start();
})();
