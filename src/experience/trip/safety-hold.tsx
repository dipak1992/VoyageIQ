import { Notice } from "../ui/feedback";
import { ButtonLink } from "../ui/button";

/** Presents the existing Nepal safety decision. The rule and its reasons come from lib/nepal/safety, unchanged. */
export function SafetyHold({ reason, warnings, editHref }: { reason: string; warnings: string[]; editHref: string }) {
  return (
    <section aria-label="Safety check">
      <h1 className="st-title">We can’t recommend a Nepal route for this group</h1>
      <Notice tone="caution" live className="mt-5">
        {reason}
      </Notice>
      <p className="mt-5">
        Nothing was created or charged. You can change the trip details, or read the guides and talk to a licensed local agency.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <ButtonLink href={editHref}>Change trip details</ButtonLink>
        <ButtonLink href="/nepal" kind="secondary">
          Read the Nepal guides
        </ButtonLink>
      </div>
      {warnings.length > 0 && (
        <details className="mt-8 border-y border-line">
          <summary className="flex min-h-14 cursor-pointer items-center font-semibold">What to check before any Nepal trek</summary>
          <ul className="list-disc space-y-2 pb-5 pl-5 text-ink-2">
            {warnings.map(w => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
