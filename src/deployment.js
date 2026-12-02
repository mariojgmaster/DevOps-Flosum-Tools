import {clean,html,idKey,ID,format,rich} from './core.js';

// Deployment announcement: header and grouped body share a single source of truth.
export function deployment(groups,meta={}){
  const ordered=[...groups].sort((a,b)=>a.squad.localeCompare(b.squad,'pt-BR'));
  const rows=ordered.flatMap(g=>g.items);
  const prIds=new Set(rows.flatMap(i=>i.peerReviewIds).filter(id=>ID.test(String(id))).map(idKey));
  const environments=[...new Set(rows.flatMap(i=>i.environments).map(v=>clean(v).toLocaleUpperCase('pt-BR')))];
  const label=v=>v==='UAT'?'UAT3':v;
  const env=environments.length===1&&environments[0]?label(environments[0]):environments.length>1?environments.map(v=>label(v)||'NÃO INFORMADO').join(' / '):'NÃO INFORMADO';
  const errors=[];
  const date=String(meta.date||''),time=String(meta.time||'');
  let validDate=false;
  if(/^\d{4}-\d{2}-\d{2}$/.test(date)&&!date.startsWith('0000')){const d=new Date(date+'T00:00:00Z');validDate=Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===date;}
  if(!validDate)errors.push('Informe uma data de implantação válida.');
  const validTime=/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
  if(!validTime)errors.push('Informe o horário de implantação.');
  if(environments.length!==1||!environments[0])errors.push('Selecione PRs de um único ambiente informado para este modelo.');
  if(!rows.length||!prIds.size)errors.push('Selecione Peer Reviews válidas.');
  const dateLabel=validDate?date.split('-').reverse().join('/'):'A preencher';
  const values=[['Data',dateLabel],['Horário',validTime?time:'A preencher'],['Ambiente',env],['Ferramenta','FLOSUM'],['Quantidade de PRs',String(prIds.size)]];
  const text=['ESCOPO DE IMPLANTAÇÃO','',...values.map(([k,v])=>k+': '+v),'',format(ordered)].join('\n');
  const markup='<div><strong>ESCOPO DE IMPLANTAÇÃO</strong><br><br>'+values.map(([k,v])=>html(k)+': <strong>'+html(v)+'</strong>').join('<br>')+'<br><br>'+rich(ordered)+'</div>';
  return {text,html:markup,errors,prCount:prIds.size,branchCount:rows.length,environment:env};
}
