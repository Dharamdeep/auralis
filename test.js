const {start,turn,adapters}=require('./engine');
const assert=require('node:assert/strict');
const run=(id,t,...events)=>events.reduce((s,e)=>turn(s,e),turn(start(id),'message',t));
const approve=['verify','approve'],done=[...approve,'fixed'];
const q='My team and I can’t activate my laptop';
assert.equal(run('maya',q,...done,'lead').records[0].reason,'Studio Teams');
assert.equal(run('maya',q+' no offers',...done).stage,'closed');
assert.equal(run('dev','charged twice for my team',...done).profile.charges,1);
assert.equal(run('dev','charged twice for my team',...done).stage,'closed');
assert.equal(run('ira','cloud storage full',...done).offer,'200 GB storage');
assert.equal(run('sam','invoice','verify').verified,false);
assert.equal(run('maya',q,'verify','reject').profile.slots,2);
assert.equal(run('maya',q,...approve,'retry').records.length,1);
assert.throws(()=>run('maya',q,'approve'));
assert.throws(()=>run('maya',q,...approve,'approve'));
assert.equal(run('maya','invoice','verify').receipt.includes('paid'),true);
assert.equal(run('maya','hello','human').stage,'closed');
assert.equal(turn(run('maya',q,'verify'),'approve','',{...adapters,apply:()=>true}).records[0].reason,'Read-back failed');
assert.equal(turn(run('maya',q,...done),'lead','',{...adapters,profile:()=>({consent:false})}).records.length,0);
console.log('Engine checks passed');
const lead=run('maya',q,...done,'lead');
assert.equal(lead.records[0].value,0);
const sale=turn(lead,'outcome','won');
assert.equal(sale.records[0].value,12000);
assert.throws(()=>turn(sale,'outcome','won'));
assert.throws(()=>turn(run('sam','invoice','verify'),'outcome','won'));
const {replay}=require('./replay.js');
assert.equal(replay(0).state.records[0].value,12000);
assert.equal(replay(1).state.records.length,0);
assert.equal(replay(2,'normal','lost').state.records[0].value,0);
assert.equal(replay(2,'normal','decline').state.records.length,0);
assert.equal(replay(3).trace.some(e=>e.layer===3),false);
for(const i of [0,1,2]){
 const bad=replay(i,'stale').state;
 assert.equal(bad.records[0].reason,'Read-back failed');
 assert.equal(replay(i,'decline').state.executed,undefined);
 assert.equal(replay(i,'dispute').state.resolved,undefined);
 assert.equal(replay(i,'withdraw').state.records.length,0);
}
for(const i of [3,4,5])assert.equal(replay(i).state.records[0].status,'Open');
console.log('Replay checks passed');

{
  const {createLab,sandbox}=require('./genesis');
  assert(!sandbox(['release','refresh']));
  const lab=createLab();
  lab.open('sync');
  lab.send('verify');
  assert.equal(lab.view.ticket.stage,'check');
  assert.equal(lab.view.phase,0);
  lab.send('fixed');
  lab.send('reject');
  assert.equal(lab.view.phase,1);
  assert.throws(()=>lab.review('publish'));
  for(const a of ['capture','test','engineering','reject'])lab.review(a);
  assert(!lab.view.registry.sync);
  for(const a of ['capture','test','engineering','security','publish'])lab.review(a);
  assert.equal(lab.view.ticket.profile.sync,'stale');
  lab.open('sync');
  lab.send('fail');
  assert.equal(lab.view.ticket.profile.sync,'stale');
  lab.open('sync');
  for(const a of ['verify','approve','fixed','lead'])lab.send(a);
  assert.equal(lab.view.ticket.profile.sync,'ready');
  assert(lab.view.ticket.records[0].signal);
  lab.open('move');
  lab.send('verify');
  lab.send('approve');
  assert.equal(lab.view.ticket.profile.slots,1);
  assert.equal(lab.view.ticket.profile.used,68);
  assert.equal(lab.view.ticket.stage,'check');
  assert(!createLab().view.registry.sync);
  console.log('Genesis checks passed');
}

{
 const {createLab}=require('./genesis');
 const l=createLab();
 l.open('release','I cannot activate Studio on my laptop.');
 l.send('verify');
 assert(!l.view.ticket.team);
 l.send('message','Three colleagues need access too.');
 assert(l.view.ticket.team);
 assert(!l.view.history[0].lead);
 for(const a of ['approve','fixed','lead'])l.send(a);
 assert.equal(l.view.history[0].lead.owner,'Team sales');
 l.open('sync');
 l.send('verify');
 l.send('retry');
 assert.equal(l.view.phase,0);
 assert.equal(l.view.history[1].result,'Specialist');
}

{
 const {createLab}=require('./genesis');
 for(const channel of ['Voice','Chat','Web','Email']){
   const desk=createLab();
   desk.open('cleanup','I cannot activate Studio on my laptop. Three more employees need access.',channel);
   assert.equal(desk.view.ticket.intent,'activation');
   assert.equal(desk.view.history[0].channel,channel);
   assert(desk.view.ticket.team);
   for(const action of ['verify','approve','fixed','reject'])desk.send(action);
   assert(!desk.view.history[0].lead);
   desk.open('block');
   assert.equal(desk.view.ticket.stage,'closed');
   assert(!desk.view.ticket.verified);
   desk.open('move');
   desk.send('verify');
   desk.send('reject');
   assert.equal(desk.view.ticket.profile.slots,2);
 }
 console.log('Channel and permission checks passed');
}
