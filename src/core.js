export const OBJECT = 'Flosum__Pull_Request__c';
export const TARGET_VIEW = 'Peer Reviews de Branches para UAT3/PROD';
export const ID = /^[a-zA-Z0-9]{15}(?:[a-zA-Z0-9]{3})?$/;
export const VIEW_ID = /^00B[a-zA-Z0-9]{12}(?:[a-zA-Z0-9]{3})?$/;
export const clean = v => String(v ?? '').replace(/\s+/g,' ').trim();
export const html = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const unique = a => [...new Set(a)];
export const idKey = id => String(id).slice(0,15);
export function context(url){
  const u = new URL(url);
  if(u.protocol !== 'https:' || u.port || u.username || u.password || !/^[a-z0-9-]+(?:\.sandbox)?\.(?:my\.salesforce\.com|lightning\.force\.com)$/.test(u.hostname)) throw Error('Abra a List View de Peer Reviews em uma org Salesforce Lightning autenticada.');
  return {origin:u.origin, apiHost:u.hostname.replace(/\.lightning\.force\.com$/,'.my.salesforce.com'), filter:u.searchParams.get('filterName')||'', isPeerView:u.pathname.includes(`/lightning/o/${OBJECT}/list`)};
}
export function buildQuery(ids){
  if (!ids.length || ids.length>100 || ids.some(id=>!ID.test(id))) throw Error('IDs de Peer Review inválidos.');
  return `SELECT Id, Name, Ambiente__c, Flosum__Approval_Status__c, Squad__c, Flosum__Branch__c, Flosum__Branch__r.Name, Flosum__Branch__r.Squad__r.Name, Flosum__Branch__r.Flosum__Branch_Name__c, Flosum__Branch__r.Flosum__Branch_Description__c, Flosum__Branch__r.Flosum__External_Work_ID__c FROM ${OBJECT} WHERE Id IN (${ids.map(id=>`'${id}'`).join(',')})`;
}
export function parseReference(name, external){
  name=clean(name); external=clean(external);
  const re=/(?:^|[^\p{L}\p{N}_])((?:REL_CAP_SERVICE|REL_BOT_AGENT|REL_SER|REL_CAP|PRM|CPQ|CAPTA[ÇC][ÃA]O|DIGITAL|SUSTENTA[ÇC][ÃA]O)(?:_|\s*-\s*)\d+)(?!\d)/iu;
  const found=name.match(re)?.[1];
  const ext=external.match(re)?.[1];
  if(found){
    const a=found.match(/\d+$/)?.[0], b=external.match(/^(?:\d+)$|(?:_\d+)$/)?.[0]?.replace(/^_/,'');
    return {value:found, source:'Nome da branch', warning:(ext && ext.replace(/\s*-\s*/g,'_').toUpperCase()!==found.replace(/\s*-\s*/g,'_').toUpperCase()) || (b && a!==b) ? 'Referência diverge do External Work ID. Confira.' : ''};
  }
  if(ext) return {value:ext,source:'External Work ID',warning:''};
  const generic=name.match(/(?:^|[^\p{L}\p{N}_])([\p{L}][\p{L}\p{N}]*(?:_[\p{L}][\p{L}\p{N}]*)*_\d+)(?!\d)/u)?.[1];
  if(generic) return {value:generic,source:'Padrão genérico',warning:'Prefixo não homologado. Confira a referência.'};
  if(external) return {value:external,source:'External Work ID',warning:'Referência sem prefixo reconhecido. Confira.'};
  return {value:name,source:'Nome completo (fallback)',warning:'Referência não reconhecida automaticamente.'};
}
export function normalize(record){
  const b=record.Flosum__Branch__r || {};
  const parsed=parseReference(b.Flosum__Branch_Name__c,b.Flosum__External_Work_ID__c);
  const squad=clean(b.Squad__r?.Name), prSquad=clean(record.Squad__c);
  return {peerReviewId:record.Id,peerReviewName:clean(record.Name),branchId:record.Flosum__Branch__c||null,branchNumber:clean(b.Name),branchName:clean(b.Flosum__Branch_Name__c),squad:squad||prSquad,originalSquad:squad,prSquad,reference:parsed.value,referenceSource:parsed.source,referenceWarning:parsed.warning,description:clean(b.Flosum__Branch_Description__c),externalWorkId:clean(b.Flosum__External_Work_ID__c),environment:clean(record.Ambiente__c),approval:clean(record.Flosum__Approval_Status__c),edited:false};
}
export function validate(item){
  const errors=[], warnings=[];
  if(!item.branchId || !item.branchNumber) errors.push('Branch ausente ou não acessível.');
  if(!clean(item.squad)) errors.push('Squad ausente.');
  if(!clean(item.reference)) errors.push('Referência ausente.');
  if(!clean(item.description)) errors.push('Descrição ausente.');
  if(item.referenceWarning) warnings.push(item.referenceWarning);
  if(!item.originalSquad && item.prSquad && !item.editedSquad) warnings.push('Squad obtida da Peer Review (fallback).');
  if(item.originalSquad && item.prSquad && item.originalSquad.toUpperCase()!==item.prSquad.toUpperCase() && !item.editedSquad) warnings.push('Squad da PR difere da Branch.');
  return {status:errors.length?'invalid':warnings.length?'warning':'valid',errors,warnings};
}
export function scope(items){
  const map=new Map();
  for(const item of items){
    if(validate(item).status==='invalid') throw Error('Existem registros inválidos selecionados.');
    const key=idKey(item.branchId);
    const previous=map.get(key);
    if(previous){
      if(['squad','reference','description','branchNumber'].some(k=>clean(previous[k]).toUpperCase()!==clean(item[k]).toUpperCase())) throw Error(`A branch ${item.branchNumber} possui dados divergentes entre Peer Reviews. Revise antes de gerar.`);
      previous.peerReviewIds.push(item.peerReviewId); previous.environments=unique([...previous.environments,item.environment]); previous.approvals=unique([...previous.approvals,item.approval]);
    } else map.set(key,{branchId:item.branchId,branchNumber:item.branchNumber,squad:clean(item.squad).toLocaleUpperCase('pt-BR'),reference:clean(item.reference),description:clean(item.description),peerReviewIds:[item.peerReviewId],environments:[item.environment],approvals:[item.approval]});
  }
  const groups=new Map();
  for(const item of map.values()){if(!groups.has(item.squad))groups.set(item.squad,[]);groups.get(item.squad).push(item);}
  return [...groups].map(([squad,items])=>({squad,items}));
}
const md = s=>String(s).replace(/[\\`*_{}\[\]<>#|]/g,'\\$&');
const count = n=>String(n).padStart(2,'0');
const cell = s=>{s=String(s??''); if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
export function format(groups,type='text'){
  const rows=groups.flatMap(g=>g.items);
  const plain=groups.map(g=>`${g.squad} (${count(g.items.length)})\n${g.items.map(i=>`• ${i.branchNumber} - ${i.reference} - ${i.description}`).join('\n')}`).join('\n\n');
  if(type==='markdown')return groups.map(g=>`**${md(g.squad)}** *(${count(g.items.length)})*\n${g.items.map(i=>`• **${md(i.branchNumber)}** - ${md(i.reference)} - ${md(i.description)}`).join('\n')}`).join('\n\n');
  if(type==='csv')return ['Squad;Branch;Referência;Descrição;Ambientes;Peer Reviews;Status',...rows.map(i=>[i.squad,i.branchNumber,i.reference,i.description,i.environments.join(', '),i.peerReviewIds.join(', '),i.approvals.join(', ')].map(cell).join(';'))].join('\r\n');
  if(type==='json')return JSON.stringify({totalBranches:rows.length,groups},null,2);
  if(type==='change')return `ESCOPO DA CHANGE\nAmbiente(s): ${unique(rows.flatMap(i=>i.environments)).filter(Boolean).join(', ')||'A definir'}\nTotal de branches: ${rows.length}\n\n${plain}\n\nValidação / janela / rollback: a preencher pelo responsável.`;
  if(type==='release')return `RELEASE NOTES\n${rows.length} branch(es) • ${groups.length} squad(s)\n\n${plain}`;
  return plain;
}
export function rich(groups){return groups.map(g=>`<div><strong>${html(g.squad)}</strong> <em>(${count(g.items.length)})</em><br>${g.items.map(i=>`• <strong>${html(i.branchNumber)}</strong> - ${html(i.reference)} - ${html(i.description)}`).join('<br>')}</div>`).join('<br>');}
export function resultIds(data){
  if(!Array.isArray(data.records))throw Error('Resposta da List View não reconhecida.');
  return data.records.map(r=>{
    const id=r.id||r.Id||r.columns?.find(c=>String(c.fieldNameOrPath).toLowerCase()==='id')?.value;
    if(!ID.test(String(id||'')))throw Error('A API da List View não retornou IDs confiáveis. Nenhum escopo foi gerado.');
    return id;
  });
}
