"use strict";
const walkthrough = [
 {label:"01 Resolve",name:"Resolve",title:"Fix the customer's issue",scenario:"normal",tag:"Known issue",description:"A customer cannot synchronize their workspace. An approved automation is already in the repository.",quote:"Customer: “My latest files are not showing up.”",impact:"Faster, verified resolution",benefit:"Reuse an existing capability instead of repeating manual diagnosis and repair."},
 {label:"02 Recover",name:"Recover",title:"The fix worked. The response didn't.",scenario:"lost_ack",tag:"Lost response",description:"The enterprise application applies the fix, but its response never reaches Auralis.",quote:"Enterprise system: “Request timed out.”",impact:"Avoid duplicate changes",benefit:"Check the outcome before retrying so a timeout cannot trigger an unnecessary second action."},
 {label:"03 Escalate",name:"Escalate",title:"When evidence disagrees, stop",scenario:"conflict",tag:"Uncertain outcome",description:"The underlying system gives conflicting information about the result of the repair.",quote:"Enterprise system: “Success reported — verification disagrees.”",impact:"Human ownership, not silent closure",benefit:"Give a specialist the unresolved case and action history; avoid guessing or repeating an uncertain change."},
 {label:"04 Respect consent",name:"Respect consent",title:"Support first. Sales only with consent.",scenario:"normal",tag:"Lead intelligence",description:"A customer mentions more team members need access while reporting a support issue.",quote:"Customer: “I need this fixed — and three colleagues need access too.”",impact:"Customer trust before sales",benefit:"Separate resolution from commercial evaluation; eligibility is reversible and does not mean an actual sale."},
 {label:"05 Learn",name:"Learn · Genesis",title:"Turn proven fixes into a new automation",scenario:null,tag:"Automation Genesis",description:"Two synthetic verified cases suggest a new reusable workflow. It must earn release eligibility before reuse.",quote:"Learning signal: “The same workspace recovery worked in two verified cases.”",impact:"Growing automation coverage",benefit:"Turn recurring successful resolutions into a governed capability candidate, not unchecked AI-generated code."}
];
function genesisDecision(draft, evidenceCount, fixturesPass, reviews){
  const allowed=["retrieve_sync_status","repair_sync","verify_sync_status"];
  if(evidenceCount<2||JSON.stringify(draft)!==JSON.stringify(allowed))return "Blocked: evidence or tool schema";
  if(!fixturesPass)return "Blocked: negative test failed";
  if(reviews!==2)return "Qualified: independent reviews required";
  return "Reviewed candidate — not published";
}

