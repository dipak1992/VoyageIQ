"use client";
import { useState } from "react";
import { Check as Tick } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AccessView, CheckoutState, PriceList, PriceView, ProductKey } from "../contracts";
import { money, plural } from "../format";
import { attempt } from "../ui/attempt";
import { Button, ButtonLink } from "../ui/button";
import { Segmented } from "../ui/choice";
import { Disclosure, Notice, type Tone } from "../ui/feedback";

const periods = { once: "one payment", month: "a month", year: "a year" };
/** Always the supplied amount, with its currency and period. */
const priceWords = (p: PriceView) => `${money(p.amount, p.currency)} ${p.currency}${p.every === "once" ? "" : ` ${periods[p.every]}`}`;

/** What someone can use now. It comes before anything that costs money. */
export function AccessSummary({ access: a }: { access: AccessView }) {
  const left = a.kind === "free" ? a.limit - a.used : 0,
    none = a.kind === "free" && left <= 0;
  const [title, note] =
    a.kind === "free"
      ? none
        ? [
            "You’ve used this month’s free plan",
            `Checking a budget is still free.${a.resets ? ` Your next free day-by-day plan is ready on ${a.resets}.` : ""}`,
          ]
        : [`${plural(left, "free day-by-day plan")} left this month`, "Checking a budget is always free and doesn’t use it."]
      : a.kind === "purchased"
        ? [`${a.trip ? `Your ${a.trip} trip` : "This trip"} is paid for`, "You can plan and change it without paying again."]
        : a.kind === "credits"
          ? [`${plural(a.count, "trip credit")} ready to use`, "One credit covers one trip, including changes to it."]
          : a.ends
            ? [`Pro ends on ${a.ends}`, "Renewal is off. Check billing for the effective time."]
            : [
                "You have Pro",
                a.renews
                  ? `Renews on ${a.renews}${a.price ? ` at ${money(a.price.amount, a.price.currency)} ${a.price.currency} before tax` : ""}. Review changes in billing.`
                  : "Review any subscription and renewal details in billing.",
              ];
  return (
    <div data-access={a.kind} className="flex items-start gap-3.5 border-y border-line py-4">
      <span
        aria-hidden
        data-fill
        className={cn(
          "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full",
          none ? "border-2 border-dashed border-ink-3" : a.kind === "free" ? "border-2 border-sea text-sea" : "bg-sea text-white",
        )}
      >
        {!none && <Tick strokeWidth={3} className="size-3.5" />}
      </span>
      <div>
        <p className="text-lg font-semibold leading-snug">{title}</p>
        <p className="mt-0.5 text-ink-2">{note}</p>
      </div>
    </div>
  );
}

const titles: Record<ProductKey, string> = {
  first_trip: "First trip",
  premium_trip: "Premium trip",
  per_trip: "One trip",
  trip_pack: "Three trips",
  pro_monthly: "Pro monthly",
  pro_yearly: "Pro yearly",
};

