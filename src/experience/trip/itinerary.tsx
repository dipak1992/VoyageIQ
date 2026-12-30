"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Bed,
  CircleSlash,
  Clock,
  Lock,
  Luggage,
  MapPin,
  Pencil,
  Plane,
  TrainFront,
  Trash2,
  Undo2,
  Utensils,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ActivityView, CurrencyCode, DayView } from "../contracts";
import { clash } from "./day-order";
import { photoFor } from "../assets/photos";
import { clock, day as formatDay, money, plural, toMajor, toMinor } from "../format";
import { announce } from "../ui/announce";
import { attempt } from "../ui/attempt";
import { Button, IconButton } from "../ui/button";
import { Dialog, DialogCancel } from "../ui/dialog";
import { Notice, Toast } from "../ui/feedback";
import { focusInvalid, focusSoon, glide } from "../ui/focus";
import { MoneyField, SelectField, TextArea, TextField } from "../ui/field";
import { PlacePhoto } from "../ui/place-photo";
import { Point } from "../ui/route";

const icons = { activity: MapPin, meal: Utensils, transport: TrainFront, rest: Bed };
export interface ItineraryChange {
  type: "edit" | "remove" | "replace";
  day: number;
  item: ActivityView;
  next?: ActivityView;
}

/** Every day of every stop on one page. The day strip follows the scroll and jumps to a day. */
export function Itinerary({
  days,
  currency,
  onChange,
  onReplace,
  undo,
  readOnly,
  print,
}: {
  days: DayView[];
  currency: CurrencyCode;
  /** Resolves to an error message, or null when saved. The editor stays open until it is. */
  onChange: (c: ItineraryChange) => Promise<string | null>;
  onReplace?: (day: number, item: ActivityView) => ActivityView | undefined;
  /** Set after a change. `id` changes each time, so a second edit shows its own message. */
  undo?: { id: number; label: string; run: () => void };
  readOnly?: boolean;
  print?: ReactNode;
}) {
  const [active, setActive] = useState(days[0]?.day),
    [open, setOpen] = useState<{ day: number; item: ActivityView; mode: "view" | "edit" | "replace" }>();
  const first = days[0]?.day,
    strip = useRef<HTMLElement>(null),
    // A tapped day stays marked until the person scrolls. The last days can be too short to reach the top.
    chosen = useRef(false),
    changed = useRef<string>(undefined);
  useEffect(() => {
    const free = () => {
      chosen.current = false;
    };
    const on = ["wheel", "touchmove", "keydown", "pointerdown"] as const;
    on.forEach(e => window.addEventListener(e, free, { passive: true }));
    return () => on.forEach(e => window.removeEventListener(e, free));
  }, []);
  useEffect(() => {
    // The current day is the last one whose heading has passed under the bars. Read once per frame.
    let frame = 0;
    const read = () => {
      frame = 0;
      if (chosen.current) return;
      const top = Math.max(0,strip.current?.getBoundingClientRect().bottom ?? 0);
      const passed = [...document.querySelectorAll<HTMLElement>("[data-day]")].filter(e => e.getBoundingClientRect().top <= top + 52);
      setActive(Number(passed.at(-1)?.dataset.day ?? first));
    };
    const on = () => {
      frame ||= requestAnimationFrame(read);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      window.removeEventListener("scroll", on);
      cancelAnimationFrame(frame);
    };
  }, [first]);
  useEffect(() => {
    const s = strip.current,
      a = s?.querySelector<HTMLElement>("[aria-current]");
    if (s && a) s.scrollTo({ left: a.offsetLeft - s.clientWidth / 2 + a.clientWidth / 2, behavior: glide() });
  }, [active]);
  const [failed, setFailed] = useState<string>(),
    [busy, setBusy] = useState(false);
  const close = () => {
    if (busy) return;
    setOpen(undefined);
    setFailed(undefined);
  };
  const change = async (c: ItineraryChange) => {
    if (busy) return;
    setBusy(true);
    const problem = await attempt(() => onChange(c));
    setBusy(false);
    setFailed(problem ?? undefined);
    if (problem) return;
    setOpen(undefined);
    changed.current = c.item.id;
    if (c.type === "edit" && c.next?.time !== c.item.time) reveal(c.item.id);
  };
  const reveal = (id: string) =>
    focusSoon(() => {
      const row = document.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`);
      row?.scrollIntoView({ block: "center" });
      return row?.querySelector<HTMLElement>("button") ?? document.querySelector<HTMLElement>("[data-day] h2");
    });
  /** Goes back to the activity that returned, not to the top of the page. */
  const restore = () => {
    undo?.run();
    announce("Change undone.");
    reveal(changed.current ?? "");
    return true;
  };
  const status = { failed, busy };
  const [read, setRead] = useState(0);
  const jump = (n: number) => {
    // Replaces the address, so Back leaves the itinerary instead of stepping through days.
    window.history.replaceState(window.history.state, "", `#day-${n}`);
    chosen.current = true;
    setActive(n);
    document.getElementById(`day-${n}`)?.scrollIntoView();
    document.getElementById(`day-${n}-title`)?.focus({ preventScroll: true });
  };
  useEffect(()=>{
    const follow=()=>{
      const n=Number(/^#day-(\d+)$/.exec(location.hash)?.[1]);
      if(n && document.getElementById("day-"+n))jump(n);
    };
    const frame=requestAnimationFrame(follow);
    window.addEventListener("hashchange",follow);
    return ()=>{cancelAnimationFrame(frame); window.removeEventListener("hashchange",follow);};
  },[]);
  return (
    <div>
      <p className="st-small text-ink-2">Jump to a day or destination. All days stay visible.</p>
      <nav
        ref={strip}
        data-days=""
        aria-label="Jump to a day or destination"
        className="no-print sticky top-12 z-10 -mx-5 flex gap-1.5 overflow-x-auto bg-paper px-5 py-3 [scrollbar-width:none] md:top-[7.25rem] [@media(max-height:480px)]:top-12! md:-mx-3 md:px-3"
      >
        {days.map((d, i) => (
          <a
            key={d.day}
            href={`#day-${d.day}`}
            onClick={e => {
              e.preventDefault();
              jump(d.day);
            }}
            aria-current={active === d.day ? "true" : undefined}
            className={cn(
              "flex min-h-12 shrink-0 flex-col justify-center rounded-control border px-3.5 leading-tight transition-colors",
              active === d.day ? "border-sea bg-sea text-on-sea" : "border-line bg-surface hover:border-ink-2",
              i > 0 && days[i - 1].place !== d.place && "ml-3",
            )}
          >
            <span className="whitespace-nowrap font-semibold">Day {d.day}</span>
            <span className="whitespace-nowrap text-[0.8125rem]">{d.place}</span>
          </a>
        ))}
      </nav>
      {undo && (
        <Button size="sm" kind="text" className="mt-1" onClick={restore}>
          <Undo2 aria-hidden />
          Undo last change
        </Button>
      )}
      {!readOnly && days.some(d => d.items.some(a => a.status === "suggested")) && (
        <p className="mt-3 max-w-[62ch] text-ink-2">
          These are suggestions, and most have no price of their own yet. Check opening times before you go.
        </p>
      )}
      <ol className="mt-2">
        {days.map((d, i) => {
          const before = days[i - 1],
            moved = !before || before.place !== d.place,
            highlight = d.items.find(a => a.photo),
            booked = d.items.filter(a => a.status === "reserved").length,
            unpriced = d.items.filter(a => a.kind === "activity" && a.cost == null && a.status !== "unavailable").length;
          return (
            <li key={d.day}>
              {moved && (
                <StopHeader
                  from={before?.place}
                  place={d.place}
                  days={stay(days, i)}
                  last={days.slice(i).every(x => x.place === d.place)}
                />
              )}
              <section
                id={`day-${d.day}`}
                data-day={d.day}
                aria-labelledby={`day-${d.day}-title`}
                className="border-b border-line py-7 md:grid md:grid-cols-[11rem_minmax(0,44rem)] md:gap-8 md:py-9 lg:grid-cols-[11rem_minmax(0,1fr)_16rem]"
              >
                <div className="md:sticky md:top-[13rem] md:self-start">
                  <h2 id={`day-${d.day}-title`} tabIndex={-1} className="st-title">
                    Day {d.day}
                  </h2>
                  <p className="font-medium">{d.date ? formatDay(d.date) : d.place}</p>
                  {d.kind && (
                    <p className="mt-1 inline-flex items-center gap-1.5 font-medium text-sea">
                      {d.kind === "transfer" ? <TrainFront aria-hidden className="size-4" /> : <Plane aria-hidden className="size-4" />}
                      {{ arrival: "Arrival day", departure: "Departure day", transfer: "Travel day" }[d.kind]}
                    </p>
                  )}
                </div>
                <div className="mt-3 md:mt-0">
                  <p className="text-xl font-semibold tracking-[-0.015em]">{d.title}</p>
                  {d.note && <p className="mt-2 rounded-xl bg-sunk p-3">{d.note}</p>}
                  {(booked > 0 || unpriced > 0) && (
                    <p className="st-small mt-0.5 text-ink-2">
                      {[
                        booked > 0 && `${booked} booked`,
                        unpriced > 0 && `${unpriced} ${unpriced === 1 ? "activity" : "activities"} without a price`,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                  {!d.items.length ? (
                    <p className="mt-3 flex items-start gap-3 text-ink-2">
                      <Point state="missing" className="mt-1.5" />
                      Nothing planned yet. Leave it open, or add something later.
                    </p>
                  ) : (
                    <ol className="mt-4">
                      {d.items.map((a, j) => (
                        <Item
                          key={a.id}
                          item={a}
                          leaving={d.kind === "departure"}
                          meets={clash(d.items, j)}
                          start={j === 0}
                          first={j === 0 || d.items[j - 1].part !== a.part}
                          last={j === d.items.length - 1}
                          currency={currency}
                          readOnly={readOnly}
                          onOpen={() => setOpen({ day: d.day, item: a, mode: "view" })}
                        />
                      ))}
                    </ol>
                  )}
                </div>
                {highlight?.photo && (
                  <PlacePhoto
                    photo={highlight.photo}
                    name={highlight.title}
                    decorative
                    sizes="256px"
                    className="h-52 rounded-surface rounded-bl-[2.5rem] max-lg:hidden"
                  />
                )}
              </section>
            </li>
          );
        })}
      </ol>
      {print}
      {undo && read !== undo.id && (
        <Toast key={undo.id} action="Undo" onAction={restore} onDone={() => setRead(undo.id)}>
          {undo.label}
        </Toast>
      )}
      {open?.mode === "view" && (
        <Dialog
          title={open.item.title}
          onClose={close}
          footer={
            <>
              <Button size="sm" onClick={() => setOpen({ ...open, mode: "edit" })}>
                <Pencil aria-hidden />
                Edit
              </Button>
              {onReplace && open.item.status !== "reserved" && (
                <Button size="sm" kind="secondary" onClick={() => setOpen({ ...open, mode: "replace" })}>
                  Replace
                </Button>
              )}
              <Button
                size="sm"
                kind="secondary"
                className="text-over sm:mr-auto"
                onClick={() => change({ type: "remove", day: open.day, item: open.item })}
              >
                <Trash2 aria-hidden />
                Remove
              </Button>
            </>
          }
        >
          <SaveProblem>{failed}</SaveProblem>
          <Details item={open.item} currency={currency} />
        </Dialog>
      )}
      {open?.mode === "edit" && (
        <EditItem
          {...status}
          item={open.item}
          currency={currency}
          onClose={close}
          onSave={next => change({ type: "edit", day: open.day, item: open.item, next })}
        />
      )}
      {open?.mode === "replace" && (
        <ReplaceItem
          {...status}
          item={open.item}
          next={onReplace?.(open.day, open.item)}
          currency={currency}
          onClose={close}
          onUse={next => change({ type: "replace", day: open.day, item: open.item, next })}
        />
      )}
    </div>
  );
}
/** Which days are spent here, such as "Days 3 to 4". */
function stay(days: DayView[], from: number) {
  let to = from;
  while (days[to + 1]?.place === days[from].place) to++;
  return to === from ? `Day ${days[from].day}` : `Days ${days[from].day} to ${days[to].day}`;
}
/** Marks the arrival at each place. The line is dashed, because how people travel between stops may not be settled. */
function StopHeader({ from, place, days, last }: { from?: string; place: string; days: string; last: boolean }) {
  const photo = photoFor(place);
  return (
    <div
      className={cn("grid items-end gap-x-8 gap-y-3", from ? "mt-12" : "mt-6", photo && "grid-cols-[1fr_8.5rem] md:grid-cols-[1fr_1.4fr]")}
    >
      <div className="min-w-0">
        {from && (
          <p className="mb-2 flex items-center gap-2 text-ink-2">
            <Point state="settled" />
            <span className="sr-only">From </span>
            {from}
            <span aria-hidden data-fill className="st-dash h-0.5 min-w-6 max-w-24 flex-1 text-sea" />
          </p>
        )}
        <p className="flex items-center gap-2.5 text-[clamp(1.75rem,1.4rem+1.6vw,2.75rem)] font-semibold leading-[1.1] tracking-[-0.03em]">
          <Point state={last ? "end" : "settled"} className="size-3.5" />
          {place}
        </p>
        <p className="mt-0.5 text-ink-2">{days}</p>
      </div>
      {photo && (
        <PlacePhoto
          photo={photo}
          name={place}
          decorative
          sizes="(min-width:768px) 640px, 136px"
          className="h-24 rounded-surface rounded-bl-[2rem] md:h-40 md:rounded-bl-[3rem]"
        />
      )}
    </div>
  );
}
const statusText = { suggested: "Suggested", reserved: "Booked", unavailable: "Not available", open: "Open time" };
function Item({
  item: a,
  leaving,
  meets,
  start,
  first,
  last,
  currency,
  onOpen,
  readOnly,
}: {
  item: ActivityView;
  /** The trip home. The product doesn't say how, so the icon doesn't either. */
  leaving?: boolean;
  /** A later activity this one runs into. */
  meets?: ActivityView;
  /** The first plan of the day. */
  start: boolean;
  first: boolean;
  last: boolean;
  currency: CurrencyCode;
  onOpen: () => void;
  readOnly?: boolean;
}) {
  const booked = a.status === "reserved",
    off = a.status === "unavailable",
    Icon = booked ? Lock : off ? CircleSlash : leaving && a.kind === "transport" ? Luggage : icons[a.kind];
  // Time, then the line, then what happens. The line is dashed where getting there takes a journey.
  const row = "grid grid-cols-[4.5rem_2rem_minmax(0,1fr)] gap-x-2 md:grid-cols-[5.5rem_2rem_minmax(0,1fr)] md:gap-x-3";
  return (
    <li data-item={a.id}>
      {first && (
        <div className={row}>
          {!start && <span aria-hidden data-fill className="col-start-2 mx-auto w-0.5 bg-sea/45" />}
          <p className="st-small col-start-3 pb-1.5 font-semibold text-ink-2">{a.part}</p>
        </div>
      )}
      {a.travel && (
        <div className={row}>
          <span aria-hidden data-fill className="st-dash-y col-start-2 mx-auto w-0.5 text-sea" />
          <p className="st-small flex items-center gap-2 pb-3.5 pt-0.5 text-ink-2">
            <Clock aria-hidden className="size-4" />
            {a.travel}
          </p>
        </div>
      )}
      <div className={row}>
        <p className="pt-1 text-right leading-tight">
          <span
            className={cn(
              "block whitespace-nowrap text-[0.9375rem] font-semibold tabular-nums md:text-base",
              !a.time && "whitespace-normal font-medium text-ink-2",
            )}
          >
            {a.time ? clock(a.time) : "Time not set"}
          </span>
          {a.minutes ? <span className="st-small text-ink-2">{lasts(a.minutes)}</span> : null}
        </p>
        <span aria-hidden className="relative flex justify-center">
          {!last && <span data-fill className="absolute bottom-0 top-8 w-0.5 bg-sea/45" />}
          <span
            data-fill
            className={cn(
              "relative grid size-8 place-items-center rounded-full [&_svg]:size-4",
              booked
                ? "bg-sea text-white"
                : off
                  ? "border-2 border-over bg-surface text-over"
                  : "border-2 border-sea/55 bg-surface text-sea",
            )}
          >
            <Icon aria-hidden />
          </span>
        </span>
        <div className={cn("mb-4 flex min-w-0 gap-2", booked && "-mt-1 rounded-control border border-sea bg-surface p-3 pr-1")}>
          <div data-grow="" className="min-w-0 flex-1 pt-1">
            <p className={cn("text-[1.0625rem] font-semibold leading-snug", off && "line-through decoration-1")}>{a.title}</p>
            <p className="st-small text-ink-2">
              {a.cost
                ? `About ${money(a.cost, currency)} for everyone`
                : a.cost === 0
                  ? "Free"
                  : a.kind === "activity" && !off
                    ? "No price yet"
                    : ""}
            </p>
            {readOnly && a.note && <p className="st-small text-ink-2">{a.note}</p>}
            {a.status !== "suggested" && (
              <p className={cn("st-small mt-0.5 font-semibold", off ? "text-over" : "text-sea")}>
                {statusText[a.status]}
                {booked && <span className="font-normal text-ink-2">. You added this, so it stays put</span>}
              </p>
            )}
            {meets && (
              <p className="st-small mt-1 flex gap-1.5 font-medium text-tight">
                <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
                Overlaps with {meets.title}, {clock(meets.time!)}
              </p>
            )}
            {a.photo && (
              <PlacePhoto
                photo={a.photo}
                name={a.title}
                decorative
                sizes="(min-width:768px) 320px, 220px"
                className="mt-2 h-28 max-w-80 rounded-control md:h-36 lg:hidden"
              />
            )}
          </div>
          {!readOnly && (
            <IconButton label={`Options for ${a.title}`} onClick={onOpen}>
              <Pencil />
            </IconButton>
          )}
        </div>
      </div>
    </li>
  );
}
function Details({ item: a, currency }: { item: ActivityView; currency: CurrencyCode }) {
  return (
    <dl className="space-y-4">
      {[
        ["When", [a.part, a.time && clock(a.time)].filter(Boolean).join(", ") || "Not set"],
        ["How long", a.minutes ? `About ${lasts(a.minutes)}` : "Not set"],
        ["Estimated cost", a.cost ? money(a.cost, currency) : a.cost === 0 ? "Free" : "Unknown"],
        [
          "Status",
          a.status === "reserved"
            ? "Booked by you. We never move it. Edit it here if your booking changes."
            : a.status === "suggested"
              ? "A suggestion. We haven’t checked opening times or availability."
              : statusText[a.status],
        ],
      ].map(([k, v]) => (
        <div key={k}>
          <dt className="st-small text-ink-3">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
      {a.note && (
        <div>
          <dt className="st-small text-ink-3">Note</dt>
          <dd>{a.note}</dd>
        </div>
      )}
    </dl>
  );
}
const lasts = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : plural(m / 60, "hour"));
interface SaveState {
  failed?: string;
  busy: boolean;
}
function SaveProblem({ children }: { children?: string }) {
  return children ? (
    <Notice tone="error" live title="That didn’t save" className="mb-4">
      {children} Your changes are still here.
    </Notice>
  ) : null;
}
function EditItem({
  item,
  currency,
  onSave,
  onClose,
  failed,
  busy,
}: { item: ActivityView; currency: CurrencyCode; onSave: (a: ActivityView) => void; onClose: () => void } & SaveState) {
  const [title, setTitle] = useState(item.title),
    [time, setTime] = useState(item.time ?? ""),
    [note, setNote] = useState(item.note ?? ""),
    [length, setLength] = useState(item.minutes ?? 0),
    [cost, setCost] = useState(item.cost == null ? null : toMajor(item.cost, currency)),
    [error, setError] = useState(false);
  const dirty =
    title !== item.title ||
    time !== (item.time ?? "") ||
    note !== (item.note ?? "") ||
    length !== (item.minutes ?? 0) ||
    !Object.is(cost, item.cost == null ? null : toMajor(item.cost, currency));
  const save = () => {
    if (!title.trim() || Number.isNaN(cost)) {
      setError(true);
      return focusInvalid();
    }
    onSave({
      ...item,
      title: title.trim(),
      time: time || undefined,
      note: note || undefined,
      minutes: length || undefined,
      cost: cost == null ? null : toMinor(cost, currency),
    });
  };
  const choices = [...new Set([15, 30, 45, 60, 90, 120, 180, 240, 360, 480, ...(item.minutes ? [item.minutes] : [])])].sort(
    (a, b) => a - b,
  );
  return (
    <Dialog
      title="Edit activity"
      dirty={dirty && !busy}
      onClose={onClose}
      footer={
        <>
          <Button onClick={save} busy={busy ? "Saving" : undefined}>
            Save
          </Button>
          <DialogCancel disabled={busy} />
        </>
      }
    >
      <SaveProblem>{failed}</SaveProblem>
      <form
        className="space-y-4"
        onSubmit={e => {
          e.preventDefault();
          save();
        }}
      >
        <TextField
          label="Name"
          value={title}
          error={error && !title.trim() ? "Give this a name" : undefined}
          onChange={e => setTitle(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Start time" type="time" value={time} onChange={e => setTime(e.target.value)} />
          <SelectField label="How long" value={length} onChange={e => setLength(Number(e.target.value))}>
            <option value={0}>Not set</option>
            {choices.map(m => (
              <option key={m} value={m}>
                {lasts(m)}
              </option>
            ))}
          </SelectField>
        </div>
        <MoneyField label="Cost" optional hint="For everyone. Enter 0 if it’s free." currency={currency} value={cost} onValue={setCost} />
        <TextArea label="Note" optional value={note} onChange={e => setNote(e.target.value)} />
      </form>
    </Dialog>
  );
}
function ReplaceItem({
  item,
  next,
  currency,
  onUse,
  onClose,
  failed,
  busy,
}: SaveState & {
  item: ActivityView;
  next?: ActivityView;
  currency: CurrencyCode;
  onUse: (a: ActivityView) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      title="Replace this activity?"
      onClose={onClose}
      footer={
        <>
          {next && (
            <Button onClick={() => onUse(next)} busy={busy ? "Saving" : undefined}>
              Use this instead
            </Button>
          )}
          <Button kind="secondary" onClick={onClose}>
            Keep the original
          </Button>
        </>
      }
    >
      <SaveProblem>{failed}</SaveProblem>
      {next ? (
        <div className="space-y-4">
          {(
            [
              ["Now", item],
              ["Instead", next],
            ] as const
          ).map(([k, a], i) => (
            <div key={k} className={cn("rounded-surface border p-4", i ? "border-sea bg-sea-tint" : "border-line")}>
              <p className="st-small font-semibold text-ink-2">{k}</p>
              <p className="mt-0.5 text-lg font-semibold">{a.title}</p>
              <p className="st-small text-ink-2">
                {[a.time && clock(a.time), a.cost ? `about ${money(a.cost, currency)}` : a.cost === 0 ? "free" : "cost unknown"]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          ))}
          <p className="text-ink-2">Everything else that day stays the same.</p>
        </div>
      ) : (
        <p>We don’t have another suggestion for this time. You can edit or remove it.</p>
      )}
    </Dialog>
  );
}
