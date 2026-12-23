"use strict";
const walkthrough = [
  {label:"01 Resolve",title:"An existing automation resolves the issue",scenario:"normal",description:"Customer cannot synchronize. We authorize the known repair, verify provider evidence and obtain customer confirmation."},
  {label:"02 Recover",title:"The repair succeeded — the response was lost",scenario:"lost_ack",description:"The provider committed one write, but Auralis did not receive the response. Reconcile before any retry."},
  {label:"03 Escalate",title:"The evidence disagrees",scenario:"conflict",description:"A success claim conflicts with the expected provider result. Stop automatic changes and route to a named specialist."},
  {label:"04 Respect consent",title:"Resolution comes before commercial activity",scenario:"normal",description:"An offer remains suppressed until the repair has been independently verified, confirmed and specific consent granted."},
  {label:"05 Learn",title:"A new automation must earn release eligibility",scenario:null,description:"Two verified cases suggest a reusable repair. Reject unsafe tools, run a synthetic fixture gate, then require independent reviews."}
];
function genesisDecision(draft, evidenceCount, fixturesPass, reviews){
  const allowed=["retrieve_sync_status","repair_sync","verify_sync_status"];
  if(evidenceCount<2||JSON.stringify(draft)!==JSON.stringify(allowed))return "Blocked: evidence or tool schema";
  if(!fixturesPass)return "Blocked: negative test failed";
  if(reviews!==2)return "Qualified: independent reviews required";
  return "Reviewed candidate — not published";
}
if(typeof module!=="undefined")module.exports={genesisDecision,walkthrough};
if(typeof document!=="undefined"){
 const $=id=>document.getElementById(id);let index=0,c,gen;
 function button(label,fn,disabled=false){const b=document.createElement("button");b.textContent=label;b.disabled=disabled;b.onclick=()=>{fn();render();};$("actions").append(b);}
 function log(entries){$("timeline").replaceChildren();for(const [e,d] of entries){const li=document.createElement("li");const b=document.createElement("b");b.textContent=e+": ";li.append(b,document.createTextNode(d));$("timeline").append(li);}}
 function metric(label,value){const div=document.createElement("div"),small=document.createElement("small"),strong=document.createElement("strong");small.textContent=label;strong.textContent=value;div.append(small,strong);$("metrics").append(div);}
 function select(i){index=i;c=walkthrough[i].scenario?createCase(walkthrough[i].scenario):null;gen={tools:["retrieve_sync_status","repair_sync","verify_sync_status"],evidence:2,fixtures:false,reviews:new Set(),events:[["CANDIDATE","Two synthetic verified examples; typed tool composition"]],tested:false};render();}
 function render(){
  const item=walkthrough[index];$("step-label").textContent=item.label;$("step-title").textContent=item.title;$("step-explain").textContent=item.description;
  $("actions").replaceChildren();$("metrics").replaceChildren();$("steps").replaceChildren();
  walkthrough.forEach((s,i)=>{const b=document.createElement("button");b.textContent=s.label;b.className=i===index?"active":"";b.setAttribute("aria-pressed",String(i===index));b.onclick=()=>select(i);$("steps").append(b);});
  if(c){
   for(const [label,a] of [["Run existing automation","dispatch"],["Reconcile outcome","reconcile"],["Customer confirms","confirm"],["Specialist accepts","ack"],["Escalate SLA","escalate"],["On-call accepts","fallback-ack"],["Grant consent","grant"],["Revoke consent","revoke"]]){
    if(index===4||((a==="grant"||a==="revoke")&&index!==3)||(["ack","escalate","fallback-ack"].includes(a)&&index!==2))continue;
    if(!allowed(c,a))continue;
    if(index===3&&["grant","revoke"].includes(a)&&!c.confirmed)continue;
    button(label,()=>act(c,a));
   }
   metric("Case state",c.state.replace("_"," "));metric("Provider writes",c.effects);metric("Commercial",commercial(c));log(c.events);
   $("result").textContent=c.state==="unknown"?"No blind retry: independent outcome is still unknown.":c.state==="handoff"?(c.owner?"Specialist accepted the case.":"Waiting for a named specialist."):(c.state==="verified"?"Evidence verified; no duplicate write.":"Awaiting permission to run the existing automation.");
  }else{
   const tools=["retrieve_sync_status","repair_sync","verify_sync_status"];
   function change(draft,pass){gen.tools=draft;gen.fixtures=pass;gen.tested=true;gen.reviews.clear();gen.events.push(["QUALIFICATION",genesisDecision(gen.tools,gen.evidence,gen.fixtures,0)]);}
   button("Test unsafe draft",()=>change(["arbitrary_code"],false));
   button("Inject negative-test failure",()=>change(tools,false));
   button("Run passing fixture set",()=>change(tools,true));
   const qualified=gen.tested&&gen.fixtures&&JSON.stringify(gen.tools)===JSON.stringify(tools);
   for(const role of ["engineering","risk"])button(role+" review",()=>{gen.reviews.add(role);gen.events.push(["REVIEW",role+" · synthetic identity"]);},!qualified||gen.reviews.has(role));
   metric("Evidence cases",gen.evidence);metric("Fixture result",gen.tested?(gen.fixtures?"Passed":"Failed"):"Not tested");metric("Reviews",gen.reviews.size+"/2");
   $("result").textContent=gen.tested?genesisDecision(gen.tools,gen.evidence,gen.fixtures,gen.reviews.size):"Awaiting synthetic qualification";log(gen.events);
  }
  $("next").textContent=index===4?"Restart walkthrough":"Next scenario →";
 }
 $("next").onclick=()=>select((index+1)%walkthrough.length);$("reset").onclick=()=>select(index);select(0);
}

