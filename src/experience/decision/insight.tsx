import type { Insight } from "@/lib/st4b/assess";
import type { Category } from "@/lib/decision/categories";
import { Button } from "../ui/button";

export function InsightPanel({ value, onEdit }: { value: Insight; onEdit?: (field: Category) => void }) {
  const field = value.field;
  return (
    <section
      data-answer=""
      className="min-w-0 space-y-3 rounded-surface border border-line bg-surface p-5 [overflow-wrap:anywhere]"
    >
      <h2 className="st-title">{value.title}</h2>
      <p>{value.detail}</p>
      <p className="st-small text-ink-2">
        Timing · {value.timing}
        <br />
        Suitability · {value.party}
        {value.connection && <><br />{value.connection}</>}
      </p>
      {field && onEdit ? <Button onClick={() => onEdit(field)}>{value.next}</Button> : <p>{value.next}</p>}
    </section>
  );
}

export async function requestChange(url: string, options: RequestInit) {
  const response = await fetch(url, options);
  if (!response.ok) return response;
  const data = await response.clone().json();
  if (!data.review || !data.key) return response;
  if (
    !window.confirm(
      [data.review.title, data.review.detail, data.review.next, "Apply this change?"].join("\n\n"),
    )
  )
    return Response.json({ error: "No change saved." }, { status: 409 });
  const body = JSON.stringify({ ...JSON.parse(String(options.body)), approval: data.key });
  return fetch(url, { ...options, body });
}
