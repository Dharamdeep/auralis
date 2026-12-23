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
if(typeof module!=="undefined")module.exports={genesisDecision,walkthrough,createGenesis,advanceGenesis,genesisView,caseView};
if(typeof document!=="undefined"){
 const $=id=>document.getElementById(id);let index=0,c,gen;const completed=new Set();
 function button(target,label,fn,className=""){const b=document.createElement("button");b.textContent=label;b.className=className;b.onclick=()=>{fn();render();};$(target).append(b);}
 function log(entries){$("timeline").replaceChildren();for(const [e,d] of entries){const li=document.createElement("li"),b=document.createElement("b");b.textContent=e+": ";li.append(b,document.createTextNode(d));$("timeline").append(li);}}
 function metric(label,value){const div=document.createElement("div"),small=document.createElement("small"),strong=document.createElement("strong");small.textContent=label;strong.textContent=value;div.append(small,strong);$("metrics").append(div);}
 function select(i,reset=false){index=i;if(reset)completed.delete(i);c=walkthrough[i].scenario?createCase(walkthrough[i].scenario):null;gen=createGenesis();document.querySelector(".evidence").open=false;render();}
 function render(){
  const item=walkthrough[index],v=c?caseView(c,index):genesisView(gen);
  if(v.done)completed.add(index);
  for(const [id,value] of Object.entries({"step-label":"Decision "+(index+1)+" of 5","step-title":item.title,"step-explain":item.description,"case-tag":item.tag,"customer-quote":item.quote,"result":v.status,"decision-detail":v.detail,"impact-title":item.impact,"impact-detail":item.benefit}))$(id).textContent=value;
  for(const id of ["actions","extra-actions","metrics","steps","journey-track"])$(id).replaceChildren();
  walkthrough.forEach((s,i)=>{const b=document.createElement("button"),num=document.createElement("span"),name=document.createElement("span");num.className="step-num";num.textContent="0"+(i+1);name.className="step-name";name.textContent=s.name;b.append(num,name);b.className=i===index?"active":"";b.setAttribute("aria-pressed",String(i===index));if(completed.has(i)){const mark=document.createElement("span");mark.className="complete";mark.textContent="✓";mark.setAttribute("aria-label","Completed");b.append(mark);}b.onclick=()=>{if(i!==index)select(i);};$("steps").append(b);});
  for(const [i,[title,state]] of v.track.entries()){const n=document.createElement("div"),mark=document.createElement("span"),name=document.createElement("span");n.className="track-node";n.dataset.state=state;mark.className="mark";mark.textContent=state==="done"?"✓":state==="stop"?"!":String(i+1);mark.setAttribute("aria-label",state);name.className="node-title";name.textContent=title;n.append(mark,name);$("journey-track").append(n);}
  v.metrics.forEach(m=>metric(...m));
  if(v.action)button("actions",v.label,()=>{if(c){if(!allowed(c,v.action))return;act(c,v.action);}else advanceGenesis(gen,v.action);},"primary");
  if(c&&index===2&&allowed(c,"escalate"))button("extra-actions","Simulate missed specialist SLA",()=>act(c,"escalate"));
  if(!c&&v.done){const a=document.createElement("a");a.href="genesis.html#demo";a.className="link primary";a.textContent="Open Automation Genesis workshop →";$("actions").append(a);}
  log(c?c.events:gen.events);
  $("next").textContent=index===4?"Restart walkthrough":"Next scenario →";
 }
 $("next").onclick=()=>{if(index===4){completed.clear();select(0);}else select(index+1);};
 $("reset").onclick=()=>select(index,true);select(0);
}
