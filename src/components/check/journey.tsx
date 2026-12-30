"use client";
import {InsightPanel} from "@/experience/decision/insight";
import { useEffect, useState, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTrip } from "@/hooks/use-trip";
import { countries } from "@/lib/countries";
import { read, scope, write } from "@/lib/tools/tab";
import { planner } from "@/lib/tools/planner";
import { toPlannerDraft } from "@/experience/adapters/tools";
import { fromTripInput,toTripInput, emptyDraft } from "@/experience/adapters/trip-input";
import { toDecisionView } from "@/experience/adapters/decision-view";
import type { Category, TripDraft } from "@/experience/contracts";
import type { Unread } from "@/experience/adapters/read-trip";
import type { Snapshot } from "@/lib/decision/snapshot";
import { TripForm } from "@/experience/check/trip-form";
import { AnswerHeader } from "@/experience/decision/answer-header";
import { DecisionPanel, Confidence } from "@/experience/decision/decision-panel";
import { CostBreakdown } from "@/experience/decision/cost-breakdown";
import dynamic from "next/dynamic";
const CostEditor=dynamic(()=>import("@/experience/decision/cost-editor").then(m=>m.CostEditor));
import { Button, ButtonLink } from "@/experience/ui/button";
import { focusAnswer } from "@/experience/ui/focus";
import { photoFor } from "@/experience/assets/photos";
import { nextStep } from "@/experience/decision/next-step";
import { hasNepalEvidence, nepalClarification } from "@/lib/nepal/identity";
import { note } from "@/lib/measurement/browser";