/** The server omits products that are unavailable or ineligible for this account. */
export function Plans({
  prices, access, onChoose, onReload, onManage, disabled, paused, selected,
}: {
  prices: PriceList;
  access?: AccessView;
  onChoose: (p: ProductKey) => Promise<string | null>;
  onReload: () => void;
  onManage?: () => void;
  disabled?: boolean;
  paused?: boolean;
  selected?: ProductKey;
}) {
  const [yearly, setYearly] = useState(selected === "pro_yearly");
  const [busy, setBusy] = useState<ProductKey>();
  const [error, setError] = useState<string>();
  const items = prices.state === "ready" ? prices.items : {};
  const member = access?.kind === "subscription";
  const toggle = !member && items.pro_monthly && items.pro_yearly;
  const pro = yearly ? "pro_yearly" : "pro_monthly";
  const keys = (Object.keys(titles) as ProductKey[]).filter(k => k !== "premium_trip" && items[k] &&
    (!k.startsWith("pro_") || (!member && (!toggle || k === pro))));
  const choose = async (p: ProductKey) => {
    if (busy || paused || disabled || !items[p]) return;
    setBusy(p);
    setError(undefined);
    const e = await attempt(() => onChoose(p));
    setBusy(undefined);
    if (e) setError(e);
  };
  return (
    <div className="space-y-7">
      {access && <AccessSummary access={access} />}
      {onManage && <Button kind="secondary" onClick={onManage}>Manage billing</Button>}
      {error && <Notice tone="error" live title="Checkout couldn’t be confirmed">{error}</Notice>}
      {disabled ? (
        <Notice tone="info" title="Purchases are off right now">
          Prices and checkout are unavailable. You can still check budgets for free.
        </Notice>
      ) : prices.state === "unavailable" && (
        <Notice live tone="caution" title="We can’t show prices right now"
          action={<Button kind="secondary" onClick={onReload}>Load prices again</Button>}>
          You can still check your budget. Purchases require a verified price.
        </Notice>
      )}
      {paused && !disabled && <Notice tone="info" title="Buying is paused">Review your account before paying again.</Notice>}
      {prices.state === "loading" && <p role="status">Loading prices…</p>}
      {keys.length > 0 && (
        <div className="grid gap-px overflow-hidden rounded-surface rounded-bl-[2.5rem] border border-line bg-line [grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr))]">
          {keys.map(key => {
            const v = items[key]!;
            const recurring = v.every !== "once";
            return (
              <section key={key} aria-labelledby={"plan-" + key}
                className="flex min-w-0 flex-col bg-surface px-5 py-6 md:px-7 md:py-8">
                <h2 id={"plan-" + key} className="st-heading">{titles[key]}</h2>
                {selected === key && <p className="font-semibold text-sea">Your selection</p>}
                {recurring && toggle && (
                  <Segmented hideLabel label="Billing period" className="mt-3 max-w-64"
                    value={yearly ? "y" : "m"} onValue={v => setYearly(v === "y")}
                    options={[{ value: "m", label: "Monthly" }, { value: "y", label: "Yearly" }]} />
                )}
                <p className="st-verdict mt-4 text-[2.5rem]!">{money(v.amount, v.currency)}</p>
                <p className="text-ink-2">{v.currency}, {periods[v.every]}</p>
                <ul className="mb-6 mt-4 flex-1 space-y-2.5">
                  {(recurring ? [
                    "Day-by-day plans with no monthly cap. Request limits apply.",
                    "Revisions while you have Pro",
                    `Renews every ${v.every} at ${money(v.amount, v.currency)} ${v.currency} until canceled`,
                  ] : [
                    plural(v.trips!, "trip credit"),
                    "A credit covers a new plan or a revision. Further revisions of that credited trip are included.",
                    "One payment, no renewal",
                  ]).map(fact => (
                    <li key={fact} className="flex gap-2.5">
                      <Tick aria-hidden className="mt-1 size-4 shrink-0 text-sea" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
                {!disabled && !paused && (
                  <Button full kind={selected === key || (!selected && key === keys[0]) ? "primary" : "secondary"}
                    disabled={!!busy && busy !== key} busy={busy === key ? "Opening checkout" : undefined}
                    onClick={() => choose(key)}>
                    {recurring ? "Get Pro" : key === "trip_pack" ? "Review 3-trip pack" : "Review " + titles[key].toLowerCase() + " credit"} for {priceWords(v)}
                  </Button>
                )}
              </section>
            );
          })}
        </div>
      )}
      {keys.length > 0 && <p className="st-small text-ink-2">Review the final amount and any tax at checkout before you pay.</p>}
      <div>
        <Disclosure summary="What’s free?">
          Budget checks, travel tools and one new standard plan each month with a free account.
          Nepal route examples are free. Personal suitability, permit costs and current conditions are unverified.
        </Disclosure>
        <Disclosure summary="How do trip credits work?">
          Your free monthly plan applies first to new plans. A revision of an uncredited trip can use one credit
          without Pro. Further revisions of that credited trip are included. Changing dates, correcting your budget and using Undo are free.
        </Disclosure>
        <Disclosure summary="How do I cancel Pro?">
          Use Manage billing to review cancellation options and when access ends.
        </Disclosure>
      </div>
    </div>
  );
}

const checkout: Record<CheckoutState, { tone: Tone; title: string; body: string }> = {
  canceled: { tone: "info", title: "You left checkout", body: "No payment was confirmed for this checkout." },
  failed: { tone: "error", title: "Payment failed", body: "No purchase was added from this attempt. Check your account before retrying." },
  pending: {
    tone: "caution",
    title: "Your payment is still processing",
    body: "This can take a few minutes. Please don’t pay again. We’ll add your purchase as soon as it’s confirmed.",
  },
  declined: {
    tone: "error",
    title: "Your payment didn’t go through",
    body: "Your bank or card provider declined it. Nothing was added to your account. Try another card, or contact your bank.",
  },
  confirmed: {
    tone: "success",
    title: "Payment confirmed",
    body: "Your purchase is in your account.",
  },
  unavailable: {
    tone: "info",
    title: "Checkout isn’t available right now",
    body: "You can keep checking budgets for free.",
  },
  unverified: {
    tone: "caution",
    title: "We couldn’t confirm this purchase yet",
    body: "Check your account before you try again, so you don’t pay twice.",
  },
};
export function CheckoutStatus({
  state,
  returnHref,
  returnLabel,
  onRetry,
  onRefresh,
  added,
  order,
}: {
  state: CheckoutState;
  /** What this purchase added, such as "Three trip credits are in your account." Comes from the order. */
  added?: string;
  /** What was chosen, such as "One trip, $12". Shown only when the server supplies it. */
  order?: string;
  returnHref: string;
  returnLabel: string;
  onRetry?: () => void;
  onRefresh: () => void;
}) {
  const c = checkout[state];
  return (
    <div className="max-w-2xl">
      <Notice live tone={c.tone} title={c.title}>
        {state === "confirmed" && added ? added : c.body}
        {order && <span className="mt-1 block font-semibold">{order}</span>}
      </Notice>
      <div className="mt-5 flex flex-wrap gap-3">
        {state === "pending" || state === "unverified" ? (
          <>
            <Button onClick={onRefresh}>Check payment status</Button>
            <ButtonLink href="/account" kind="secondary">
              Open my account
            </ButtonLink>
          </>
        ) : (
          <>
            <ButtonLink href={returnHref}>{returnLabel}</ButtonLink>
            {onRetry && (state === "canceled" || state === "declined" || state === "failed") && (
              <Button kind="secondary" onClick={onRetry}>
                {state === "declined" ? "Try another card" : "Review plans"}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
