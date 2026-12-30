"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { note } from "@/lib/measurement/browser";
import { example, initialBudget } from "@/lib/tools/budget";
import { read, write, scope } from "@/lib/tools/tab";
import { countries, getCountryByCode, getCountryByCodeOrName } from "@/lib/countries";
import type { Tool } from "@/lib/tools/paths";
import type { Fields } from "@/lib/tools/inputs";
import { editFields, fromSplitFields } from "@/experience/adapters/tools";
import { budgetView, dailyView, savingsView, splitView, toDraft } from "@/lib/tools/views";
import { Button } from "@/experience/ui/button";
import { CalculatorShell, ExampleBar } from "@/experience/tools/calculator";
import { Inputs } from "./fields";
import { results } from "./results";
import type { CurrencyCode } from "@/experience/contracts";

const calendar = new Intl.DateTimeFormat("sv-SE");
function fresh(tool: Tool): Fields {
  if (tool === "daily") return { currency: "USD", party: "1", days: "7", left: "7" };
  if (tool === "savings") return { currency: "USD", frequency: "weekly" };
  if (tool === "split") return { currency: "USD", party: "0", rows: "0" };
  return initialBudget(tool === "family");
}
function illustrative(tool: Tool): Fields {
  const start = { ...fresh(tool), sample: "yes" };
  if (tool === "daily")
    return { ...start, budget: "1200", spent: "400", unpaid: "300", reserve: "100", days: "10", left: "4", party: "2", manualLeft: "yes" };
  if (tool === "savings") {
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + 84);
    return { ...start, target: "5000", saved: "1400", paid: "600", extra: "300", deadline: calendar.format(deadline) };
  }
  if (tool === "split")
    return { ...start, party: "3", rows: "3", name0: "Ana", name1: "Ben", name2: "Chloe",
      label0: "Apartment", cost0: "600", label1: "Group dinner", cost1: "90", payer1: "2",
      label2: "Rental car", cost2: "150", payer2: "3" };
  return example(tool === "family");
}

function evaluate(tool: Tool, f: Fields, today: string) {
  if (tool === "daily") return dailyView(f);
  if (tool === "savings") return savingsView(f, today);
  if (tool === "split") {
    const { people, expenses } = fromSplitFields(f);
    return splitView(people, expenses, f.currency as CurrencyCode);
  }
  return budgetView(f, tool === "family");
}

export default function Calculator({ tool }: { tool: Tool }) {
  const { user, loading, verifiedSession } = useAuth();
  return <SessionCalculator key={JSON.stringify([tool, user?.id, loading, verifiedSession])} tool={tool} />;
}

