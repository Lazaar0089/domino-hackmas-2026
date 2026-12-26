'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'domino-release-'));
const run=(f,...args)=>execFileSync(process.execPath,[path.join(__dirname,f),...args],{encoding:'utf8'});
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
try {
 const before=path.join(dir,'before.json'),after=path.join(dir,'after.json');
 run('pilot.cjs','--fixture',path.join(__dirname,'fixtures/before.json'),'--out',before);
 run('pilot.cjs','--fixture',path.join(__dirname,'fixtures/after.json'),'--previous',before,'--out',after);
 const a=read(before),b=read(after);
 assert.equal(a.mode,'FIXTURE');assert.deepEqual([a.analysis.baseline.total,a.analysis.scenario.total,a.analysis.recovery.preferred.total,a.analysis.recovery.tested],[14,18,16,67]);
 assert.deepEqual([b.analysis.baseline.total,b.analysis.scenario.total,b.analysis.recovery.preferred.total,b.comparison.delta,b.comparison.changes.length],[17,21,19,3,1]);
 const state=path.join(dir,'agent');let first=run('agent.cjs','--fixture',path.join(__dirname,'fixtures/before.json'),'--state',state);assert.match(first,/INITIALIZE/);
 let second=run('agent.cjs','--fixture',path.join(__dirname,'fixtures/after.json'),'--state',state);assert.match(second,/REVIEW_DELAY/);
 let third=run('agent.cjs','--fixture',path.join(__dirname,'fixtures/after.json'),'--state',state);assert.match(third,/NO_CHANGE/);
 const latest=read(path.join(state,'latest.json')),dec=read(path.join(state,latest.decision));assert.equal(dec.mode,'FIXTURE');assert.equal(dec.action,'NO_CHANGE');assert.equal(dec.automaticRemoteWrites,false);
 const station=require('./station.cjs');const cfg=station.parse(['--repo','example/demo','--cloud-budget','0']);assert.equal(cfg.budget,0);assert.throws(()=>station.parse(['--repo','example/demo','--cloud-budget','1']));assert.equal(station.decide(a,b,0,new Set()),'local-only');assert.equal(station.decide(a,a,1,new Set()),'unchanged');
 assert.throws(()=>run('pilot.cjs','--local','--confirm-read-only','--out',path.join(dir,'wrong.json')),/Specify --repo/);
 const html=fs.readFileSync(path.join(__dirname,'dashboard.html'),'utf8');new Function([...html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].at(-1)[1]);
 console.log('PASS: fixture before/after, 67 variants, initial/replan/no-change decisions, budget guard, explicit repo guard, dashboard syntax. Offline synthetic inputs only.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
