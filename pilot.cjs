#!/usr/bin/env node
'use strict';
// DOMINO Pilot 0.3 Cloud — configurable distribution — one file, built from the verified DOMINO engine.
// Read-only. Test repository only. No token printed, no external writes.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const D=(()=>{const module={exports:{}};
/* DOMINO AI — deterministic dependency and capacity planning engine. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Domino=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const int=(x,min,max,name)=>{if(!Number.isInteger(x)||x<min||x>max)throw Error(name+' : entier entre '+min+' et '+max);return x;};
function normalize(raw){
 if(!Array.isArray(raw)||raw.length<1||raw.length>150)throw Error('Projet : 1 à 150 tâches requises.');
 const seen=new Set(), tasks=raw.map((t,i)=>{
  if(!t||typeof t.id!=='string'||!/^[-A-Za-z0-9_]{1,40}$/.test(t.id))throw Error('Identifiant invalide (ligne '+(i+1)+').');
  const id=String(t.id);if(seen.has(id))throw Error('Identifiant en double : '+id);seen.add(id);
  if(!Array.isArray(t.deps)||t.deps.length>150)throw Error('Dépendances invalides : '+id);
  const deps=[...new Set(t.deps.map(String))];
  if(t.priority!==undefined&&!['high','normal','low'].includes(t.priority))throw Error('Priorité invalide : '+id);
  let source='';try{const u=new URL(t.source||'');if(u.protocol==='https:'&&u.hostname==='github.com')source=u.href;}catch{}
  return{id,title:String(t.title||id).slice(0,180),duration:int(t.duration,1,30,'Durée '+id),deps,
    priority:t.priority||'normal',estimate:['label','default','demo','provided'].includes(t.estimate)?t.estimate:'provided',
    source, evidence:String(t.evidence||'').slice(0,500)};
 });
 for(const t of tasks)for(const d of t.deps)if(!seen.has(d))throw Error('Dépendance absente : '+t.id+' → '+d);
 const by=new Map(tasks.map(t=>[t.id,t])), color=new Map(),order=[], stack=[];
 function visit(id){if(color.get(id)===1)throw Error('Cycle de dépendances : '+[...stack,id].join(' → '));if(color.get(id)===2)return;color.set(id,1);stack.push(id);by.get(id).deps.forEach(visit);stack.pop();color.set(id,2);order.push(id);}
 tasks.forEach(t=>visit(t.id));
 const successors=new Map(tasks.map(t=>[t.id,[]]));tasks.forEach(t=>t.deps.forEach(d=>successors.get(d).push(t.id)));
 const depth=Object.create(null),remaining=Object.create(null),early=Object.create(null),parent=Object.create(null);
 order.forEach(id=>{const t=by.get(id);depth[id]=Math.max(0,...t.deps.map(d=>depth[d]+1));const ds=[...t.deps].sort((a,b)=>early[b]-early[a]||a.localeCompare(b));parent[id]=ds[0];early[id]=t.duration+(ds.length?early[ds[0]]:0);});
 [...order].reverse().forEach(id=>remaining[id]=by.get(id).duration+Math.max(0,...successors.get(id).map(x=>remaining[x])));
 const tail=[...order].sort((a,b)=>early[b]-early[a]||a.localeCompare(b))[0],path=[];for(let p=tail;p!==undefined;p=parent[p])path.unshift(p);
 return {tasks,by,order,depth,remaining,criticalPath:path,dependencyMinimum:early[tail]};
}
const priority={high:3,normal:2,low:1};
function schedule(raw,opts={}){
 const g=normalize(raw),capacity=int(opts.capacity??3,1,8,'Capacité'),policy=opts.policy||'critical';
 if(!['critical','priority','shortest'].includes(policy))throw Error('Politique inconnue.');
 const release=Object.assign(Object.create(null),opts.release||{}),priorityId=opts.priorityId||null;
 if(priorityId!==null&&!g.by.has(priorityId))throw Error('Tâche cible inconnue.');
 for(const [id,v] of Object.entries(release)){if(!g.by.has(id))throw Error('Tâche retardée inconnue.');int(v,0,5000,'Date de disponibilité');}
 const done=new Map(),running=[],pending=new Set(g.order),records=[];let day=0;
 function rank(a,b){if(a===priorityId&&b!==priorityId)return -1;if(b===priorityId&&a!==priorityId)return 1;
 const A=g.by.get(a),B=g.by.get(b);
 const p=priority[B.priority]-priority[A.priority],c=g.remaining[b]-g.remaining[a],s=A.duration-B.duration;
 return (policy==='priority'?p||c:policy==='shortest'?s||p:c||p)||a.localeCompare(b);}
 while(pending.size||running.length){
  for(let i=running.length-1;i>=0;i--)if(running[i].end<=day){done.set(running[i].id,running[i].end);running.splice(i,1);}
  const ready=[...pending].filter(id=>g.by.get(id).deps.every(d=>done.has(d))&&(release[id]||0)<=day).sort(rank);
  for(const id of ready){if(running.length>=capacity)break;const t=g.by.get(id);const occupied=new Set(running.map(x=>x.worker));let worker=1;while(occupied.has(worker))worker++;
   const r={id,title:t.title,start:day,end:day+t.duration,worker,duration:t.duration};running.push(r);records.push(r);pending.delete(id);
  }
  if(!pending.size&&!running.length)break;
  const next=[...running.map(x=>x.end),...[...pending].filter(id=>g.by.get(id).deps.every(d=>done.has(d))&&(release[id]||0)>day).map(id=>release[id])].filter(v=>v>day);
  if(!next.length)throw Error('Planification bloquée.');day=Math.min(...next);
 }
 const total=Math.max(...records.map(r=>r.end)),effort=records.reduce((s,r)=>s+r.duration,0);
 return{capacity,policy,total,effort,utilization:Math.round(100*effort/(total*capacity)),records,criticalPath:g.criticalPath,dependencyMinimum:g.dependencyMinimum,depth:g.depth};
}
function buildEvents(rawEvents,target,delay,baseline){
 const all=rawEvents===undefined?[{id:target,delay}]:rawEvents;
 if(!Array.isArray(all)||all.length>20)throw Error('Le scénario accepte au maximum 20 événements.');
 const by=new Map(baseline.records.map(r=>[r.id,r])), eventMap=new Map();
 for(const e of all){if(!e||!by.has(e.id))throw Error('Événement : tâche inconnue.');int(e.delay,0,30,'Retard');eventMap.set(e.id,Math.max(eventMap.get(e.id)||0,e.delay));}
 const events=[...eventMap].filter(([id,d])=>d>0).map(([id,delay])=>({id,delay}));
 const release=Object.create(null);for(const e of events)release[e.id]=by.get(e.id).start+e.delay;
 return{events,release};
}
function pareto(items){
 return items.filter(a=>!items.some(b=>b!==a&&b.total<=a.total&&b.extraResources<=a.extraResources&&b.acceleratedDays<=a.acceleratedDays&&(b.total<a.total||b.extraResources<a.extraResources||b.acceleratedDays<a.acceleratedDays)));
}
function evaluate(raw,options={}){
 const capacity=options.capacity??3,policy=options.policy||'critical',baseline=schedule(raw,{capacity,policy}),tasks=normalize(raw).tasks;
 const target=options.target||baseline.criticalPath[0],delay=int(options.delay??2,0,30,'Retard'),capacityScenario=int(options.scenarioCapacity??capacity,1,8,'Capacité scénario');
 if(!baseline.records.some(r=>r.id===target))throw Error('Cible inconnue.');
 const {events,release}=buildEvents(options.events,target,delay,baseline);
 const scenario=schedule(tasks,{capacity:capacityScenario,policy,release});
 const sensitivity=tasks.map(t=>{const r=baseline.records.find(x=>x.id===t.id);const test=schedule(tasks,{capacity,policy,release:{[t.id]:r.start+1}});return{id:t.id,title:t.title,impact:test.total-baseline.total};}).sort((a,b)=>b.impact-a.impact||a.id.localeCompare(b.id));
 const actions=[];
 for(const p of ['critical','priority','shortest'])if(p!==policy){const test=schedule(tasks,{capacity,policy:p});actions.push({type:'strategy',label:'Ordre '+({critical:'chemin critique',priority:'priorité',shortest:'durée courte'}[p]),total:test.total,gain:baseline.total-test.total,detail:'Même effectif, ordre de démarrage différent.'});}
 if(capacity<8){const test=schedule(tasks,{capacity:capacity+1,policy});actions.push({type:'capacity',label:'Ajouter une ressource',total:test.total,gain:baseline.total-test.total,detail:'Un créneau supplémentaire; coût non évalué.'});}
 for(const t of tasks.filter(t=>t.duration>1)){const test=schedule(tasks.map(x=>({...x,duration:x.id===t.id?x.duration-1:x.duration})),{capacity,policy});actions.push({type:'accelerate',id:t.id,label:'Réduire '+t.title+' de 1 j',total:test.total,gain:baseline.total-test.total,detail:'Hypothèse à valider; pas de modification réelle.'});}
 actions.sort((a,b)=>b.gain-a.gain||a.type.localeCompare(b.type)||a.label.localeCompare(b.label));
 const impacted=baseline.records.map(r=>{const s=scenario.records.find(x=>x.id===r.id);return{id:r.id,title:r.title,startDelta:s.start-r.start,endDelta:s.end-r.end};}).filter(x=>x.startDelta||x.endDelta).sort((a,b)=>b.endDelta-a.endDelta||a.id.localeCompare(b.id));
 return{baseline,scenario,target,delay,events,release,delta:scenario.total-baseline.total,sensitivity,actions:actions.slice(0,8),impacted,estimated:tasks.filter(t=>t.estimate==='default').length};
}
function recover(raw,analysis){
 const tasks=normalize(raw).tasks,baseline=analysis.baseline,scenario=analysis.scenario,release=analysis.release,policies=['critical','priority','shortest'],pnames={critical:'Chemin critique',priority:'Priorité déclarée',shortest:'Tâches courtes'};
 const choices=[],seen=new Set();
 function test(extraResources,policy,accelerations){
  const key=JSON.stringify([extraResources,policy,accelerations]);if(seen.has(key))return;seen.add(key);
  const changed=new Map(accelerations.map(x=>[x.id,x.days]));
  const trial=schedule(tasks.map(t=>({...t,duration:t.duration-(changed.get(t.id)||0)})),{capacity:scenario.capacity+extraResources,policy,release});
  const days=accelerations.reduce((s,x)=>s+x.days,0),parts=[];
  if(extraResources)parts.push('+'+extraResources+' ressource'+(extraResources>1?'s':''));
  if(policy!==scenario.policy)parts.push('Ordre : '+pnames[policy]);
  for(const a of accelerations)parts.push('−'+a.days+' j · '+tasks.find(t=>t.id===a.id).title);
  choices.push({key,extraResources,policy,accelerations,acceleratedDays:days,total:trial.total,gain:scenario.total-trial.total,gap:trial.total-baseline.total,label:parts.join(' / ')||'Sans changement',plan:trial});
 }
 for(let extra=0;extra<=Math.min(2,8-scenario.capacity);extra++)for(const p of policies)test(extra,p,[]);
 for(const t of tasks.filter(t=>t.duration>1))test(0,scenario.policy,[{id:t.id,days:1}]);
 const top=choices.filter(x=>x.acceleratedDays===1).sort((a,b)=>b.gain-a.gain||a.key.localeCompare(b.key)).slice(0,8);
 for(const a of top){for(let extra=0;extra<=Math.min(1,8-scenario.capacity);extra++)for(const p of policies)test(extra,p,a.accelerations);}
 for(let i=0;i<Math.min(5,top.length);i++)for(let j=i+1;j<Math.min(5,top.length);j++)test(0,scenario.policy,[...top[i].accelerations,...top[j].accelerations]);
 const good=choices.filter(a=>a.gain>0),equivalent=new Map();for(const c of good){const k=[c.total,c.extraResources,c.acceleratedDays].join(':');if(!equivalent.has(k))equivalent.set(k,c);}const front=pareto([...equivalent.values()]).sort((a,b)=>b.gain-a.gain||a.extraResources-b.extraResources||a.acceleratedDays-b.acceleratedDays||a.key.localeCompare(b.key));
 const preferred=front.filter(a=>a.gap<=0).sort((a,b)=>a.extraResources-b.extraResources||a.acceleratedDays-b.acceleratedDays||a.total-b.total)[0]||front[0]||null;
 // Keep the entire tested grid for verification, not all full schedules.
 return{tested:choices.length,front:front.slice(0,24),preferred,summary:choices.map(({plan,...c})=>c)};
}
function risk(raw,analysis,settings={}){
 const tasks=normalize(raw).tasks,samples=int(settings.samples??160,20,500,'Nombre de simulations'),probability=int(settings.probability??25,0,100,'Probabilité par tâche'),delay=int(settings.delay??2,0,14,'Retard supplémentaire'),deadline=int(settings.deadline??analysis.baseline.total,1,5000,'Échéance'),seed=int(settings.seed??2026,0,4294967295,'Graine');
 let state=seed;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const starts=new Map(analysis.baseline.records.map(x=>[x.id,x.start])),eventMap=new Map(analysis.events.map(x=>[x.id,x.delay])),finishes=[];
 for(let i=0;i<samples;i++){
  const release=Object.assign(Object.create(null),analysis.release);
  for(const t of tasks)if(random()<probability/100&&delay>0)release[t.id]=starts.get(t.id)+(eventMap.get(t.id)||0)+delay;
  finishes.push(schedule(tasks,{capacity:analysis.scenario.capacity,policy:analysis.scenario.policy,release}).total);
 }
 finishes.sort((a,b)=>a-b);const quantile=p=>finishes[Math.max(0,Math.ceil(samples*p)-1)];
 const hist=new Map();for(const v of finishes)hist.set(v,(hist.get(v)||0)+1);
 return{samples,seed,probability,delay,deadline,p50:quantile(.5),p90:quantile(.9),min:finishes[0],max:finishes[samples-1],onTime:finishes.filter(v=>v<=deadline).length,mean:finishes.reduce((s,x)=>s+x,0)/samples,histogram:[...hist].map(([day,count])=>({day,count}))};
}
function riskCompare(raw,analysis,choice,settings={}){
 const scenario=risk(raw,analysis,settings);if(!choice)return{scenario,recovery:null};
 const tasks=normalize(raw).tasks,changes=new Map(choice.accelerations.map(a=>[a.id,a.days]));
 const shortened=tasks.map(t=>({...t,duration:t.duration-(changes.get(t.id)||0)}));
 const adapted={...analysis,scenario:schedule(shortened,{capacity:analysis.scenario.capacity+choice.extraResources,policy:choice.policy,release:analysis.release})};
 const recovery=risk(shortened,adapted,settings);
 return{scenario,recovery};
}
const sample=[
{id:'A',title:'Cadrage du besoin',duration:2,deps:[],priority:'high'},
{id:'B',title:'Contrat de données',duration:3,deps:['A'],priority:'high'},
{id:'C',title:'Maquette interactive',duration:3,deps:['A'],priority:'normal'},
{id:'D',title:'Connecteur données',duration:4,deps:['B'],priority:'high'},
{id:'E',title:'Moteur de calcul',duration:5,deps:['B'],priority:'high'},
{id:'F',title:'Interface utilisateur',duration:4,deps:['C','B'],priority:'normal'},
{id:'G',title:'Tests intégrés',duration:3,deps:['D','E','F'],priority:'high'},
{id:'H',title:'Documentation',duration:2,deps:['F'],priority:'low'},
{id:'I',title:'Démonstration finale',duration:1,deps:['G','H'],priority:'high'}
].map(t=>({...t,estimate:'demo',evidence:'Donnée fictive de démonstration'}));
return{normalize,schedule,evaluate,recover,risk,riskCompare,sample};
});

return module.exports;})();
function fromIssues(issues){
 const actual=issues.filter(x=>!x.pull_request),open=actual.filter(x=>x.state==='open'),ids=new Map(actual.map(x=>[x.number,x]));
 if(!open.length)throw Error('Aucune issue ouverte dans le périmètre importé.');
 const tasks=open.map(x=>{
  const labels=(x.labels||[]).map(l=>String(typeof l==='string'?l:l.name));
  const effortLabels=labels.filter(l=>/^effort:/i.test(l));
  if(effortLabels.length>1)throw Error('Estimations multiples pour #'+x.number);
  const effort=effortLabels.length?/^effort:\s*(\d{1,2})d$/i.exec(effortLabels[0]):null;
  if(effortLabels.length&&!effort)throw Error('Label effort invalide pour #'+x.number);
  let duration=effort?Number(effort[1]):2;if(duration<1||duration>30)throw Error('Effort invalide pour #'+x.number);
  const deps=[],closed=[];
  const body=String(x.body||'');
  for(const line of body.split(/\r?\n/)){
   const m=/^\s*(?:depends on|dépend de)\s*:?\s*((?:#\d+\s*(?:,\s*|;\s*|$))+)$/.exec(line.toLowerCase());if(!m){if(/^\s*(?:depends on|dépend de)\b/i.test(line))throw Error('Syntaxe de dépendance non reconnue pour #'+x.number);continue;}
   for(const n of m[1].matchAll(/#(\d+)/g)){const num=Number(n[1]),d=ids.get(num);if(!d)throw Error('Dépendance non résolue : #'+x.number+' → #'+num+'; compléter les données.');if(d.state==='closed')closed.push(num);else deps.push(String(num));}
  }
  return{id:String(x.number),title:x.title,duration,deps,priority:labels.some(l=>l.toLowerCase()==='priority:high')?'high':labels.some(l=>l.toLowerCase()==='priority:low')?'low':'normal',estimate:effort?'label':'default',source:x.html_url,evidence:(effort?'Estimation : '+effort[0]:'Hypothèse : 2 jours (aucun label effort:Nd)')+(deps.length?' ; dépendances explicites #'+deps.join(', #'):' ; aucune dépendance explicite détectée')+(closed.length?' ; dépendances closes #'+closed.join(', #'):'')};
 });
 return D.normalize(tasks).tasks;
}
const hash=x=>crypto.createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const engineHash='0d40558857dc4c3f9eaba014c01df0df8cbe4942b18180f32a9a9e0d142a7e6c';
const canonical=raw=>D.normalize(raw).tasks.sort((a,b)=>a.id.localeCompare(b.id));
function verifySchedule(tasks,plan,release={}){
 const records=plan.records,by=new Map(records.map(r=>[r.id,r]));
 assert.equal(records.length,tasks.length);assert.equal(by.size,tasks.length);
 for(const t of tasks){const r=by.get(t.id);assert.ok(r);assert.ok(Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0);assert.equal(r.end-r.start,t.duration);assert.ok(r.worker>=1&&r.worker<=plan.capacity);assert.ok(r.start>=(release[t.id]||0));for(const dep of t.deps)assert.ok(by.get(dep).end<=r.start);}
 for(let worker=1;worker<=plan.capacity;worker++){const seq=records.filter(r=>r.worker===worker).sort((a,b)=>a.start-b.start);for(let i=1;i<seq.length;i++)assert.ok(seq[i-1].end<=seq[i].start);}
 assert.equal(plan.total,Math.max(...records.map(r=>r.end)));
 return{tasks:tasks.length,dependencyEdges:tasks.reduce((s,t)=>s+t.deps.length,0),resourceSlots:plan.capacity,finish:plan.total,passed:true};
}
function compare(prior,tasks,meta,plan){
 if(!prior)return null;
 if(prior.schema!=='domino-evidence/1'||prior.mode!==meta.mode||prior.repo!==meta.repo||prior.engineHash!==engineHash||prior.capacity!==meta.capacity)throw Error('Previous evidence differs in source, engine or capacity.');
 const old=canonical(prior.tasks);if(hash(old)!==prior.inputHash)throw Error('Previous task fingerprint does not match.');
 const recheck=D.schedule(old,{capacity:meta.capacity,policy:'critical'});if(recheck.total!==prior.analysis.baseline.total)throw Error('Previous baseline could not be reproduced.');
 const a=new Map(old.map(t=>[t.id,t])),b=new Map(tasks.map(t=>[t.id,t])),changes=[];
 for(const t of tasks){const p=a.get(t.id);if(!p)changes.push({id:t.id,type:'added',title:t.title});else if(JSON.stringify(p)!==JSON.stringify(t))changes.push({id:t.id,type:'changed',title:t.title,fields:['title','duration','deps','priority','estimate','evidence','source'].filter(k=>JSON.stringify(p[k])!==JSON.stringify(t[k])),beforeDuration:p.duration,afterDuration:t.duration});}
 for(const t of old)if(!b.has(t.id))changes.push({id:t.id,type:'removed',title:t.title});
 return{previousHash:prior.inputHash,previousFinish:recheck.total,currentFinish:plan.baseline.total,delta:plan.baseline.total-recheck.total,changes};
}
function analyze(raw,meta,prior=null){
 const tasks=canonical(raw),focus=meta.target||tasks.find(t=>t.id==='5')?.id;
 const options={capacity:meta.capacity,scenarioCapacity:Math.max(1,meta.capacity-1),delay:3,...(focus?{target:focus}:{})};
 let a=D.evaluate(tasks,options);
 if(!focus&&a.sensitivity[0]&&a.target!==a.sensitivity[0].id)a=D.evaluate(tasks,{...options,target:a.sensitivity[0].id});
 const recovery=D.recover(tasks,a),best=recovery.preferred,risk=D.riskCompare(tasks,a,best,{samples:160,seed:2026,probability:25,delay:2,deadline:a.scenario.total});
 const checks={baseline:verifySchedule(tasks,a.baseline),scenario:verifySchedule(tasks,a.scenario,a.release)};
 if(best){const adjustments=new Map(best.accelerations.map(x=>[x.id,x.days]));checks.recovery=verifySchedule(tasks.map(t=>({...t,duration:t.duration-(adjustments.get(t.id)||0)})),best.plan,a.release);assert.equal(best.gain,a.scenario.total-best.total);}
 for(const stat of [risk.scenario,risk.recovery].filter(Boolean)){assert.equal(stat.histogram.reduce((s,x)=>s+x.count,0),stat.samples);assert.ok(stat.p50<=stat.p90);}
 return{schema:'domino-evidence/1',capturedAt:new Date().toISOString(),mode:meta.mode,repo:meta.repo,capacity:meta.capacity,engineHash,inputHash:hash(tasks),tasks,
  analysis:{baseline:a.baseline,scenario:a.scenario,events:a.events,release:a.release,delta:a.delta,recovery:{tested:recovery.tested,preferred:best,front:recovery.front.map(({plan,...x})=>x)},risk},checks,comparison:compare(prior,tasks,meta,a),
  limits:['Inputs are issue labels and explicit dependency lines; not measured forecasts.','Plan heuristic, not proven globally optimal.','Risk frequencies assumed and seeded, not empirical.','Hash identifies the normalized input, not independent proof of a real gateway or identity.','No remote write performed.']};
}

let REPO=null;
function queryGh(args){
 try{return execFileSync('gh',args,{encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024,stdio:['ignore','pipe','pipe']}).trim()}
 catch(e){throw Error('GitHub CLI read failed (exit '+(e.status??'unknown')+'). Check gh auth login, connectivity, and repository access.')}
}
function localIssues(){
 const login=queryGh(['api','--method','GET','user','--jq','.login']);
 if(login.toLowerCase()!==REPO.split('/')[0].toLowerCase())throw Error('Signed-in GitHub account differs from the intended test repository owner.');
 const meta=JSON.parse(queryGh(['repo','view',REPO,'--json','nameWithOwner,visibility,hasIssuesEnabled']));
 if(meta.nameWithOwner.toLowerCase()!==REPO.toLowerCase()||meta.visibility!=='PRIVATE'||!meta.hasIssuesEnabled)throw Error('Expected private issue-enabled test repository.');
 const issues=[];
 for(let page=1;page<=5;page++){const rows=JSON.parse(queryGh(['api','--method','GET','repos/'+REPO+'/issues?state=all&per_page=100&page='+page]));if(!Array.isArray(rows))throw Error('Invalid response');issues.push(...rows);if(rows.length<100)return issues;}
 throw Error('Issue count limit reached.');
}
async function gatewayIssues(){
 let d;try{d=JSON.parse(execFileSync('sprite-env',['connectors','list'],{encoding:'utf8',timeout:15000,maxBuffer:3000000,stdio:['ignore','pipe','pipe']}))}
 catch{throw Error('Sprite connector discovery failed; check the domino-github access policy.')}
 const candidates=(Array.isArray(d.connections)?d.connections:[]).filter(c=>c.provider==='custom_api'&&c.display_name==='domino-github'&&c.upstream_host==='api.github.com'&&c.base_api_url==='https://api.github.com');
 if(candidates.length!==1)throw Error('Expected exactly one authorized domino-github custom connector; OAuth fallback disabled.');
 const c=candidates[0];
 if(c.access_policy?.name_prefix!=='domino-demo'||!Array.isArray(c.access_policy?.sprite_labels)||!c.access_policy.sprite_labels.includes('project:domino-demo'))throw Error('Unexpected connector access policy.');
 const u=new URL(c.gateway_base_url);
 const mock=process.env.DOMINO_TEST_MODE==='local-mock';
 const liveValid=u.protocol==='http:'&&u.hostname==='sprite.internal'&&!u.port&&/^\/v1\/gateway\/custom_api\/[A-Za-z0-9_-]+\/?$/.test(u.pathname);
 const mockValid=mock&&u.protocol==='http:'&&u.hostname==='127.0.0.1';
 if((!liveValid&&!mockValid)||u.username||u.password||u.search||u.hash)throw Error('Invalid or unexpected gateway URL.');
 const base=u.href.replace(/\/$/,'');const issues=[];
 for(let page=1;page<=5;page++){const r=await fetch(base+'/repos/'+REPO+'/issues?state=all&per_page=100&page='+page,{method:'GET',headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(15000),redirect:'error'});if(!r.ok)throw Error('GitHub gateway HTTP '+r.status);const rows=await r.json();if(!Array.isArray(rows))throw Error('Invalid gateway response.');issues.push(...rows);if(rows.length<100)return issues;}
 throw Error('Issue count limit reached.');
}
async function go(){
 const args=process.argv.slice(2),allowed=new Set(['--local','--sprite','--fixture','--mock-gateway','--out','--previous','--confirm-read-only','--repo']);
 for(let i=0;i<args.length;i++){const k=args[i];if(!allowed.has(k))throw Error('Unknown option '+k);if(['--fixture','--out','--previous','--repo'].includes(k)){if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Missing value '+k);i++;}}
 const val=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined;
 const out=val('--out');if(!out||fs.existsSync(out))throw Error('Specify --out NEW.json (no overwrite).');
 const flags=[args.includes('--local'),args.includes('--sprite'),Boolean(val('--fixture')),args.includes('--mock-gateway')];if(flags.filter(Boolean).length!==1)throw Error('Choose --local, --sprite, --fixture FILE, or --mock-gateway.');
 if(!val('--fixture')&&!args.includes('--confirm-read-only'))throw Error('Use --confirm-read-only only for your authorized test repo.');
 if(args.includes('--mock-gateway')&&process.env.DOMINO_TEST_MODE!=='local-mock')throw Error('Mock mode requires DOMINO_TEST_MODE=local-mock.');
 if(args.includes('--sprite')&&process.env.DOMINO_TEST_MODE)throw Error('Sprite capture prohibited in test mode.');
 REPO=val('--repo');
 if(!val('--fixture')&&(!REPO||!/^[A-Za-z0-9][A-Za-z0-9-]{0,99}\/[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/.test(REPO)))throw Error('Specify --repo OWNER/REPO for your authorized private test repository.');
 let issues,mode,repo=REPO;
 if(val('--fixture')){const f=JSON.parse(fs.readFileSync(val('--fixture'),'utf8').replace(/^\uFEFF/,''));if(f.fixture!==true)throw Error('Expected explicit fixture.');issues=f.issues;mode='FIXTURE';repo=f.repo;}
 else if(args.includes('--local')){issues=localIssues();mode='GITHUB_CLI_READ_ONLY_UNATTESTED'}
 else{issues=await gatewayIssues();mode=args.includes('--sprite')?'LIVE_GATEWAY_UNATTESTED':'LOCAL_MOCK_GATEWAY';}
 const prior=val('--previous')?JSON.parse(fs.readFileSync(val('--previous'),'utf8').replace(/^\uFEFF/,'')):null;
 const evidence=analyze(fromIssues(issues),{mode,repo,capacity:3,target:'5'},prior);
 fs.writeFileSync(out,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
 const a=evidence.analysis;
 console.log('DOMINO | '+mode);
 console.log('Taches: '+evidence.tasks.length+' | Reference: J'+a.baseline.total+' | Scenario: J'+a.scenario.total+' | Recuperation: '+(a.recovery.preferred?'J'+a.recovery.preferred.total:'aucune'));
 console.log('Variantes de recuperation: '+a.recovery.tested);
 if(evidence.comparison)console.log('Changements limites a '+evidence.comparison.changes.length+' tache(s) | Variation: '+evidence.comparison.delta+' j');
 console.log('Contraintes verifiees: '+Object.keys(evidence.checks).join(', ')+' | Rapport: '+path.basename(out));
 console.log('Lecture seule. Aucune modification distante. Les resultats sont des simulations.');
}
if(require.main===module)go().catch(e=>{console.error('STOP: '+e.message);process.exitCode=1});
module.exports={analyze,fromIssues,verifySchedule};
