'use strict';
(() => {
 const data=window.PRS_DATA,engine=window.PRSDecision;if(!data||!engine)return;
 const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const base=document.body.dataset.base||'',methods=new Map(data.methods.map(m=>[m.id,m]));
 const params=new URLSearchParams(location.search);let selected=[];
 const storage=(kind,key,fallback)=>{try{return JSON.parse((kind==='local'?localStorage:sessionStorage).getItem(key))??fallback}catch{return fallback}};
 const persist=(kind,key,value)=>{try{(kind==='local'?localStorage:sessionStorage).setItem(key,JSON.stringify(value));return true}catch{return false}};
 const updateURL=p=>history.replaceState(null,'',location.pathname+(p.size?'?'+p:'')+location.hash);
 function download(name,text,type='text/plain;charset=utf-8'){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}
 function setOptions(id,key,fallback=''){const v=params.get(key)||fallback;$(id).value=v;if($(id).value!==v)$(id).value=fallback}
 const nav=$('.nav-toggle');nav?.addEventListener('click',()=>{const open=nav.getAttribute('aria-expanded')!=='true';nav.setAttribute('aria-expanded',String(open));$('#navigation').classList.toggle('open',open)});
 $$('form').forEach(f=>f.addEventListener('submit',e=>e.preventDefault()));
 selected=storage('session','prs-compare',[]).filter(id=>methods.has(id)).slice(0,4);
 if($('#comparison')&&params.has('methods'))selected=params.get('methods').split(',').filter((id,i,a)=>methods.has(id)&&a.indexOf(id)===i).slice(0,4);
 function updateSelection(){persist('session','prs-compare',selected);$$('[data-compare]').forEach(el=>el.checked=selected.includes(el.dataset.compare));$('#compare-tray').hidden=!selected.length||!!$('#comparison');if($('#wizard-compare')) $('#wizard-compare').disabled=!selected.length;$('#compare-count').textContent=selected.length+' of 4 selected';$('#compare-go').href=base+'compare.html?methods='+selected.map(encodeURIComponent).join(',')}
 function bindCompare(){$$('[data-compare]').forEach(el=>{if(el.dataset.bound)return;el.dataset.bound='true';el.addEventListener('change',()=>{if(el.checked&&!selected.includes(el.dataset.compare)){if(selected.length>=4){el.checked=false;$('#compare-message').textContent='Choose at most four methods. Remove a selected method first.';return}selected.push(el.dataset.compare)}else if(!el.checked)selected=selected.filter(id=>id!==el.dataset.compare);$('#compare-message').textContent='';updateSelection()})});updateSelection()}
 $('#compare-clear').addEventListener('click',()=>{selected=[];updateSelection()});bindCompare();

 if($('#method-list')){
  const controls=[['#method-search','q'],['#family-filter','family'],['#tuning-filter','tuning'],['#status-filter','status'],['#sort-methods','sort','family'],['#target-filter','target'],['#ancestry-filter','ancestry'],['#code-filter','code'],['#language-filter','language'],['#unit-filter','unit'],['#compute-filter','compute']];
  controls.forEach(([id,key,fallback])=>setOptions(id,key,fallback||''));const rows=$$('[data-method]');let filtered=[];
  function filter(){const v=Object.fromEntries(controls.map(([id,key])=>[key,$(id).value])),q=v.q.trim().toLowerCase().replace(/[–—]/g,'-');filtered=[];
   for(const row of rows){const m=methods.get(row.dataset.method),e=m.eligibility;
    const hay=[m.name,m.idea,m.familyName,m.sourceData,m.targetData,m.additional,m.ancestry,m.variants,m.strategy,m.sharing,m.compute,m.unit,m.languages.join(' ')].join(' ').toLowerCase().replace(/[–—]/g,'-');
    const target=!v.target||(v.target==='summary'&&e.summaryRoute&&!e.targetTuning)||(v.target==='tuning'&&e.targetTuning)||(v.target==='training'&&e.targetTraining)||(v.target==='flexible'&&e.flexibleTraining);
    const time=!v.compute||(v.compute==='minutes'&&m.runtimeMinutes&&m.runtimeMinutes[1]<=60)||(v.compute==='hours'&&m.runtimeMinutes&&m.runtimeMinutes[1]<=480)||(v.compute==='hpc'&&m.runtimeMinutes&&m.runtimeMinutes[1]>480)||(v.compute==='unknown'&&!m.runtimeMinutes);
    const show=(!q||q.split(/\s+/).every(w=>hay.includes(w)))&&(!v.family||m.family===v.family)&&(!v.tuning||m.tuningClass===v.tuning)&&(!v.status||(v.status==='preprint'?m.preprint:!m.preprint))&&target&&(!v.ancestry||e.ancestry===v.ancestry)&&(!v.code||m.softwareAvailability===v.code)&&(!v.language||m.languages.includes(v.language))&&(!v.unit||m.executionTags.includes(v.unit))&&time;
    row.hidden=!show;if(show)filtered.push(m);
   }
   const order=rows.slice();if(v.sort==='name')order.sort((a,b)=>methods.get(a.dataset.method).name.localeCompare(methods.get(b.dataset.method).name));if(['newest','oldest'].includes(v.sort))order.sort((a,b)=>(methods.get(a.dataset.method).year-methods.get(b.dataset.method).year)*(v.sort==='newest'?-1:1));order.forEach(r=>$('#method-list').appendChild(r));
   filtered=order.filter(r=>!r.hidden).map(r=>methods.get(r.dataset.method));$('#method-count').textContent=filtered.length+' of 68 methods';$('#methods-empty').hidden=filtered.length>0;
   const p=new URLSearchParams();for(const [id,key,fallback]of controls)if($(id).value&&$(id).value!==(fallback||''))p.set(key,$(id).value);updateURL(p);
  }
  controls.forEach(([id])=>$(id).addEventListener(id==='#method-search'?'input':'change',filter));$('#reset-methods').onclick=()=>{controls.forEach(([id,key,fallback])=>$(id).value=fallback||'');filter()};filter();
  $('#export-methods-tsv').onclick=()=>download('cross-population-prs-filtered-methods.tsv',engine.delimited([['Method',...engine.fields.map(f=>f[1])],...filtered.map(m=>[m.name,...engine.fields.map(([k])=>engine.value(m,k))])],'\t'),'text/tab-separated-values;charset=utf-8');
  $('#export-methods-bib').onclick=()=>download('cross-population-prs-filtered-publications.bib',engine.bib(filtered),'application/x-bibtex;charset=utf-8');
 }

 if($('#comparison')){
  const presets=[['Summary-data routes',['prs-csx-auto','jointprs-auto','sdprx','mixprs']],['Local-ancestry models & comparator',['gaudi','haudi','sdpr-admix','splendid']],['Target-tuned and functional routes',['prs-csx','bridgeprs','polypred-s','prism']]];let difference=false;
  function render(){updateSelection();const chosen=selected.map(id=>methods.get(id));let out='<div class="compare-presets"><h2>Start from a review-based comparison</h2><p class="small">Presets illustrate input and modeling differences; they are not a ranking. Confirm local-ancestry dimensionality and all resources.</p><div>'+presets.map(([t,ids],i)=>'<button class="preset-button" data-preset="'+i+'">'+esc(t)+'</button>').join('')+'</div></div>';
   if(chosen.length){out+='<div class="comparison-toolbar"><span>'+chosen.length+' methods · Scroll retains dimension labels</span><div class="toolbar-actions"><label class="tick-control"><input type="checkbox" id="compare-differences" '+(difference?'checked':'')+'>Highlight differing rows</label><button class="text-button" id="compare-csv">CSV ↓</button><button class="text-button" id="compare-md">Markdown ↓</button><button class="text-button" id="print-comparison">Print ↗</button></div></div><div class="comparison-scroll" tabindex="0" role="region" aria-label="Method comparison table"><table class="comparison-table"><thead><tr><th scope="col">Dimension</th>'+chosen.map(m=>'<th scope="col"><a href="methods/'+m.id+'.html">'+esc(m.name)+'</a><span class="tag '+(m.preprint?'preprint':'')+'">'+m.status+'</span><button class="compare-remove" data-remove="'+m.id+'">Remove '+esc(m.name)+'</button></th>').join('')+'</tr></thead><tbody>';
    for(const [key,title,dim]of engine.fields){const different=new Set(chosen.map(m=>engine.value(m,key))).size>1;out+='<tr data-different="'+different+'" class="'+(difference&&different?'difference-row':difference?'same-row':'')+'"><th scope="row">'+(dim?'<span class="dim-badge">Dim '+dim+'</span> ':'')+title+'</th>'+chosen.map(m=>{let content=esc(engine.value(m,key));
      if(key==='software')content=m.softwareAvailability==='available'?'<a href="'+esc(m.software)+'">Author software ↗</a><span class="cell-note">Available at source check</span>':m.softwareAvailability==='unavailable'?'<span class="availability-unavailable">Unavailable (HTTP 404)</span><span class="cell-note">'+esc(m.software)+'</span>':m.software?'<a href="'+esc(m.software)+'">Cited software ↗</a><span class="cell-note">Availability unconfirmed</span>':'Not listed in the review';
      if(key==='doi')content='<a href="https://doi.org/'+esc(m.doi)+'">'+esc(m.doi)+' ↗</a>';
      if(key==='findings')content='<span class="cell-note">Original-study results; see cohort, traits, comparators and metrics above. Not a cross-study ranking.</span>'+content;return '<td>'+content+'</td>'}).join('')+'</tr>';
    }out+='</tbody></table></div><p class="context-note">Runtime ranges marked † are planning estimates, not website measurements. Published runtime and memory reports retain their original workload. Languages are not a complete dependency list.</p>';
   }else out+='<div class="comparison-empty"><h2>No methods selected.</h2><p>Use a preset above or select up to four directory entries.</p><a class="button" href="methods.html">Choose methods →</a></div>';
   $('#comparison').innerHTML=out;$$('[data-preset]').forEach(b=>b.onclick=()=>{selected=presets[+b.dataset.preset][1];updateURL(new URLSearchParams({methods:selected.join(',')}));render()});
   $$('[data-remove]').forEach(b=>b.onclick=()=>{selected=selected.filter(id=>id!==b.dataset.remove);updateURL(new URLSearchParams({methods:selected.join(',')}));render()});
   $('#compare-differences')?.addEventListener('change',e=>{difference=e.target.checked;$$('[data-different]').forEach(r=>r.className=difference?(r.dataset.different==='true'?'difference-row':'same-row'):'')});
   $('#compare-csv')?.addEventListener('click',()=>download('cross-population-prs-comparison.csv',engine.delimited(engine.compareRows(chosen),','),'text/csv;charset=utf-8'));
   $('#compare-md')?.addEventListener('click',()=>download('cross-population-prs-comparison.md','# Cross-population PRS comparison\n\n'+engine.markdown(engine.compareRows(chosen))+'\n\nPlanning estimates are not measured runtimes; study findings are not a universal ranking.\n'));
   $('#print-comparison')?.addEventListener('click',()=>window.print());
  }render();
 }

 if($('#evidence-search')){
  const controls=[['#evidence-search','q'],['#evidence-ancestry','ancestry'],['#evidence-metric','metric'],['#evidence-year','year'],['#evidence-method','method'],['#evidence-publication','publication'],['#evidence-setting','setting']];controls.forEach(([id,key])=>setOptions(id,key));let filtered=[];
  function filter(){const q=$('#evidence-search').value.trim().toLowerCase(),a=$('#evidence-ancestry').value,metric=$('#evidence-metric').value,year=$('#evidence-year').value,method=$('#evidence-method').value;filtered=[];
   $$('[data-evidence]').forEach(el=>{const b=data.benchmarks[+el.dataset.evidence];
    const setting=$('#evidence-setting').value, publication=$('#evidence-publication').value;
    const ancestry=setting==='cohort'?b.cohortAncestry:setting==='simulation'?b.simulationAncestry:b.ancestryTags;
    const show=ancestry.length>0 && (!publication || publication===b.publicationType) && (!q||q.split(/\s+/).every(w=>[b.study,b.methods,b.comparators,b.cohort,b.phenotypes,b.metrics,b.findings].join(' ').toLowerCase().includes(w)))&&(!a||ancestry.includes(a))&&(!metric||b.metricTags.includes(metric))&&(!year||String(b.year)===year)&&(!method||b.methodIds.includes(method));el.hidden=!show;if(show)filtered.push(b)});
   $('#evidence-count').textContent=filtered.length+' of 37 studies'+(method?' · Exact method: '+methods.get(method).name:'');$('#evidence-empty').hidden=filtered.length>0;$('#evidence-empty').textContent=metric==='utility'?'No decision-curve or net-benefit metrics are recorded in the reviewed metric records. This does not establish absence in the original literature.':'No studies match these conditions. Reset filters to inspect the complete snapshot.';
   const p=new URLSearchParams();controls.forEach(([id,key])=>{if($(id).value)p.set(key,$(id).value)});updateURL(p);
  }controls.forEach(([id])=>$(id).addEventListener(id==='#evidence-search'?'input':'change',filter));$('#evidence-reset').onclick=()=>{controls.forEach(([id])=>$(id).value='');filter()};filter();
  function openLinkedStudy() {
   const study = document.getElementById(location.hash.slice(1));
   if (study?.matches('details[data-evidence]') && !study.hidden) study.open = true;
  }
  openLinkedStudy();
  window.addEventListener('hashchange', openLinkedStudy);
  $('#evidence-export').onclick=()=>download('cross-population-prs-filtered-evidence.tsv',engine.delimited([['Year','Study','DOI','Cohort','Traits','Methods','Comparators','Metrics','Findings','Observed cohort ancestry','Simulation ancestry','Publication type','Reviewed methods named in findings'],...filtered.map(b=>[b.year,b.study,b.doi,b.cohort,b.phenotypes,b.methods,b.comparators,b.metrics,b.findings,b.cohortAncestry.join(', '),b.simulationAncestry.join(', '),b.publicationType,b.summaryMethodIds.map(id=>methods.get(id).name).join(', ')])],'\t'),'text/tab-separated-values;charset=utf-8');
 }
 if ($('#original-search')) {
  const search = $('#original-search'), method = $('#original-method');
  setOptions('#original-method','method');
  search.value = params.get('q') || '';
  function filterOriginal() {
   const words = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
   let papers = 0, comparisons = 0;
   for (const paper of $$('.original-paper')) {
    const title = paper.querySelector('summary strong').textContent;
    const citation = paper.querySelector('.evidence-body > a').textContent;
    let matches = 0;
    for (const row of paper.querySelectorAll('[data-original-method]')) {
     const text = [title,citation,row.textContent].join(' ').toLowerCase();
     row.hidden = (method.value && method.value !== row.dataset.originalMethod) || !words.every(w => text.includes(w));
     if (!row.hidden) matches++;
    }
    paper.hidden = matches === 0;
    if (method.value && matches) paper.open = true;
    if (matches) papers++;
    comparisons += matches;
   }
   $('#original-count').textContent = papers + (papers===1?' paper':' papers') + ' · ' + comparisons + (comparisons===1?' method comparison':' method comparisons');
   $('#original-empty').hidden = comparisons > 0;
   const query = new URLSearchParams();
   if (method.value) query.set('method',method.value);
   if (search.value) query.set('q',search.value);
   updateURL(query);
  }
  search.addEventListener('input',filterOriginal);
  method.addEventListener('change',filterOriginal);
  filterOriginal();
 }
 if($('#literature-search')){
  const lib=new Map(data.library.map(r=>[r.doi,r])),controls=[['#literature-search','q'],['#literature-category','category'],['#literature-year','year']];controls.forEach(([id,key])=>setOptions(id,key));
  function filter(){const q=$('#literature-search').value.trim().toLowerCase(),cat=$('#literature-category').value,year=$('#literature-year').value;let n=0;$$('[data-literature]').forEach(el=>{const r=lib.get(el.dataset.literature),show=(!q||q.split(/\s+/).every(w=>[r.title,r.journal,r.doi].join(' ').toLowerCase().includes(w)))&&(!cat||r.category===cat)&&(!year||String(r.year)===year);el.hidden=!show;if(show)n++});$('#literature-count').textContent=n+' of 440 publications';$('#literature-empty').hidden=n!==0;const p=new URLSearchParams();controls.forEach(([id,key])=>{if($(id).value)p.set(key,$(id).value)});updateURL(p)}controls.forEach(([id])=>$(id).addEventListener(id==='#literature-search'?'input':'change',filter));filter();
 }

 if($('#wizard-form')){
  const defaults={data:'summary',tuning:false,sourceIndividual:false,weights:false,gwas:'unknown',panel:'unknown',ancestry:'discrete',ancestries:'two',resources:[],sample:'unspecified',sharing:'unspecified',ld:'matched',budget:'any',language:'',order:'practical'};
  const ids={data:'wizard-data',tuning:'wizard-tuning',sourceIndividual:'wizard-source',weights:'wizard-weights',gwas:'wizard-gwas',panel:'wizard-panel',ancestry:'wizard-ancestry',ancestries:'wizard-ancestries',sample:'wizard-sample',sharing:'wizard-sharing',ld:'wizard-ld',budget:'wizard-budget',language:'wizard-language',order:'wizard-order'};let state={...defaults},result;
  function read(){const s={};for(const [k,id]of Object.entries(ids)){const el=$('#'+id);s[k]=el.type==='checkbox'?el.checked:el.value}s.resources=$$('[name="wizard-resource"]:checked').map(e=>e.value);return s}
  function write(s){for(const [k,id]of Object.entries(ids)){const el=$('#'+id);if(el.type==='checkbox')el.checked=!!s[k];else{el.value=s[k]??defaults[k];if(!el.value&&defaults[k])el.value=defaults[k]}}$$('[name="wizard-resource"]').forEach(el=>el.checked=(s.resources||[]).includes(el.value))}
  for(const k of Object.keys(ids)){const v=params.get('w_'+k);if(v!==null)state[k]=typeof defaults[k]==='boolean'?v==='1':v}if(params.has('w_resources'))state.resources=params.get('w_resources').split(',').filter(k=>k in data.resources);write(state);
  function studyGuidance(eligible, state) {
   const groups = [];
   function add(label, names) {
    const matches = eligible.filter(row => names.includes(row.method.name));
    if (matches.length) groups.push('<li>' + label + ' · ' + matches.map(({method}) =>
     '<a href="methods/' + method.id + '.html">' + esc(method.name) + '</a>').join(', ') + '</li>');
   }
   if (state.ancestry === 'local') {
    add('Local-ancestry models in the admixed-cohort example', ['HAUDI','Combine-R','Combine-S','slaPRS','SDPR_admix','GAUDI']);
    add('Continuous or pooled comparators', ['SPLENDID','iPGS']);
   } else {
    if (state.budget === 'minutes' || state.sample === 'small' || state.sharing === 'shared')
     add('Transfer approaches to compare with limited resources or a small target sample', ['TL-Multi','PTL-PRS','TL-GDES','BridgePRS']);
    if (state.resources.includes('annotations') && state.ld === 'mismatch')
     add('Annotation-informed approaches for divergent LD patterns', ['SBayesRC','PolyPred','PolyPred-S','PolyPred-P','PRISM']);
    if (state.budget !== 'minutes' || state.sample === 'adequate' || state.sharing === 'uncertain')
     add('Joint or ensemble models to benchmark when resources permit', ['PRS-CSx','PRS-CSx-auto','JointPRS-auto','MIXPRS','CT-SLEB','PROSPER']);
   }
   return groups.length ? '<h3>Comparisons suggested by Figure 2</h3><ul>' + groups.join('') + '</ul>' : '';
  }
  function card(row){const m=row.method;return '<article class="wizard-candidate" data-candidate="'+m.id+'"><div class="method-titleline"><a href="methods/'+m.id+'.html">'+esc(m.name)+'</a>'+(m.preprint?'<span class="tag preprint">Preprint</span>':'')+'</div><p>'+esc(m.idea)+'</p><h4>Why it passes</h4><ul>'+row.reasons.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'+(row.conditional.length?'<div class="candidate-caution">'+row.conditional.map(esc).join('<br>')+'</div>':'')+(row.warnings.length?'<details><summary>Assumptions & cautions ('+row.warnings.length+')</summary><ul>'+row.warnings.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></details>':'')+'<p class="small">'+esc(m.runtimeEstimate)+'<br>'+esc(m.languages.join(', ')||'Language not recorded')+' · Code: '+esc(m.softwareAvailability)+'</p><label class="compare-checkbox"><input type="checkbox" data-compare="'+m.id+'"><span>Add to comparison</span></label></article>'}
  function update(){state=read();$('#training-tuning-control').hidden=state.data!=='training';$('#wizard-ancestries').closest('label').hidden=state.ancestry!=='local';result=engine.select(data.methods,state);
   $('#wizard-summary').innerHTML='<strong>'+result.eligible.length+' eligible</strong><span>'+result.conditional.length+' conditional</span><span>'+result.excluded.length+' excluded</span>'+(state.ld==='mismatch'?'<p class="candidate-caution">LD compatibility is unresolved. Eligibility does not imply readiness to run or valid transfer.</p>':'');
   $('#wizard-results').innerHTML=result.eligible.map(card).join('')||'<p class="empty-state">No method passes these gates. Review the exclusions or change available resources.</p>';$('#wizard-conditional').hidden=!result.conditional.length;$('#wizard-conditional-list').innerHTML=result.conditional.map(card).join('');
   $('#wizard-excluded-title').textContent=result.excluded.length+' excluded methods: inspect the reasons';$('#wizard-excluded').innerHTML=result.excluded.map(r=>'<div class="exclusion-row"><a href="methods/'+r.method.id+'.html">'+esc(r.method.name)+'</a><ul>'+r.excluded.map(x=>'<li>'+esc(x.replace(/Missing additional resource: (\w+)\./,(_,k)=>'Missing resource: '+(data.resources[k]||k)+'.'))+'</li>').join('')+'</ul></div>').join('');
   $('#study-guidance').innerHTML=studyGuidance(result.eligible,state);bindCompare();const p=new URLSearchParams();for(const [k,v]of Object.entries(state)){if(k==='resources'){if(v.length)p.set('w_resources',v.join(','))}else if(v!==defaults[k])p.set('w_'+k,typeof v==='boolean'?(v?'1':'0'):v)}updateURL(p);
  }
  $('#wizard-form').addEventListener('change',update);$('#wizard-reset').onclick=()=>{write(defaults);update()};$('#wizard-compare').onclick=()=>{const ids=selected;const a=document.createElement('a');a.href='compare.html?methods='+ids.join(',');document.body.appendChild(a);a.click();a.remove()};
  $('#wizard-export').onclick=()=>download('cross-population-prs-selection-report.md','# Cross-population PRS selection report\n\nReview snapshot: '+data.cutoff+'\nWebsite: '+data.reviewCitation.url+'\n\n## Conditions\n'+Object.entries(state).map(([k,v])=>'- '+k+': '+(Array.isArray(v)?v.map(x=>data.resources[x]).join('; '):v)).join('\n')+'\n\n## Eligible methods (display order, not accuracy ranking)\n'+result.eligible.map(r=>'### '+r.method.name+'\n'+r.reasons.map(x=>'- '+x).join('\n')+'\n'+r.warnings.map(x=>'- Caution: '+x).join('\n')+'\nSource: https://doi.org/'+r.method.doi).join('\n\n')+'\n\n## Conditional\n'+result.conditional.map(r=>'- '+r.method.name+': '+r.conditional.join('; ')).join('\n')+'\n\n## Excluded\n'+result.excluded.map(r=>'- '+r.method.name+': '+r.excluded.join('; ')).join('\n'));
  const cases={eas:{...defaults,gwas:'yes',panel:'yes',budget:'minutes'},afr:{...defaults,gwas:'yes',panel:'yes',data:'tuning',sourceIndividual:false,resources:['annotations'],sample:'small',ld:'mismatch',sharing:'uncertain'},admixed:{...defaults,data:'training',tuning:true,sourceIndividual:true,ancestry:'local',ancestries:'multi',budget:'hours'},
   scores:{...defaults,data:'tuning',weights:true,gwas:'no',panel:'no'},
   family:{...defaults,data:'training',weights:true,gwas:'no',panel:'no',resources:['family','prevalence']},
   rare:{...defaults,data:'training',tuning:true,sourceIndividual:true,resources:['annotations','rare']},
   functional:{...defaults,gwas:'yes',panel:'yes',resources:['annotations']}
  };
  $$('[data-load-case]').forEach(b=>b.onclick=()=>{write(cases[b.dataset.loadCase]);update();$('#wizard').scrollIntoView({behavior:'smooth'});$('#wizard-data').focus({preventScroll:true})});const tabs=$$('[data-case-tab]');function showCase(id,focus=false){tabs.forEach(t=>{const yes=t.dataset.caseTab===id;t.setAttribute('aria-selected',String(yes));t.tabIndex=yes?0:-1;$('#case-'+t.dataset.caseTab).hidden=!yes;if(yes&&focus)t.focus()})}tabs.forEach((t,i)=>{t.onclick=()=>showCase(t.dataset.caseTab);t.onkeydown=e=>{if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;showCase(tabs[n].dataset.caseTab,true)}}});update();
 }

 if($('[data-checklist]')){
  const checks=$$('[data-checklist]');let saved=storage('local','prs-checklist-v2',{});checks.forEach(c=>c.checked=!!saved[c.dataset.checklist]);
  function save(){saved=Object.fromEntries(checks.map(c=>[c.dataset.checklist,c.checked]));const ok=persist('local','prs-checklist-v2',saved);$('#checklist-progress').textContent=checks.filter(c=>c.checked).length+' of '+checks.length+' completed';$('#checklist-storage').textContent=ok?'Saved only in this browser on this device. Export a copy for your study record.':'Browser storage is unavailable. Export the checklist to preserve progress.'}checks.forEach(c=>c.addEventListener('change',save));save();
  function contents(){return '# Cross-population PRS reproducibility checklist\n\nSource: review Table 3 · '+data.reviewCitation.url+'\n\n'+checks.map(c=>{const p=c.closest('label');return '- ['+(c.checked?'x':' ')+'] '+p.querySelector('strong').textContent+'\n  '+p.querySelector('span>span').textContent}).join('\n\n')+'\n\nCalibration and decision-curve guidance: '+data.reviewCitation.url+'guide.html#calibration\n'}
  $('#checklist-export').onclick=()=>download('cross-population-prs-checklist.md',contents());$('#checklist-text').onclick=()=>download('cross-population-prs-checklist.txt',contents());$('#checklist-reset').onclick=()=>{checks.forEach(c=>c.checked=false);save()};
 }
 if($('[data-mechanism]')){$$('[data-mechanism]').forEach(b=>b.onclick=()=>{$$('[data-mechanism]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$$('[data-mechanisms]').forEach(s=>s.classList.toggle('mechanism-dimmed',!s.dataset.mechanisms.split(' ').includes(b.dataset.mechanism)));$('#mechanism-status').textContent='Highlighted families related to: '+b.textContent+'. All descriptions remain available.'});$('#mechanism-reset').onclick=()=>{$$('[data-mechanism]').forEach(b=>b.setAttribute('aria-pressed','false'));$$('[data-mechanisms]').forEach(s=>s.classList.remove('mechanism-dimmed'));$('#mechanism-status').textContent='All seven family descriptions are shown.'}}
 $$('[data-citation]').forEach(button=>button.onclick=async()=>{const r=data.reviewCitation,authors=r.authors;let text;
  if(button.dataset.citation==='bib')text='@unpublished{qi2026crosspopulation,\n  author = {'+authors.join(' and ')+'},\n  title = {'+r.title+'},\n  year = {2026},\n  note = {'+r.status+'},\n  url = {'+r.url+'}\n}';else if(button.dataset.citation==='ris')text='TY  - UNPB\n'+authors.map(a=>'AU  - '+a).join('\n')+'\nTI  - '+r.title+'\nPY  - 2026\nN1  - '+r.status+'\nUR  - '+r.url+'\nER  -';else text='Qi, J., Zheng, C., Yu, X., Cao, H., Hao, X., & Zeng, P. (2026). '+r.title+'. ['+r.status+']. '+r.url;
  const box=button.closest('.citation-controls'),status=box.querySelector('.citation-status'),fallback=box.querySelector('textarea');try{await navigator.clipboard.writeText(text);status.textContent='Copied. No final publication DOI is asserted.';fallback.hidden=true}catch{fallback.value=text;fallback.hidden=false;fallback.focus();fallback.select();status.textContent='Clipboard access is unavailable. Copy the selected text below.'}
 });
})();