const names = countries.map(c=>c.name);
type Checked = {insight?:import("@/lib/st4b/assess").Insight;snapshot:Snapshot;receipt:string;operationId:string};
export type CheckDraft = {draft:TripDraft; base?:Snapshot["input"]; sample?:boolean; text?:string; unread?:Unread[]; checked?:Checked; saved?:string; left?:string[]; edited?:boolean};
type State = CheckDraft & {owner:string; pending?:string};
function keep({owner,pending,...data}:State) {
  // Keep the draft and save receipt through auth, never cache the optional verdict.
  const stored=data.checked ? {...data,refreshInsight:true,checked:{...data.checked,insight:undefined}} : data;
  write("check",owner,{data:JSON.stringify(stored),pending:pending??""});
}
async function post(path:string, body:unknown) {
  const response=await fetch("/api/trip/check"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body as object,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}),cache:"no-store",signal:AbortSignal.timeout(20000)});
  const data=await response.json();
  if (!response.ok) throw Error(data.error || "Review the details and try again.");
  return data;
}
function problem(e:unknown) {
  return e instanceof Error && !(e instanceof TypeError || e instanceof DOMException || e instanceof SyntaxError) ? e.message : "Connection interrupted. Retry the same request.";
}
function localToday() {
  const now=new Date();
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
}
export function CheckJourney({plannerPage}:{plannerPage:ReactNode}) {
  const {loading,user,verifiedSession}=useAuth();
  const [resumeError,showResumeError]=useState(false);
  const [state,setState]=useState<State|"planner">();
  useEffect(()=>{
    if(loading||!verifiedSession) return;
    let active=true;
    void scope(user?.id).then(async owner=>{
      const resume=/^#resume=([a-zA-Z0-9_-]{1,120})$/.exec(location.hash)?.[1];
      if (resume && active) {
        try {
          if(!user) throw Error();
          const response=await fetch("/api/trip/"+resume,{cache:"no-store"});
          const trip=await response.json();
          if(!response.ok || trip.role!=="owner" || !trip.decision || trip.id!==resume ||
             trip.rights?.headId!==trip.id || trip.destinations.some((s:{itinerary:unknown[]})=>s.itinerary.length)) throw Error();
          if(!active)return;
          if(read("check",owner) && !window.confirm("Replace this tab’s budget check with the saved one?")){
            window.history.replaceState(window.history.state,"","/plan/check");
            location.reload();
            return;
          }
          const next={owner,base:trip.input,draft:fromTripInput(trip.input),sample:trip.sample};
          keep(next);
          window.history.replaceState(window.history.state,"","/plan/check");
          return setState(next);
        } catch { if(active)showResumeError(true);return; }
      }
      if(!active) return;
      const saved=read("check",owner), f=read("planner",owner);
      try {
        if(saved?.data) {
          const data=JSON.parse(saved.data);
          if(data?.draft?.party) {
            if(data.checked){
              try{
                const fresh=await post("",{input:data.checked.snapshot.input});
                if(!active)return;
                if(fresh.receipt===data.checked.receipt) {
                  data.checked={...fresh,operationId:data.checked.operationId};
                }
                else {data.checked=undefined;return setState({...data,owner,pending:undefined});}
              }catch{if(active)setState({...data,owner,checked:undefined,pending:undefined});return;}
            }
            if(!user && saved.pending) write("check",owner,{data:saved.data});
            return setState({...data,owner,pending:user?saved.pending:undefined});
          }
        }
        if(f && f.mode!=="check") return setState("planner");
        if(f) {
          const mapped=toPlannerDraft(planner(f),f.typical==="yes");
          return setState({...mapped,sample:!!f.sample,owner});
        }
      } catch { write("check",owner); }
      setState({owner,draft:{...emptyDraft,partyUnclear:true}});
    });
    return ()=>{active=false;};
  },[user,loading,verifiedSession]);
  if(!loading&&!verifiedSession) return <p role="alert">Reconnect to verify this tab before opening a draft.</p>;
  if(resumeError)return <p role="alert">Open the current budget check from your own account. <Link href="/trips" className="underline">My Trips</Link></p>;
  if(state==="planner") return plannerPage;
  return !loading && state ? <Check key={state.owner} initial={state} /> : <p className="p-6" role="status">Opening your budget check…</p>;
}
function Check({initial}:{initial:State}) {
  const {user}=useAuth(), router=useRouter();
  const [s,set]=useState(initial), [error,fail]=useState(""), [busy,wait]=useState(false);
  const [category,editCost]=useState<Category>();
  const {draft,checked,owner}=s;
  const generation=useTrip();
  const starting=useRef(false);
  const [confirmPlan,plan]=useState(initial.pending==="plan" && !!user);
  const saving=useRef(false), active=useRef(true), request=useRef(0);
  useEffect(()=>{active.current=true;return ()=>{active.current=false;};},[]);
  const view=checked && toDecisionView(checked.snapshot.decision,checked.snapshot.input.details?.locked);
  const update=(next:State)=>{if(active.current){keep(next);set(next);}};
  const save=async()=>{
    if(generation.loading || !checked || saving.current || s.saved) return;
    saving.current=true;
    fail("");
    update({...s,pending:"save"});
    if(!user) {saving.current=false;router.push("/auth/signup?redirect=%2Fplan%2Fcheck");return;}
    wait(true);
    try {
      const {tripId}=await post("/save",{input:checked.snapshot.input,sample:!!s.sample && checked.snapshot.input.details?.costs?.some(c=>c.example)===true,receipt:checked.receipt,operationId:checked.operationId,owner:user.id,confirm:true});
      update({...s,saved:tripId,pending:undefined});
    } catch(e){fail(problem(e));}
    finally {wait(false);saving.current=false;}
  };
  useEffect(()=>{
    if(initial.pending==="save" && user && !starting.current) {
      starting.current=true;
      void save();
    }
  // Only resume an explicit save on entry. Later changes require another click.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  useEffect(()=>{
    if(generation.trip?.id) router.push("/trips/"+encodeURIComponent(generation.trip.id));
  },[generation.trip,router]);
  async function run(next:TripDraft) {
    if(busy) return "Checking…";
    if(s.text && hasNepalEvidence(s.text)) return nepalClarification;
    if(next.places.some(p=>!p.trim())) return "Enter a name for each stop or remove the empty stop.";
    fail(""); wait(true);
    const current=++request.current;
    try {
      const answer:Checked=await post("",{input:toTripInput(next,s.base)});
      if(!active.current || current!==request.current) return null;
      update({...s,draft:next,checked:answer,pending:undefined,saved:undefined});
      plan(false);
      window.scrollTo(0,0);focusAnswer();
      return null;
    } catch(e) {return current===request.current ? problem(e) : null;}
    finally {if(current===request.current)wait(false);}
  }
  const revise=()=>{
    request.current++;
    update({...s,checked:undefined,saved:undefined,pending:undefined});
    fail("");plan(false);window.scrollTo(0,0);focusAnswer();
  };
  const alert=error && <p role="alert" className="my-4 text-over">{error} <ButtonLink kind="text" href="/nepal">Nepal restrictions</ButtonLink></p>;
  const sample=s.sample && (!draft.costs.length || draft.costs.some(c=>c.example)) && <p className="st-small my-1 font-semibold text-ink-2">Fictional example · Editable prices in {draft.currency}</p>;
  if(!view || !checked) return <div className="mx-auto max-w-3xl px-5 py-6">
    <h1 className="st-display">Check my trip</h1>
    <p className="my-3">Review the details before checking. No sign-in or credit needed.</p>
    {sample}
    {s.text && <p>English only. Review your original description for anything missed. “{s.text}”</p>}
    {s.unread?.length ? <ul className="my-3 list-disc pl-5">{s.unread.map((u,i)=><li key={i}>Please clarify {u.text}</li>)}</ul>:null}
    {!!s.left?.length && <p>Estimates left in the calculator · {s.left.join(", ")}</p>}
    <fieldset className="min-w-0" disabled={busy||generation.loading}><TripForm reconfirm={!!initial.edited} countries={names} value={draft} today={localToday()} understood={!!s.text || !!s.sample}
      review={s.unread?.map(x=>x.section)} onValue={next=>{if(!busy) update({...s,draft:next,edited:true});}}
      onSubmit={()=>void run(draft).then(message=>fail(message??""))}
      busy={busy?"Checking…":undefined} submitLabel="Check my budget"
      footnote="Typical prices use undated USD planning profiles for Japan, Portugal and Thailand. Other places need your own prices."/></fieldset>
    {alert}
  </div>;
  const step=nextStep(view);
  return <div className="st-wrap py-4 md:py-8">
    <AnswerHeader decision={view} origin={draft.origin} photo={photoFor(...draft.places,draft.country)}
      action={<div className="flex flex-wrap items-center gap-3">
        <Button kind="text" size="sm" disabled={busy||generation.loading} onClick={revise}>Edit</Button>
        {s.saved?<ButtonLink size="sm" href={"/trips/"+s.saved}>Open saved trip</ButtonLink>:
          <Button kind="secondary" size="sm" busy={busy?"Working…":undefined} onClick={save}><Bookmark/>Save</Button>}
      </div>}/>
    {sample}
    {alert}
    {s.saved && <p role="status" className="mb-3 font-semibold text-fits">Saved in My Trips. No credit used.</p>}
    <div inert={busy||generation.loading} className="grid items-start gap-6 lg:grid-cols-2 lg:gap-12">
      <div className="space-y-4">
        {checked.insight?<InsightPanel value={checked.insight} onEdit={editCost}/>:<>
        <DecisionPanel decision={view} step={step.action.type==="cheaper" ? {...step,label:"Edit lodging",action:{type:"cost",category:"accommodation"}}:step}
          onAction={action=>{
            if(busy) return;
            if(action.type==="cost") editCost(action.category);
            else if(action.type==="save") {if(s.saved) router.push("/trips/"+s.saved);else void save();}
            else revise();
          }}/>
        <Confidence decision={view}/>
        <p className="st-small text-ink-2">Planning estimate in {view.currency}. Typical prices use undated USD profiles. Check current prices before booking.</p>
        {!confirmPlan ? <Button kind="secondary" disabled={busy||generation.loading} onClick={()=>{
          note("planning_cta_selected");
          if(!user){ update({...s,pending:"plan"});router.push("/auth/login?redirect=%2Fplan%2Fcheck"); }
          else plan(true);
        }}>Plan an itinerary</Button>:<div className="space-y-2">
          <p>A new itinerary uses one included plan or, after your allowance, one trip credit. Membership limits apply.</p>
          <Button busy={generation.loading?"Planning…":undefined} onClick={()=>void generation.generateTrip(checked.snapshot.input)}>Confirm and generate itinerary</Button>
          {generation.error && <p role="alert">{generation.error}</p>}
        </div>}
        </>}
        <Button kind="text" onClick={()=>{write("check",owner);write("planner",owner);window.location.replace("/plan/check");}}>Start a new check</Button>
      </div>
      <div><h2 className="st-heading mb-4">All costs</h2><CostBreakdown decision={view} onEdit={editCost}/></div>
    </div>
    {category && <CostEditor category={category} decision={view} current={draft.costs.find(c=>c.category===category)}
      onClose={()=>editCost(undefined)} perUnit onSave={edit=>{
        const costs=draft.costs.filter(c=>c.category!==category), unknown=draft.unknown.filter(c=>c!==category);
        if(edit.mode==="price") costs.push(edit.cost);
        if(edit.mode==="none") costs.push({category,price:0,paid:0,currency:draft.currency,unit:"trip"});
        if(edit.mode==="unknown") unknown.push(category);
        return run({...draft,costs,unknown});
      }}/>}
  </div>;
}
