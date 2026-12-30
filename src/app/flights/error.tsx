"use client";
import {Button} from "@/experience/ui/button";
export default function FlightError({reset}:{reset:()=>void}){
  return <div className="st-wrap my-12"><p role="alert">Your flight watches could not load.</p><Button onClick={reset}>Try again</Button></div>;
}
