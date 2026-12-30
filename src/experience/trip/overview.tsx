import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { DayView, DecisionView } from "../contracts";
import { cn } from "@/lib/utils";
import { photoFor } from "../assets/photos";
import { verdictSentence, verdictWord } from "../adapters/decision-view";
import { money, moneyRange, clock, day as formatDay, moneyWords, party, plural } from "../format";
import { FitLine } from "../decision/fit-line";
import { verdictStyle } from "../decision/verdict";
import { PlacePhoto } from "../ui/place-photo";
import { Point } from "../ui/route";

/** What a traveler needs in one look: the next thing to do, what is booked, how the days run, and whether it fits. */
export function TripOverview({
  id,
  decision: d,
  days,
  action,
  resumeId=id,
  reserved,
}: {
  id: string;
  decision: DecisionView;
  days: DayView[];
  action: ReactNode;
  resumeId?:string;
  reserved: { title: string; when: string }[];
}) {
  const look = verdictStyle[d.kind],
    [booked, ...later] = reserved,
    href = (view: string) => `/trips/${id}?view=${view}`;
  return (
    <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-y-10">
      <section aria-labelledby="money" className="min-w-0 lg:col-start-2 lg:row-start-1">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="money" className="flex items-center gap-2.5">
            <span aria-hidden data-fill className={cn("grid size-7 shrink-0 place-items-center rounded-full text-white", look.solid)}>
              <look.icon strokeWidth={2.5} className="size-4" />
            </span>
            <span className="st-title lg:text-[1.625rem]!">{verdictWord(d)}</span>
          </h2>
          <More href={href("budget")}>All costs</More>
        </div>
        <p className="mt-1 text-lg">
          {d.missingPrices ? "Priced so far: " : ""}
          {d.total ? (
            <strong className="font-semibold">
              <span aria-hidden>{moneyRange(d.total, d.currency)}</span>
              <span className="sr-only">{moneyWords(d.total, d.currency)}</span>
            </strong>
          ) : (
            "no prices yet"
          )}
          {d.paid > 0 && <span className="text-base text-ink-2">, {money(d.paid, d.currency)} already paid</span>}
        </p>
        <p className="text-ink-2">{verdictSentence(d)}</p>
        <FitLine
          total={d.compared.range}
          paid={d.compared.paid}
          budget={d.budget}
          currency={d.currency}
          kind={d.kind}
          incomplete={d.missingPrices}
          className="mt-3"
        />
      </section>
      <div className="min-w-0 space-y-10 lg:row-span-2 lg:row-start-1 lg:space-y-12">
        <section aria-labelledby="next" className="min-w-0">
          <h2 id="next" className="sr-only">
            Next for this trip
          </h2>
          <div className="rounded-surface border border-line bg-surface p-5 shadow-lift md:p-7">
            {action}
            {booked && (
              <p className="mt-4 flex items-start gap-3 border-t border-line pt-4">
                <Point state="settled" className="mt-1.5" />
                <span>
                  <span className="font-semibold">{booked.title}</span>
                  <span className="block text-ink-2">Booked for {booked.when}</span>
                </span>
              </p>
            )}
          </div>
        </section>
        {days.length > 0 ? <section aria-labelledby="plan">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="plan" className="st-title">
              Your days
            </h2>
            <More href={href("itinerary")}>Full itinerary</More>
          </div>
          <ol className="mt-3">
            {days.map((x, i) => {
              const moved = i === 0 || days[i - 1].place !== x.place,
                last = i === days.length - 1,
                fixed = x.items.filter(a => a.status === "reserved"),
                plans = x.items.filter(a => a.kind !== "rest" && a.status !== "reserved" && a.status !== "unavailable").map(a => a.title);
              return (
                <li key={x.day} className="relative pl-9"><article id={`day-${x.day}`}>
                  {!last && (
                    <span
                      aria-hidden
                      data-fill
                      className={cn("absolute bottom-0 left-[11px] top-7 w-0.5", x.items.length ? "bg-sea/45" : "st-dash-y text-sea")}
                    />
                  )}
                  {moved && days.some(o => o.place !== x.place) && (
                    <div className={cn("flex items-center gap-3 pb-1 text-lg font-semibold", i > 0 && "pt-4")}>
                      <PlacePhoto
                        photo={photoFor(x.place)}
                        name={x.place}
                        decorative
                        sizes="64px"
                        className="h-9 w-14 shrink-0 rounded-control"
                      />
                      {x.place}
                    </div>
                  )}
                  <Link
                    prefetch={false} href={`${href("itinerary")}#day-${x.day}`}
                    className="group relative -ml-9 flex items-start gap-3 rounded-control py-2.5 pl-9 pr-1"
                  >
                    <span
                      aria-hidden
                      data-fill
                      className={cn(
                        "absolute left-0 top-3 grid size-6 place-items-center rounded-full border-2 text-[0.8125rem] font-semibold leading-none",
                        last ? "border-coral bg-surface" : fixed.length ? "border-sea bg-sea text-white" : "border-sea bg-paper",
                      )}
                    >
                      {x.day}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-2.5">
                        <span className="font-semibold group-hover:text-sea group-hover:underline">
                          <span className="sr-only">Day {x.day}: </span>
                          {x.title}
                        </span>
                        {x.date && <span className="st-small text-ink-3">{formatDay(x.date)}</span>}
                      </span>
                      <span className="block text-ink-2">
                        {plans.length
                          ? plans.slice(0, 2).join(", ") + (plans.length > 2 ? `, and ${plans.length - 2} more` : "")
                          : fixed.length
                            ? ""
                            : "Nothing planned yet"}
                      </span>
                      {fixed.map(a => (
                        <span key={a.id} className="mt-0.5 flex items-center gap-2 font-medium">
                          <Point state="settled" className="size-2.5" />
                          {a.title}
                          {a.time && `, ${clock(a.time)}`}
                        </span>
                      ))}
                    </span>
                    <ArrowRight aria-hidden className="mt-1 size-4 shrink-0 text-ink-3 group-hover:text-sea" />
                  </Link>
                </article></li>
              );
            })}
          </ol>
        </section> : <p>This saved budget has no itinerary. <Link className="underline" href={"/plan/check#resume="+encodeURIComponent(resumeId)}>Plan this trip</Link></p>}
      </div>
      <div className="min-w-0 space-y-10 lg:col-start-2 lg:row-start-2">
        {(d.missing.length > 0 || later.length > 0) && (
          <section aria-labelledby="needs">
            <h2 id="needs" className="st-heading">
              {d.missing.length ? "Still to settle" : "Also booked"}
            </h2>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {d.missing.map(m => (
                <li key={m.id}>
                  <Link
                    href={m.kind === "detail" ? href("details") : href("budget")}
                    className="flex min-h-12 items-start gap-3 py-3 hover:text-sea"
                  >
                    <Point state="missing" className="mt-1.5" />
                    <span className="font-medium">{m.text}</span>
                  </Link>
                </li>
              ))}
              {later.map(r => (
                <li key={r.title} className="flex items-start gap-3 py-3">
                  <Point state="settled" className="mt-1.5" />
                  <span>
                    <span className="font-medium">{r.title}</span>
                    <span className="st-small block text-ink-2">Booked for {r.when}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section aria-labelledby="who">
          <h2 id="who" className="st-heading">
            Who’s going
          </h2>
          <p className="mt-1">{party(d.party)}</p>
          <p className="text-ink-2">
            {plural(d.party.rooms, "room")} for {plural(d.nights, "night")}
          </p>
          <More href={href("details")}>Trip details</More>
        </section>
      </div>
    </div>
  );
}
function More({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      prefetch={false} href={href}
      className="inline-flex min-h-11 shrink-0 items-center font-semibold text-sea underline decoration-1 underline-offset-4 hover:decoration-2"
    >
      {children}
    </Link>
  );
}