function SessionCalculator({ tool }: { tool: Tool }) {
  const { user, loading, verifiedSession } = useAuth();
  const router = useRouter();
  const [f, set] = useState(() => fresh(tool));
  const [owner, setOwner] = useState("");
  const [error, setError] = useState("");
  const [suggestion, suggest] = useState("");
  const [today, setToday] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [typical, setTypical] = useState(false);
  const [revision, setRevision] = useState(0);
  const primary = tool === "trip" || tool === "family";
  const dimensions = { tool, example: !!f.sample };
  useEffect(() => {
    if (loading) return;
    let active = true;
    (verifiedSession ? scope(user?.id) : Promise.resolve("temporary")).then((key) => {
      if (!active) return;
      const saved = (verifiedSession && read(tool, key)) || fresh(tool);
      const guide = (tool === "trip" || tool === "family") && getCountryByCode(location.hash.match(/^#guide-([A-Z]{2})$/)?.[1] ?? "");
      if (guide) {
        history.replaceState(history.state, "", location.pathname);
        if (!saved.destination) saved.destination = guide.name;
        else if (saved.destination !== guide.name) suggest(guide.name);
        if (verifiedSession) write(tool, key, saved);
      }
      try {
        sessionStorage.setItem("snaptrip_tool_probe", "1");
        sessionStorage.removeItem("snaptrip_tool_probe");
      } catch {
        setBlocked(true);
      }
      set(saved);
      setOwner(key);
      setToday(calendar.format(new Date()));
      note("tool_opened", { tool, example: !!saved.sample });
    });
    return () => { active = false; };
  }, [user, loading, tool, verifiedSession]);
  function change(next: Fields, reset = false) {
    setError("");
    set(next);
    if (!verifiedSession) return;
    if (!write(tool, owner, reset ? undefined : next)) setBlocked(true);
    if (primary) write("planner", owner);
  }
  function edit(patch: Fields) {
    const next = tool === "split" ? patch : editFields(f, patch, tool === "daily" ? "daily" : undefined);
    if (patch.destination !== undefined && !f.previousCountry) {
      const previous = getCountryByCodeOrName(f.destination?.trim() || "");
      if (previous) next.previousCountry = previous.name;
    }
    if (f.sample) {
      next.sample = f.sample;
      // Precise replacements are the traveler’s. A payment alone doesn’t
      // turn a fictional price into a real quote.
      if (primary) for (const key of Object.keys(patch)) {
        if (key in example(tool === "family") && f[key] !== patch[key]) next[key + "Entered"] = "yes";
      }
    }
    change(next);
    note("tool_started", dimensions);
    const after = evaluate(tool, next, today).data;
    if (!after) return;
    if ("missing" in after && after.missing.length) note("tool_missing", dimensions);
    else if (!("budget" in after) || after.budget) note("tool_completed", dimensions);
    if ("missing" in after && after.missing.length < (budgetView(f, tool === "family").data?.missing.length ?? 0))
      note("tool_corrected", dimensions);
  }
  function proceed(mode: "check" | "plan") {
    if (!verifiedSession) return setError("Reconnect to verify your session before planning.");
    const next = { ...f, mode, tool, typical: mode === "check" && typical ? "yes" : "" };
    const check = toDraft(next, next.typical === "yes");
    if (!check.data) return setError(check.message ?? "Review your numbers.");
    if (read("check", owner)?.data && !window.confirm("Replace the check in this tab? Save or finish your previous check first if you need it.")) return;
    if (f.previousCountry && check.data.draft.country !== f.previousCountry && check.data.draft.costs.length &&
        !window.confirm("Do these prices also apply to " + check.data.draft.country + "?")) return;
    write("check", owner);
    write("planner", owner, next);
    note("tool_handoff", dimensions);
    router.push(user || mode === "check" ? "/plan/check" : "/auth/login?redirect=%2Fplan%2Fcheck");
  }
  const typed = f.destination?.trim().toLowerCase();
  const alternative = suggestion || (typed?.length >= 3 && !getCountryByCodeOrName(typed) &&
    countries.find(c => c.name.toLowerCase().startsWith(typed))?.name);
  const answer = results({ tool, f, edit, today, typical, setTypical, proceed, error,
    compared: () => note("tool_compared", dimensions) });
  return (
    <CalculatorShell {...answer} result={<div key={revision}>
      {answer.copyText && <p className="st-small mb-2 font-semibold">{f.sample && "Illustrative example · "}{f.currency}</p>}
      {answer.result}
    </div>}>
      <fieldset disabled={!owner} className="entry min-w-0">
        <legend className="sr-only">Your inputs</legend>
        <ExampleBar on={!!f.sample} used={JSON.stringify(f) !== JSON.stringify(fresh(tool))}
          onExample={() => {
            change(illustrative(tool));
            setRevision(revision + 1);
            setTypical(false);
            note("tool_sample", { tool, example: true });
          }}
          onClear={() => {
            change(fresh(tool), true);
            setTypical(false);
            setRevision(revision + 1);
            suggest("");
          }}
        />
        {owner && (blocked || !verifiedSession) && (
          <p role="alert">{blocked ? "Tab storage unavailable." : "Session unavailable."} Edits may be lost on refresh.</p>
        )}
        {primary && f.destination && <p>Destination · {f.destination}</p>}
        {alternative && alternative !== f.destination && (
          <Button kind="text" onClick={() => { edit({ destination: alternative }); suggest(""); }}>
            Use {alternative} instead
          </Button>
        )}
        <Inputs key={revision} {...{ tool, f, edit, today }} />
        <p className="st-small mt-5 text-ink-2">Private to this tab. Drafts expire after 30 minutes of inactivity on return. Start over before leaving a shared device.</p>
      </fieldset>
    </CalculatorShell>
  );
}
