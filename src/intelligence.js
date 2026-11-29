import {ID,OBJECT,clean,idKey,context,validate,html as e} from './core.js';
const fieldGroups=[['Flosum__Commit_Status__c','Flosum__Deploy_Status__c','Flosum__Merge_Status__c'],['Responsavel_PR__c','Aprovador__c'],['Flosum__Branch__r.Responsavel__r.Name'],['Flosum__Branch__r.Aprovador__r.Name'],['Flosum__Branch__r.Vendor__r.Name']];
const schemaError=err=>/INVALID_FIELD|INVALID_TYPE|INSUFFICIENT_ACCESS|INVALID_FIELD_FOR_INSERT_UPDATE/.test(String(err?.message));
const readPath=(r,p)=>p.split('.').reduce((v,k)=>v?.[k],r);
const knownName=v=>ID.test(clean(v))?'':clean(v);
export async function enrichOperations(sf,records){
  const ids=[...new Set(records.map(r=>r.Id).filter(id=>ID.test(String(id))))];
  const data=new Map(), unavailable=new Set();let fields=fieldGroups.flat(), partial=false, stopped=false;
  async function read(batch,cols){
    if(stopped||!cols.length)return;
    try{
      const rows=await sf.query(`SELECT Id, ${cols.join(', ')} FROM ${OBJECT} WHERE Id IN (${batch.map(id=>`'${id}'`).join(',')})`);
      const wanted=new Set(batch.map(idKey)), seen=new Set();
      for(const r of rows){const k=idKey(r.Id);if(!wanted.has(k))continue;seen.add(k);const entry=data.get(k)||{};for(const c of cols)entry[c]=readPath(r,c);data.set(k,entry);}
      if(seen.size!==wanted.size)partial=true;
    }catch(err){
      await sf.assertContext();
      if(schemaError(err)&&cols.length>1){const m=Math.ceil(cols.length/2);await read(batch,cols.slice(0,m));await read(batch,cols.slice(m));}
      else if(schemaError(err)){unavailable.add(cols[0]);}
      else {partial=true;stopped=true;}
    }
  }
  for(let i=0;i<ids.length&&!stopped;i+=100){await read(ids.slice(i,i+100),fields);fields=fields.filter(f=>!unavailable.has(f));}
  await sf.assertContext();
  return {data,partial:partial||unavailable.size>0,unavailable:[...unavailable]};
}
export function operations(fields={}){
  return {responsible:knownName(fields['Flosum__Branch__r.Responsavel__r.Name'])||knownName(fields.Responsavel_PR__c),approver:knownName(fields['Flosum__Branch__r.Aprovador__r.Name'])||knownName(fields.Aprovador__c),vendor:knownName(fields['Flosum__Branch__r.Vendor__r.Name']),commitStatus:clean(fields.Flosum__Commit_Status__c),deployStatus:clean(fields.Flosum__Deploy_Status__c),mergeStatus:clean(fields.Flosum__Merge_Status__c)};
}
export function demoOperations(i){return {responsible:['Pessoa Demo A','Pessoa Demo B'][i%2],approver:'Aprovador Demo',vendor:['Vendor Demo A','Vendor Demo B'][i%2],commitStatus:'Committed',deployStatus:i===4?'Failed':'',mergeStatus:''};}
export const filterFields=[['squad','Squad'],['vendor','Vendor'],['responsible','Responsável'],['deployStatus','Status do deploy']];
export function matchesOperations(item,filters){return filterFields.every(([k])=>!filters[k]||(filters[k]==='__missing__'?!clean(item[k]):item[k]===filters[k]));}
export function operationalAlerts(item){const v=validate(item);const out=[...v.errors,...v.warnings];if(item.approval!=='Approved')out.push(item.approval?`Peer Review sem Approved (${item.approval}).`:'Status de aprovação indisponível.');for(const [k,label] of [['commitStatus','Commit'],['deployStatus','Deploy'],['mergeStatus','Merge']])if(/^(failed|failure|error|reject|rejected|aborted)$/i.test(item[k]||''))out.push(`${label}: ${item[k]}.`);return out;}
export function summary(items){return {reviews:items.length,branches:new Set(items.filter(i=>ID.test(i.branchId||'')).map(i=>idKey(i.branchId))).size,squads:new Set(items.map(i=>clean(i.squad).toLocaleUpperCase('pt-BR')).filter(Boolean)).size,approved:items.filter(i=>i.approval==='Approved').length,alerts:items.filter(i=>operationalAlerts(i).length).length};}
export function recordUrl(origin,kind,id){if(!ID.test(String(id))||!['branch','review'].includes(kind))throw Error('Registro Salesforce inválido.');const ctx=context(origin);return `${ctx.origin}/lightning/r/${kind==='branch'?'Flosum__Branch__c':OBJECT}/${id}/view`;}
export function filterControls(items,filters){return filterFields.map(([k,label])=>{const values=[...new Set(items.map(i=>clean(i[k])).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));return `<label>${label}<select data-ops-filter="${k}" aria-label="${label}"><option value="">Todos</option>${values.map(v=>`<option value="${e(v)}" ${filters[k]===v?'selected':''}>${e(v)}</option>`).join('')}<option value="__missing__" ${filters[k]==='__missing__'?'selected':''}>Não informado</option></select></label>`;}).join('');}
export function overview(items,chosen){const s=summary(items), c=summary(chosen);return `<div class="ops-metrics">${[[s.branches,'Branches'],[s.reviews,'Peer Reviews'],[s.squads,'Squads'],[s.approved,'PRs aprovadas'],[s.alerts,'PRs com alertas']].map(([n,l])=>`<div><b>${n}</b><span>${l}</span></div>`).join('')}</div><p class="ops-selected">Selecionadas: ${c.reviews} PR(s) · ${c.branches} branch(es) · ${c.squads} squad(s) · ${c.alerts} com alertas</p>`;}
export function alertsMarkup(items,chosen){const rows=items.filter(i=>operationalAlerts(i).length);const duplicated=chosen.length-summary(chosen).branches;const envs=new Set(chosen.map(i=>i.environment).filter(Boolean));return `${envs.size>1?'<p>Seleção contém mais de um ambiente.</p>':''}${duplicated>0?'<p>Seleção contém múltiplas PRs para uma branch; confira a consolidação.</p>':''}${rows.slice(0,20).map(i=>`<p><strong>${e(i.branchNumber||i.peerReviewName||'PR')}</strong> — ${e(operationalAlerts(i).join(' '))}</p>`).join('')}${rows.length>20?`<p>Mais ${rows.length-20} PR(s). Consulte os detalhes individuais.</p>`:''}${!rows.length?'<p>Nenhum alerta nos dados disponíveis. Não equivale a autorização de deploy.</p>':''}`;}
export function detailMarkup(i,demo){const links=demo?'':`<div class="ops-links">${[['branch',i.branchId,'Abrir Branch'],['review',i.peerReviewId,'Abrir Peer Review']].filter(([,id])=>ID.test(String(id))).map(([kind,id,label])=>`<button class="btn small" data-record-kind="${kind}" data-record-id="${e(id)}">${label} ↗</button>`).join('')}</div>`;return `<section class="ops-detail"><h2>Informações operacionais</h2><dl>${[['Ambiente',i.environment],['Aprovação',i.approval],['Responsável',i.responsible],['Aprovador',i.approver],['Vendor',i.vendor],['Commit',i.commitStatus],['Deploy',i.deployStatus],['Merge',i.mergeStatus]].map(([label,val])=>`<dt>${label}</dt><dd>${e(val||'Não disponível')}</dd>`).join('')}</dl>${links}${!demo?'<p class="muted">Os registros abrem em abas inativas para preservar o popup.</p>':''}${operationalAlerts(i).length?`<div class="warning-box">${e(operationalAlerts(i).join(' '))}</div>`:''}</section>`;}
