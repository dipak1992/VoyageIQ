import { assessPreferences, logLine, type Profile } from "@/travel-personalization";
import type { ProtectionResult, TravelDecision } from "@/travel-intelligence";
import { assessRoute, inspectProposal, reconcile } from "@/travel-routing";
import { project } from "./route";
import type { Ledger } from "./ledger";

function sidecar(l: Ledger) {
  if (!l.enriched && !Object.keys(l.routes).length) return undefined;
  return project(l.plan,l.routes);
}

// Route detail may resolve a clock question. It cannot clear money or protection.
export function transport(l: Ledger, d: TravelDecision, now: string, protection: ProtectionResult, before?: Ledger, preferences?: Profile) {
  const routeEvidence=sidecar(l);
  const route=assessRoute({plan:l.plan, routeEvidence, now});
  const combined=reconcile(d,route,protection);
  const coverage=route.coverage.checks.find(c=>c.check==="connections")?.state;
  const rejected=route.routeEvidence.state==="rejected" || route.routeEvidence.state==="partly_used";
  const disputed=combined.issues.some(i=>i.rule==="CERTAINTY_DISPUTED");
  const held=!!combined.holds.length || rejected || route.status==="unsupported" ||
    route.unsupported.length>0 || protection.issues.length>0;
  const conflict=combined.status==="conflict" || combined.status==="possible_conflict";
  const partial=coverage!=="checked" || route.questions.length>0 || route.coverage.legs.timed!==route.coverage.legs.total ||
    route.coverage.legs.travelersKnown!==route.coverage.legs.total;
  if (before) {
    const proposal=inspectProposal(before.plan,l.plan,{authorized:[],routeBefore:sidecar(before),routeAfter:routeEvidence});
    // Price-only edits never amend an itinerary. A partial route can be retained
    // as a draft, but a proposed itinerary cannot introduce or bypass a hold.
    if (!proposal.clear || proposal.needsAnswer || proposal.blocked || held ||
        (l.enriched && (disputed || conflict || partial || combined.withhold.some(w=>w.affected.some(id=>l.plan.legs.some(x=>x.id===id))))))
      throw Error("Resolve the journey before applying a change.");
  }
  const issues=[...route.conflicts,...route.possible,...route.questions,...route.unsupported];
  const landing=route.conflicts.find(f=>f.code==="STARTS_BEFORE_ARRIVAL" && f.minutes?.min===f.minutes?.max);
  const timing=held ? "review required" : disputed ? "conflicting timing evidence" :
    landing?.minutes ? "a planned event starts "+landing.minutes.min+" minutes before arrival" :
    conflict ? "possible timing conflict" : partial || combined.withhold.length || combined.status!=="no_conflict_in_verified_segments"
      ? "details needed" : "no conflict found in supplied segments";
  const note=held ? "Route checks are on hold." : partial ? "Connections are not fully checked." :
    "Only supplied travel times were compared. Airport rules were not checked.";
  // Worker diagnostics only. No suggestions, traveler data or plan edits leave this check.
  const binding = {tripId: l.plan.trip.id, revision: l.plan.trip.revision};
  const personal = preferences && binding.tripId && binding.revision ? logLine(assessPreferences({
    plan:l.plan, preferences, decision:d, route, now,
    combined:{tripId:binding.tripId,revision:binding.revision,value:combined},
    protection:{tripId:binding.tripId,revision:binding.revision,value:protection}
  })) : undefined;
  return {personal, held, timing, note, answered:combined.answered, codes:issues.map(i=>i.code),
    question:held || disputed || conflict ? "Can you confirm the travel times and the commitments around them?" :
      partial && l.plan.legs.length ? "Can you confirm the missing journey and transfer details?" : undefined};
}
