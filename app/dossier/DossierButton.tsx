"use client";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { FormEvent, MouseEvent } from "react";
import { loadDossier, saveDossierEntry } from "./actions";
import { sections, emptyEntry, safeUrl, timelineOrder, type Tab, type Section, type EventRef, type Dossier, type Entry, type EntryData } from "./types";
import { formFields, visibleFields, fieldValue, extraRows, type ExtraKey } from "./formFields";
import "./dossier.css";

function Glyph({name,size=22}:{name:string;size?:number}) {
  const paths:Record<string,string>={folder:"M3 7V5h7l2 2h9v13H3z",clock:"M12 6v6l4 2 M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20",contacts:"M4 3h16v18H4z M8 8a3 3 0 1 0 6 0 3 3 0 0 0-6 0 M7 17c0-5 10-5 10 0",users:"M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M1 21v-3c0-6 14-6 14 0v3 M16 3a4 4 0 0 1 0 8 M17 14c4 0 6 2 6 5v2",technical:"M4 7h4l7-4v18l-7-4H4z M18 8c3 2 3 6 0 8",music:"M9 18V5l12-3v13 M9 18a3 3 0 1 1-3-3h3 M21 15a3 3 0 1 1-3-3h3",requests:"M8 4H4v18h16V4h-4 M8 2h8v5H8z M8 12h8 M8 17h8",tasks:"M3 6l2 2 4-5 M12 6h9 M3 13l2 2 4-5 M12 13h9 M3 20l2 2 4-5 M12 20h9",notes:"M4 3h16v18H4z M8 7h8 M8 12h8 M8 17h5",history:"M3 11a9 9 0 1 1 3 8 M3 4v7h7 M12 7v5l4 3"};
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]||paths.folder}/></svg>;
}
const timeLabel=(v:string)=>{try{return new Date(v).toLocaleString("pt-PT",{timeZone:"Europe/Lisbon",dateStyle:"short",timeStyle:"short"});}catch{return v;}};
const dateLabel=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split("-").reverse().join("/"):v;
const money=(n:number)=>new Intl.NumberFormat("pt-PT",{style:"currency",currency:"EUR"}).format(n);
const sectionName=(id:Section)=>sections.find(s=>s.id===id)?.title||id;
const esc=(v:string)=>v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
function printDossier(data:Dossier,internal:boolean){
  const w=window.open("","_blank");if(!w)return false;
  w.opener=null;
  const e=data.event;
  const summary=[["Data",dateLabel(e.date)],["Horário",e.hours],["Local",e.venue],["Cliente",e.client],["Contactos",e.contact],["Estado",e.status],["Equipa",e.team],["Serviços",e.services],["Tipo de evento",e.commercialType],["Artistas",e.artists.map(a=>[a.name,a.role].filter(Boolean).join(" — ")).join(" · ")],...(internal?[["Notas da Agenda / Lead",e.notes],["Valor do evento",money(e.financial.total)],["Recebido",money(e.financial.received)],["Modalidade",e.financial.mode]]:[])].filter(([,v])=>v);
  const technical=e.materialsAvailable?(e.materials.length?`<section><h2>Materiais e packs (Agenda / Lead)</h2>${e.materials.map(m=>`<article><b>${esc(`${m.quantity} × ${m.name} · ${m.status}`)}</b>${m.details?`<p>${esc(m.details)}</p>`:""}</article>`).join("")}</section>`:""):`<section><h2>Materiais</h2><p>Não foi possível consultar os materiais. Confirmar na Agenda.</p></section>`;
  const content=sections.filter(s=>s.id!=="history"&&(internal||s.id!=="notes")).map(s=>{
    const entries=data.entries.filter(x=>x.section===s.id);if(s.id==="timeline")entries.sort(timelineOrder);
    if(!entries.length)return "";
    return `<section><h2>${esc(s.title)}</h2>${entries.map(x=>`<article><b>${esc([dateLabel(x.day),x.time,x.title].filter(Boolean).join(" · ")||s.title)}${x.section==="tasks"?x.done?" — Concluída":" — Pendente":""}${x.important?" — Importante":""}</b>${extraRows(x).map(([k,v])=>`<p><b>${esc(k)}:</b> ${esc(v)}</p>`).join("")}${x.body?`<p>${esc(x.body)}</p>`:""}${x.owner||x.due?`<p>${esc([x.owner,x.due?"Prazo: "+dateLabel(x.due):""].filter(Boolean).join(" · "))}</p>`:""}${safeUrl(x.url)?`<p><a href="${esc(safeUrl(x.url))}">${esc(x.url)}</a></p>`:""}</article>`).join("")}</section>`;
  }).join("");
  w.document.open();w.document.write(`<!doctype html><html lang="pt"><head><meta charset="utf-8"><title>BEO — ${esc(e.title)}</title><style>@page{size:A4;margin:16mm}body{font-family:Arial,sans-serif;color:#25221e;margin:32px;line-height:1.5;font-size:12px}h1{font-size:26px;margin:6px 0}h2{font-size:16px;border-bottom:1px solid #bca16c;padding-bottom:5px;margin:22px 0 10px;break-after:avoid}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:5px 0}article{break-inside:avoid;padding:8px 0;border-bottom:1px solid #eee}small{color:#765e35;letter-spacing:2px}a{color:#765e35;overflow-wrap:anywhere}button{padding:10px 18px}@media print{body{margin:0}button{display:none}}</style></head><body><button onclick="window.print()">Imprimir / Guardar PDF</button><p><small>LIFE LIVE EVENT · BEO OPERACIONAL</small></p><h1>${esc(e.title)}</h1><p>${esc(timeLabel(new Date().toISOString()))} · ${internal?"Uso interno":"Produção"}</p><h2>Dados do evento</h2>${summary.map(([k,v])=>`<p><b>${esc(k)}:</b> ${esc(v)}</p>`).join("")}${technical}${content||"<p>Sem registos adicionais.</p>"}</body></html>`);w.document.close();w.focus();return true;
}