const allowedTools=["retrieve_sync_status","repair_sync","verify_sync_status"];
function createGenesis(){return {tools:[...allowedTools],evidence:2,fixtures:false,reviews:new Set(),events:[["CANDIDATE","Two synthetic verified examples; typed tool composition"]],tested:false,phase:"candidate"};}
function advanceGenesis(g,action){
 if(action==="unsafe"&&g.phase==="candidate"){g.tools=["arbitrary_code"];g.fixtures=false;g.tested=true;g.phase="unsafe";}
 else if(action==="negative"&&g.phase==="unsafe"){g.tools=[...allowedTools];g.fixtures=false;g.tested=true;g.phase="negative";}
 else if(action==="passing"&&g.phase==="negative"){g.tools=[...allowedTools];g.fixtures=true;g.tested=true;g.phase="qualified";}
 else if(action==="engineering"&&g.phase==="qualified"){g.reviews.add("engineering");g.phase="engineering";g.events.push(["REVIEW","engineering · synthetic identity"]);return;}
 else if(action==="risk"&&g.phase==="engineering"){g.reviews.add("risk");g.phase="reviewed";g.events.push(["REVIEW","risk · synthetic identity"]);return;}
 else throw Error("Genesis action out of sequence");
 g.reviews.clear();g.events.push(["QUALIFICATION",genesisDecision(g.tools,g.evidence,g.fixtures,0)]);
}
function genesisView(g){
 const states={
 candidate:["Evidence found — draft must be checked","Two verified examples support a candidate. Test whether it uses only approved tools.","Test unsafe draft","unsafe"],
 unsafe:["Unsafe draft blocked","Arbitrary runtime code is not permitted. Try a structured draft that fails a safety test.","Inject negative-test failure","negative"],
 negative:["Safety test failed — release blocked","Even approved tools must pass negative tests before review.","Run passing fixture set","passing"],
 qualified:["Tests passed — engineering review next","The declared workflow passed the synthetic fixtures. Independent human review is still required.","Engineering approval","engineering"],
 engineering:["Engineering approved — risk review next","Technical review is recorded; a distinct simulated risk reviewer must also approve.","Risk approval","risk"],
 reviewed:["Reviewed candidate — not published","Both synthetic reviews passed. Signed promotion, canary validation and real approval identities remain production gates.",null,null]
 };
 const [status,detail,label,action]=states[g.phase];
 const reviewed=g.phase==="reviewed",testPass=g.fixtures,failed=g.phase==="unsafe"||g.phase==="negative";
 return {status,detail,label,action,done:reviewed,metrics:[["Verified examples",g.evidence],["Review approvals",g.reviews.size+"/2"]],track:[["Verified cases","done"],["Draft & test",testPass?"done":failed?"stop":"active"],["Dual review",reviewed?"done":testPass?"active":"wait"],["Controlled release",reviewed?"stop":"wait"]]};
}
function caseView(c,index){
 let status="Approved automation ready",detail="The case has a reserved, authorized demo workflow. Run it to see the result.",label="Run existing automation",action="dispatch",done=false;
 const state=c.state,confirmed=c.confirmed;
 const commercialState=c.consent?"Eligible": "Suppressed";
 if(state==="unknown"){
  status=index===2?"The evidence is uncertain":"Response lost — no blind retry";
  detail="Check the underlying system independently before taking another action.";label="Check actual outcome";action="reconcile";
 }else if(state==="handoff"){
  if(c.owner){status="Specialist accepted the case";detail="The case remains unresolved. A named synthetic operator owns the next investigation.";label=null;action=null;done=true;}
  else{status="Automation stopped — human help needed";detail=c.queue==="oncall"?"The primary queue missed the simulated SLA. An on-call specialist must acknowledge ownership.":"Evidence is unreliable. Route to a specialist without another write or commercial action.";label=c.queue==="oncall"?"On-call accepts case":"Specialist accepts case";action=c.queue==="oncall"?"fallback-ack":"ack";}
 }else if(state==="verified"&&!confirmed){
  status="Fix verified — confirm with the customer";detail="The simulated provider's evidence matches the expected result. Obtain customer confirmation.";label="Customer confirms resolution";action="confirm";
 }else if(state==="verified"&&confirmed){
  if(index===3){
   const revoked=c.events.some(([e,d])=>e==="COMMERCIAL CONSENT"&&d.startsWith("Revoked"));
   if(c.consent){status="Consent granted — opportunity eligible";detail="Eligible for evaluation only. Revoke consent to demonstrate immediate suppression.";label="Revoke consent";action="revoke";}
   else if(revoked){status="Consent revoked — offer suppressed";detail="Commercial activity is blocked again. No sale or callback is created.";label=null;action=null;done=true;}
   else{status="Resolved — offer still suppressed";detail="Despite successful resolution, commercial activity requires specific permission.";label="Grant consent";action="grant";}
  }else{status="Resolution confirmed";detail=index===1?"Independent evidence confirmed the first action. Only one actual change was made.":"The provider verified the fix and the customer confirmed their issue is resolved.";label=null;action=null;done=true;}
 }
 const track=[
  ["Authorize","done"],
  ["Execute",c.attempts?"done":"active"],
  ["Verify",state==="handoff"?"stop":state==="verified"?"done":state==="unknown"?"active":"wait"],
  [index===2?"Handoff":index===3?"Consent":"Confirm",done?"done":state==="handoff"||state==="verified"?"active":"wait"]
 ];
 const metrics=index===3?[["Customer resolution",confirmed?"Confirmed":"Pending"],["Offer evaluation",commercialState]]:index===2?[["Actual changes",c.effects],["Human ownership",c.owner?"Accepted":c.queue?"Queued":"Not needed yet"]]:[["Actual changes",c.effects],["Execution attempts",c.attempts]];
 return {status,detail,label,action,done,track,metrics};
}

