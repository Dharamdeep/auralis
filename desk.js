'use strict';
(()=>{
  let lab=createLab(),channel='Voice',busy=false,local=false,stopCapture,mode='Typed';
  const $=id=>document.getElementById(id);
  const note=text=>$('notice').textContent=text;
  const storageKey='auralis.sales.v1';
  let leads=[];
  try{leads=JSON.parse(localStorage.getItem(storageKey)||'[]');if(!Array.isArray(leads))leads=[]}catch{}
  const save=()=>{
    try{localStorage.setItem(storageKey,JSON.stringify(leads))}
    catch{note('Storage unavailable. Export the register before leaving.')}
  };
  // Fold legacy repeated open callbacks without losing their original case evidence.
  const match=(a,b)=>a.status==='Open'&&b.status==='Open'&&a.customer===b.customer&&a.reason===b.reason;
  const unique=[];
  for(const lead of leads){
    const existing=unique.find(item=>match(item,lead));
    if(existing)(existing.previousRequests??=[]).push(lead);
    else unique.push(lead);
  }
  leads=unique;
  function download(name,value){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
    link.download=name+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
  }
  function register(){
    $('leads').replaceChildren();
    if(!leads.length)$('leads').textContent='No callbacks requested.';
    for(const lead of leads){
      const row=document.createElement('article');
      row.textContent=[lead.id+' · '+lead.channel+' · '+lead.customer,lead.reason+' · '+lead.signal,
        lead.owner+' · '+lead.status+' · due '+new Date(lead.due).toLocaleString()].join('\n');
      if(lead.status==='Open')for(const outcome of ['Won','Lost']){
        const b=document.createElement('button');b.textContent='Mark '+outcome.toLowerCase();
        b.onclick=()=>{lead.status=outcome;lead.closed=Date.now();save();register()};
        row.append(b);
      }
      $('leads').append(row);
    }
    $('exportLeads').disabled=$('clearLeads').disabled=!leads.length;
  }
  $('exportLeads').onclick=()=>download('auralis-leads',leads);
  $('clearLeads').onclick=()=>{if(confirm('Remove all demo leads saved in this browser?')){leads=[];save();register()}};
  $('exportCase').onclick=()=>{
    const {ticket,history,phase}=lab.view;
    const row=history.at(-1);
    download('case-'+row.id,{...row,lead:leads.find(l=>l.id===row.lead?.id),intent:ticket.intent,
      events:ticket.events,records:ticket.records,workshopPhase:phase,reviewEvents:lab.view.reviews,prevention:$('prevent').textContent});
  };
  const button=(event,label)=>'<button data-event="'+event+'">'+label+'</button>';
  const controls={ask:[],auth:[['verify','Verify demo identity'],['fail','Fail verification']],approve:[['approve','Approve repair'],['reject','Decline']],check:[['fixed','Yes, resolved'],['retry','Still broken']],offer:[['lead','Request callback'],['reject','No thanks']],closed:[]};
  // The assistant only renders text. It cannot send workflow events.
  const localAI=['localhost','127.0.0.1'].includes(location.hostname);
  const examples=[[{"message": "I cannot activate Studio on my laptop. Three more employees need access.", "confirmed_refresh": false}, {"model": "qwen2.5:0.5b", "summary": "Could not activate Studio on your laptop.", "buying_quote": "Three more employees need access."}], [{"message": "My team workspace has stopped syncing.", "confirmed_refresh": false}, {"model": "qwen2.5:0.5b", "summary": "Team workspace is not syncing.", "buying_quote": ""}], [{"message": "My team workspace has stopped syncing.", "confirmed_refresh": true}, {"model": "qwen2.5:0.5b", "summary": "Team workspace is not syncing.", "buying_quote": "", "draft_note": "Refresh the stale workspace index and verify the latest files are visible."}]];
  let aiKey,aiRequest;
  function renderAI(ticket,row){
    const message=ticket?.chat.find(([who])=>who==='You')?.[1];
    const confirmed_refresh=!!(ticket?.guided&&ticket.resolved);
    const key=JSON.stringify([ticket&&row.id,message,confirmed_refresh]);
    if(key===aiKey)return;
    aiKey=key;
    aiRequest?.abort();
    const panel=$('aiText'),ask=$('askAI');
    ask.hidden=true;ask.disabled=false;
    panel.textContent=localAI?'Send a request to enable local analysis.':'Browser rules active. Send the Studio or workspace example to see recorded Qwen output.';
    if(!message)return;
    const show=(result,label)=>{
      panel.textContent=[label+' · '+result.model,result.summary,
        result.buying_quote?'Possible buying signal · “'+result.buying_quote+'”':'No additional access request quoted.',
        result.draft_note?'Draft for review · '+result.draft_note:''].filter(Boolean).join('\n\n');
    };
    if(!localAI){
      const example=examples.find(([input])=>input.message===message&&input.confirmed_refresh===confirmed_refresh);
      if(example)show(example[1],'Recorded output · no live inference');
      else panel.textContent='Browser rules active. Live Qwen analysis requires the local app.';
      return;
    }
    panel.textContent='Optional · Send the initial message and sync resolution flag to Ollama on this computer.';
    ask.hidden=false;
    ask.onclick=async()=>{
      const controller=aiRequest=new AbortController();
      const timer=setTimeout(()=>controller.abort(),95000);
      ask.disabled=true;
      panel.textContent='Waiting for local Qwen… You can continue the demo.';
      try{
        const res=await fetch('/desk/qwen',{method:'POST',headers:{'Content-Type':'application/json','X-Auralis':'demo'},
          signal:controller.signal,body:JSON.stringify({message,confirmed_refresh})});
        if(!res.ok)throw Error();
        const result=await res.json();
        if(key===aiKey)show(result,'Live local result');
      }catch{
        if(key===aiKey)panel.textContent='No local result. Check Ollama and the model. Browser rules remain active.';
      }finally{
        clearTimeout(timer);
        if(key===aiKey)ask.disabled=false;
      }
    };
  }
  function draw(){
    const {ticket:t,phase:n,registry,history,kind}=lab.view;
    const free=!t||t.stage==='closed',row=history.at(-1);
    renderAI(t,row);
    $('intake').disabled=!free;
    $('follow').hidden=free;
    $('exportCase').disabled=!t;
    $('intent').textContent=t?'Request · '+({activation:'Activate Studio',move:'Move to another device',sync:'Sync a workspace',billing:'Check a payment',storage:'Free up storage',invoice:'Find an invoice',plan:'Check a plan'})[t.intent]:'Waiting for your message';
    if(t&&!['activation','move','sync','billing','storage','invoice','plan'].includes(t.intent))$('intent').textContent=t.stage==='closed'?'A specialist will help':'More information needed';
    if(t&&t.stage==='closed')$('intent').textContent=t.resolved?'Issue resolved':'Sent to a specialist';
    if(n===1&&kind==='sync')$('workshop').open=true;
    $('workshop').hidden=kind!=='sync'&&$('pick').value!=='sync';
    $('saved').hidden=!leads.length;
    if(t&&row?.lead)$('saved').open=true;
    $('caseTitle').textContent=t?row.channel+' · '+row.id:'Ready for a request';

    $('conversation').replaceChildren();
    for(const [who,msg] of t?.chat||[]){
      const p=document.createElement('p'),b=document.createElement('b');
      b.textContent=who==='You'?t.profile.name:'Auralis AI agent';
      p.append(b,msg);$('conversation').append(p);
    }
    $('conversation').scrollTop=$('conversation').scrollHeight;
    $('actions').innerHTML=free?button('open','Confirm & send '+(channel==='Voice'?'transcript':channel.toLowerCase()+' request')):controls[t.stage].map(pair=>button(...pair)).join('')+button('human','Request specialist');
    $('actions').querySelectorAll('button').forEach(b=>b.disabled=busy);
    if(t&&['auth','approve','check'].includes(t.stage)&&!t.team&&!t.optout){
      $('actions').insertAdjacentHTML('beforeend',button('expand','Add context · Three colleagues need access'));
    }
    $('signal').textContent=t&&row?.reused?'Already requested. Kept one open callback for this customer and offer.':t&&row?.lead?'Callback requested. See the saved lead below.':t?.stage==='closed'?'No sales follow-up.':!t?'Waiting for a conversation':t.hold||t.optout?'Sales follow-up suppressed':t.team?'Shared access · potential team plan':t.space?'Storage capacity · check usage after repair':'No sales signal yet';
    $('trace').textContent=t?[row.channel+' · '+row.mode+' · confirmed',...t.events.map(([v,m])=>v+'  '+m),
      ...(row.lead?['Opt-in recorded · '+row.lead.owner+' · '+row.lead.id]:[])].join('\n'):'Waiting for a request';
    $('catalog').innerHTML=Object.entries(registry).map(([k,r])=>'<div>'+(r.source||'Approved combination')+'<br><b>'+r.title+'</b><br>'+r.steps.join(' → ')+' · verify '+r.key+(k==='move'?' + used':'')+'</div>').join('');
    const stages=['Choose workspace sync, verify identity and try the agent’s instructions. Confirm success to capture the solution.','Customer confirmed that refreshing the index worked. Capture the steps as a candidate for automation.','Guided solution captured. Replay on stale, healthy and blocked accounts.','Three checks passed. Only a stale index changed.','Engineering approved the repair. Security review is pending.','Both reviews passed. Release for future requests in this tab.','Version 1 released in this tab. Replay the issue and verify identity to see the automated repair.'];
    $('factory').innerHTML='<p>'+stages[n]+'</p>'+(n&&n<6?button(['','capture','test','engineering','security','publish'][n],['','Capture guided fix','Test draft','Approve as engineering','Approve as security','Publish repair'][n]):'')+(n>=2&&n<=5?button('rejectDraft','Reject draft'):'');
    if(n===6&&(free||t.stage==='offer')){
      $('factory').insertAdjacentHTML('beforeend',button('replay',free?'Replay same issue':'Skip callback & replay same issue'));
    }
    $('reviewLog').textContent=lab.view.reviews.join('\n');
    $('history').innerHTML=history.filter(h=>h.channel===channel).map((h,i)=>'<p>#'+(i+1)+' · '+h.channel+' · '+h.kind+' / '+h.result+'</p>').join('');
    const completed=history.filter(h=>h.channel===channel&&h.result==='Confirmed');
    const counts=['release','cleanup','move','sync','reverse'].map(k=>[k,completed.slice(-5).filter(h=>h.kind===k).length,completed.slice(-10,-5).filter(h=>h.kind===k).length]).sort((a,b)=>b[1]-a[1]);
    const [key,total,prior]=counts[0];
    $('prevent').textContent=total<2?'Repeat a request to flag a recurring issue.':key+' · '+total+' in the latest five confirmed cases, '+prior+' in the previous five (available samples). Service owner review — '+({sync:'inspect index invalidation after workspace changes.',move:'review device migration defaults.',release:'check whether retired devices retain seats.',cleanup:'review cache expiry.',reverse:'check duplicate payment retries.'})[key];
  }
  $('pick').innerHTML=Object.entries(requests).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
  $('pick').value='release';
  function choose(next){
    lab.clearConversation();
    if(next!==channel)$('pick').value=next==='Chat'?'sync':'release';
    channel=next;mode='Typed';
    window.speechSynthesis?.cancel();
    $('reply').value='';
    $('saved').open=false;
    $('trace').closest('details').open=false;
    $('workshop').open=false;
    for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.textContent===channel);
    $('voice').hidden=channel!=='Voice';
    $('subjectBox').hidden=channel!=='Email';
    $('entryLabel').textContent=({Voice:'Review or edit transcript',Chat:'Chat message',Web:'Describe the issue',Email:'Email body'})[channel];
    $('entry').value=requests[$('pick').value];
    $('subject').value='';
    note('');draw();
  }
  for(const b of $('tabs').children)b.onclick=()=>{
    if(b.textContent===channel)return;
    const t=lab.view.ticket;
    if(t&&t.stage!=='closed'){
      if(t.stage==='offer')submit('reject');
      else if(confirm('Leave this demo conversation and switch channels? Saved leads and published repairs will stay.'))lab.abandon();
      else return;
    }
    choose(b.textContent);
  };
  $('pick').onchange=()=>choose(channel);
  $('entry').oninput=()=>{mode='Edited'};
  function submit(a){
    if(busy)return;
    const {history}=lab.view;
    if(a==='reset'){lab=createLab();$('reply').value='';$('pick').value='release';choose('Voice');return}
    if(a==='replay'){
      if(lab.view.phase!==6)return;
      if(lab.view.ticket?.stage==='offer')submit('reject');
      $('pick').value='sync';
      choose(channel);
      submit('open');
      $('conversation').scrollIntoView({block:'center'});
      return;
    }
    if(a==='open'){
      const text=((channel==='Email'?$('subject').value+' ':'')+$('entry').value).trim();
      if(!text)return note('Enter a fictional request first.');
      lab.open($('pick').value,text,channel);
      lab.view.history.at(-1).mode=mode;
      note('');
    }else if(a==='expand')lab.send('message','Three colleagues need access too.');
    else if(a==='reply'){
      if(!$('reply').value.trim())return;
      lab.send('message',$('reply').value.trim());$('reply').value='';
    }else if(['capture','test','engineering','security','publish','rejectDraft'].includes(a)){
      lab.review(a==='rejectDraft'?'reject':a);draw();
      if(a==='publish')$('factory').scrollIntoView({block:'center'});
      return;
    }else lab.send(a);
    const row=history.at(-1),t=lab.view.ticket;
    if(t.stage==='closed')$('reply').value='';
    if(a==="reject"&&t.resolved)t.events.push([t.version,"Callback declined · no lead"]);
    if(row.lead&&!row.lead.id){
      Object.assign(row.lead,{id:'L-'+row.id,caseId:row.id,channel,customer:t.profile.name,source:channel,consent:true});
      const existing=leads.find(item=>match(item,row.lead));
      if(existing){
        (existing.previousRequests??=[]).push({...row.lead});
        row.lead.id=existing.id;
        row.reused=true;
      }else leads.unshift({...row.lead});
      save();register();
    }
    draw();
    if(channel==='Voice'&&$('speak').checked&&window.speechSynthesis){
      speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(t.chat.at(-1)[1]));
    }
  }
  $('sendReply').onclick=()=>submit('reply');
  document.addEventListener('click',e=>{if(e.target.dataset.event)submit(e.target.dataset.event)});
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  function lock(value){
    busy=value;
    for(const b of document.querySelectorAll('#tabs button,#sample,#mic,#pick,#entry,[data-event]'))b.disabled=value;
    $('stop').disabled=!stopCapture;
  }
  async function decode(blob){
    const ctx=new AudioContext();
    try{
      const audio=await ctx.decodeAudioData(await blob.arrayBuffer());
      const offline=new OfflineAudioContext(1,Math.min(240000,Math.ceil(audio.duration*16000)),16000);
      const source=offline.createBufferSource();source.buffer=audio;source.connect(offline.destination);source.start();
      const samples=(await offline.startRendering()).getChannelData(0);
      const pcm=Int16Array.from(samples,x=>Math.max(-1,Math.min(1,x))*32767);
      const res=await fetch('desk/speech',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:pcm});
      if(!res.ok)throw Error();
      return res.json();
    }finally{await ctx.close()}
  }
  function finish(text='',method='',confidence){
    stopCapture=null;lock(false);
    mode=method;
    $('entry').value=text.slice(0,400);
    note(text?method+(confidence?' · '+Math.round(confidence*100)+'% confidence':'')+' · Check the words before sending.':'No transcript available. Try again or type a request.');
  }
  $('sample').onclick=async()=>{
    lock(true);$('entry').value='';note('Playing the recorded customer request…');
    const audio=new Audio('sample.mp3?studio=1');
    audio.onended=async()=>{
      if(!local)return finish('I cannot activate Studio on my laptop. Three more employees need access.','Recorded sample · prepared transcript');
      note('Transcribing locally…');
      try{const r=await decode(await (await fetch('sample.mp3?studio=1')).blob());finish(r.text,'Local Vosk',r.confidence)}catch{finish()}
    };
    audio.onerror=()=>finish();
    try{await audio.play()}catch{finish()}
  };
  $('stop').onclick=()=>stopCapture?.();
  $('mic').onclick=async()=>{
    lock(true);$('entry').value='';note('Allow microphone access to start.');
    window.speechSynthesis?.cancel();
    let timer,stream;
    try{
      if(local){
        stream=await navigator.mediaDevices.getUserMedia({audio:true});
        const recorder=new MediaRecorder(stream),parts=[];
        recorder.ondataavailable=e=>parts.push(e.data);
        recorder.onstop=async()=>{
          stream.getTracks().forEach(t=>t.stop());clearTimeout(timer);stopCapture=null;lock(true);note('Transcribing locally…');
          try{const r=await decode(new Blob(parts));finish(r.text,'Local Vosk',r.confidence)}catch{finish()}
        };
        recorder.start();stopCapture=()=>{if(recorder.state==='recording')recorder.stop()};
      }else{
        const rec=new Recognition();rec.lang='en-US';rec.interimResults=true;
        let finalText='';
        rec.onresult=e=>{
          $('entry').value=Array.from(e.results,r=>r[0].transcript).join(' ');
          finalText=Array.from(e.results).filter(r=>r.isFinal).map(r=>r[0].transcript).join(' ');
        };
        rec.onend=()=>{clearTimeout(timer);finish(finalText,'Browser speech recognition')};
        rec.onerror=()=>{finalText=''};
        rec.start();stopCapture=()=>rec.stop();
      }
      lock(true);note('Listening · stops after 14 seconds');timer=setTimeout(()=>stopCapture?.(),14000);
    }catch{stream?.getTracks().forEach(t=>t.stop());finish();note('Microphone unavailable. Use the sample or type a request.')}
  };
  if(!Recognition)$('privacy').textContent='Browser dictation unavailable. Play the sample, type or run the local voice server.';
  if(['127.0.0.1','localhost'].includes(location.hostname))fetch('desk/status').then(r=>r.json()).then(r=>{
    if(r.genesis)$('fullDesk').hidden=false;
    if(r.speech){local=true;$('privacy').textContent='Local Vosk recognition · audio stays on this computer.'}
  }).catch(()=>{});
  choose(channel);register();
})();
