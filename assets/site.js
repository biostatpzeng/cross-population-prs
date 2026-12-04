'use strict';
(() => {
 const data=window.PRS_DATA;if(!data)return;
 const $=(s)=>document.querySelector(s),$$=(s)=>Array.from(document.querySelectorAll(s));
 const esc=(s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const methods=new Map(data.methods.map(m=>[m.id,m]));const base=document.body.dataset.base||'';
 const nav=$('.nav-toggle');nav?.addEventListener('click',()=>{const open=nav.getAttribute('aria-expanded')!=='true';nav.setAttribute('aria-expanded',String(open));$('#navigation').classList.toggle('open',open)});
 $$('form').forEach(f=>f.addEventListener('submit',e=>e.preventDefault()));
 let selected=[];try{selected=JSON.parse(sessionStorage.getItem('prs-compare')||'[]')}catch{}
 selected=selected.filter(id=>methods.has(id)).slice(0,4);
 const params=new URLSearchParams(location.search);
 if($('#comparison')&&params.has('methods'))selected=params.get('methods').split(',').filter((id,i,a)=>methods.has(id)&&a.indexOf(id)===i).slice(0,4);
 function updateSelection(){
  try{sessionStorage.setItem('prs-compare',JSON.stringify(selected))}catch{}
  $$('[data-compare]').forEach(el=>{el.checked=selected.includes(el.dataset.compare)});
  const tray=$('#compare-tray');if(tray)tray.hidden=!selected.length||!!$('#comparison');
  if($('#compare-count'))$('#compare-count').textContent=selected.length+' of 4 selected';
  if($('#compare-go'))$('#compare-go').href=base+'compare.html?methods='+selected.map(encodeURIComponent).join(',');
 }
 $$('[data-compare]').forEach(el=>el.addEventListener('change',()=>{
  if(el.checked&&!selected.includes(el.dataset.compare)){
   if(selected.length>=4){el.checked=false;$('#compare-message').textContent='Select up to four methods. Remove one to add another.';return}
   selected.push(el.dataset.compare);
  }else if(!el.checked)selected=selected.filter(id=>id!==el.dataset.compare);
  $('#compare-message').textContent='';updateSelection();
 }));
 $('#compare-clear')?.addEventListener('click',()=>{selected=[];updateSelection()});updateSelection();
 if($('#method-list')){
  const rows=$$('[data-method]'),controls=['#method-search','#family-filter','#tuning-filter','#status-filter','#sort-methods'];
  $('#method-search').value=params.get('q')||'';$('#family-filter').value=params.get('family')||'';
  $('#tuning-filter').value=params.get('tuning')||'';$('#status-filter').value=params.get('status')||'';$('#sort-methods').value=params.get('sort')||'family';
  const normalized=(s)=>String(s).toLocaleLowerCase().replace(/[–—]/g,'-');
  function filterMethods(){
   const q=normalized($('#method-search').value.trim()),family=$('#family-filter').value,tuning=$('#tuning-filter').value,status=$('#status-filter').value,sort=$('#sort-methods').value;
   let n=0;for(const row of rows){const m=methods.get(row.dataset.method);const hay=normalized([m.name,m.idea,m.familyName,m.sourceData,m.targetData,m.additional,m.ancestry,m.variants,m.strategy,m.sharing,m.language].join(' '));const show=(!q||q.split(/\s+/).every(w=>hay.includes(w)))&&(!family||m.family===family)&&(!tuning||m.tuningClass===tuning)&&(!status||(status==='preprint'?m.preprint:!m.preprint));row.hidden=!show;if(show)n++}
   const order=rows.slice();if(sort==='name')order.sort((a,b)=>methods.get(a.dataset.method).name.localeCompare(methods.get(b.dataset.method).name));if(sort==='newest'||sort==='oldest')order.sort((a,b)=>(methods.get(a.dataset.method).year-methods.get(b.dataset.method).year)*(sort==='newest'?-1:1));order.forEach(r=>$('#method-list').appendChild(r));
   $('#method-count').textContent=n+' of '+data.methods.length+' methods';$('#methods-empty').hidden=n!==0;
   const p=new URLSearchParams();if(q)p.set('q',$('#method-search').value.trim());if(family)p.set('family',family);if(tuning)p.set('tuning',tuning);if(status)p.set('status',status);if(sort!=='family')p.set('sort',sort);history.replaceState(null,'',location.pathname+(p.size?'?'+p:'')+location.hash);
  }
  controls.forEach(s=>$(s).addEventListener(s==='#method-search'?'input':'change',filterMethods));
  $('#reset-methods').addEventListener('click',()=>{controls.forEach(s=>$(s).value=s==='#sort-methods'?'family':'');filterMethods()});filterMethods();
 }
 if($('#comparison')){
  function renderCompare(){
   updateSelection();
   if(!selected.length){$('#comparison').innerHTML='<div class="comparison-empty"><h2>No methods selected yet.</h2><p>Choose up to four methods in the directory, then return here for a side-by-side comparison.</p><a class="button" href="methods.html">Choose methods →</a></div>';return}
   const fields=[['familyName','Family'],['year','Review year'],['idea','Core idea'],['sourceData','Source-population data'],['targetData','Target-population data'],['tuning','Target tuning'],['additional','Additional inputs'],['strategy','Modeling strategy'],['variants','Variant scope'],['sharing','Effect sharing & genetic correlation'],['ld','LD & MAF handling'],['ancestry','Ancestry representation'],['unit','Execution unit']];
   const chosen=selected.map(id=>methods.get(id));
   let output='<div class="comparison-toolbar"><span>'+chosen.length+' methods selected · Scroll horizontally on small screens</span><button class="text-button" id="print-comparison">Print ↗</button></div><div class="comparison-scroll" tabindex="0" role="region" aria-label="Comparison table, scroll horizontally"><table class="comparison-table"><thead><tr><th scope="col">Dimension</th>';
   output+=chosen.map(m=>'<th scope="col"><a href="methods/'+m.id+'.html">'+esc(m.name)+'</a><span class="tag '+(m.preprint?'preprint':'')+'">'+esc(m.status)+'</span><button class="compare-remove" data-remove="'+m.id+'">Remove '+esc(m.name)+'</button></th>').join('')+'</tr></thead><tbody>';
   output+=fields.map(([key,title])=>'<tr><th scope="row">'+title+'</th>'+chosen.map(m=>'<td>'+esc(m[key])+'</td>').join('')+'</tr>').join('');
   output+='<tr><th scope="row">Primary sources</th>'+chosen.map(m=>'<td><a href="https://doi.org/'+esc(m.doi)+'">Original publication ↗</a><br>'+(m.software?'<a href="'+esc(m.software)+'">Software ↗</a>':'No code URL in review')+'</td>').join('')+'</tr></tbody></table></div>';
   $('#comparison').innerHTML=output;$('#print-comparison').onclick=()=>window.print();$$('[data-remove]').forEach(b=>b.onclick=()=>{selected=selected.filter(id=>id!==b.dataset.remove);history.replaceState(null,'','compare.html?methods='+selected.join(','));renderCompare()});
  }renderCompare();
 }
 if($('#evidence-search')){
  $('#evidence-search').value=params.get('q')||'';
  function filterEvidence(){const q=$('#evidence-search').value.trim().toLowerCase(),words=q.split(/\s+/).filter(Boolean);let n=0;$$('[data-evidence]').forEach(el=>{const b=data.benchmarks[+el.dataset.evidence],show=words.every(w=>Object.values(b).join(' ').toLowerCase().includes(w));el.hidden=!show;if(show)n++});$('#evidence-count').textContent=n+' of '+data.benchmarks.length+' studies';$('#evidence-empty').hidden=n!==0;history.replaceState(null,'',location.pathname+(q?'?q='+encodeURIComponent($('#evidence-search').value.trim()):''))}
  $('#evidence-search').addEventListener('input',filterEvidence);filterEvidence();
 }
 if($('#literature-search')){
  const lib=new Map(data.library.map(r=>[r.doi,r]));$('#literature-search').value=params.get('q')||'';$('#literature-category').value=params.get('category')||'';$('#literature-year').value=params.get('year')||'';
  function filterLiterature(){const q=$('#literature-search').value.trim().toLowerCase(),cat=$('#literature-category').value,year=$('#literature-year').value;let n=0;$$('[data-literature]').forEach(el=>{const r=lib.get(el.dataset.literature),show=(!q||q.split(/\s+/).every(w=>[r.title,r.journal,r.doi].join(' ').toLowerCase().includes(w)))&&(!cat||r.category===cat)&&(!year||String(r.year)===year);el.hidden=!show;if(show)n++});$('#literature-count').textContent=n+' of '+data.library.length+' publications';$('#literature-empty').hidden=n!==0;const p=new URLSearchParams();if(q)p.set('q',$('#literature-search').value.trim());if(cat)p.set('category',cat);if(year)p.set('year',year);history.replaceState(null,'',location.pathname+(p.size?'?'+p:''))}
  $('#literature-search').addEventListener('input',filterLiterature);$('#literature-category').addEventListener('change',filterLiterature);$('#literature-year').addEventListener('change',filterLiterature);filterLiterature();
 }
})();
