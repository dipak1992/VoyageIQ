import Link from "next/link";
import { GuideLink } from "@/components/tools/guide-link";
import { GuideCheck } from "@/components/check/guide-check";
import { PlanningLink } from "@/components/public/planning-link";
import { cn } from "@/lib/utils";
import type { PlaceKey } from "../contracts";

import { PlacePhoto } from "../ui/place-photo";
import { Point } from "../ui/route";
import { RouteLine } from "../trip/trip-route";

export interface GuideView {
  code: string;
  name: string;
  tagline: string;
  description: string;
  photo?: PlaceKey;
  bestTime: string;
  facts: { label: string; value: string }[];
  highlights: { title: string; description: string; photo?: PlaceKey }[];
  days: { day: number; title: string; activities: string[] }[];
  /** One plain sentence on the decision this trip turns on. */
  lead?: string;
  /** The sample route’s places, in order. */
  stops?: { name: string; days: number }[];
  /** What travelers ask before booking. `verify` names the part that changes, so nobody treats it as settled. */
  questions?: { question: string; answer: string; verify?: string }[];
  related: { code: string; name: string; photo?: PlaceKey }[];
}
/** Server component. All guide copy stays in the HTML for search. The page's one job is to hand this place to Check my trip. */
export function DestinationGuide({ guide: g }: { guide: GuideView }) {
  const shown = g.highlights.filter(h => h.photo),
    listed = g.highlights.filter(h => !h.photo);

  return (
    <article>
      <header className="st-wrap grid items-end gap-6 pt-4 md:grid-cols-[1fr_1.35fr] md:gap-12 md:pt-10">
        <div className="order-2 md:order-1 md:pb-6">
          <nav aria-label="Breadcrumb" className="st-small text-ink-2">
            <Link href="/explore" className="inline-flex min-h-8 items-center underline underline-offset-4">
              Explore
            </Link>
          </nav>
          <h1 className="st-display mt-1">{g.name}</h1>
          {g.lead && <p className="st-lead mt-3">{g.lead}</p>}
          <p className={g.lead ? "mt-3 text-ink-2" : "st-lead mt-3"}>When to consider going · {g.bestTime}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <GuideCheck country={g.name} label={`Check my ${g.name} budget`} />
            <PlanningLink className="min-h-12 inline-flex items-center font-semibold underline" href={`/plan/${g.code.toLowerCase()}`}>
              Plan a trip here
            </PlanningLink>
          </div>
        </div>
        <PlacePhoto
          photo={g.photo}
          name={g.name}
          eager
          sizes="(min-width:768px) 660px, 100vw"
          className="order-1 -mx-5 aspect-[3/2] md:order-2 rounded-bl-[4rem] md:mx-0 md:aspect-[4/3] md:rounded-surface md:rounded-bl-[7rem]"
        />
      </header>
      <div className="st-wrap mt-10 grid gap-x-16 gap-y-12 lg:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0 space-y-14">
          <section aria-labelledby="where">
            <h2 id="where" className="st-title">
              Where to go
            </h2>
            {shown.length > 0 && (
              <ul className={cn("mt-5 grid gap-x-6 gap-y-8", shown.length > 1 && "sm:grid-cols-2")}>
                {shown.map(h => (
                  <li key={h.title} className={cn(shown.length === 1 && "grid gap-x-6 sm:grid-cols-2 sm:items-center")}>
                    <PlacePhoto
                      photo={h.photo}
                      name={h.title}
                      decorative
                      sizes="(min-width:1024px) 340px, (min-width:640px) 50vw, 100vw"
                      className="aspect-[3/2] rounded-surface rounded-bl-[2.5rem]"
                    />
                    <div className="mt-3">
                      <h3 className="st-heading">{h.title}</h3>
                      <p className="mt-1 text-ink-2">{h.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {listed.length > 0 && (
              <ul className="mt-6 grid gap-x-6 border-t border-line sm:grid-cols-2">
                {listed.map(h => (
                  <li key={h.title} className="border-b border-line py-5">
                    <h3 className="st-heading">{h.title}</h3>
                    <p className="mt-1 text-ink-2">{h.description}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {g.questions ? (
            <section aria-labelledby="ask">
              <h2 id="ask" className="st-title">
                Before you book
              </h2>
              <dl className="mt-4 border-t border-line">
                {g.questions.map(q => (
                  <div key={q.question} className="border-b border-line py-5">
                    <dt className="st-heading">{q.question}</dt>
                    <dd className="mt-1 max-w-[62ch] text-ink-2">
                      {q.answer}
                      {q.verify && (
                        <span className="mt-2 flex items-center gap-2.5 text-ink">
                          <Point state="estimate" />
                          <span>
                            <span className="font-semibold">Check first:</span> {q.verify.charAt(0).toLowerCase() + q.verify.slice(1)}
                          </span>
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : (
            <section aria-labelledby="about">
              <h2 id="about" className="st-title">
                About {g.name}
              </h2>
              <p className="mt-2 text-ink-2">{g.description}</p>
            </section>
          )}
          <section aria-labelledby="sample">
            <h2 id="sample" className="st-title">
              A sample {g.days.length}-day route
            </h2>
            <p className="mt-1 text-ink-2">An example to start from. Check opening times and prices before you go.</p>
            {g.stops && <RouteLine stops={g.stops} className="mt-6" />}
            <ol className="mt-4">
              {g.days.map(d => (
                <li key={d.day} className="grid grid-cols-[4rem_1fr] gap-3 border-t border-line py-4 last:border-b">
                  <span className="font-semibold text-ink-2">Day {d.day}</span>
                  <div>
                    <h3 className="font-semibold">{d.title}</h3>
                    <p className="mt-0.5 text-ink-2">{d.activities.join(", ")}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <GuideLink country={g.name}/>
              <p className="text-ink-2">Uses your group, dates and budget.</p>
            </div>
          </section>
        </div>
        <aside className="space-y-8">
          <section aria-labelledby="know" className="rounded-surface bg-sunk p-6">
            <h2 id="know" className="st-heading">
              Good to know
            </h2>
            <dl className="mt-3 space-y-3">
              {[
                // Visa, safety and budget lines have no source, date or group size, so they aren’t shown as facts.
                ...g.facts.filter(f => !/best|budget|visa|safe/i.test(f.label)),
                { label: "Entry rules", value: "Check your government’s travel site for your passport" },
              ].map(f => (
                <div key={f.label}>
                  <dt className="st-small text-ink-3">{f.label}</dt>
                  <dd className="font-medium">{f.value}</dd>
                </div>
              ))}
            </dl>
            <p className="st-small mt-4 text-ink-3">General guidance. Check it again before you book.</p>
          </section>
          <section aria-labelledby="tools">
            <h2 id="tools" className="st-heading">
              Work out the cost
            </h2>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {[
                ["/family-vacation-cost-calculator", "Family trip cost"],
                ["/trip-budget-calculator", "Trip budget"],
                ["/travel-savings-calculator", "Savings plan"],
              ].map(([h, t]) => (
                <li key={h}>
                  <Link
                    prefetch={false}
                    href={h.includes("savings") ? h : h + "#guide-" + g.code}
                    className="flex min-h-12 items-center font-medium text-sea hover:underline"
                  >
                    {t}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      <section aria-labelledby="related" className="st-wrap mt-16">
        <h2 id="related" className="st-title">
          Related destinations
        </h2>
        <ul className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
          {g.related.map(r => (
            <li key={r.code}>
              <Link href={`/destinations/${r.code.toLowerCase()}`} className="group block">
                <PlacePhoto
                  photo={r.photo}
                  name={r.name}
                  decorative
                  sizes="(min-width:768px) 270px, 50vw"
                  className="aspect-[4/3] rounded-surface"
                />
                <span className="mt-2 block font-semibold group-hover:text-sea group-hover:underline">{r.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
