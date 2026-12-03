import type { ExtraFields } from "./formFields";
export const sections = [
  {id:"contacts", title:"Contactos", desc:"Cliente, planner e espaço", icon:"contacts"},
  {id:"timeline", title:"Timeline", desc:"Cronograma e horários", icon:"clock"},
  {id:"artists", title:"Equipa artística", desc:"Artistas, produtores e logística", icon:"users"},
  {id:"technical", title:"Produção técnica", desc:"Som, luz, montagem e riders", icon:"technical"},
  {id:"music", title:"Música e playlists", desc:"Pedidos, playlists e restrições", icon:"music"},
  {id:"requests", title:"Pedidos especiais", desc:"Preferências e acordos", icon:"requests"},
  {id:"tasks", title:"Pendentes", desc:"Tarefas, responsáveis e prazos", icon:"tasks"},
  {id:"documents", title:"Documentos", desc:"BEOs, propostas, contratos e links", icon:"folder"},
  {id:"notes", title:"Diário do evento", desc:"Chamadas, WhatsApp e anotações", icon:"notes"},
  {id:"history", title:"Histórico", desc:"Alterações, autores e datas", icon:"history"},
] as const;
export type Section = Exclude<typeof sections[number]["id"], "history">;
export type Tab = Section | "history" | "overview";
export type EventRef = {source:"agenda"|"lead"; id:number};
export type EntryData = {section:Section; title:string; body:string; time:string; day:string; owner:string; due:string; url:string; done:boolean; important:boolean; extra?:ExtraFields};
export type Entry = EntryData & {id:string; revision:number; author:string; updatedAt:string; deleted:boolean};
export type EventSummary = {title:string; date:string; hours:string; venue:string; client:string; contact:string; notes:string; team:string; status:string; services:string; commercialType:string; financial:{total:number;received:number;mode:string}; materials:{name:string;quantity:number;status:string;details:string}[]; materialsAvailable:boolean; artists:{name:string; role:string}[]};
export type Dossier = {event:EventSummary; entries:Entry[]; history:Entry[]; author:string};
export const emptyEntry = (section:Section):EntryData => ({section,title:"",body:"",time:"",day:"",owner:"",due:"",url:"",done:false,important:false,extra:{}});
export function safeUrl(value:string) { try { const u = new URL(value); return ["https:","http:"].includes(u.protocol) ? u.href : ""; } catch { return ""; } }
export function timelineOrder(a:Entry,b:Entry) { return a.day.localeCompare(b.day) || (a.time || "99:99").localeCompare(b.time || "99:99") || a.updatedAt.localeCompare(b.updatedAt); }
