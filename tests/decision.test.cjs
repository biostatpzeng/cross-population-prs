const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const D=require('../data/catalog.json'),E=require('../assets/decision.js');
const catalogContext={window:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/catalog.js'),'utf8'),catalogContext);
const by=Object.fromEntries(D.methods.map(m=>[m.id,m]));let checks=0;
function ok(value,message){assert.ok(value,message);checks++}
const base={data:'summary',tuning:false,sourceIndividual:false,weights:true,ancestry:'discrete',ancestries:'two',resources:[],budget:'any',language:'',order:'practical',sample:'unspecified',sharing:'unspecified',ld:'matched'};
for(const data of ['summary','tuning','training'])for(const tuning of [false,true])for(const sourceIndividual of [false,true])for(const weights of [false,true])for(const ancestry of ['discrete','local','continuous','tree'])for(const ancestries of ['two','multi'])for(const resources of [[],Object.keys(D.resources)]){
 const s={...base,data,tuning,sourceIndividual,weights,ancestry,ancestries,resources};const r=E.select(D.methods,s);
 ok(r.eligible.length+r.conditional.length+r.excluded.length===68,'Every method has exactly one disposition');
 ok(new Set([...r.eligible,...r.conditional,...r.excluded].map(x=>x.method.id)).size===68,'No duplicate dispositions');
 for(const row of r.eligible){const e=row.method.eligibility;
  ok(!e.targetTraining||data==='training','Training cannot be supplied by tuning only');
  ok(!e.targetTuning||data==='tuning'||(data==='training'&&tuning),'Tuning requirements satisfied');
  ok(e.resources.every(k=>resources.includes(k)),'Every required auxiliary resource present');
  ok(!e.sourceWeights||weights,'Upstream weights available');
  ok(!(ancestry==='local'&&ancestries==='multi'&&['gaudi','sdpr-admix'].includes(row.method.id)),'No unconfirmed threeway implementation auto-selected');
 }
}
for(const id of ['prs-csx','pssl','tl-gdes'])ok(E.assess(by[id],base).status==='excluded',id+' requires tuning');
for(const id of ['sdprx','jointprs-auto','prs-csx-auto','tl-multi'])ok(E.assess(by[id],base).status==='eligible',id+' summary/no-tuning route');
ok(E.assess(by['polypred-plus'],{...base,data:'tuning',sourceIndividual:true,resources:Object.keys(D.resources)}).status==='excluded','PolyPred+ needs training');
for(const id of ['gaudi','sdpr-admix'])ok(E.assess(by[id],{...base,data:'training',tuning:true,sourceIndividual:true,ancestry:'local',ancestries:'multi',resources:Object.keys(D.resources)}).status==='conditional','Threeway model flagged');
let covered=0;
for(const m of D.methods){ok(m.runtimeMinutes?.length===2,m.name+' runtime parsed');if(m.benchmarkCount)covered++;
 ok(m.benchmarkIds.length===m.benchmarkCount,'Method count consistent');
 for(const id of m.benchmarkIds){const b=D.benchmarks.find(x=>x.id===id);ok(b?.methodIds.includes(m.id),'Evidence link is reciprocal');ok(b.methods.split(',').map(s=>s.trim()).includes(m.name),'Full name exact match');}
}
ok(covered===15,'Exact coverage 15');ok(D.methods.length-covered===53,'53 without exact records');
ok(D.benchmarks.length===37&&D.library.length===84,'Core evidence-source bibliography preserved');
ok(new Set(D.library.map(p=>p.category)).size===2,'Bibliography is limited to method and benchmark papers');
ok(JSON.stringify(catalogContext.window.PRS_DATA)===JSON.stringify(D),'Browser catalog matches source catalog');
ok(by['pssl'].softwareAvailability==='unavailable','Known software status explicit');
ok(by['tl-gdes'].runtimeMinutes[1]===.5,'Seconds correctly normalized');
ok(!D.benchmarks.some(b=>b.cohort.includes('non-EUR')&&b.ancestryTags.includes('EUR')&&!/\bEUR\b/.test(b.cohort.replace(/non-EUR/g,''))),'non-EUR must not become EUR');
ok(E.bib([by['prs-csx'],by['prs-csx-auto']]).match(/@article/g).length===1,'BibTeX deduplicates source paper');
ok(E.delimited([['=1+1','a,b','a"b']],',').includes("'=1+1"),'Export formula-injection protection');
ok(E.markdown([['a|b'],['x\ny']]).includes('a\\|b')&&E.markdown([['a'],['x\ny']]).includes('x<br>y'),'Markdown cells escaped');
for (const [gwas, panel, expected] of [
 ['unknown','yes','conditional'], ['no','yes','excluded'], ['yes','no','excluded'], ['yes','yes','eligible']
]) ok(E.assess(by['prs-csx-auto'], {...base,gwas,panel}).status===expected,'Target GWAS and LD requirements');
ok(D.coverage.metrics.association===15,'association metrics');
ok(D.benchmarks.filter(b=>b.publicationType==='preprint').length===5,'Preprint filter');
ok(!D.benchmarks[0].cohortAncestry.includes('AFR') && D.benchmarks[0].simulationAncestry.includes('AFR'),'Vietnam observed and simulated ancestry');
ok(!D.benchmarks[0].summaryMethodIds.length,'Vietnam summary reports comparator results');
console.log(JSON.stringify({passed:checks,scenarioCombinations:384,methods:68,exactCovered:covered}));
