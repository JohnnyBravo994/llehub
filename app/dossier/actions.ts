"use server";
import { createClient } from "@libsql/client";
import { randomUUID } from "node:crypto";
import { dossierUser } from "./session";
import { getMateriaisReservadosResumoEvento } from "../actions";
import { extraKeys, type ExtraFields } from "./formFields";
import { sections, safeUrl, type EventRef, type EntryData, type Entry, type Dossier, type EventSummary } from "./types";

const db = createClient({url:process.env.TURSO_DATABASE_URL!, authToken:process.env.TURSO_AUTH_TOKEN!});
async function ensureTable() {
  await db.execute(`CREATE TABLE IF NOT EXISTS event_dossier_revisions (
    entry_id TEXT NOT NULL, revision INTEGER NOT NULL, event_key TEXT NOT NULL,
    payload TEXT NOT NULL, author TEXT NOT NULL, updated_at TEXT NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(entry_id,revision)
  )`);
  await db.execute("CREATE INDEX IF NOT EXISTS idx_event_dossier_key ON event_dossier_revisions(event_key,entry_id,revision)");
}
const text = (v:unknown) => typeof v === "string" ? v : v == null ? "" : String(v);
function field(details:unknown,name:string) { return text(details).match(new RegExp(`${name}:\\s*([^|]+)`,"i"))?.[1]?.trim() || ""; }
async function resolve(ref:EventRef) {
  if (!Number.isSafeInteger(ref.id) || ref.id < 1 || !["agenda","lead"].includes(ref.source)) throw new Error("Evento inválido.");
  const isLead=ref.source==="lead";
  const result=await db.execute({sql:`SELECT * FROM ${isLead?"leads":"agenda"} WHERE id=?`,args:[ref.id]});
  const row=result.rows[0]; if (!row) throw new Error("Evento não encontrado.");
  const leadId=isLead?ref.id:Number(row.origem_lead_id)||0;
  const eid=text(row.event_id);
  const keys=new Set<string>([`${ref.source}:${ref.id}`]);
  if (leadId) keys.add(`lead:${leadId}`);
  if (eid) keys.add(`event:${eid}`);
  const agendaMatches=await db.execute({sql:"SELECT * FROM agenda WHERE (? <> '' AND event_id=?) OR (? > 0 AND origem_lead_id=?) OR (? > 0 AND id=?)",args:[eid,eid,leadId,leadId,isLead?0:ref.id,isLead?0:ref.id]});
  for(const a of agendaMatches.rows){keys.add(`agenda:${Number(a.id)}`);if(a.origem_lead_id)keys.add(`lead:${Number(a.origem_lead_id)}`);if(a.event_id)keys.add(`event:${text(a.event_id)}`);}
  if(eid){const leads=await db.execute({sql:"SELECT id FROM leads WHERE event_id=?",args:[eid]});for(const l of leads.rows)keys.add(`lead:${Number(l.id)}`);}
  const a=isLead?agendaMatches.rows[0]:row;
  const lead=isLead?row:leadId?(await db.execute({sql:"SELECT * FROM leads WHERE id=?",args:[leadId]})).rows[0]:undefined;
  const artistId=a?Number(a.id):-ref.id;
  const artists=(await db.execute({sql:"SELECT nome,tipo FROM artistas_evento WHERE evento_id=? ORDER BY id",args:[artistId]})).rows;
  const clientId=Number(a?.cliente_id||lead?.cliente_id)||0;
  const client=clientId?(await db.execute({sql:"SELECT * FROM clientes WHERE id=?",args:[clientId]})).rows[0]:undefined;
  let materials:EventSummary["materials"]=[];let materialsAvailable=true;
  try {
    if(a){
      const res=await getMateriaisReservadosResumoEvento(Number(a.id));
      if(!res.success)materialsAvailable=false;
      else materials=res.data.map((m:any)=>({name:text(m.material_nome),quantity:Number(m.quantidade)||0,status:m.status==="fora"?"Em utilização":m.status==="devolvido"?"Devolvido":"Reservado",details:[text(m.pack_nome),text(m.origem),text(m.origem_detalhe),text(m.quem_levou||m.reservado_por),text(m.notas)].filter(Boolean).join(" · ")}));
    }else if(leadId){
      const tables=await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('lead_material_packs','material_packs','material_pack_items')");
      if(tables.rows.length===3){
        const res=await db.execute({sql:"SELECT p.nome AS pack_nome,i.material_nome,i.quantidade,i.notas FROM lead_material_packs l JOIN material_packs p ON p.id=l.pack_id LEFT JOIN material_pack_items i ON i.pack_id=p.id AND i.ativo=1 WHERE l.lead_id=? AND l.ativo=1 ORDER BY p.nome,i.id",args:[leadId]});
        materials=res.rows.map(m=>({name:text(m.material_nome||m.pack_nome),quantity:Number(m.quantidade)||1,status:"Previsto na lead",details:[text(m.pack_nome),text(m.notas)].filter(Boolean).join(" · ")}));
      }
    }
  }catch(error){materialsAvailable=false;console.error("Dossier materiais",error);}
  const event:EventSummary={title:text(a?.event_name||lead?.title||lead?.project_name||lead?.event_name)||"Evento",date:text(a?.event_date||lead?.event_date),hours:text(a?.location),venue:text(a?.venue||lead?.local)||field(lead?.details,"Local"),client:text(client?.nome||a?.cliente_nome||lead?.client_name),contact:[text(a?.contacto||lead?.contacto)||field(lead?.details,"Contacto"),text(client?.telefone),text(client?.email)].filter(Boolean).filter((v,i,arr)=>arr.indexOf(v)===i).join(" · "),notes:a?text(a.notas):text(lead?.notas)||field(lead?.details,"Notas"),team:text(a?.staff_needed),status:text(a?.status)==="Cancelado"?"Cancelado":text(a?.billing_status||lead?.status||a?.status),services:text(a?.servico_comercial||lead?.servico_comercial),commercialType:text(a?.tipo_comercial||lead?.tipo_comercial),financial:{total:Number(a?.client_cachet??lead?.value)||0,received:Number(a?.valor_recebido??lead?.valor_recebido)||0,mode:text(a?.modalidade??lead?.modalidade)},materials,materialsAvailable,artists:artists.map(r=>({name:text(r.nome),role:text(r.tipo)}))};
  return {keys:[...keys],writeKey:leadId?`lead:${leadId}`:`${ref.source}:${ref.id}`,event};
}
function readEntry(row:Record<string,unknown>):Entry { return {...JSON.parse(text(row.payload)),id:text(row.entry_id),revision:Number(row.revision),author:text(row.author),updatedAt:text(row.updated_at),deleted:Number(row.deleted)===1}; }
async function readDossier(ref:EventRef,author:string):Promise<Dossier>{
  await ensureTable(); const {keys,event}=await resolve(ref);
  const result=await db.execute({sql:`SELECT * FROM event_dossier_revisions WHERE event_key IN (${keys.map(()=>"?").join(",")}) ORDER BY updated_at DESC,revision DESC`,args:keys});
  const history=result.rows.map(readEntry); const latest=new Map<string,Entry>();
  for(const entry of history){if(!latest.has(entry.id)||latest.get(entry.id)!.revision<entry.revision)latest.set(entry.id,entry);}
  return {event,entries:[...latest.values()].filter(e=>!e.deleted),history,author};
}
function clean(data:EntryData):EntryData {
  if(!sections.some(s=>s.id!=="history"&&s.id===data.section))throw new Error("Separador inválido.");
  const v=(s:unknown,n:number)=>{if(typeof s!=="string"||s.length>n)throw new Error("Texto demasiado longo ou inválido.");return s.trim();};
  const result={section:data.section,title:v(data.title,300),body:v(data.body,30000),time:v(data.time,5),day:v(data.day,10),owner:v(data.owner,200),due:v(data.due,10),url:v(data.url,3000),done:data.done===true,important:data.important===true};
  const extra:ExtraFields={};
  for(const key of extraKeys){
    const value=data.extra?.[key]; if(value===undefined)continue;
    const cleaned=v(value,500); if(!cleaned)continue;
    if(["endTime","arrival","departure"].includes(key)&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(cleaned))throw new Error("Horário inválido.");
    if(key==="receivedOn"&&!/^\d{4}-\d{2}-\d{2}$/.test(cleaned))throw new Error("Data inválida.");
    extra[key]=cleaned;
  }
  if(!result.title&&!result.body&&!result.url&&!Object.keys(extra).length)throw new Error("Escreve um título, anotação ou link.");
  if(result.url&&!safeUrl(result.url))throw new Error("Usa um link completo http:// ou https://.");
  if(result.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(result.time))throw new Error("Horário inválido.");
  for(const date of [result.day,result.due])if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error("Data inválida.");
  return {...result,extra};
}
type Result={success:true;data:Dossier}|{success:false;message:string};
export async function loadDossier(ref:EventRef):Promise<Result>{
  const user=await dossierUser(); if(!user)return {success:false,message:"Sessão sem acesso ao dossier. Entra novamente no LLE Hub."};
  try{return {success:true,data:await readDossier(ref,user.name)};}catch(error){console.error("Dossier load",error);return {success:false,message:"Não foi possível abrir o dossier. Confirma que o evento existe e tenta novamente."};}
}
export async function saveDossierEntry(ref:EventRef,data:EntryData,existing?:{id:string;revision:number},remove=false):Promise<Result>{
  const user=await dossierUser();if(!user)return {success:false,message:"Sessão sem acesso. Entra novamente no LLE Hub."};
  try{
    await ensureTable();const {keys,writeKey}=await resolve(ref);const payload=clean(data);const now=new Date().toISOString();
    if(existing){
      const current=(await db.execute({sql:"SELECT * FROM event_dossier_revisions WHERE entry_id=? ORDER BY revision DESC LIMIT 1",args:[existing.id]})).rows[0];
      if(!current||!keys.includes(text(current.event_key))||Number(current.deleted)===1||Number(current.revision)!==existing.revision)return {success:false,message:"Este registo foi alterado por outra pessoa. Atualiza o dossier antes de repetir."};
      const write=await db.execute({sql:"INSERT OR IGNORE INTO event_dossier_revisions(entry_id,revision,event_key,payload,author,updated_at,deleted) VALUES(?,?,?,?,?,?,?)",args:[existing.id,existing.revision+1,text(current.event_key),JSON.stringify(remove?JSON.parse(text(current.payload)):payload),user.name,now,remove?1:0]});
      if(!write.rowsAffected)return {success:false,message:"Outra pessoa alterou este registo. Atualiza o dossier."};
    }else{
      if(remove)throw new Error("Registo inválido.");
      await db.execute({sql:"INSERT INTO event_dossier_revisions(entry_id,revision,event_key,payload,author,updated_at,deleted) VALUES(?,1,?,?,?,?,0)",args:[randomUUID(),writeKey,JSON.stringify(payload),user.name,now]});
    }
    return {success:true,data:await readDossier(ref,user.name)};
  }catch(error){console.error("Dossier save",error);return {success:false,message:error instanceof Error&&["Escreve","Usa um link","Texto demasiado","Horário inválido","Data inválida","Separador inválido"].some(s=>error.message.startsWith(s))?error.message:"Não foi possível guardar. Confirma se a alteração foi registada antes de repetir."};}
}
