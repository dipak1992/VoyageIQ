# SnapTrip travel companion integration

Use `src/lib/companion/contracts.ts` for component props and `src/lib/companion/client.ts` for same-origin requests. The test screen lives entirely in Playwright. The premium screens still need to consume these interfaces.

## Selecting a trip and asking Maya

Use the owner’s current series head from the saved list. Preserve historical viewing through the existing trip screen. Create one client per session, clear displayed messages, previews and confirmations when switching accounts or trips, and call `reset()` on the old client. It aborts pending requests and revokes temporary image URLs. Never put the results in URLs, analytics or persistent browser storage.

```ts
import { Companion } from "@/lib/companion/client";

const client = new Companion();
const features = await client.capabilities();
const workspace = await client.open(headId, chosenLocalDate);
const {context, today, destinations, history} = workspace;
const {answer, maya} = await client.ask({
  mode: "saved", tripId: context.tripId, question: "Can we afford this trip?"
});
```

- `GET /api/companion` supplies availability. `POST /api/companion` handles open, preview, apply and undo. `POST /api/chat` still supports the existing general transcript. New single-turn modes are `general`, `planning`, `saved` and `active`. The last two accept only the trip ID, question, optional date and optional consent. They resolve the current version server-side. No transcript is saved.
- Render `answer.direct`, `facts`, `uncertainty`, `next`, optional `calculation` and `proposal`. Use the existing currency formatter for integer minor units. Positive differences are overruns. Respect incomplete comparisons, scope, excluded categories and payment holds. Never add a booking to a category total a second time.
- Chat usage comes from the existing Maya counter. General and planning prompts use the configured provider. Saved-trip questions use deterministic services. Only after displaying `interpretationDisclosure` and receiving a new opt-in for this question may you send `interpretConsent: "question-only-v1"`. The optional interpreter receives only the question and can choose a read-only intent. No stored itinerary, notes, payment records or prior turns are supplied.
- Join destinations by slug and day numbers. Day items carry durations in minutes. A verified `point` can supply a pin. A `directions` link with `directionBasis: "search"` opens a place search, with no implied routing guarantee. `media` is optional. Label illustrations as such. No verified photo registry was present in the release.
- Today uses local calendar dates. Minutes start at midnight. A selected future day has no live clock. Before, active, between, completed, missing and uncertain states are separate. Now and next describe the schedule only. Never infer the traveler’s location. Show uncertainty even if a saved time is available.

## Explicit changes

```ts
const proposal = await client.previewDay({tripId: headId, date: chosenLocalDate, trigger: "rain"});
// Show both options if present, including the cost and time deltas.
// When blocked, show the conflict and question. Cancel discards the preview.
async function onExplicitApproval(option: import("@/lib/companion/contracts").Option) {
  const {request, variant, tripId, token, expires} = option;
  const receipt = await client.confirm({
    action: "apply", request, variant, approval: {tripId, token, expires}, confirm: true
  });
  return client.open(receipt.tripId, chosenLocalDate);
}
async function onExplicitUndo(approval: import("@/lib/companion/contracts").Approval) {
  const receipt = await client.confirm({action: "undo", approval, confirm: true});
  return client.open(receipt.tripId);
}
```

Use the exact option returned by Maya or preview. Pass an item ID for a specific disruption, minutes until the group can continue for delays, and a description for `other`. Never infer a new arrival after a missed connection. Only a verified window supports a later start, and only a verified same-transfer-point alternative supports replacement. Open time removes an optional stop. Missing constraints, bookings or price links can block edits. No external reservation is modified. An existing included revision benefit or membership is required. This path cannot spend a credit.

Approvals expire after ten minutes. Retry the **identical** confirmation after losing a response. A committed request replays from TripOperation. On 409 refresh the current head and ask for approval again. On 401 clear the session view. On 403 check eligibility. Treat 404 as unavailable. After refresh, read `workspace.undo` for the current revision.

## Inspiration

```ts
const previewUrl = client.select(file);
// After displaying recognitionDisclosure and receiving consent
const result = await client.recognize(true);
// For a public link use client.recognize(true, publicUrl).
// Confirm or correct result.location, or manually enter a city and country.
const tripId = await client.generate(input, city, country, operationId, confirmedCredit);
client.reset();
const saved = await client.open(tripId);
```

Retain the operation ID across retries. Clear file inputs and previews on removal. Pass only confirmed planning fields in `input`. The provider receives a re-encoded image. The new flow does not send EXIF coordinates, store the original or attach it to a share. Persistent inspiration remains disabled.

## Activation boundaries

Apply only the additive `20261230220000_companion` migration after normal release approval, then regenerate Prisma. The branch has not been deployed. `CompanionEvidence` is private and scoped to one persisted trip version. The server adapter must validate trusted imports against `evidenceSchema`, key items by that version’s database IDs and supply verified total-party costs, time windows, access evidence, expiries and linked obligations. There is no public evidence-write API. Synthetic records are rejected outside local execution. Absent facts stay unknown.

Each of `SNAP_MAYA`, `SNAP_CONTEXT`, `SNAP_PHOTO`, `SNAP_GENERATE`, `SNAP_TODAY`, `SNAP_FIX` and `SNAP_ROUTES` accepts `off` to independently disable its capability. External calls remain subject to the existing AI environment gate. Route evidence is separate from live transport. Live information, persistent media and Flight Watch have not been enabled. Generation off also blocks new production checkout. Existing billing and subscription management remain separate.

See [local journey evidence](companion-evidence.md) for coverage and limitations.
