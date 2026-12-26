#!/usr/bin/env node
'use strict';
// Independent, bounded Sprite-side agent. No network writes, no credentials, no LLM API.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const {verifySchedule}=require('./pilot.cjs');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
function parse(argv){const flags=new Map();for(let i=0;i<argv.length;i+=2){const k=argv[i],v=argv[i+1];if(!['--repo','--fixture','--state','--cycles','--interval','--previous'].includes(k)||!v||v.startsWith('--')||flags.has(k))throw Error('Unknown or missing option: '+k);flags.set(k,v)}
 const fixture=flags.get('--fixture'),repo=flags.get('--repo'),cycles=Number(flags.get('--cycles')||1),interval=Number(flags.get('--interval')||60);
 if(!fixture&&(!repo||!/^[A-Za-z0-9][A-Za-z0-9-]{0,99}\/[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/.test(repo)))throw Error('--repo OWNER/REPO required for your authorized private test repo.');
 if(fixture&&repo)throw Error('Fixture and live repo cannot be combined.');
 if(!Number.isInteger(cycles)||cycles<1||cycles>3||!Number.isInteger(interval)||interval<60||interval>600)throw Error('Cycles 1–3, interval 60–600 seconds.');
 return {fixture,repo,cycles,interval,previous:flags.get('--previous')?path.resolve(flags.get('--previous')):null,state:path.resolve(flags.get('--state')||'domino-agent-state')}}
function validate(d,cfg){if(d?.schema!=='domino-evidence/1'||d.mode!==(cfg.fixture?'FIXTURE':'LIVE_GATEWAY_UNATTESTED')||(!cfg.fixture&&d.repo!==cfg.repo)||!Array.isArray(d.tasks)||!d.tasks.length||d.inputHash!==hash(JSON.stringify(d.tasks)))throw Error('Invalid report or provenance category.');
 const a=d.analysis;verifySchedule(d.tasks,a.baseline);verifySchedule(d.tasks,a.scenario,a.release);const best=a.recovery.preferred;if(best){const map=new Map(best.accelerations.map(x=>[x.id,x.days]));verifySchedule(d.tasks.map(t=>({...t,duration:t.duration-(map.get(t.id)||0)})),best.plan,a.release);if(best.gain!==a.scenario.total-best.total)throw Error('Recovery inconsistent.')}return d}
function decision(d,previous){const a=d.analysis,b=a.recovery.preferred,delta=previous?a.baseline.total-previous.analysis.baseline.total:null;const changed=previous?previous.inputHash!==d.inputHash:null;const action=changed===null?'INITIALIZE':!changed?'NO_CHANGE':delta>0?'REVIEW_DELAY':delta<0?'REVIEW_IMPROVEMENT':'REVIEW_SCOPE_CHANGE';
 return {schema:'domino-decision/1',capturedAt:d.capturedAt,mode:d.mode,repo:d.repo,inputHash:d.inputHash,previousHash:previous?.inputHash||null,action,deltaDays:delta,baselineDays:a.baseline.total,stressDays:a.scenario.total,recoveryDays:b?.total??null,variants:a.recovery.tested,changes:d.comparison?.changes||[],recommendation:action==='NO_CHANGE'?'Keep previous plan; no further action.':b?'Review this hypothetical recovery with the project owner before acting: '+b.label:'Review blocked dependencies and model assumptions.',automaticRemoteWrites:false,limits:'A deterministic simulation and advisory decision, not an empirical prediction or proof of external provenance.'};}
async function main(argv=process.argv.slice(2)){
 const cfg=parse(argv);fs.mkdirSync(cfg.state,{recursive:true});let previous=cfg.previous;
 const pointer=path.join(cfg.state,'latest.json');
 if(!previous&&fs.existsSync(pointer)){const p=read(pointer);if(typeof p.report!=='string'||!/^report-[a-f0-9]{16}\.json$/.test(p.report))throw Error('Invalid local state pointer');previous=path.join(cfg.state,p.report)}
 for(let i=0;i<cfg.cycles;i++){
  const token=crypto.randomBytes(8).toString('hex'),reportName='report-'+token+'.json',reportPath=path.join(cfg.state,reportName);
  const old=previous?validate(read(previous),cfg):null;
  const args=[path.join(__dirname,'pilot.cjs'),...(cfg.fixture?['--fixture',path.resolve(cfg.fixture)]:['--sprite','--repo',cfg.repo,'--confirm-read-only']), '--out',reportPath];
  if(previous)args.push('--previous',previous);
  const log=execFileSync(process.execPath,args,{encoding:'utf8',timeout:60000,maxBuffer:2e6,stdio:['ignore','pipe','pipe']});
  const d=validate(read(reportPath),cfg),result=decision(d,old);
  fs.writeFileSync(path.join(cfg.state,'decision-'+token+'.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  // Atomic local pointer update: never touches GitHub or external state.
  const tmp=path.join(cfg.state,'latest-'+token+'.tmp');fs.writeFileSync(tmp,JSON.stringify({report:reportName,decision:'decision-'+token+'.json'})+'\n',{flag:'wx'});fs.renameSync(tmp,pointer);previous=reportPath;
  console.log(log.trim());console.log('DOMINO DECISION | '+result.action+' | delta '+(result.deltaDays===null?'none':result.deltaDays+'d')+' | '+result.recommendation);
  if(i+1<cfg.cycles)await new Promise(r=>setTimeout(r,cfg.interval*1000));
 }
}
if(require.main===module)main().catch(e=>{console.error('STOP: '+e.message);process.exitCode=1});
module.exports={parse,decision,validate};
