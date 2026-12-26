#!/usr/bin/env node
'use strict';
// DOMINO Station 0.5 - local, read-only monitoring with opt-in bounded cloud captures.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),http=require('node:http');
const {execFile}=require('node:child_process');
let REPO;
const ENGINE='0d40558857dc4c3f9eaba014c01df0df8cbe4942b18180f32a9a9e0d142a7e6c';
const REMOTE_SCRIPT='/home/sprite/domino/pilot.cjs';
const PILOT=fs.readFileSync(path.join(__dirname,'pilot.cjs')),HTML=fs.readFileSync(path.join(__dirname,'dashboard.html'));
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
function run(name,args,timeout=60000){return new Promise((resolve,reject)=>execFile(name,args,{encoding:'utf8',timeout,maxBuffer:8*1024*1024,windowsHide:true},(e,stdout)=>e?reject(Error(name+' a échoué ('+(e.code||e.signal||'erreur')+'). Vérifie la connexion, les permissions et le crédit.')):resolve(stdout)))}
function option(args,key){const i=args.indexOf(key);if(i<0)return undefined;if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Valeur manquante : '+key);return args[i+1]}
function parse(args){const allowed=new Set(['--baseline','--interval','--minutes','--cloud-budget','--port','--directory','--repo','--org','--sprite','--remote-script']);for(let i=0;i<args.length;i++){if(!allowed.has(args[i]))throw Error('Option inconnue : '+args[i]);i++}function number(key,def,lo,hi){const v=Number(option(args,key)??def);if(!Number.isInteger(v)||v<lo||v>hi)throw Error(key+' doit être entre '+lo+' et '+hi);return v}
 const repo=option(args,'--repo'),org=option(args,'--org'),sprite=option(args,'--sprite'),remote=option(args,'--remote-script')||REMOTE_SCRIPT,budget=number('--cloud-budget',0,0,3);
 if(!repo||!/^[A-Za-z0-9][A-Za-z0-9-]{0,99}\/[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/.test(repo))throw Error('--repo OWNER/REPO is required.');
 if(budget&&(!org||!sprite||!/^[-a-z0-9]+$/.test(org)||!/^domino-demo[-a-z0-9]*$/.test(sprite)))throw Error('Cloud requires --org and --sprite domino-demo…');
 if(!/^\/home\/sprite\/[A-Za-z0-9_/-]+\.cjs$/.test(remote))throw Error('Invalid remote script path');
 return {repo,org,sprite,remote,budget,baseline:option(args,'--baseline'),interval:number('--interval',300,60,3600),minutes:number('--minutes',60,1,1440),port:number('--port',8765,1024,65535),dir:path.resolve(option(args,'--directory')||path.join(os.homedir(),'DOMINO-Station'))}}
function readJson(p){if(fs.statSync(p).size>5e6)throw Error('Rapport trop volumineux.');return JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))}
function verifyEvidence(d,mode,verifySchedule){if(!d||d.schema!=='domino-evidence/1'||d.repo!==REPO||d.mode!==mode||d.engineHash!==ENGINE||d.capacity!==3||!Number.isFinite(Date.parse(d.capturedAt))||!Array.isArray(d.tasks)||!d.tasks.length||d.tasks.length>150||hash(JSON.stringify(d.tasks))!==d.inputHash)throw Error('Rapport incompatible ou empreinte non concordante.');
 const a=d.analysis;verifySchedule(d.tasks,a.baseline);verifySchedule(d.tasks,a.scenario,a.release);const best=a.recovery.preferred;if(best){const m=new Map(best.accelerations.map(x=>[x.id,x.days]));verifySchedule(d.tasks.map(t=>({...t,duration:t.duration-(m.get(t.id)||0)})),best.plan,a.release);if(best.total!==best.plan.total||best.gain!==a.scenario.total-best.total)throw Error('Récupération incohérente.')}return d}
