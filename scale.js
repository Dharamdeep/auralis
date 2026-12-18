'use strict';
const $=id=>document.getElementById(id), fmt=n=>n.toLocaleString('en-US');
const options=[...$('sizes').children],pool=[];
let size=2000,running=false,peak=1,assigned=0,arrived=0,resolved=0,leads=0,handoffs=0,begin=0,tick=0,idle=0,points=[],timer;
const log=text=>{
  const item=document.createElement('li'),stamp=document.createElement('time');
  stamp.textContent=(begin?(performance.now()-begin)/1000:0).toFixed(1)+'s';
  item.append(stamp,text);$('log').prepend(item);
};
function controls(on){
  $('start').disabled=on;
  options.forEach(b=>b.disabled=on);
  $('start').textContent=on?'Running…':'▶ Run '+fmt(size)+' requests';
}
function render(){
  const done=resolved+handoffs;
  for(const [key,val] of Object.entries({count:pool.length,queued:arrived-assigned,done,leads}))$(key).textContent=fmt(val);
  $('fixed').textContent=fmt(resolved)+' resolved';
  $('human').textContent=fmt(handoffs)+' specialist handoffs';
  $('peak').textContent='Peak '+peak+' of 8';
  $('bar').value=100*done/size;
  $('progress').textContent=Math.floor($('bar').value)+'%';
  $('pool').replaceChildren(...Array.from({length:8},(_,i)=>{
    const slot=document.createElement('span');slot.textContent=i+1;
    slot.className=pool[i]?(pool[i].busy?'busy':'on'):'';
    return slot;
  }));
  $('line').setAttribute('points',points.map((p,i)=>[500*i/Math.max(60,points.length-1),80-p*9].join(',')).join(' '));
}
function failed(){
  clearInterval(timer);running=false;
  pool.splice(0).forEach(w=>w.terminate());
  $('status').textContent='Worker unavailable. Reload to retry.';
  controls(true);$('start').textContent='Run stopped';render();
}
function add(){
  const w=new Worker('automation-worker.js');
  w.onerror=failed;
  w.onmessage=({data})=>{
    w.busy=false;
    resolved+=data.resolved;leads+=data.leads;handoffs+=data.handoffs;
  };
  pool.push(w);
}
function cycle(){
  tick++;
  // Ten 200 ms intervals of rising traffic. No fixed worker-count timeline.
  const fractions=[.005,.015,.04,.08,.16,.30,.50,.70,.90,1];
  arrived=tick>=10?size:10*Math.ceil(size*fractions[tick-1]/10);
  const backlog=arrived-assigned;
  const desired=Math.min(8,Math.max(1,Math.ceil(backlog/110)));
  const old=pool.length;
  if(desired>old){
    for(let i=old;i<Math.min(desired,old+2);i++)add();
    peak=Math.max(peak,pool.length);
    log(fmt(backlog)+' waiting · added '+(pool.length-old)+' → '+pool.length+' workers');
  }
  idle=desired<pool.length?idle+1:0;
  if(idle>=4){
    for(let i=pool.length-1;i>=0&&pool.length>Math.max(desired,old-2);i--){
      if(!pool[i].busy)pool.splice(i,1)[0].terminate();
    }
    if(pool.length<old)log('Demand eased · retired '+(old-pool.length)+' → '+pool.length+' active');
    idle=0;
  }
  for(const w of pool){
    if(!w.busy&&assigned<arrived){
      w.busy=true;
      w.postMessage({start:assigned,end:assigned+10});
      assigned+=10;
    }
  }
  points.push(pool.length);
  const drained=resolved+handoffs===size;
  $('status').textContent=drained?'Queue empty · releasing capacity':tick<10?'Incoming requests':'Processing the queue';
  if(drained&&pool.length===1){
    clearInterval(timer);running=false;controls(false);
    $('status').textContent='Complete · back to baseline';
    log(fmt(size)+' completed · '+fmt(leads)+' opted in');
  }
  render();
}
function reset(){
  tick=idle=assigned=arrived=resolved=leads=handoffs=begin=0;peak=1;points=[1];
  $('log').replaceChildren();$('status').textContent='Ready for traffic';render();
}
options.forEach(b=>b.onclick=()=>{
  if(running)return;
  size=Number(b.textContent.replace(',',''));
  options.forEach(a=>a.setAttribute('aria-pressed',String(a===b)));
  reset();controls(false);log(fmt(size)+' synthetic requests selected');
});
$('start').onclick=()=>{
  if(running)return;
  reset();running=true;controls(true);begin=performance.now();
  log('Burst started · '+fmt(size)+' requests');
  timer=setInterval(cycle,200);
};
add();reset();log('Baseline · one automation worker ready');
if(['localhost','127.0.0.1'].includes(location.hostname)){
  async function metrics(){
    try{
      const r=await fetch('/metrics/automation',{cache:'no-store'});
      if(!r.ok)return;
      const m=await r.json();
      $('local').hidden=false;
      $('local').textContent='Separate local PostgreSQL service · '+m.workers+' automation workers · peak '+m.peak+' · '+m.pending+' pending · '+m.completed+' tasks processed since startup';
      setTimeout(metrics,1000);
    }catch{$('local').hidden=true}
  }
  metrics();
}
