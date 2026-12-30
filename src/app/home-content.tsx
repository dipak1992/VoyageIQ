"use client";

import {useAvailability} from "@/components/availability";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { note } from "@/lib/measurement/browser";
import { countries } from "@/lib/countries";
import { read, scope, write } from "@/lib/tools/tab";
import { TripComposer } from "@/experience/check/trip-composer";
import { TripStage, type StageSample } from "@/experience/home/trip-stage";
import { PhotoLink } from "@/experience/shell/site-shell";
import { Button } from "@/experience/ui/button";
import { readTrip } from "@/experience/adapters/read-trip";
import { emptyDraft } from "@/experience/adapters/trip-input";
import type { CheckDraft } from "@/components/check/journey";
import type { workedExamples } from "@/components/check/examples";
import { FAQ } from "@/components/landing/faq";

export default function LandingPage({samples}:{samples:ReturnType<typeof workedExamples>}) {
  const {photo}=useAvailability();
  const {user,loading,verifiedSession}=useAuth();
  const router=useRouter();
  const [error,fail]=useState("");
  async function open(data:CheckDraft) {
    if(loading||!verifiedSession) return fail("Please wait for your session to connect and try again.");
    const owner=await scope(user?.id);
    const previous=read("check",owner);
    if(previous && !window.confirm("Replace the current budget check in this tab? Saved trips will stay in My Trips.")) return;
    write("check",owner,{data:JSON.stringify(data)});
    write("planner",owner);
    if(!data.sample) note("planning_cta_selected");
    router.push("/plan/check");
  }
  function review(sample:StageSample) {
    const record=samples.find(x=>x.id===sample.id)!;
    void open({draft:record.draft,sample:true});
  }
  function submit(text:string) {
    const example=samples.find(s=>s.sentence===text);
    if(example) return review(example);
    const {draft,unread}=readTrip(text,countries.map(c=>c.name));
    void open({draft,unread,text});
  }
  return <>
    <TripStage title="Can this trip work for you?" lead="Check the total for everyone traveling. See what’s paid, what’s missing and how much you still need."
      samples={samples} onReview={review}>
      {sample=><>
        <TripComposer large example={sample.sentence} examples={samples.map(s=>s.sentence)} onSubmit={submit}
          secondary={<><PhotoLink/><Button kind="text" size="sm" onClick={()=>open({draft:{...emptyDraft,partyUnclear:true}})}>Use a form</Button></>}/>
        {error && <p role="alert" className="text-over">{error}</p>}
      </>}
    </TripStage>
    <section className="st-wrap my-12 md:my-20">
      <h2 className="st-display">Where to start</h2>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["/trip-budget-calculator","Check my trip budget","Add the prices you know and see which costs are still missing."],
          ["/tools","Free travel tools","Split expenses, set a daily limit or save for your next trip."],
          ["/snap-trip","Plan from a photo","Review the destination before you plan. You choose whether to include location data."],
          ["/destinations/jp","Illustrative itinerary for Japan","See how seven days could fit together, from Tokyo to Osaka."],
          ["/nepal","Explore Nepal treks","Review route restrictions and planning requirements."],
          ["/plan/surprise","Help me choose","Open the planner to compare possible destinations."],
        ].filter(([href])=>photo || !["/snap-trip","/plan/surprise"].includes(href)).map(([href,label,description])=><Link key={href} prefetch={false} href={href} onClick={()=>note("planning_cta_selected")} className="border-t border-line pt-4">
          <h3 className="st-heading text-sea">{label} →</h3><p className="mt-2 text-ink-2">{description}</p>
        </Link>)}
      </div>
    </section>
    <FAQ/>
  </>;
}
