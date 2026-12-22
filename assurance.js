"use strict";
// Browser-only deterministic walkthrough, not a live provider or Python execution.
function createCase(scenario) {
  return {scenario, state:"reserved", effects:0, attempts:0, consent:false, confirmed:false,
    queue:null, owner:null, qa:false, risk:false,
    events:[["RESERVED","Synthetic approval bound to case and repair action"]]};
}
function allowed(c, action) {
  if (!c) return false;
  switch(action) {
    case "dispatch": return ["reserved","not_applied"].includes(c.state);
    case "reconcile": return ["unknown","inflight"].includes(c.state);
    case "confirm": return c.state==="verified"&&!c.confirmed;
    case "grant": return !c.consent;
    case "revoke": return c.consent;
    case "ack": return c.state==="handoff"&&!c.owner&&c.queue==="specialist";
    case "escalate": return c.state==="handoff"&&!c.owner&&c.queue==="specialist";
    case "fallback-ack": return c.state==="handoff"&&!c.owner&&c.queue==="oncall";
    case "qa": return c.state==="verified"&&c.confirmed&&!c.qa;
    case "risk": return c.state==="verified"&&c.confirmed&&!c.risk;
    default: return false;
  }
}
function act(c, action) {
  if (!allowed(c,action)) throw Error("Action blocked by case policy");
  const log=(event,detail)=>c.events.push([event,detail]);
  if(action==="dispatch"){
    const scenario=c.attempts===0?c.scenario:"normal";
    c.attempts++;log("DISPATCH","Stable operation key reused on retry");
    if(scenario==="no_apply"){c.state="unknown";log("ACK MISSING","Request timed out; do not assume failure");}
    else{
      c.effects=1;log("PROVIDER COMMIT","Independent provider applied the repair exactly once in this scenario");
      if(scenario==="normal"){c.state="verified";log("VERIFIED","Receipt and postcondition agree");}
      else{c.state=scenario==="crash"?"inflight":"unknown";log(scenario==="crash"?"WORKER CRASH":"ACK MISSING","Case completion was not durably confirmed");}
    }
  }else if(action==="reconcile"){
    log("RECONCILE","Query provider by stable operation key");
    if(["unavailable","conflict"].includes(c.scenario)){c.state="handoff";c.queue="specialist";log("HANDOFF QUEUED","No reliable evidence; no retry, no offer; waiting for named owner");}
    else if(c.effects===0){c.state="not_applied";log("ABSENCE VERIFIED","Synthetic provider confirms no commit; same-key retry allowed");}
    else{c.state="verified";log("VERIFIED","Independent receipt matches intended postcondition; no second write");}
  }else if(action==="confirm"){c.confirmed=true;log("CUSTOMER CONFIRMED","Repair verified with confirmation");}
  else if(action==="ack"||action==="fallback-ack"){c.owner=action==="ack"?"specialist-01":"oncall-02";log("HANDOFF ACCEPTED",c.owner+" (synthetic roster)");}
  else if(action==="escalate"){c.queue="oncall";log("SLA ESCALATION","Clock advanced in simulation; fallback queue still needs acknowledgement");}
  else if(action==="grant"||action==="revoke"){c.consent=action==="grant";log("COMMERCIAL CONSENT",c.consent?"Granted for offer evaluation only":"Revoked; offer suppressed");}
  else if(action==="qa"||action==="risk"){c[action]=true;log("GENESIS REVIEW",action==="qa"?"QA · qa-01":"Risk · risk-02");}
  return c;
}
function commercial(c){return c&&c.state==="verified"&&c.confirmed&&c.consent?"eligible for evaluation only":"suppressed";}
function genesis(c){return c&&c.qa&&c.risk?"reviewed candidate · not published":"not released";}
if(typeof module!=="undefined")module.exports={createCase,allowed,act,commercial,genesis};
if(typeof document!=="undefined" && document.getElementById("scenario")){
  let c=null;
  const el=id=>document.getElementById(id);
  const names={reserved:"Reserved",unknown:"Unknown",inflight:"In flight",verified:"Verified",not_applied:"Not applied",handoff:"Handoff"};
  function render(){
    el("state").textContent=c?names[c.state]:"—";el("effects").textContent=c?.effects??0;el("attempts").textContent=c?.attempts??0;
    el("owner").textContent=c?.owner??"—";el("queue").textContent=c?.queue??"—";el("commercial").textContent=commercial(c);el("genesis").textContent=genesis(c);
    el("status").textContent=c?({reserved:"Ready for the approved synthetic repair.",unknown:"Outcome unknown — blind retry is blocked.",inflight:"Worker lost — reconcile durable operation before retry.",verified:"Outcome verified. No duplicate write needed.",not_applied:"Confirmed absent — same-key retry permitted.",handoff:"Automation stopped. "+(c.owner?"Named operator accepted.":"Waiting for operator acknowledgement.")}[c.state]):"";
    document.querySelectorAll("[data-action]").forEach(b=>b.disabled=!allowed(c,b.dataset.action));
    el("history").replaceChildren();
    (c?.events??[]).forEach(([event,detail])=>{const li=document.createElement("li"),b=document.createElement("strong"),s=document.createElement("span");b.textContent=event;s.textContent=detail;li.append(b,s);el("history").append(li);});
  }
  el("start").addEventListener("click",()=>{c=createCase(el("scenario").value);render();});
  document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>{act(c,b.dataset.action);render();}));
  c=createCase(el("scenario").value);render();
}
