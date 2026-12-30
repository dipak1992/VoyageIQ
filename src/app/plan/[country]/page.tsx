"use client";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { CheckJourney } from "@/components/check/journey";

// The free check never needs the itinerary, export or generation form bundle.
const CountryPlanner=dynamic(()=>import("@/components/planner/country-planner"),{
  loading:()=><p role="status" className="st-wrap py-8">Opening the planner…</p>,
});
export default function PlanCountryPage() {
  const params = useParams();
  return params.country === "check" ? <CheckJourney plannerPage={<CountryPlanner />} /> : <CountryPlanner />;
}