function decide(local,cloud,budget,attempted){if(!cloud)return 'baseline-missing';if(local.inputHash===cloud.inputHash)return 'unchanged';if(budget<=0)return 'local-only';if(attempted.has(local.inputHash))return 'already-attempted';return 'refresh-cloud'}
const remoteName=x=>/^DOMINO-(?:cloud|after|watch)-\d{8}-\d{6}(?:-[a-f0-9]{6})?\.json$/.test(x);
function id(){return new Date().toISOString().replace(/[-:]/g,'').slice(0,8)+'-'+new Date().toISOString().slice(11,19).replace(/:/g,'')+'-'+crypto.randomBytes(3).toString('hex')}
function writeNew(p,buffer){fs.writeFileSync(p,buffer,{flag:'wx'})}
async function main(args=process.argv.slice(2)){
 const cfg=parse(args);REPO=cfg.repo;fs.mkdirSync(cfg.dir,{recursive:true});const pilot=path.join(cfg.dir,'DOMINO-Pilot-Cloud-'+hash(PILOT).slice(0,12)+'.cjs');if(!fs.existsSync(pilot))writeNew(pilot,PILOT);if(hash(fs.readFileSync(pilot))!==hash(PILOT))throw Error('Moteur local modifié : arrêt.');const {verifySchedule}=require(pilot);
 const reports=[],attempted=new Set(),state={status:'Démarrage',lastCheck:null,nextCheck:null,localChecks:0,cloudAttempts:0,cloudBudget:cfg.budget,cloudRemaining:cfg.budget,notes:[],endAt:new Date(Date.now()+cfg.minutes*60000).toISOString()};
 let local=null,cloud=null,cloudName='',closed=false,timer=null,active=false;
 const update=(s,n)=>{state.status=s;if(n){state.notes.unshift({at:new Date().toISOString(),message:n});state.notes=state.notes.slice(0,12);console.log(new Date().toLocaleTimeString()+' | '+n)}};
 function add(d,name){if(!reports.some(x=>x.d.mode===d.mode&&x.d.capturedAt===d.capturedAt&&x.d.inputHash===d.inputHash))reports.push({name,d});reports.sort((a,b)=>Date.parse(b.d.capturedAt)-Date.parse(a.d.capturedAt));reports.splice(12)}
 // Import only files created by the known cloud report workflow in the user's home or station folder.
 const candidates=[];if(cfg.baseline)candidates.push(path.resolve(cfg.baseline));else for(const dir of [os.homedir(),cfg.dir])for(const name of fs.readdirSync(dir))if(remoteName(name))candidates.push(path.join(dir,name));
 for(const p of candidates){try{const name=path.basename(p);if(!remoteName(name))continue;const d=verifyEvidence(readJson(p),'LIVE_GATEWAY_UNATTESTED',verifySchedule);add(d,name);if(!cloud||Date.parse(d.capturedAt)>Date.parse(cloud.capturedAt)){cloud=d;cloudName=name}}catch{}}
 if(cloud)update('Référence chargée','Rapport cloud précédent : '+cloudName);else update('Aucune référence Cloud','Aucun rapport cloud local compatible. Les appels distants restent bloqués.');
 const first=Date.now(),end=first+cfg.minutes*60000;
 const server=http.createServer((req,res)=>{
  if(req.headers.host!=='127.0.0.1:'+cfg.port||req.method!=='GET'){res.writeHead(403);return res.end('Forbidden')}
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'");
  if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(HTML)}
  if(req.url==='/api/snapshot'){res.setHeader('Content-Type','application/json; charset=utf-8');return res.end(JSON.stringify({state,reports}))}
  res.writeHead(404);res.end('Not found')
 });
 await new Promise((res,rej)=>{server.once('error',rej);server.listen(cfg.port,'127.0.0.1',res)});
 console.log('DOMINO STATION | http://127.0.0.1:'+cfg.port+' | dépôt '+REPO+' | durée '+cfg.minutes+' min | appels cloud maximum '+cfg.budget);
 console.log('Ctrl+C pour arrêter. Les rapports sont conservés dans '+cfg.dir);
 function stop(){if(closed)return;closed=true;clearTimeout(timer);update('Arrêt demandé','Aucun nouveau cycle.');server.close();if(active)console.log('Un appel déjà lancé peut finir ; aucun nouveau calcul ne sera lancé.')}
 process.once('SIGINT',stop);process.once('SIGTERM',stop);const deadline=setTimeout(stop,Math.max(1,end-Date.now()));deadline.unref();
 async function cycle(){if(closed||Date.now()>=end)return stop();active=true;
  try{const file=path.join(cfg.dir,'DOMINO-local-'+id()+'.json');state.localChecks++;state.lastCheck=new Date().toISOString();update('Lecture GitHub locale');
   await run(process.execPath,[pilot,'--local','--repo',REPO,'--confirm-read-only','--out',file],60000);
   const d=verifyEvidence(readJson(file),'GITHUB_CLI_READ_ONLY_UNATTESTED',verifySchedule);
   if(!local||d.inputHash!==local.inputHash){add(d,path.basename(file));update('Capture locale','GitHub : '+d.tasks.length+' tâches · référence J'+d.analysis.baseline.total+(local?' · modification détectée':' · première capture locale'));local=d}else{fs.unlinkSync(file)}
   const decision=decide(d,cloud,state.cloudRemaining,attempted);
   if(decision==='unchanged')update('Synchronisé','Aucun changement pertinent : Sprite non réveillé.');
   else if(decision==='baseline-missing')update('Référence cloud absente','Rapport local disponible ; aucun appel Fly.io.');
   else if(decision==='local-only')update('Changement en attente','Différence détectée face à la dernière capture cloud ; budget cloud nul/épuisé.');
   else if(decision==='already-attempted')update('Vérification manuelle nécessaire','Cet état a déjà déclenché une tentative ; pas de répétition automatique.');
   else if(!closed&&Date.now()<end){
    const name='DOMINO-watch-'+id()+'.json',remote='/home/sprite/'+name,previous='/home/sprite/'+cloudName;
    attempted.add(d.inputHash);state.cloudAttempts++;state.cloudRemaining--;update('Analyse cloud en cours','Modification détectée ; tentative cloud '+state.cloudAttempts+'/'+cfg.budget+'.');
    const flags=['sprites','exec','-o',cfg.org,'-s',cfg.sprite,'--'];
    await run('fly',[...flags,'node',cfg.remote,'--sprite','--repo',REPO,'--confirm-read-only','--previous',previous,'--out',remote],90000);
    const b64=(await run('fly',[...flags,'base64','-w','0',remote],60000)).trim();
    if(!/^[A-Za-z0-9+/]+={0,2}$/.test(b64))throw Error('Transfert du rapport invalide.');
    const bytes=Buffer.from(b64,'base64');const c=verifyEvidence(JSON.parse(bytes.toString('utf8')),'LIVE_GATEWAY_UNATTESTED',verifySchedule);
    if(c.comparison?.previousHash!==cloud.inputHash)throw Error('Comparaison cloud non conforme à la référence.');
    writeNew(path.join(cfg.dir,name),bytes);add(c,name);cloud=c;cloudName=name;
    update(c.inputHash===d.inputHash?'Synchronisé':'Nouvelle version GitHub pendant le calcul','Cloud : J'+c.analysis.baseline.total+' · '+c.comparison.changes.length+' changement(s) · rapport '+name);
   }
  }catch(e){update('Erreur contrôlée',e.message+' Aucun nouvel appel cloud pour cette même empreinte durant la session.')}
  finally{active=false;if(!closed){state.nextCheck=new Date(Date.now()+cfg.interval*1000).toISOString();timer=setTimeout(cycle,cfg.interval*1000)}}
 }
 cycle();
 return {server,state,stop};
}
if(require.main===module)main().catch(e=>{console.error('STOP : '+e.message);process.exitCode=1});
module.exports={parse,decide,remoteName,verifyEvidence,main};
