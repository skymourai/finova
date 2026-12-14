import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, CreditCard, Pencil, Plus, Receipt, Trash2, Wallet, X, TrendingUp, BarChart3 } from "lucide-react";
import { supabase } from "./lib/supabase";
import BudgetHistory from "./BudgetHistory";

type Entry = { id:string; user_id:string; kind:"expense"|"bill"|"gain"; title:string; amount:number; entry_date:string; category:string|null; consumption:number|null; unit:string|null; note:string|null; recurrence_id:string|null; recurrence_month:string|null; created_at:string; updated_at:string };
type RecurringExpense = { id:string; user_id:string; series_id:string; title:string; amount:number; category:string|null; note:string|null; start_month:string; end_month:string|null };
type RecurringBudget = { id:string; user_id:string; amount:number; start_month:string; end_month:string|null };
type Tab = "overview"|"expenses"|"bills"|"history";
const categories = ["Alimentation","Logement","Transport","Santé","Loisirs","Shopping","Abonnements","Énergie","Eau","Internet","Assurances","Impôts","Épargne","Cadeau","Animaux","Autres"];
const gainCategories = ["Remboursement","Cadeau reçu","Épargne","Revenus exceptionnels","Vente","Autres gains"];
function today(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function previousMonth(m:string){const d=new Date(m+"-01T12:00:00");d.setMonth(d.getMonth()-1);return monthOf(d);}
function monthOf(d:Date){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");}
function money(n:number){return new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(n);}
function dateText(s:string){return new Intl.DateTimeFormat("fr-FR",{day:"2-digit",month:"short",year:"numeric"}).format(new Date(s+"T12:00:00"));}
const initialForm={title:"",amount:"",entry_date:today(),category:"Alimentation",consumption:"",unit:"kWh",note:""};

export default function Budget({userId}:{userId:string|null}) {
 const [month,setMonth]=useState(monthOf(new Date()));
 const [tab,setTab]=useState<Tab>("overview");
 const [showHistory,setShowHistory]=useState(false);
 const [budget,setBudget]=useState(0);
 const [budgetInput,setBudgetInput]=useState("");
 const [budgetRecurring,setBudgetRecurring]=useState(false);
 const [recurringExpenses,setRecurringExpenses]=useState<RecurringExpense[]>([]);
 const [repeatExpense,setRepeatExpense]=useState(false);
 const [applyForward,setApplyForward]=useState(false);
 const [stopRecurrence,setStopRecurrence]=useState(false);
 const [entries,setEntries]=useState<Entry[]>([]);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [modal,setModal]=useState(false);
 const [kind,setKind]=useState<"expense"|"bill"|"gain">("expense");
 const [editing,setEditing]=useState<Entry|null>(null);
 const [form,setForm]=useState(initialForm);
 const current=useMemo(()=>entries.filter(e=>e.entry_date.slice(0,7)===month),[entries,month]);
 const expenses=current.filter(e=>e.kind==="expense");
 const bills=current.filter(e=>e.kind==="bill");
 const gains=current.filter(e=>e.kind==="gain");
 const spent=expenses.reduce((s,e)=>s+Number(e.amount),0);
 const gained=gains.reduce((s,e)=>s+Number(e.amount),0);
 const remaining=budget-spent+gained;
 const categoryTotals=useMemo(()=>categories.map(category=>({category,total:expenses.filter(e=>e.category===category).reduce((sum,e)=>sum+Number(e.amount),0)})).filter(item=>item.total>0).sort((a,b)=>b.total-a.total),[expenses]);
 const categoryColors=["#A78BFA","#8B5CF6","#C4B5FD","#7C3AED","#D8B4FE","#6D28D9","#A855F7","#9333EA","#E9D5FF","#5B21B6","#B794F4","#7E22CE","#DDD6FE","#6B21A8","#C084FC","#4C1D95"];
 const chartTotal=categoryTotals.reduce((sum,item)=>sum+item.total,0);
 let chartCursor=0;
 const chartGradient=categoryTotals.map((item,index)=>{const start=chartCursor;chartCursor+=chartTotal?item.total/chartTotal*100:0;return `${categoryColors[index%categoryColors.length]} ${start}% ${chartCursor}%`;}).join(",");
 const monthLabel=new Intl.DateTimeFormat("fr-FR",{month:"long",year:"numeric"}).format(new Date(month+"-01T12:00:00"));

 async function load(){
  if(!supabase||!userId){setEntries([]);setBudget(0);setBudgetInput("");setLoading(false);return;}
  setLoading(true);setError("");
  const [er,sr,rr,br]=await Promise.all([
   (supabase as any).from("budget_entries").select("*").order("entry_date",{ascending:false}).order("created_at",{ascending:false}),
   (supabase as any).from("budget_monthly_settings").select("*").eq("month",month).maybeSingle(),
   (supabase as any).from("budget_recurring_expenses").select("*").lte("start_month",month).order("start_month",{ascending:true}),
   (supabase as any).from("budget_recurring_settings").select("*").lte("start_month",month).order("start_month",{ascending:false})
  ]);
  if(er.error)setError("Chargement des opérations impossible : "+er.error.message);
  if(rr.error)setError("Chargement des dépenses récurrentes impossible : "+rr.error.message);
  let rows=(er.data||[]) as Entry[];
  const templates=((rr.data||[]) as RecurringExpense[]).filter(r=>!r.end_month||r.end_month>=month);
  setRecurringExpenses(templates);
  const activeBudget=((br.data||[]) as RecurringBudget[]).find(r=>!r.end_month||r.end_month>=month);
  setBudgetRecurring(Boolean(activeBudget));
  const amount=sr.data?Number(sr.data.amount):Number(activeBudget?.amount||0);
  setBudget(amount);setBudgetInput(amount?String(amount):"");
  if(!er.error&&!rr.error&&templates.length){
   const missing=templates.filter(t=>!rows.some(e=>e.kind==="expense"&&e.recurrence_id===t.id&&e.recurrence_month===month));
   if(missing.length){
    const inserted=await (supabase as any).from("budget_entries").insert(missing.map(t=>({user_id:userId,kind:"expense",title:t.title,amount:t.amount,entry_date:month+"-01",category:t.category,consumption:null,unit:null,note:t.note,recurrence_id:t.id,recurrence_month:month}))).select("*");
    if(inserted.error)setError("Création des dépenses récurrentes impossible : "+inserted.error.message);
    else rows=[...rows,...(inserted.data||[])];
   }
  }
  if(!er.error)setEntries(rows);
  if(sr.error)setError("Chargement du budget mensuel impossible : "+sr.error.message);
  setLoading(false);
 }
 useEffect(()=>{void load();},[userId,month]);

 async function saveBudget(e:FormEvent){
  e.preventDefault();if(!supabase||!userId)return;
  const amount=Number(budgetInput);if(!Number.isFinite(amount)||amount<0){setError("Saisis un montant valide.");return;}
  setSaving(true);setError("");setNotice("");
  const found=await (supabase as any).from("budget_monthly_settings").select("id").eq("month",month).maybeSingle();
  let result:any=null;
  if(budgetRecurring){
   const active=await (supabase as any).from("budget_recurring_settings").select("*").lte("start_month",month).or("end_month.is.null,end_month.gte."+month).order("start_month",{ascending:false}).limit(1).maybeSingle();
   if(active.data?.start_month===month){
    result=await (supabase as any).from("budget_recurring_settings").update({amount}).eq("id",active.data.id);
   }else{
    if(active.data){const closed=await (supabase as any).from("budget_recurring_settings").update({end_month:previousMonth(month)}).eq("id",active.data.id);if(closed.error){setError(closed.error.message);setSaving(false);return;}}
    result=await (supabase as any).from("budget_recurring_settings").insert({user_id:userId,amount,start_month:month});
   }
  }
  if(!result||!result.error){
   result=found.data?.id
    ? await (supabase as any).from("budget_monthly_settings").update({amount}).eq("id",found.data.id)
    : await (supabase as any).from("budget_monthly_settings").insert({user_id:userId,month,amount});
  }
  if(result?.error)setError("Enregistrement du budget impossible : "+result.error.message);
  else {setBudget(amount);setNotice(budgetRecurring?"Budget reconduit à partir de ce mois.":"Budget mensuel enregistré.");}
  setSaving(false);
 }
 function createEntry(k:"expense"|"bill"|"gain"){setKind(k);setEditing(null);setRepeatExpense(false);setApplyForward(false);setStopRecurrence(false);setForm({...initialForm,entry_date:month===monthOf(new Date())?today():month+"-01",category:k==="bill"?"Énergie":k==="gain"?"Remboursement":"Alimentation"});setError("");setModal(true);}
 function editEntry(entry:Entry){setKind(entry.kind);setEditing(entry);setRepeatExpense(Boolean(entry.recurrence_id));setApplyForward(false);setStopRecurrence(false);setForm({title:entry.title,amount:String(entry.amount),entry_date:entry.entry_date,category:entry.category||"Autres",consumption:entry.consumption==null?"":String(entry.consumption),unit:entry.unit||"kWh",note:entry.note||""});setError("");setModal(true);}
 async function saveEntry(e:FormEvent){
  e.preventDefault();if(!supabase||!userId)return;
  const amount=Number(form.amount);if(!form.title.trim()||!Number.isFinite(amount)||amount<=0){setError("Renseigne un libellé et un montant supérieur à zéro.");return;}
  setSaving(true);setError("");
  const payload={kind,title:form.title.trim(),amount,entry_date:form.entry_date,category:form.category,consumption:kind==="bill"&&form.consumption?Number(form.consumption):null,unit:kind==="bill"&&form.consumption?form.unit:null,note:form.note.trim()||null};
  let result:any;
  if(editing&&editing.recurrence_id&&stopRecurrence&&kind==="expense"){
   const old=recurringExpenses.find(r=>r.id===editing.recurrence_id);
   if(old){
    if(old.start_month===month){
     const future=await (supabase as any).from("budget_entries").delete().eq("recurrence_id",old.id).gt("recurrence_month",month);
     if(future.error){setError(future.error.message);setSaving(false);return;}
     const removed=await (supabase as any).from("budget_recurring_expenses").delete().eq("id",old.id);
     if(removed.error){setError(removed.error.message);setSaving(false);return;}
    }else{
     const changed=await (supabase as any).from("budget_recurring_expenses").update({end_month:previousMonth(month)}).eq("id",old.id);
     if(changed.error){setError(changed.error.message);setSaving(false);return;}
     const future=await (supabase as any).from("budget_entries").delete().eq("recurrence_id",old.id).gt("recurrence_month",month);
     if(future.error){setError(future.error.message);setSaving(false);return;}
    }
   }
   result=await (supabase as any).from("budget_entries").update({...payload,recurrence_id:null,recurrence_month:null}).eq("id",editing.id);
  }else if(editing&&editing.recurrence_id&&applyForward&&kind==="expense"){
   const old=recurringExpenses.find(r=>r.id===editing.recurrence_id);
   if(old){
    if(old.start_month===month){
     const future=await (supabase as any).from("budget_entries").delete().eq("recurrence_id",old.id).gt("recurrence_month",month);
     if(future.error){setError(future.error.message);setSaving(false);return;}
     const changed=await (supabase as any).from("budget_recurring_expenses").update({title:payload.title,amount,category:payload.category,note:payload.note}).eq("id",old.id);
     if(changed.error){setError(changed.error.message);setSaving(false);return;}
     result=await (supabase as any).from("budget_entries").update({...payload,recurrence_id:old.id,recurrence_month:month}).eq("id",editing.id);
    }else{
     const future=await (supabase as any).from("budget_entries").delete().eq("recurrence_id",old.id).gt("recurrence_month",month);
     if(future.error){setError(future.error.message);setSaving(false);return;}
     const closed=await (supabase as any).from("budget_recurring_expenses").update({end_month:previousMonth(month)}).eq("id",old.id);
     if(closed.error){setError(closed.error.message);setSaving(false);return;}
     const next=await (supabase as any).from("budget_recurring_expenses").insert({user_id:userId,series_id:old.series_id,title:payload.title,amount,category:payload.category,note:payload.note,start_month:month}).select("*").single();
     if(next.error){setError(next.error.message);setSaving(false);return;}
     result=await (supabase as any).from("budget_entries").update({...payload,recurrence_id:next.data.id,recurrence_month:month}).eq("id",editing.id);
    }
   }else result=await (supabase as any).from("budget_entries").update(payload).eq("id",editing.id);
  }else if(editing)result=await (supabase as any).from("budget_entries").update(payload).eq("id",editing.id);
  else if(kind==="expense"&&repeatExpense){
   const series=crypto.randomUUID();
   const template=await (supabase as any).from("budget_recurring_expenses").insert({user_id:userId,series_id:series,title:payload.title,amount,category:payload.category,note:payload.note,start_month:month}).select("*").single();
   if(template.error){setError(template.error.message);setSaving(false);return;}
   result=await (supabase as any).from("budget_entries").insert({...payload,user_id:userId,recurrence_id:template.data.id,recurrence_month:month});
  }else result=await (supabase as any).from("budget_entries").insert({...payload,user_id:userId});
  if(result.error)setError("Enregistrement impossible : "+result.error.message);
  else {setModal(false);setNotice(editing?"Opération modifiée.":kind==="bill"?"Facture ajoutée.":kind==="gain"?"Gain ajouté au budget.":repeatExpense?"Dépense récurrente créée.":"Dépense ajoutée.");await load();}
  setSaving(false);
 }
 async function deleteEntry(entry:Entry){
  if(!supabase||!window.confirm(entry.recurrence_id?"Supprimer cette dépense et arrêter sa récurrence à partir de ce mois ?":"Supprimer « "+entry.title+" » ?"))return;
  if(entry.recurrence_id){
   const template=recurringExpenses.find(r=>r.id===entry.recurrence_id);
   if(template){
    if(template.start_month===month){
     const removed=await (supabase as any).from("budget_entries").delete().eq("recurrence_id",template.id);
     if(removed.error){setError("Suppression des occurrences impossible : "+removed.error.message);return;}
     const templateRemoved=await (supabase as any).from("budget_recurring_expenses").delete().eq("id",template.id);
     if(templateRemoved.error){setError("Suppression de la récurrence impossible : "+templateRemoved.error.message);return;}
    }else{
     const changed=await (supabase as any).from("budget_recurring_expenses").update({end_month:previousMonth(month)}).eq("id",template.id);
     if(changed.error){setError("Arrêt de la récurrence impossible : "+changed.error.message);return;}
     const removed=await (supabase as any).from("budget_entries").delete().eq("recurrence_id",template.id).gte("recurrence_month",month);
     if(removed.error){setError("Suppression des occurrences futures impossible : "+removed.error.message);return;}
    }
   }
  }
  const result=await (supabase as any).from("budget_entries").delete().eq("id",entry.id);
  if(result.error)setError("Suppression impossible : "+result.error.message);else{setNotice("Opération supprimée.");await load();}
 }
 function moveMonth(delta:number){const d=new Date(month+"-01T12:00:00");d.setMonth(d.getMonth()+delta);setMonth(monthOf(d));}
 async function toggleBudgetRecurring(enabled:boolean){
  if(!supabase||!userId)return;
  setSaving(true);setError("");
  if(enabled){
   const r=await (supabase as any).from("budget_recurring_settings").insert({user_id:userId,amount:budget,start_month:month});
   if(r.error)setError(r.error.message);else setNotice("Le budget sera reconduit chaque mois à partir de ce mois.");
  }else{
   const r=await (supabase as any).from("budget_recurring_settings").select("*").lte("start_month",month).or("end_month.is.null,end_month.gte."+month).order("start_month",{ascending:false}).limit(1).maybeSingle();
   if(r.data){
    if(r.data.start_month===month){const u=await (supabase as any).from("budget_recurring_settings").delete().eq("id",r.data.id);if(u.error)setError(u.error.message);else setNotice("La reconduction est arrêtée.");}
    else{const u=await (supabase as any).from("budget_recurring_settings").update({end_month:previousMonth(month)}).eq("id",r.data.id);if(u.error)setError(u.error.message);else setNotice("La reconduction est arrêtée à partir de ce mois.");}
   }
  }
  setSaving(false);await load();
 }
 const visible=tab==="expenses"?expenses:tab==="bills"?bills:current;
 if(!userId)return <section className="budget-panel"><div className="budget-empty"><Wallet size={28}/><h2>Connecte-toi pour accéder à ton Budget</h2><p>Connecte-toi avec Google depuis la Vue d’ensemble pour retrouver tes données.</p></div></section>;

 if(showHistory) return <BudgetHistory entries={entries} loading={loading} onBack={()=>setShowHistory(false)} />;

 return <div className="budget-page">
  <section className="welcome-row"><div><p className="eyebrow">GESTION DU QUOTIDIEN</p><h1>Mon Budget</h1><p className="muted">Suis tes dépenses, tes gains et tes factures mois par mois.</p></div><div className="budget-top-actions"><button className="secondary-button" onClick={()=>createEntry("gain")}><TrendingUp size={17}/> Ajouter un gain</button><button className="primary-button" onClick={()=>createEntry("expense")}><Plus size={17}/> Ajouter une dépense</button></div></section>
  <div className="budget-history-launch"><button className="secondary-button" onClick={()=>setShowHistory(true)}><BarChart3 size={17}/> Graphique historique</button></div>
  {notice&&<div className="notice" role="status">{notice}<button onClick={()=>setNotice("")}>Fermer</button></div>}
  {error&&<div className="setup-alert error-alert" role="alert"><div>{error}</div><button onClick={()=>setError("")}>Fermer</button></div>}
  <div className="budget-month"><button className="icon-button" aria-label="Mois précédent" onClick={()=>moveMonth(-1)}><ChevronLeft size={18}/></button><strong>{monthLabel}</strong><button className="icon-button" aria-label="Mois suivant" onClick={()=>moveMonth(1)}><ChevronRight size={18}/></button></div>
  <section className="budget-metrics">
   <article className="budget-card budget-card-main"><div className="budget-card-label"><Wallet size={17}/> Budget mensuel</div><strong>{money(budget)}</strong><form className="budget-inline-form" onSubmit={saveBudget}><input aria-label="Montant du budget mensuel" type="number" min="0" step="0.01" placeholder="Définir le budget (€)" value={budgetInput} onChange={e=>setBudgetInput(e.target.value)}/><button className="primary-button" disabled={saving}>{saving?"…":"Enregistrer"}</button></form><label className="budget-recurring-toggle"><input type="checkbox" checked={budgetRecurring} onChange={e=>void toggleBudgetRecurring(e.target.checked)}/> Reconduire ce budget chaque mois</label></article>
   <article className="budget-card"><div className="budget-card-label"><Receipt size={17}/> Dépenses totales</div><strong>{money(spent)}</strong><span>{expenses.length} dépense(s) comptabilisée(s) · {bills.length} facture(s) hors budget</span></article>
   <article className="budget-card"><div className="budget-card-label"><TrendingUp size={17}/> Gains du mois</div><strong className="budget-positive">{money(gained)}</strong><span>{gains.length} gain(s) ajouté(s) au budget</span></article>
   <article className="budget-card"><div className="budget-card-label"><CreditCard size={17}/> Reste disponible</div><strong className={remaining<0?"budget-negative":"budget-positive"}>{money(remaining)}</strong><span>{budget+gained>0?Math.min(100,spent/(budget+gained)*100).toFixed(0)+" % du budget disponible utilisé":"Définis ton budget"}</span></article>
  </section>
  {budget+gained>0&&<div className="budget-progress"><div style={{width:Math.min(100,spent/(budget+gained)*100)+"%"}}/></div>}
  <div className="budget-tabs">{([{id:"overview",label:"Vue d’ensemble"},{id:"expenses",label:"Dépenses"},{id:"bills",label:"Factures"},{id:"history",label:"Historique"}] as {id:Tab;label:string}[]).map(t=><button key={t.id} className={tab===t.id?"active":""} onClick={()=>setTab(t.id)}>{t.label}</button>)}</div>
  {tab==="overview"&&<section className="budget-panel budget-category-panel"><div className="budget-panel-heading"><div><h2>Répartition des dépenses</h2><p className="muted">Dépenses par catégorie pour {monthLabel}. Gains et factures exclus.</p></div></div>{categoryTotals.length===0?<div className="budget-empty">Aucune dépense à répartir pour ce mois.</div>:<div className="budget-category-chart"><div className="budget-pie" role="img" aria-label="Camembert des dépenses par catégorie" style={{background:`conic-gradient(${chartGradient})`}}><div className="budget-pie-hole"><strong>{money(chartTotal)}</strong><span>Total dépensé</span></div></div><div className="budget-category-legend">{categoryTotals.map((item,index)=><div className="budget-category-row" key={item.category}><span className="budget-category-dot" style={{background:categoryColors[index%categoryColors.length]}}/><span>{item.category}</span><strong>{money(item.total)}</strong><small>{(item.total/chartTotal*100).toFixed(1)} %</small></div>)}</div></div>}</section>}
  <section className="budget-panel">
   <div className="budget-panel-heading"><div><h2>{tab==="overview"?"Dernières opérations":tab==="expenses"?"Mes dépenses":tab==="bills"?"Mes factures":"Historique du mois"}</h2><p className="muted">{tab==="bills"?"Historique des factures et consommations réelles, sans impact sur ton budget.":"Seules les dépenses réduisent le budget. Les factures restent un historique séparé."}</p></div></div>
   <div className="budget-quick-actions"><button onClick={()=>createEntry("expense")}><Plus size={15}/> Nouvelle dépense</button><button onClick={()=>createEntry("gain")}><TrendingUp size={15}/> Ajouter un gain</button><button onClick={()=>createEntry("bill")}><Plus size={15}/> Ajouter une facture</button></div>
   {loading?<div className="budget-empty">Chargement…</div>:visible.length===0?<div className="budget-empty"><CalendarDays size={25}/><strong>Aucune opération pour ce mois</strong><span>Ajoute une dépense, un gain ou une facture pour commencer.</span></div>:
    <div className="budget-entry-list">{(tab==="overview"?visible.slice(0,8):visible).map(entry=><div className="budget-entry" key={entry.id}><div className="budget-entry-icon">{entry.kind==="bill"?<Receipt size={18}/>:entry.kind==="gain"?<TrendingUp size={18}/>:<Wallet size={18}/>}</div><div className="budget-entry-info"><strong>{entry.title}</strong><span>{entry.category||"Autres"} · {dateText(entry.entry_date)}{entry.consumption!=null?" · "+entry.consumption+" "+(entry.unit||""):""}</span>{entry.note&&<small>{entry.note}</small>}</div><div className={`budget-entry-amount ${entry.kind==="gain"?"budget-gain-amount":""}`}>{entry.kind==="gain"?"+ ":"− "}{money(Number(entry.amount))}<span>{entry.kind==="bill"?"Facture hors budget":entry.kind==="gain"?"Gain · augmente le disponible":entry.recurrence_id?"Dépense récurrente":"Dépense"}</span></div><div className="budget-entry-actions"><button className="icon-button" aria-label="Modifier" onClick={()=>editEntry(entry)}><Pencil size={15}/></button><button className="icon-button" aria-label="Supprimer" onClick={()=>deleteEntry(entry)}><Trash2 size={15}/></button></div></div>)}</div>}
  </section>
  <div className="budget-separation"><Wallet size={16}/> Le Budget est indépendant de ton patrimoine : aucune opération ne modifie tes comptes ou tes investissements.</div>
  {modal&&<div className="modal-overlay" onClick={()=>!saving&&setModal(false)}><div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="budget-entry-title" onClick={e=>e.stopPropagation()}><div className="modal-header"><div><p className="eyebrow">{kind==="bill"?"SUIVI DES FACTURES":kind==="gain"?"SUIVI DES GAINS":"SUIVI DES DÉPENSES"}</p><h2 id="budget-entry-title">{editing?"Modifier l’opération":kind==="bill"?"Ajouter une facture":kind==="gain"?"Ajouter un gain":"Ajouter une dépense"}</h2><p className="muted">{kind==="bill"?"Cette facture est conservée à titre historique et ne modifie jamais le budget.":kind==="gain"?"Ce gain augmente le montant disponible du mois sélectionné.":"Cette dépense réduit le budget du mois sélectionné."}</p></div><button className="icon-button" onClick={()=>setModal(false)} disabled={saving}><X size={19}/></button></div>
   <form onSubmit={saveEntry}>
    <label className="form-field"><span>Libellé *</span><input autoFocus required maxLength={120} placeholder={kind==="bill"?"Ex. Facture électricité":kind==="gain"?"Ex. Remboursement assurance":"Ex. Courses alimentaires"} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
    <label className="form-field"><span>Montant (€) *</span><input type="number" required min="0.01" step="0.01" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></label>
    <label className="form-field"><span>Date *</span><input type="date" required value={form.entry_date} onChange={e=>setForm({...form,entry_date:e.target.value})}/></label>
    <label className="form-field"><span>Catégorie</span><select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{(kind==="gain"?gainCategories:categories).map(c=><option key={c}>{c}</option>)}</select></label>
    {kind==="expense"&&!editing&&<label className="budget-recurring-toggle"><input type="checkbox" checked={repeatExpense} onChange={e=>setRepeatExpense(e.target.checked)}/> Répéter cette dépense chaque mois</label>}
    {kind==="expense"&&editing?.recurrence_id&&<><label className="budget-recurring-toggle"><input type="checkbox" checked={applyForward} onChange={e=>{setApplyForward(e.target.checked);if(e.target.checked)setStopRecurrence(false);}}/> Modifier cette dépense à partir de ce mois et pour les suivants</label><label className="budget-recurring-toggle"><input type="checkbox" checked={stopRecurrence} onChange={e=>{setStopRecurrence(e.target.checked);if(e.target.checked)setApplyForward(false);}}/> Arrêter la récurrence à partir de ce mois</label><p className="muted">Sans option, seul le montant de ce mois sera modifié.</p></>}
    {kind==="bill"&&<><label className="form-field"><span>Consommation (facultatif)</span><input type="number" min="0" step="0.001" value={form.consumption} onChange={e=>setForm({...form,consumption:e.target.value})}/></label><label className="form-field"><span>Unité</span><select value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})}><option>kWh</option><option>m³</option><option>litres</option><option>mois</option><option>unités</option></select></label></>}
    <label className="form-field"><span>Note (facultatif)</span><textarea rows={3} maxLength={1000} value={form.note} onChange={e=>setForm({...form,note:e.target.value})}/></label>
    {error&&<div className="form-error">{error}</div>}
    <div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setModal(false)} disabled={saving}>Annuler</button><button type="submit" className="primary-button" disabled={saving}>{saving?"Enregistrement…":"Enregistrer"}</button></div>
   </form>
  </div></div>}
 </div>;
}
