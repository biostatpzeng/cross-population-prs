(function(root){
'use strict';
function assess(method,state){
 const e=method.eligibility,excluded=[],conditional=[],reasons=[],warnings=[...e.warnings];
 const train=state.data==='training',tune=state.data==='tuning'||(train&&state.tuning===true);
 // Alternative individual-level routes can meet some Table S2 requirements.
 const targetUsesSummary = method.targetData.includes('GWAS summary statistics');
 const individualAlternative = method.targetData.startsWith('Individual-level genotype and phenotype data or') && train;
 const needsTargetSummary = targetUsesSummary && !individualAlternative;
 const needsPanel = !individualAlternative && (method.targetData.includes('LD reference panel') ||
   (method.sourceData.includes('LD reference panel') && !(method.sourceData.startsWith('Individual-level genotype and phenotype data or') && state.sourceIndividual)));
 for (const [required, availability, label] of [
  [needsTargetSummary, state.gwas, 'target-population GWAS summary statistics'],
  [needsPanel, state.panel, 'an ancestry-matched LD reference panel']
 ]) {
  if (!required) continue;
  if (availability === 'unknown') conditional.push('Confirm availability of ' + label + '.');
  if (availability === 'no') excluded.push('The reviewed route requires ' + label + '.');
 }
 if(e.targetTraining&&!train)excluded.push('Requires a target model-training cohort; a tuning-only cohort cannot substitute.');
 if(e.targetTuning&&!tune)excluded.push('Requires target tuning / model-selection data.');
 if(e.sourceIndividual&&!state.sourceIndividual&&!(train&&['pooled','continuous','tree'].includes(e.ancestry)))excluded.push('Requires source or pooled individual-level training data.');
 if(e.sourceWeights&&!state.weights)excluded.push('Requires pretrained or upstream component PRS weights.');
 const available=new Set(state.resources||[]);
 for(const r of e.resources)if(!available.has(r))excluded.push('Missing additional resource: '+r+'.');
 if(state.ancestry==='discrete'&&['local','continuous','pooled','tree'].includes(e.ancestry))excluded.push('Uses '+e.ancestry+' ancestry representation, outside the selected discrete-group route.');
 if(state.ancestry==='local'&&!['local','continuous','pooled'].includes(e.ancestry))excluded.push('Does not explicitly model local/continuous ancestry or provide the selected pooled comparator.');
 if(state.ancestry==='continuous'&&!['continuous','pooled'].includes(e.ancestry))excluded.push('Does not implement the continuous-PC or pooled comparator route.');
 if(state.ancestry==='tree'&&e.ancestry!=='tree')excluded.push('Does not use a population hierarchy.');
 if(state.ancestry==='local'&&state.ancestries==='multi'&&['gaudi','sdpr-admix'].includes(method.id))conditional.push('Confirm multiway support: the reviewed implementation describes a two-ancestry setting. Not included in automatic comparison selection.');
 if(!excluded.length){
  reasons.push(e.targetTraining?'Target training data available':e.targetTuning?'Independent target tuning available':e.optionalTuning?'Can use the route without optional target tuning':'No separate target tuning required in the reviewed route');
  reasons.push(e.ancestry==='local'?'Uses local ancestry':e.ancestry==='continuous'?'Models a continuous ancestry representation':e.ancestry==='pooled'?'Pooled ancestry-diverse comparator':e.ancestry==='tree'?'Uses an ancestry hierarchy':'Matches the discrete-population route');
  if(e.resources.length)reasons.push('Selected auxiliary inputs cover the documented resource requirements');
 }
 if(method.preprint)warnings.push('Preprint evidence is provisional.');
 if(method.softwareAvailability==='unavailable')warnings.push('The cited software link is unavailable; implementation readiness is not established.');
 if(method.softwareAvailability==='not-listed')warnings.push('No public method-specific code URL was identified in the review.');
 if(method.softwareAvailability==='unconfirmed')warnings.push('Software-link availability has not been confirmed.');
 if(state.ld==='mismatch')warnings.push('Resolve LD-reference and variant harmonization mismatch before trusting estimates; method choice does not remove this issue.');
 if(state.sharing==='uncertain')warnings.push('Compare borrowing assumptions when cross-population effect sharing is uncertain. Predictive mixing weights are not genetic correlations.');
 if(state.sample==='small'&&e.targetTuning)warnings.push('With a small tuning cohort, use a leakage-free tuning design and assess selection stability.');
 const max=state.budget==='minutes'?60:state.budget==='hours'?480:Infinity;
 if(method.runtimeMinutes&&method.runtimeMinutes[1]>max)warnings.push('The upper planning estimate exceeds the selected time budget; actual runtime depends on workload and hardware.');
 return {method,excluded,conditional,reasons,warnings,status:excluded.length?'excluded':conditional.length?'conditional':'eligible'};
}
function select(methods,state){
 const rows=methods.map(m=>assess(m,state));
 function order(a,b){
  const ready=x=>x.method.softwareAvailability==='available'?0:x.method.softwareAvailability==='unavailable'?2:1;
  const lang=x=>!state.language||x.method.languages.includes(state.language)?0:1;
  const time=x=>x.method.runtimeMinutes?x.method.runtimeMinutes[1]:Infinity;
  if(state.order==='name')return a.method.name.localeCompare(b.method.name);
  if(state.order==='runtime')return time(a)-time(b)||a.method.name.localeCompare(b.method.name);
  const max=state.budget==='minutes'?60:state.budget==='hours'?480:Infinity;
  const budget=x=>time(x)>max?1:0;
  return ready(a)-ready(b)||lang(a)-lang(b)||budget(a)-budget(b)||a.method.name.localeCompare(b.method.name);
 }
 return {eligible:rows.filter(r=>r.status==='eligible').sort(order),conditional:rows.filter(r=>r.status==='conditional').sort(order),excluded:rows.filter(r=>r.status==='excluded')};
}
const fields=[['familyName','Method family',null],['idea','Core idea',null],['sourceData','Source-population data',1],['targetData','Target-population data',1],['additional','Additional resources',2],['variants','Variant scope',2],['sharing','Effect sharing & genetic correlation',3],['ld','LD & MAF handling',4],['ancestry','Ancestry representation',5],['tuning','Target tuning',6],['unit','Execution unit',7],['compute','Computational burden',7],['software','Software URL / availability',7],['languages','Documented language / runtime',7],['cohort','Original-study target cohort',null],['phenotypes','Original-study phenotypes',null],['comparators','Original-study comparators',null],['metrics','Original-study evaluation metrics',null],['findings','Original-study findings',null],['doi','Original publication DOI',null],['benchmarkCount','Exact method mentions in benchmark studies',null]];
function value(m,key){if(key==='software')return (m.software||'Not listed')+' ['+m.softwareAvailability+']';if(key==='languages')return m.languages.join(', ')||'Not recorded';return String(m[key]??'')}
function delimited(rows,sep){const cell=v=>'"'+String(v??'').replace(/^([=+@-])/,'\u0027$1').replace(/"/g,'""')+'"';return '\ufeff'+rows.map(r=>r.map(cell).join(sep)).join('\r\n')}
function markdown(rows){const cell=v=>String(v??'').replace(/\|/g,'\\|').replace(/\r?\n/g,'<br>');return rows.map((r,i)=>'| '+r.map(cell).join(' | ')+' |'+(i===0?'\n| '+r.map(()=>'---').join(' | ')+' |':'')).join('\n')}
function compareRows(ms){return [['Comparison item',...ms.map(m=>m.name)],...fields.map(([k,t])=>[t,...ms.map(m=>value(m,k))])];}
function bib(ms){const seen=new Set();return ms.filter(m=>!seen.has(m.doi)&&seen.add(m.doi)).map(m=>{const clean=s=>String(s||'').replace(/[{}]/g,'').replace(/\s+/g,' ');return '@'+(m.preprint?'misc':'article')+'{'+m.id.replace(/-/g,'')+m.year+',\n  title = {'+clean(m.paperTitle||m.study)+'},\n'+(m.paperAuthors?.length?'  author = {'+m.paperAuthors.map(clean).join(' and ')+'},\n':'')+'  year = {'+m.year+'},\n  doi = {'+m.doi+'},\n  url = {https://doi.org/'+m.doi+'}'+(m.preprint?',\n  howpublished = {'+clean(m.journal)+'},\n  note = {Preprint}':',\n  journal = {'+clean(m.journal)+'}')+'\n}'}).join('\n\n')}
root.PRSDecision={assess,select,fields,value,delimited,markdown,compareRows,bib};
if(typeof module!=='undefined')module.exports=root.PRSDecision;
})(typeof window!=='undefined'?window:globalThis);
