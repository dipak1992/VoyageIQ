"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { DecisionView, PlaceKey } from "../contracts";
import { verdictSentence, verdictWord } from "../adapters/decision-view";
import { FitLine } from "../decision/fit-line";
import { verdictStyle } from "../decision/verdict";
import { day, money, moneyRange, party, plural } from "../format";
import { announce } from "../ui/announce";
import { Segmented } from "../ui/choice";
import { MoneyRange } from "../ui/money-range";
import { PlacePhoto } from "../ui/place-photo";
import { Point } from "../ui/route";
import { cn } from "@/lib/utils";

/** One example trip. The sentence, photo, party, budget and answer all come from the same record, so they can’t drift apart. */
export interface StageSample {
  id: string;
  /** Short name on the switch, such as "Japan". */
  tab: string;
  startDate?: string;
  sentence: string;
  from: string;
  to: string;
  photo: PlaceKey;
  /** Where to look in the photo, when the answer card would cover its subject. */
  focus?: string;
  decision: DecisionView;
  /** What to check next, in a few words. */
  next: string;
  href: string;
}
/** The homepage hero: a question, a place to answer it, and one worked example that belongs to it.
 *  The input receives the same sentence that the example answers. Switching never touches what someone typed. */
export function TripStage({
  title,
  lead,
  samples,
  onReview,
  children,
}: {
  title: string;
  lead: string;
  samples: StageSample[];
  onReview:(sample:StageSample)=>void;
  children: (sample: StageSample) => ReactNode;
}) {
  const [id, setId] = useState(samples[0].id),
    s = samples.find(x => x.id === id) ?? samples[0],
    d = s.decision,
    look = verdictStyle[d.kind];
  const pick = (next: string) => {
    const n = samples.find(x => x.id === next)!;
    setId(next);
    announce(
      `Example: ${n.tab}. ${verdictWord(n.decision)}. ${n.decision.total ? moneyRange(n.decision.total, n.decision.currency).replace("–", "to") : ""}`,
    );
  };
  return (
    <section className="relative lg:pb-10">
      <div className="st-wrap lg:grid lg:gap-6 lg:min-h-[41rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:items-start">
        <div className="relative z-2 pt-5 md:pt-10 lg:mr-6 lg:pt-16 [@media(max-height:480px)]:max-lg:pt-3!">
          <h1 className="st-display lg:max-w-[9ch] lg:text-[clamp(3.5rem,1.2rem+3.6vw,5rem)]!">{title}</h1>
          <p className="st-lead mt-2.5 max-w-[34ch] md:mt-4 [@media(max-height:480px)]:max-lg:mt-1! [@media(max-height:480px)]:max-lg:max-w-none">
            {lead}
          </p>
          <div className="mt-4 md:mt-7 [@media(max-height:480px)]:max-lg:mt-3!">{children(s)}</div>
        </div>
        <figure
          aria-label={`Example trip: ${s.tab}`}
          className="relative mx-[-1.25rem] mt-5 md:mx-0 md:mt-10 lg:static lg:mt-0 lg:flex lg:min-h-[41rem] lg:items-end lg:justify-end"
        >
          <div
            key={s.photo}
            className="st-reveal relative overflow-hidden md:rounded-surface lg:absolute lg:inset-y-0 lg:left-[48%] lg:right-0 lg:rounded-none lg:rounded-bl-[5rem]"
          >
            <PlacePhoto
              photo={s.photo}
              name={s.to}
              focus={s.focus}
              eager
              sizes="(min-width:1024px) 58vw, 100vw"
              className="aspect-[3/1] md:aspect-[2/1] lg:aspect-auto lg:h-full"
            />
          </div>
          <figcaption className="relative z-1 mx-5 -mt-6 rounded-surface bg-surface p-4 shadow-float md:mx-auto md:-mt-24 md:max-w-xl md:p-6 lg:mx-0 lg:mt-0 lg:mb-[-2.5rem] lg:w-full lg:max-w-[29rem]">
            <Segmented
              hideLabel
              label="Example trip"
              value={s.id}
              onValue={pick}
              options={samples.map(x => ({ value: x.id, label: x.tab }))}
            />
            <p className="mt-1 flex items-center gap-2 text-xl font-semibold tracking-[-0.02em] md:text-2xl">
              <span aria-hidden data-fill className={cn("grid size-7 shrink-0 place-items-center rounded-full text-white", look.solid)}>
                <look.icon strokeWidth={2.5} className="size-4" />
              </span>
              {verdictWord(d)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 font-semibold">
              <span aria-hidden data-fill className="size-3 shrink-0 rounded-full border-[3px] border-sea" />
              {s.from}
              <span className="sr-only"> to </span>
              <span aria-hidden data-fill className="h-0.5 min-w-6 flex-1 bg-sea" />
              <Point state="end" />
              {s.to}
            </div>
            <p className="st-small mt-1 text-ink-2">
              Fictional example · {s.startDate && day(s.startDate,{month:"short",day:"numeric",year:"numeric"})} · {plural(d.days, "day")}, {party(d.party)}, {money(d.budget, d.currency)} budget
            </p>
            {d.total && (
              <p className="mt-1">
                <strong className="font-semibold">
                  <MoneyRange value={d.total} currency={d.currency} />
                </strong>{" "}
                for all {d.party.travelers}. <span className="text-ink-2 max-md:hidden">{verdictSentence(d)}</span>
              </p>
            )}
            <FitLine total={d.compared.range} budget={d.budget} currency={d.currency} kind={d.kind} className="mt-3" />
            <button type="button" onClick={()=>onReview(s)}
              className="group mt-3 flex w-full min-h-11 items-center justify-between gap-3 border-t border-line pt-2 font-medium hover:text-sea"
            >
              <span>{s.next}</span>
              <ArrowRight aria-hidden className="size-5 shrink-0 text-sea transition-transform group-hover:translate-x-1" />
            </button>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
