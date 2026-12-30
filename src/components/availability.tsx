"use client";
import {ButtonLink} from "@/experience/ui/button";
import {createContext,useContext} from "react";
const Availability=createContext({flights:false,photo:false});
export function AvailabilityProvider({flights,photo,children}:{flights:boolean,photo:boolean,children:React.ReactNode}){
  return <Availability.Provider value={{flights,photo}}>{children}</Availability.Provider>;
}
export const useAvailability=()=>useContext(Availability);

export function PlanningOptions({feature}:{feature:string}){
  return <section className="st-wrap my-12 max-w-2xl">
    <h1 className="st-display">{feature}</h1>
    <p className="my-5">This feature is currently unavailable. You can still check the cost of a trip for your whole group or browse destination guides for free.</p>
    <div className="flex flex-wrap gap-3"><ButtonLink href="/plan/check">Check a trip</ButtonLink>
    <ButtonLink href="/destinations" kind="secondary">Browse guides</ButtonLink></div>
  </section>;
}