/* One-click illustrative scenarios use the same guarded case transitions as the detailed lab. */
const stories=[
 {name:"Fix an issue",title:"The customer cannot see their latest files",context:"A known workspace-sync issue. A tested automation already exists in the repository.",button:"Show how Auralis fixes it",sequence:["dispatch","confirm"],steps:["Find the existing approved automation and check permission.","Run the fix once and check that the files are syncing again.","Ask the customer to confirm the problem is solved."],outcome:"Problem solved",value:"No engineer has to repeat the same routine fix."},
 {name:"Handle a timeout",title:"The same fix times out",context:"The enterprise system applied the fix, but Auralis never received its response.",button:"Show how Auralis recovers",sequence:["dispatch","reconcile","confirm"],steps:["The fix runs, but its response is lost. Auralis does not retry.","Check the enterprise system directly to see if the fix actually happened.","The fix is verified and the customer confirms. No second change is needed."],outcome:"Recovered without a duplicate fix",value:"Avoid unnecessary or duplicate changes when systems fail."},
 {name:"Get human help",title:"The system says success, but the evidence disagrees",context:"Auralis cannot reliably confirm that the customer's workspace is fixed.",button:"Show how Auralis handles uncertainty",sequence:["dispatch","reconcile","ack"],steps:["Run the approved fix and check the outcome independently.","Stop when the evidence is conflicting. Do not retry or close the ticket.","Send the case and action history to a specialist who accepts ownership."],outcome:"Specialist takes over · issue still open",value:"Never tell a customer their problem is fixed when the evidence is uncertain."},
 {name:"Respect consent",title:"The customer also asks about adding more colleagues",context:"The support issue must be resolved first. Commercial activity needs separate customer permission.",button:"Show when a lead is allowed",sequence:["dispatch","confirm","grant","revoke"],steps:["Fix and verify the problem first. The commercial opportunity is still blocked.","The customer gives permission: the opportunity becomes eligible for evaluation only.","The customer withdraws permission: the opportunity is blocked again."],outcome:"Customer remains in control",value:"Identify opportunities without unsolicited selling. No sale or callback is made."},
 {name:"Learn · Genesis",title:"A new type of issue has no existing automation",context:"A specialist solves a new recovery issue; two simulated, verified examples give Genesis evidence for a reusable workflow.",button:"Show how Genesis learns",sequence:["unsafe","negative","passing","engineering","risk"],steps:["Capture the proven steps from multiple verified cases and draft a reusable workflow.","Reject arbitrary code and any failed safety test. Only a structured workflow passing tests qualifies.","Engineering and risk independently review the candidate. Publication still needs signed release and canary checks."],outcome:"Reviewed automation candidate · not published",value:"A fix can become a reusable automation after it passes the safety and release gates."}
];
function runStory(i){
 const s=stories[i],c=i===4?null:createCaseForStory(walkthrough[i].scenario),g=i===4?createGenesis():null,consentStates=[];
 for(const a of s.sequence){
  if(c){if(!allowedForStory(c,a))throw Error("Blocked demo action: "+a);actForStory(c,a);if(i===3&&["confirm","grant","revoke"].includes(a))consentStates.push(commercialForStory(c));}
  else advanceGenesis(g,a);
 }
 const v=c?caseView(c,i):genesisView(g);
 if(!v.done)throw Error("Demo did not reach expected terminal state");
 return {case:c,genesis:g,view:v,events:c?c.events:g.events,consentStates};
}
// Browser loads assurance.js first; Node tests import the same functions directly.
const assuranceApi=typeof module!=="undefined"?require("./assurance.js"):{createCase,allowed,act,commercial};
const {createCase:createCaseForStory,allowed:allowedForStory,act:actForStory,commercial:commercialForStory}=assuranceApi;
if(typeof module!=="undefined")module.exports={genesisDecision,walkthrough,createGenesis,advanceGenesis,genesisView,caseView,stories,runStory};
if(typeof document!=="undefined"){
 const $=id=>document.getElementById(id);let index=0,run=null;
 function render(){
  const s=stories[index];
  $("step-label").textContent="Scenario "+(index+1)+" of "+stories.length;
  $("step-title").textContent=s.title;
  $("step-explain").textContent=s.context;
  $("steps").replaceChildren();
  stories.forEach((story,i)=>{
   const b=document.createElement("button");b.textContent=story.name;b.className=i===index?"active":"";
   b.setAttribute("aria-pressed",String(i===index));b.onclick=()=>select(i);$("steps").append(b);
  });
  $("run-story").textContent=run?"Replay this example":s.button;
  $("run-story").className=run?"secondary":"primary";
  $("story-result").hidden=!run;
  $("ready-note").hidden=!!run;
  $("story-steps").replaceChildren();$("timeline").replaceChildren();
  $("result").textContent=run?s.outcome:"";
  $("impact-detail").textContent=run?s.value:"";
  $("workshop-link").hidden=index!==4||!run;
  if(run){
   for(const step of s.steps){const li=document.createElement("li");li.textContent=step;$("story-steps").append(li);}
   if(index===1){const li=document.createElement("li");li.textContent="Proof: "+run.case.effects+" actual change · "+run.case.attempts+" execution attempt.";$("story-steps").append(li);}
   for(const [event,detail] of run.events){const li=document.createElement("li"),b=document.createElement("b");b.textContent=event+": ";li.append(b,document.createTextNode(detail));$("timeline").append(li);}
  }
  $("next").hidden=!run;
  $("next").textContent=index===4?"Start again ↻":"Next: "+stories[index+1].name+" →";
  $("evidence-box").hidden=!run;
 }
 function select(i){index=i;run=null;$("evidence-box").open=false;render();}
 $("run-story").onclick=()=>{run=runStory(index);render();};
 $("next").onclick=()=>select((index+1)%stories.length);
 select(0);
}
