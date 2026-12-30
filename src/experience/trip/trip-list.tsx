"use client";
import {useAvailability} from "@/components/availability";
import Link from "next/link";
import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import type { PlaceKey, TripSummaryView } from "../contracts";
import { dates, money, plural } from "../format";
import { FitLine } from "../decision/fit-line";
import { VerdictTag } from "../decision/verdict";
import { attempt } from "../ui/attempt";
import { announce } from "../ui/announce";
import { Button, ButtonLink, IconButton } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Empty, Notice } from "../ui/feedback";
import { focusSoon } from "../ui/focus";
import { PlacePhoto } from "../ui/place-photo";
import { Spoken } from "../ui/spoken";
import { RouteLine, TripRoute } from "./trip-route";
import { cn } from "@/lib/utils";

const meta = (t: TripSummaryView) =>
  `${dates(t.startDate, t.days)}${t.startDate || !t.days ? "" : `, ${plural(t.days, "day")}`}${t.travelers ? ", " + plural(t.travelers, "traveler") : ""}`;
/** With prices missing, a small line would end inside the budget and look like a yes. The trip page shows it with its key. */
const hasLine = (t: TripSummaryView) => !!t.fit?.total && t.verdict !== "incomplete" && !t.incomplete;
/** Next trip first and largest. Drafts are clearly not saved trips. Examples never look like the traveler's own. */
export function TripList({
  trips,
  onSaveDraft,
  onDelete,
  manageSaves,
  loadError,
  onRetry,
  starters = [],
}: {
  trips: TripSummaryView[];
  onSaveDraft: (id: string) => Promise<string | null>;
  manageSaves?:(id:string)=>boolean;
  onDelete: (id: string) => Promise<string | null>;
  loadError?: boolean;
  onRetry?: () => void;
  /** Guides to offer someone with no trips. */
  starters?: { href: string; name: string; photo: PlaceKey }[];
}) {
  const [menu, setMenu] = useState<TripSummaryView>(),
    [error, setError] = useState<string>(),
    [busy, setBusy] = useState(false),
    [saving, setSaving] = useState<string>(),
    [saveError, setSaveError] = useState<string>();
  const of = (s: TripSummaryView["state"]) => trips.filter(t => t.state === s);
  const saved = of("saved").sort((a, b) => (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999")),
    drafts = of("draft"),
    [next, ...rest] = saved,
    dated = rest.filter(t => t.startDate),
    open = rest.filter(t => !t.startDate);
  const options=(t:TripSummaryView)=>{
    if(t.state!=="draft" && manageSaves?.(t.id))return;
    setMenu(t);
  };
  const draft = menu?.state === "draft";
  return (
    <div className="space-y-10 md:space-y-14">
      {loadError && (
        <Notice
          tone="error"
          live
          title="We couldn’t load everything"
          action={
            <Button size="sm" onClick={onRetry}>
              Try again
            </Button>
          }
        >
          Your saved trips are safe. Some may be missing from this list.
        </Notice>
      )}
      {!saved.length && !drafts.length && !of("past").length && !loadError && (
        <div>
          <Empty
            title="No trips yet"
            action={
              <>
                <ButtonLink href="/plan/check">Check my trip</ButtonLink>
                <ButtonLink href="/explore" kind="secondary">
                  Find a destination
                </ButtonLink>
              </>
            }
          >
            Check whether a trip fits your budget. Save it, and it will be here when you come back.
          </Empty>
          {starters.length > 0 && (
            <section aria-labelledby="starters" className="border-t border-line pt-8">
              <h2 id="starters" className="st-heading">
                Not sure where yet?
              </h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-3">
                {starters.map(s => (
                  <li key={s.href}>
                    <Link href={s.href} className="group flex items-center gap-4 sm:block">
                      <PlacePhoto
                        photo={s.photo}
                        name={s.name}
                        decorative
                        sizes="(min-width: 640px) 380px, 128px"
                        className="aspect-[4/3] w-32 shrink-0 rounded-surface sm:w-auto"
                      />
                      <span className="block font-semibold group-hover:text-sea group-hover:underline sm:mt-2.5">{s.name} guide</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      {(next || drafts.length > 0) && (
        <div className={cn("grid items-start gap-x-10 gap-y-9", next && drafts.length && "lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]")}>
          {next && <NextTrip trip={next} onMenu={() => options(next)} />}
          {drafts.length > 0 && (
            <section aria-label="Recoverable drafts" className="min-w-0">
              <h2 id="drafts" className="st-title">
                Recoverable drafts
              </h2>
              <p className="mt-1 max-w-[52ch] text-ink-2">Pick up where you left off, or save it to keep it.</p>
              {saveError && (
                <Notice tone="error" live className="mt-3" title="That trip wasn’t saved">
                  {saveError}
                </Notice>
              )}
              <ul className={cn("mt-3 grid gap-4", !next && "sm:grid-cols-2 lg:grid-cols-3")}>
                {drafts.map(t => (
                  <li key={t.id} className="group relative rounded-surface border border-dashed border-line-strong p-4">
                    <div className="flex items-start gap-3.5 max-[12rem]:flex-wrap">
                      <PlacePhoto
                        photo={t.photo}
                        name={t.title}
                        decorative
                        sizes="80px"
                        className="hidden size-16 shrink-0 rounded-control opacity-90 min-[18rem]:block"
                      />
                      <div className="min-w-0 flex-1 max-[12rem]:basis-full">
                        <Link
                          href={`/trips/${t.id}`}
                          className="inline-flex min-h-7 items-center text-lg font-semibold after:absolute after:inset-0 after:rounded-surface group-hover:text-sea group-hover:underline focus-visible:outline-none! focus-visible:after:outline-3 focus-visible:after:outline-sea"
                        >
                          {t.title}
                        </Link>
                        <p className="st-small text-ink-2">
                          <Spoken>{meta(t)}</Spoken>
                        </p>
                        <p className="st-small text-ink-2">Updated {t.updated}</p>
                      </div>
                      {t.canDiscard && <IconButton className="relative z-1 -mr-2 -mt-1.5" label={`More options for ${t.title}`} onClick={() => setMenu(t)}>
                        <MoreHorizontal />
                      </IconButton>}
                    </div>
                    <div className="relative z-1 mt-3 flex flex-wrap gap-2">
                      <ButtonLink href={`/trips/${t.id}`} size="sm">
                        Keep planning
                      </ButtonLink>
                      <Button
                        size="sm"
                        kind="secondary"
                        busy={saving === t.id ? "Saving" : undefined}
                        onClick={async () => {
                          setSaving(t.id);
                          const e = await attempt(() => onSaveDraft(t.id));
                          setSaving(undefined);
                          if (!e) {
                            announce("Trip saved.");
                            focusSoon(() => document.querySelector<HTMLElement>("#upcoming"));
                          }
                          setSaveError(e ?? undefined);
                        }}
                      >
                        Save trip
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      {dated.length > 0 && <Group id="later" title="Later trips" trips={dated} onMenu={options} />}
      {open.length > 0 && (
        <Group id="open" title={next?.startDate ? "Saved, dates open" : "More saved trips"} trips={open} onMenu={options} />
      )}
      {(of("past").length > 0 || of("example").length > 0) && (
        <div className="grid items-start gap-x-10 gap-y-10 lg:grid-cols-2">
          {of("past").length > 0 && (
            <Group narrow id="past" title="Past trips" note="Kept as you left them." trips={of("past")} onMenu={options} />
          )}
          {of("example").length > 0 && (
            <Group
              id="examples"
              title="Example trips"
              note="Samples to look around. These aren’t yours and don’t use your free trip."
              trips={of("example")}
              narrow
            />
          )}
        </div>
      )}
      {menu && (
        <Dialog
          title={menu.title}
          onClose={() => {
            if (busy) return;
            setMenu(undefined);
            setError(undefined);
          }}
          footer={
            <>
              <Button
                kind="danger"
                busy={busy ? "Deleting" : undefined}
                onClick={async () => {
                  setBusy(true);
                  const e = await attempt(() => onDelete(menu.id));
                  setBusy(false);
                  if (e) setError(e);
                  else {
                    announce(draft ? "Draft discarded." : "Trip removed.");
                    setMenu(undefined);
                  }
                }}
              >
                {draft ? "Discard draft" : "Remove from My Trips"}
              </Button>
              <Button kind="secondary" onClick={() => setMenu(undefined)}>
                Keep it
              </Button>
            </>
          }
        >
          {error && (
            <Notice tone="error" live className="mb-4">
              {error}
            </Notice>
          )}
          <p>
            {draft
              ? "Discarding permanently deletes this draft. Discarding does not restore an allowance or credit."
              : "This removes the trip from your list."}
          </p>
        </Dialog>
      )}
    </div>
  );
}
/** The trip that’s coming up, with its places in order. */
function WatchLink({trip}:{trip:TripSummaryView}){
  return useAvailability().flights && trip.watchable ?
    <Link className="relative z-10 inline-flex min-h-11 items-center font-semibold text-sea underline" href={"/flights?trip="+encodeURIComponent(trip.id)}>Track flights</Link>:null;
}
function NextTrip({ trip: t, onMenu }: { trip: TripSummaryView; onMenu: () => void }) {
  const stops = t.stops?.length ? t.stops : [{ name: t.title, days: t.days, photo: t.photo }];
  return (
    <section aria-labelledby="upcoming" className="min-w-0">
      <h2 id="upcoming" tabIndex={-1} className="st-title">
        {t.ongoing ? "Traveling now" : t.startDate ? "Next trip" : "Saved trips"}
      </h2>
      <article className="mt-3">
        <Link href={`/trips/${t.id}`} tabIndex={-1} aria-hidden className="block">
          <TripRoute stops={stops} eager />
        </Link>
        {stops.length > 1 && stops.some(s => s.photo) && <RouteLine stops={stops} className="mt-3" />}
        <div className="mt-4 grid gap-x-10 gap-y-3 md:grid-cols-2">
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-3">
              <h3 className="st-title">
                <Link href={`/trips/${t.id}`} className="hover:text-sea">
                  <span className="sr-only">View trip </span>{t.title}
                </Link>
              </h3>
              <IconButton className="-mt-1 md:hidden" label={`More options for ${t.title}`} onClick={onMenu}>
                <MoreHorizontal />
              </IconButton>
            </div>
            <p className="text-ink-2">
              <Spoken>{meta(t)}</Spoken>
            </p>
            <WatchLink trip={t}/>
            <ButtonLink href={`/trips/${t.id}`} className="mt-3 w-full md:hidden">Open trip</ButtonLink>
            {t.next && (
              <p className="mt-2 text-ink-2">
                <strong className="font-semibold text-ink">Next:</strong> {t.next}
              </p>
            )}
            <div className="mt-4 flex items-center gap-2 max-md:hidden">
              <ButtonLink href={`/trips/${t.id}`}>Open trip</ButtonLink>
              <IconButton label={`More options for ${t.title}`} onClick={onMenu}>
                <MoreHorizontal />
              </IconButton>
            </div>
          </div>
          <div className="min-w-0">
            {t.verdict && <VerdictTag kind={t.verdict} unlikely={t.unlikely} wide={t.wide} />}
            {t.cost && (
              <p className="mt-1.5 text-lg font-semibold [overflow-wrap:anywhere]">
                <Spoken>{t.cost}</Spoken>
                {t.fit && <span className="st-small ml-3 font-normal text-ink-2">{t.scope === "remaining" ? "Remaining budget" : t.scope === "land" ? "Land budget" : "Budget"} {money(t.fit.budget, t.fit.currency)}</span>}
              </p>
            )}
            {t.verdict && hasLine(t) && <FitLine {...t.fit!} kind={t.verdict} compact className="mt-1" />}
          </div>
        </div>
      </article>
    </section>
  );
}
function Group({
  id,
  title,
  note,
  trips,
  onMenu,
  narrow,
}: {
  narrow?: boolean;
  id: string;
  title: string;
  note?: string;
  trips: TripSummaryView[];
  onMenu?: (t: TripSummaryView) => void;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="st-heading">
        {title}
      </h2>
      {note && <p className="text-ink-2">{note}</p>}
      <ul className={cn("mt-2 grid gap-x-10 border-t border-line", !narrow && "lg:grid-cols-2")}>
        {trips.map(t => (
          <li key={t.id} data-saved-row="" className="group relative flex items-start gap-4 border-b border-line py-4">
            <PlacePhoto
              photo={t.photo}
              name={t.title}
              decorative
              sizes="128px"
              className="hidden size-16 shrink-0 rounded-control min-[18rem]:block min-[22.5rem]:size-20 rounded-bl-[1.25rem] md:h-24 md:w-32"
            />
            <div className="min-w-0 flex-1">
              <Link
                href={`/trips/${t.id}`}
                className="font-semibold after:absolute after:inset-0 after:rounded-control group-hover:text-sea group-hover:underline focus-visible:outline-none! focus-visible:after:outline-3 focus-visible:after:outline-sea"
              >
                <span className="sr-only">View trip </span>{t.title}
              </Link>
              <p className="st-small text-ink-2">
                <Spoken>{meta(t)}</Spoken>
              </p>
              {(t.verdict || t.cost) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {t.verdict && <VerdictTag kind={t.verdict} unlikely={t.unlikely} wide={t.wide} />}
                  {t.cost && t.state !== "past" && (
                    <span className="st-small font-semibold">
                      <Spoken>{t.cost}</Spoken>
                      {t.fit && <span className="ml-2 font-normal text-ink-2">{t.scope === "remaining" ? "Remaining budget" : t.scope === "land" ? "Land budget" : "Budget"} {money(t.fit.budget, t.fit.currency)}</span>}
                    </span>
                  )}
                </div>
              )}
              {t.next && t.state === "saved" && <p className="st-small mt-1 text-ink-2">Next: {t.next}</p>}
              <WatchLink trip={t}/>
            </div>
            {onMenu && (
              <IconButton className="relative z-1" label={`More options for ${t.title}`} onClick={() => onMenu(t)}>
                <MoreHorizontal />
              </IconButton>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