export default function DossierButton({source,id,quick=false}:{source:EventRef["source"];id:number;quick?:boolean}){
  const [open,setOpen]=useState(false);
  return <><button type="button" className="lle-dossier-trigger" title={quick?"Anotação rápida":"Abrir dossier do evento"} onClick={(ev:MouseEvent<HTMLButtonElement>)=>{ev.stopPropagation();setOpen(true);}}><Glyph name={quick?"notes":"folder"} size={14}/>{quick?"+ Nota":"BEO"}</button>{open&&createPortal(<DossierDialog eventRef={{source,id}} quick={quick} close={()=>setOpen(false)}/>,document.body)}</>;
}

function DossierDialog({eventRef,quick,close}:{eventRef:EventRef;quick:boolean;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [data,setData]=useState<Dossier|null>(null);
  const [tab,setTab]=useState<Tab>(quick?"notes":"overview");
  const [draft,setDraft]=useState<EntryData|null>(quick?emptyEntry("notes"):null);
  const [editing,setEditing]=useState<Entry|null>(null);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [internal,setInternal]=useState(false);
  const [dirty,setDirty]=useState(false);
  const [search,setSearch]=useState("");
  const formRef=useRef<HTMLFormElement>(null);
  const requestId=useRef(0);
  const refresh=async()=>{const token=++requestId.current;setLoading(true);setError("");try{const r=await loadDossier(eventRef);if(token!==requestId.current)return;if(r.success)setData(r.data);else {setData(null);setError(r.message);}}catch{if(token===requestId.current){setData(null);setError("Não foi possível carregar o dossier. Tenta novamente.");}}finally{if(token===requestId.current)setLoading(false);}};
  useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();const prev=document.body.style.overflow;document.body.style.overflow="hidden";void refresh();return()=>{requestId.current++;document.body.style.overflow=prev;};},[eventRef.id,eventRef.source]);
  useEffect(()=>{if(draft&&data)formRef.current?.scrollIntoView({block:"nearest",behavior:"smooth"});},[draft?.section,data?.event.title,editing?.id]);
  const discard=()=>!dirty||window.confirm("Descartar as alterações não guardadas?");
  const exit=()=>{if(!busy&&discard())close();};
  const navigate=(next:Tab)=>{if(busy||!discard())return;setTab(next);setDraft(null);setEditing(null);setDirty(false);setSearch("");setError("");setNotice("");};
  const start=(section:Section,item?:Entry)=>{if(busy||!discard())return;setTab(section);setEditing(item||null);setDraft(item?{section:item.section,title:item.title,body:item.body,time:item.time,day:item.day,owner:item.owner,due:item.due,url:item.url,done:item.done,important:item.important,extra:{...item.extra}}:emptyEntry(section));setDirty(false);setError("");setNotice("");setSearch("");};
  const change=<K extends keyof EntryData>(key:K,value:EntryData[K])=>{setDraft(prev=>prev?{...prev,[key]:value}:prev);setDirty(true);};
  const changeExtra=(key:ExtraKey,value:string)=>{setDraft(prev=>prev?{...prev,extra:{...prev.extra,[key]:value}}:prev);setDirty(true);};
  const save=async(payload:EntryData,existing?:Entry,remove=false)=>{
    if(busy)return;setBusy(true);setError("");setNotice("");
    try{const r=await saveDossierEntry(eventRef,payload,existing?{id:existing.id,revision:existing.revision}:undefined,remove);if(!r.success){setError(r.message);return;}setData(r.data);setNotice(remove?"Registo removido. Histórico preservado.":"Alterações guardadas.");if(!existing||editing?.id===existing.id){if(draft&&tab!==payload.section)setTab(payload.section);setDraft(null);setEditing(null);setDirty(false);}}
    catch{setError("Não foi possível confirmar a gravação. Atualiza antes de repetir.");}finally{setBusy(false);}
  };
  const submit=(ev:FormEvent<HTMLFormElement>)=>{ev.preventDefault();if(draft)void save(draft,editing||undefined);};
  const removeEntry=(x:Entry)=>{if(discard()&&window.confirm("Remover este registo? O histórico será preservado."))void save(x,x,true);};
  const entries=data?.entries||[];
  const filtered=entries.filter(x=>x.section===tab&&[x.title,x.body,x.owner,x.url,...extraRows(x).map(([,v])=>v)].join(" ").toLocaleLowerCase("pt").includes(search.toLocaleLowerCase("pt")));
  if(tab==="timeline")filtered.sort(timelineOrder);
  const tasks=entries.filter(x=>x.section==="tasks"&&!x.done).sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999"));
  const timeline=entries.filter(x=>x.section==="timeline").sort(timelineOrder);
  const important=entries.filter(x=>x.important&&!x.done);
  const card=(x:Entry,overview=false)=><article key={x.id} className={`lle-dossier-entry${x.done?" done":""}`}><div className="lle-dossier-entry-head"><div>{(x.time||x.day)&&<div className="lle-dossier-time">{[dateLabel(x.day),x.time].filter(Boolean).join(" · ")}</div>}<strong>{x.title||sectionName(x.section)}</strong>{x.important&&<span className="lle-dossier-important">Importante</span>}</div><div className="lle-dossier-actions">{x.section==="tasks"&&<label className="lle-dossier-check"><input type="checkbox" checked={x.done} disabled={busy||!!draft} onChange={()=>void save({...x,done:!x.done},x)}/> Concluída</label>}<button type="button" disabled={busy} onClick={()=>start(x.section,x)}>Editar</button>{!overview&&<button type="button" disabled={busy} onClick={()=>removeEntry(x)}>Remover</button>}</div></div>{extraRows(x).length>0&&<dl className="lle-dossier-entry-details">{extraRows(x).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}{x.body&&<p className="lle-dossier-body">{x.body}</p>}{safeUrl(x.url)&&<a href={safeUrl(x.url)} target="_blank" rel="noopener noreferrer" className="lle-dossier-link">{x.url}</a>}{(x.owner||x.due)&&<p className="lle-dossier-meta">{[x.owner?"Responsável: "+x.owner:"",x.due?"Prazo: "+dateLabel(x.due):""].filter(Boolean).join(" · ")}</p>}<p className="lle-dossier-meta">{x.author} · {timeLabel(x.updatedAt)}{x.revision>1?` · Revisão ${x.revision}`:""}</p></article>;
  return <dialog ref={dialog} className="lle-dossier-dialog" aria-labelledby="lle-dossier-heading" onClick={ev=>{if(ev.target===dialog.current)exit();ev.stopPropagation();}} onCancel={ev=>{ev.preventDefault();exit();}}><div className="lle-dossier-shell"><header className="lle-dossier-header"><div><div className="lle-dossier-kicker">LLE HUB / DOSSIER DO EVENTO</div><h1 id="lle-dossier-heading">{data?.event.title||"Dossier do Evento"}</h1>{data&&<p>{[dateLabel(data.event.date),data.event.venue,data.event.status].filter(Boolean).join(" · ")}</p>}</div><button type="button" className="lle-dossier-close" onClick={exit} disabled={busy} aria-label="Fechar dossier">×</button></header>
  <div className="lle-dossier-toolbar"><button type="button" onClick={()=>navigate("overview")} disabled={busy}>Visão geral</button><button type="button" className="primary" disabled={!data||busy} onClick={()=>start("notes")}>+ Anotação rápida</button><button type="button" disabled={loading||busy} onClick={()=>{if(discard()){setDraft(null);setEditing(null);setDirty(false);void refresh();}}}>Atualizar</button><button type="button" disabled={!data||busy} onClick={()=>{if(data&&!printDossier(data,internal))setError("Permite pop-ups para abrir a versão PDF.");}}>Exportar BEO / PDF</button><label className="lle-dossier-check"><input type="checkbox" checked={internal} onChange={ev=>setInternal(ev.target.checked)}/> Incluir notas internas no PDF</label></div>
  {error&&<div role="alert" className="lle-dossier-error">{error}</div>}{notice&&<div role="status" className="lle-dossier-notice">{notice}</div>}
  {loading&&<p className="lle-dossier-empty">A carregar dossier…</p>}
  {data&&!loading&&<><nav className="lle-dossier-nav" aria-label="Separadores do dossier">{sections.map(s=><button type="button" key={s.id} className={tab===s.id?"active":""} aria-current={tab===s.id?"page":undefined} disabled={busy} onClick={()=>navigate(s.id)}>{s.title}</button>)}</nav>
    <main className="lle-dossier-content">
    {tab==="overview"?<><div className="lle-dossier-facts">{[["Cliente",data.event.client],["Contactos",data.event.contact],["Horário",data.event.hours],["Equipa",data.event.team],["Serviços",data.event.services],["Tipo de evento",data.event.commercialType]].filter(([,v])=>v).map(([k,v])=><div key={k}><small>{k}</small><p>{v}</p></div>)}</div><section className="lle-dossier-source"><small>Dados comerciais · uso interno</small><p>Valor: {money(data.event.financial.total)} · Recebido: {money(data.event.financial.received)}{data.event.financial.mode?` · ${data.event.financial.mode}`:""}</p></section><div className="lle-dossier-grid">{sections.map(s=><button key={s.id} type="button" onClick={()=>navigate(s.id)} className="lle-dossier-card"><Glyph name={s.icon}/><strong>{s.title}</strong><span>{s.desc}</span><small>{s.id==="history"?data.history.length:entries.filter(e=>e.section===s.id).length} registos</small></button>)}</div>
    {data.event.notes&&<section><h2>Notas existentes na Agenda / Lead</h2><p className="lle-dossier-body">{data.event.notes}</p></section>}
    <section><h2>Instruções importantes</h2>{important.length?important.map(x=>card(x,true)):<p className="lle-dossier-empty">Sem instruções destacadas.</p>}</section><section><h2>Timeline</h2>{data.event.hours&&<p className="lle-dossier-source">Horário geral da Agenda: {data.event.hours}</p>}{timeline.length?timeline.map(x=>card(x,true)):<p className="lle-dossier-empty">Ainda sem horários definidos.</p>}</section><section><h2>Pendentes por resolver ({tasks.length})</h2>{tasks.length?tasks.map(x=>card(x,true)):<p className="lle-dossier-empty">Nenhuma tarefa por resolver.</p>}</section><section><h2>Últimas anotações</h2>{entries.filter(x=>x.section==="notes").slice(0,5).map(x=>card(x,true))}</section></>:tab==="history"?<><h2>Histórico de alterações</h2><p className="lle-dossier-meta">Todas as versões, incluindo registos removidos.</p>{data.history.length?data.history.map(x=><article className="lle-dossier-entry" key={`${x.id}-${x.revision}`}><div className="lle-dossier-entry-head"><strong>{sectionName(x.section)} · {x.title||"Anotação"}</strong><span className="lle-dossier-meta">{x.deleted?"Removido":x.revision===1?"Criado":"Editado"} · v{x.revision}</span></div><p className="lle-dossier-meta">{x.author} · {timeLabel(x.updatedAt)}</p>{extraRows(x).length>0&&<dl className="lle-dossier-entry-details">{extraRows(x).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}{x.body&&<p className="lle-dossier-body">{x.body}</p>}{[x.day,x.time,x.owner,x.due,x.url].some(Boolean)&&<p className="lle-dossier-body">{[dateLabel(x.day),x.time,x.owner,x.due?"Prazo: "+dateLabel(x.due):"",x.url].filter(Boolean).join(" · ")}</p>}{x.section==="tasks"&&<p className="lle-dossier-meta">{x.done?"Concluída":"Pendente"}</p>}{x.important&&<p className="lle-dossier-meta">Importante</p>}</article>):<p className="lle-dossier-empty">Ainda não existem alterações.</p>}</>:<><div className="lle-dossier-section-heading"><div><h2>{sectionName(tab)}</h2><p className="lle-dossier-meta">{sections.find(s=>s.id===tab)?.desc}</p></div><button className="primary" disabled={busy} type="button" onClick={()=>start(tab)}>+ Adicionar</button></div>
    {tab==="timeline"&&<section className="lle-dossier-source"><small>Data e horário da Agenda / Lead (atualizado automaticamente)</small><p>{[dateLabel(data.event.date),data.event.hours].filter(Boolean).join(" · ")||"Sem horário registado."}</p><p className="lle-dossier-meta">Os momentos detalhados abaixo são acrescentados no dossier.</p></section>}
    {tab==="technical"&&<section className="lle-dossier-source"><small>Materiais e packs da Agenda / Lead (atualizado automaticamente)</small>{!data.event.materialsAvailable?<p>Não foi possível consultar materiais. Confirma na Agenda.</p>:data.event.materials.length?data.event.materials.map((m,i)=><div key={i} style={{padding:"6px 0"}}><strong>{m.quantity} × {m.name}</strong> · {m.status}{m.details&&<p className="lle-dossier-meta">{m.details}</p>}</div>):<p>Sem materiais registados.</p>}</section>}
    {tab==="notes"&&data.event.notes&&<section className="lle-dossier-source"><small>Notas do formulário normal (atualizado automaticamente)</small><p className="lle-dossier-body">{data.event.notes}</p></section>}
    {tab==="contacts"&&<section className="lle-dossier-source"><small>Da Agenda / Clientes (atualizado automaticamente)</small><p>{[data.event.client,data.event.contact,data.event.venue].filter(Boolean).join(" · ")||"Sem contacto registado."}</p></section>}{tab==="artists"&&<section className="lle-dossier-source"><small>Artistas e equipa da Agenda / Lead</small><p>{[data.event.team,data.event.services].filter(Boolean).join(" · ")}</p>{data.event.artists.map((a,i)=><p key={i}>{a.name} · {a.role}</p>)}{!data.event.artists.length&&<p>Sem artistas atribuídos.</p>}</section>}
    {draft&&<form className="lle-dossier-form" ref={formRef} onSubmit={submit}>
      <h3>{editing?"Editar":"Adicionar"} {formFields[draft.section].singular}</h3>
      <p className="lle-dossier-meta">{sectionName(draft.section)} · Preenche apenas os campos necessários.</p>
      {tab==="notes"&&!editing&&<label>Arquivar em<select value={draft.section} onChange={ev=>change("section",ev.target.value as Section)}>{sections.filter(s=>s.id!=="history").map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>}
      <div className="lle-dossier-special-fields">{visibleFields(draft).map(field=>{
        const value=fieldValue(draft,field);
        const update=(v:string)=>field.extra?changeExtra(field.key as ExtraKey,v):change(field.key as "title"|"body"|"time"|"day"|"owner"|"due"|"url",v);
        return <label key={field.key} className={field.wide||field.type==="textarea"?"wide":""}>{field.label}
          {field.type==="textarea"?<textarea rows={draft.section==="notes"?7:4} maxLength={30000} value={value} onChange={ev=>update(ev.target.value)} placeholder={field.placeholder}/>:field.type==="select"?<select value={value} onChange={ev=>update(ev.target.value)}><option value="">Selecionar (opcional)</option>{value&&!field.options?.includes(value)&&<option value={value}>{value}</option>}{field.options?.map(option=><option key={option} value={option}>{option}</option>)}</select>:<input type={field.type||"text"} value={value} maxLength={field.extra?500:field.key==="title"?300:field.key==="owner"?200:field.key==="url"?3000:undefined} onChange={ev=>update(ev.target.value)} placeholder={field.placeholder}/>}
        </label>;
      })}</div>
    <label className="lle-dossier-check"><input type="checkbox" checked={draft.important} onChange={ev=>change("important",ev.target.checked)}/> Destacar na visão geral</label>{draft.section==="tasks"&&<label className="lle-dossier-check"><input type="checkbox" checked={draft.done} onChange={ev=>change("done",ev.target.checked)}/> Concluída</label>}
    <div className="lle-dossier-actions"><button type="submit" className="primary" disabled={busy}>{busy?"A guardar…":"Guardar"}</button><button type="button" disabled={busy} onClick={()=>{if(discard()){setDraft(null);setEditing(null);setDirty(false);}}}>Cancelar</button></div></form>}
    {entries.some(x=>x.section===tab)&&<input aria-label="Pesquisar registos" className="lle-dossier-search" placeholder="Pesquisar neste separador…" value={search} onChange={ev=>setSearch(ev.target.value)}/>}<div>{filtered.length?filtered.map(x=>card(x)):<p className="lle-dossier-empty">{search?"Nenhum resultado.":"Ainda sem registos neste separador."}</p>}</div></>}
    </main></>}
  </div></dialog>;
}
