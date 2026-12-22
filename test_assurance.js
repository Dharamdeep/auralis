const assert=require("node:assert/strict");
const {createCase,allowed,act,commercial,genesis}=require("./assurance.js");
for(const scenario of ["lost_ack","crash"]){
  const c=createCase(scenario);act(c,"dispatch");assert.equal(c.effects,1);
  assert.equal(allowed(c,"dispatch"),false);act(c,"reconcile");
  assert.equal(c.state,"verified");assert.equal(c.effects,1);
}
let c=createCase("no_apply");act(c,"dispatch");act(c,"reconcile");assert.equal(c.state,"not_applied");act(c,"dispatch");assert.equal(c.effects,1);assert.equal(c.attempts,2);
for(const scenario of ["unavailable","conflict"]){
  c=createCase(scenario);act(c,"dispatch");act(c,"reconcile");assert.equal(c.state,"handoff");
  act(c,"grant");assert.equal(commercial(c),"suppressed");act(c,"escalate");assert.equal(allowed(c,"ack"),false);act(c,"fallback-ack");assert.equal(c.owner,"oncall-02");
}
c=createCase("normal");act(c,"dispatch");act(c,"grant");assert.equal(commercial(c),"suppressed");act(c,"confirm");
assert.equal(commercial(c),"eligible for evaluation only");act(c,"revoke");assert.equal(commercial(c),"suppressed");
act(c,"qa");assert.equal(genesis(c),"not released");act(c,"risk");assert.equal(genesis(c),"reviewed candidate · not published");
console.log("Assurance browser scenarios passed");
