import {OBJECT,ID,VIEW_ID,context,buildQuery,resultIds,unique,idKey} from './core.js';
const SUPPORTED = [63,64,65,66,67,62,61,60];
export class Salesforce {
  #token; #store; #org; #tabId; #origin;
  constructor(tabId){this.#tabId=tabId;}
  async connect(){
    this.#token=undefined;this.version=undefined;
    const tab=await chrome.tabs.get(this.#tabId);
    const ctx=context(tab.url); this.ctx=ctx; this.#origin=ctx.origin;
    const stores=await chrome.cookies.getAllCookieStores();
    const store=stores.find(s=>s.tabIds.includes(this.#tabId));
    if(!store)throw Error('Não foi possível identificar o contexto de cookies da aba Salesforce.');
    this.#store=store.id;
    const auth=await chrome.cookies.get({url:`https://${ctx.apiHost}/`,name:'sid',storeId:this.#store});
    const page=await chrome.cookies.get({url:ctx.origin+'/',name:'sid',storeId:this.#store});
    const org=auth?.value?.split('!')[0];
    if(!auth?.secure||!auth.value.includes('!')||!/^00D[a-zA-Z0-9]{12}(?:[a-zA-Z0-9]{3})?$/.test(org||''))throw Error('Sessão REST não encontrada no host Salesforce correspondente. Abra o My Domain da org em outra aba, autentique-se se necessário e tente novamente.');
    if(page?.value?.includes('!') && idKey(page.value.split('!')[0])!==idKey(org))throw Error('Sessões Salesforce divergentes. A conexão foi bloqueada.');
    this.#token=auth.value;this.#org=org;
    const versions=await this.get('/services/data/');
    const v=SUPPORTED.find(v=>versions.some(x=>Number(x.version)===v));
    if(!v)throw Error('Nenhuma versão de API prevista pelo MVP está disponível (v60–v67).');
    this.version=`v${v}.0`;
    // An authenticated, object-specific read verifies actual REST access, not just cookie presence.
    await this.query(`SELECT Id FROM ${OBJECT} LIMIT 1`);
    const identity={orgName:ctx.apiHost,userName:'Usuário autenticado',orgType:ctx.apiHost.includes('.sandbox.')?'Sandbox':'Não confirmado',orgId:org,instanceName:null,releaseVersion:null,userId:null,username:null,email:null};
    const [orgResult,userResult]=await Promise.allSettled([this.query('SELECT Id, Name, IsSandbox, InstanceName FROM Organization LIMIT 1'),this.get(`${this.base}/chatter/users/me`)]);
    let organization=orgResult.status==='fulfilled'?orgResult.value[0]:null;
    if(!organization){try{organization=(await this.query('SELECT Name, IsSandbox FROM Organization LIMIT 1'))[0];}catch{}}
    if(organization){
      if(organization.Id && idKey(organization.Id)!==idKey(org))throw Error('A identidade da org não corresponde à sessão.');
      identity.orgId=organization.Id||org;identity.orgName=organization.Name||identity.orgName;
      if(typeof organization.IsSandbox==='boolean')identity.orgType=organization.IsSandbox?'Sandbox':'Produção';
      identity.instanceName=organization.InstanceName||null;
    }
    if(userResult.status==='fulfilled'){
      const u=userResult.value;identity.userName=u.displayName||u.name||identity.userName;
      identity.userId=/^005[a-zA-Z0-9]{12}(?:[a-zA-Z0-9]{3})?$/.test(u.id||'')?u.id:null;
      identity.username=u.username||u.userName||null;identity.email=u.email||null;
      if(identity.userId && (!identity.username||!identity.email)){
        try{const r=(await this.query(`SELECT Id, Name, Username, Email FROM User WHERE Id = '${identity.userId}' LIMIT 1`))[0];if(r&&idKey(r.Id)===idKey(identity.userId)){identity.userName=r.Name||identity.userName;identity.username=r.Username||identity.username;identity.email=r.Email||identity.email;}}catch{}
      }
    }
    // Public Trust lookup: only the instance name is sent, never the org ID or session.
    identity.releaseVersion=await instanceRelease(identity.instanceName);
    await this.assertContext();
    return {...identity,host:ctx.apiHost,version:this.version,context:ctx};
  }
  get base(){return `/services/data/${this.version}`;}
  async assertContext(){
    if(!this.#token)throw Error('Conecte-se primeiro.');
    const tab=await chrome.tabs.get(this.#tabId);
    if(context(tab.url).origin!==this.#origin)throw Error('A aba de origem mudou de org. Reabra a extensão na org correta.');
    const c=await chrome.cookies.get({url:`https://${this.ctx.apiHost}/`,name:'sid',storeId:this.#store});
    if(!c||c.value!==this.#token)throw Error('A sessão Salesforce mudou ou expirou. Reconecte para evitar misturar dados de sessões diferentes.');
  }
  async get(path){
    if(!this.#token||!/^\/services\/data(?:\/|$)/.test(path)||path.startsWith('//'))throw Error('Requisição não permitida.');
    await this.assertContext();
    const url=new URL(path,`https://${this.ctx.apiHost}`);
    if(url.hostname!==this.ctx.apiHost||!url.pathname.startsWith('/services/data/'))throw Error('Destino não autorizado.');
    let response;
    try{response=await fetch(url,{method:'GET',headers:{Authorization:`Bearer ${this.#token}`,Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(25000)});}catch{throw Error('Falha de rede ou timeout na API Salesforce. Verifique a conexão e tente novamente.');}
    const data=await response.json().catch(()=>null);
    if(!response.ok){const code=Array.isArray(data)?data[0]?.errorCode:null;throw Error(response.status===401?'Sessão inválida para REST API. Verifique API Enabled, políticas de sessão e controle de acesso da org.':`Salesforce API: HTTP ${response.status}${code?' · '+code:''}. Verifique permissões e disponibilidade dos campos.`);}
    if(data===null)throw Error('Resposta Salesforce inválida.');return data;
  }
  async query(soql){
    let path=`${this.base}/query/?q=${encodeURIComponent(soql)}`,out=[],pages=0;
    while(path){if(++pages>100)throw Error('Limite de segurança de paginação atingido.');const d=await this.get(path);if(!Array.isArray(d.records))throw Error('Resposta SOQL inválida.');out.push(...d.records);if(d.done===false&&!d.nextRecordsUrl)throw Error('Consulta incompleta.');path=d.nextRecordsUrl||null;}
    return out;
  }
  async views(){const d=await this.get(`${this.base}/sobjects/${OBJECT}/listviews`);if(!Array.isArray(d.listviews))throw Error('Não foi possível listar as List Views.');return d.listviews.filter(v=>VIEW_ID.test(v.id)).map(v=>({id:v.id,label:v.label,developerName:v.developerName}));}
  async listIds(id){
    if(!VIEW_ID.test(id))throw Error('Selecione uma List View válida.');
    const base=`${this.base}/sobjects/${OBJECT}/listviews/${id}/results`;
    let ids=[],offset=0;
    while(true){const d=await this.get(`${base}?limit=200&offset=${offset}`);const batch=resultIds(d);if(!batch.length){if(d.done===false || Number(d.totalSize)>ids.length)throw Error('A List View retornou uma página incompleta.');break;}
      if(batch.some(i=>ids.some(j=>idKey(i)===idKey(j))))throw Error('A List View mudou ou repetiu registros durante a paginação. Tente novamente.');
      ids.push(...batch);offset+=batch.length;
      if(d.done===true || (Number.isInteger(d.totalSize)&&ids.length>=d.totalSize) || (d.done!==false && batch.length<200))break;
      if(offset>=2000)throw Error('List View acima do limite seguro de 2.000 registros. Refine os filtros antes de gerar o escopo.');
    }return unique(ids);
  }
  async enrich(ids,onProgress=()=>{}){const out=[];for(let i=0;i<ids.length;i+=100){out.push(...await this.query(buildQuery(ids.slice(i,i+100))));onProgress(Math.min(i+100,ids.length),ids.length);}const seen=new Map(out.map(r=>[idKey(r.Id),r]));return {records:ids.map(i=>seen.get(idKey(i))).filter(Boolean),missing:ids.filter(i=>!seen.has(idKey(i)))};}
  async nativeSelection(){
    const tab=await chrome.tabs.get(this.#tabId);const ctx=context(tab.url);
    if(!ctx.isPeerView||ctx.origin!==this.#origin)return [];
    const result=await chrome.scripting.executeScript({target:{tabId:this.#tabId},func:()=>{
      const out=[];
      for(const row of document.querySelectorAll('tr,[role="row"]')){
        if(!row.querySelector('input[type="checkbox"]:checked,[role="checkbox"][aria-checked="true"]'))continue;
        const rowIds=new Set();for(const a of row.querySelectorAll('a[href]')){let p;try{p=new URL(a.href,location.href).pathname;}catch{continue;}const m=p.match(/^\/lightning\/r\/Flosum__Pull_Request__c\/([a-zA-Z0-9]{15}(?:[a-zA-Z0-9]{3})?)\/view\/?$/);if(m)rowIds.add(m[1]);}if(rowIds.size!==1)return [];out.push([...rowIds][0]);
      }return out;
    }});return unique((result[0]?.result||[]).filter(i=>ID.test(i)));
  }
}

// Separate unauthenticated transport; no Salesforce session headers or cookies.
export async function instanceRelease(instance){
  if(typeof instance!=='string'||! /^[A-Za-z0-9-]{1,40}$/.test(instance))return null;
  try{
    const response=await fetch(`https://api.status.salesforce.com/v1/instances/${encodeURIComponent(instance.toUpperCase())}/status`,{method:'GET',headers:{Accept:'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5000)});
    if(!response.ok)return null;
    const data=await response.json();
    if(data.key&&String(data.key).toUpperCase()!==instance.toUpperCase())return null;
    return typeof data.releaseVersion==='string'&&data.releaseVersion.trim()?data.releaseVersion.trim():null;
  }catch{return null;}
}
