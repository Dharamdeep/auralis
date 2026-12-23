const assert=require("node:assert/strict");
const core=require("./assurance.js");
const {guide,nextScenario}=require("./assurance-guide.js");
const flows={lost_ack:["dispatch","reconcile","confirm"],no_apply:["dispatch","reconcile","dispatch","confirm"],unavailable:["dispatch","reconcile","ack"],normal:["dispatch","confirm"],crash:["dispatch","reconcile","confirm"],conflict:["dispatch","reconcile","ack"]};
for(const [scenario,actions] of Object.entries(flows)){
 const c=core.createCase(scenario);
 for(const expected of actions){const g=guide(c);assert.equal(g.action,expected);assert(core.allowed(c,g.action));core.act(c,g.action);}
 assert.equal(guide(c).action,null);assert.equal(c.effects,1);
 assert.equal(c.attempts,scenario==="no_apply"?2:1);
 if(["conflict","unavailable"].includes(scenario)){assert.equal(c.state,"handoff");assert.equal(c.owner,"specialist-01");assert.equal(core.commercial(c),"suppressed");}else assert(c.confirmed);
}
const c=core.createCase("unavailable");core.act(c,"dispatch");core.act(c,"reconcile");core.act(c,"escalate");assert.equal(guide(c).action,"fallback-ack");core.act(c,"fallback-ack");assert.equal(guide(c).action,null);
assert.equal(nextScenario("lost_ack"),"no_apply");assert.equal(nextScenario("no_apply"),"unavailable");
console.log("All six guided flows, safe retry, handoff and next scenario passed");
