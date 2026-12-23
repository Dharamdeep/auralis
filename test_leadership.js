const assert=require("node:assert/strict");
const {genesisDecision,walkthrough}=require("./leadership.js");
const safe=["retrieve_sync_status","repair_sync","verify_sync_status"];
assert.equal(walkthrough.length,5);
assert.match(genesisDecision(["raw_code"],2,true,2),/^Blocked/);
assert.match(genesisDecision(safe,1,true,2),/^Blocked/);
assert.match(genesisDecision(safe,2,false,2),/^Blocked/);
assert.match(genesisDecision(safe,2,true,1),/^Qualified/);
assert.match(genesisDecision(safe,2,true,2),/not published/);
console.log("Leadership gate tests passed");

const {createGenesis,advanceGenesis,genesisView,caseView}=require("./leadership.js");
const {createCase,allowed,act,commercial}=require("./assurance.js");
for(const [index,scenario,sequence] of [[0,"normal",["dispatch","confirm"]],[1,"lost_ack",["dispatch","reconcile","confirm"]],[2,"conflict",["dispatch","reconcile","ack"]],[3,"normal",["dispatch","confirm","grant","revoke"]]]){
 const c=createCase(scenario);
 for(const expected of sequence){const v=caseView(c,index);assert.equal(v.action,expected);assert(allowed(c,expected));act(c,expected);}
 assert.equal(caseView(c,index).done,true);assert.equal(c.effects,1);assert.equal(commercial(c),"suppressed");
}
const g=createGenesis();
assert.throws(()=>advanceGenesis(g,"risk"));
for(const expected of ["unsafe","negative","passing","engineering","risk"]){assert.equal(genesisView(g).action,expected);advanceGenesis(g,expected);}
assert(genesisView(g).done);assert.match(genesisView(g).status,/not published/);
assert.equal(g.reviews.size,2);
console.log("Guided decision journey tests passed");

const {stories,runStory}=require("./leadership.js");
assert.equal(stories.length,5);
for(let i=0;i<5;i++){const r=runStory(i);assert(r.view.done);if(i<4){assert.equal(r.case.effects,1);assert.equal(r.case.attempts,1);}}
assert.deepEqual(runStory(3).consentStates,["suppressed","eligible for evaluation only","suppressed"]);
assert.equal(runStory(2).case.state,"handoff");assert(runStory(2).case.owner);assert(!runStory(2).case.confirmed);
assert.equal(runStory(4).genesis.reviews.size,2);assert.match(runStory(4).view.status,/not published/);
console.log("One-click story tests passed");
