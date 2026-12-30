import Link from "next/link";
import { publicUrl } from "@/lib/public-url";
import { paths, type Tool } from "@/lib/tools/paths";
import Calculator from "./calculator";
import "./tools.css";

type Copy = {
  title: string;
  question: string;
  description: string;
  method: string;
  example: string;
  faq: string;
  answer: string;
  related: Tool[];
};
const copy: Record<Tool, Copy> = {
  trip: {
    title: "Trip Budget Calculator",
    question: "Can I afford this trip?",
    description:
      "Compare your whole trip with your spending limit. Check what’s already paid and see which missing prices could change the answer.",
    method:
      "We multiply each price by its unit, then add the low and high amounts separately. A complete range crossing your limit is tight. Missing costs leave a partial result unless confirmed expenses or deposits already exceed your limit.",
    example:
      "Two tickets at $300 each and three nights at $100 for one room come to $900. With $200 already paid, $700 remains due before meals and other costs.",
    faq: "Should I include a prepaid hotel?",
    answer:
      "Yes. Enter the full stay and record the deposit under paid total. Counting only the balance makes the trip look cheaper than it is.",
    related: ["daily", "family", "savings"],
  },
  family: {
    title: "Family Vacation Cost Calculator",
    question: "What will a family vacation cost?",
    description:
      "Price a family trip with adults, children, infants and multiple rooms. Try a shorter hotel stay or a different room count against one family budget.",
    method:
      "Per room per night multiplies by rooms and hotel nights. Per room covers the entire stay. Group prices count once. Per-person rates include every traveler. Separate extras multiply only by the matching age group. Ages never create automatic discounts.",
    example:
      "Dallas to Japan for two adults and children aged 1 and 4. Two rooms at $125 for six nights cost $1,500. Seven days of food at $25 each add $700. The editable example totals $5,250 against $5,000.",
    faq: "What if the infant needs a separate fare?",
    answer:
      "Enter the actual fare under infant extras and leave it out of the family flight total. Count each child in one age group only.",
    related: ["trip", "daily"],
  },
  daily: {
    title: "Daily Travel Budget Calculator",
    question: "How much can I spend today?",
    description:
      "Set a daily allowance for the rest of a trip after spending, unpaid bookings and an emergency reserve. See the impact of one more day.",
    method:
      "Subtract all spending to date, unpaid commitments and the reserve from the original budget. Divide the remaining amount by days left, then by travelers for individual limits. We round down and never recommend negative spending.",
    example:
      "From $1,200, subtract $400 spent, $300 still due and a $100 reserve. With four days left the group can spend $100 a day, or $50 each for two people.",
    faq: "Does a hotel deposit count twice?",
    answer:
      "Include it only in spending to date. Enter just the outstanding hotel balance as a commitment. At zero days left we show the balance without a daily allowance.",
    related: ["trip", "split"],
  },
  split: {
    title: "Group Trip Cost Splitter",
    question: "Who owes whom after the trip?",
    description:
      "Split bills among friends, track different payers and work out repayments when only some travelers joined each activity.",
    method:
      "Each expense is divided by its included shares. Extra cents go to the largest fractional remainders, breaking ties in participant order. Repayments match net debtors to creditors. Personal expenses stay outside the calculation.",
    example:
      "Alex pays $90 for dinner for three. Sam pays $20 for a taxi shared with Alex. Alex’s share is $40, Sam owes $20 after the taxi payment and the third traveler owes $30.",
    faq: "How do I split a larger room unevenly?",
    answer:
      "Choose custom shares. Two shares and one share allocate a $120 bill as $80 and $40. Uncheck anyone who stayed elsewhere.",
    related: ["daily", "trip"],
  },
  savings: {
    title: "Travel Savings Calculator",
    question: "How much should I set aside?",
    description:
      "Turn your remaining trip cost into weekly or monthly deposits. Compare a new departure deadline or target using your own numbers.",
    method:
      "Subtract paid expenses, cash still available and one planned deposit from the full target. Progress counts only paid expenses and available cash. Regular deposits start today and stop before the deadline. Each installment rounds up.",
    example:
      "A $2,000 target less $500 paid and $300 still saved leaves $1,200. Four deposit dates require $300 each before any planned extra deposit.",
    faq: "What happens at the end of a month?",
    answer:
      "A schedule starting January 31 uses the last day of February and then March 31. With less than a month left, today may be the only monthly deposit.",
    related: ["trip", "family"],
  },
};
const hub = {
  title: "Free Travel Tools",
  description:
    "Check a travel budget, price a family vacation, set a daily allowance, split group expenses or plan deposits before departure.",
};
export function metadataFor(tool?: Tool) {
  const { title, description } = tool ? copy[tool] : hub;
  const url = publicUrl(tool ? paths[tool] : "/tools");
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", siteName: "SnapTrip AI" },
    twitter: { title, description, card: "summary_large_image" },
  } as const;
}
export function ToolPage({ tool }: { tool?: Tool }) {
  const current = tool && copy[tool];
  const crumbs = [
    ["Home", "/"],
    [hub.title, "/tools"],
  ];
  if (tool) crumbs.push([copy[tool].title, paths[tool]]);
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: publicUrl(path),
    })),
  };
  return (
    <article className="travel-tool st-wrap pt-5 pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <nav aria-label="Breadcrumb" className="st-small text-ink-2">
        {crumbs.map(([name, path], i) =>
          i === crumbs.length - 1 ? (
            <span key={path} aria-current="page">
              {name}
            </span>
          ) : (
            <span key={path}>
              <Link href={path} prefetch={false}>{name}</Link> /{" "}
            </span>
          ),
        )}
      </nav>
      <h1 className="st-title mt-3 md:text-[2.625rem]!">{current?.question || hub.title}</h1>
      <p className="intro st-lead mt-3 max-w-3xl">
        {tool?{
          family:"Add the prices you know. We’ll count people, rooms and nights and show what’s missing.",
          trip:"Add the prices you know to see what’s paid, still due and missing.",
          daily:"Leave room for unpaid bookings and a safety cushion.",
          split:"Add shared bills and see who needs to pay whom.",
          savings:"Set a deadline to see your weekly or monthly savings goal.",
        }[tool]:hub.description}
      </p>
      <p className="trust st-small mt-2 mb-5 text-sea">Free · No sign-in to calculate · Your inputs, no live quotes</p>
      {tool && current && (
        <>
          <Calculator tool={tool} />
          <section className="guide">
            <h2>{current.title}</h2><p>{current.description}</p>
            <h3>How it works</h3>
            <p>{current.method}</p>
            <h3>Illustrative example</h3>
            <p>{current.example}</p>
            <h3>{current.faq}</h3>
            <p>{current.answer}</p>
            {tool === "family" && (
              <Link href="/blog/family-travel-guide-2026">Read the family travel guide</Link>
            )}
          </section>
        </>
      )}
      <h2>{tool ? "Related tools" : "Choose a calculator"}</h2>
      <div className="related">
        {(current?.related || (Object.keys(paths) as Tool[])).map((key) => (
          <Link key={key} href={paths[key]} prefetch={false}>
            <strong>{copy[key].title} →</strong>
            <span>{copy[key].question}</span>
          </Link>
        ))}
      </div>
      <Link className="inline-block mt-6" href="/destinations">
        Explore destination guides and start planning
      </Link>
    </article>
  );
}
