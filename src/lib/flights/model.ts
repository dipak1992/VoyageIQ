import {z} from "zod";
import type {Snapshot} from "../decision/snapshot";

const code=z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/);
export const trip=z.object({
  origin:code, destination:code, depart:z.iso.date(), back:z.iso.date().nullable(),
  adults:z.number().int().min(1).max(9), children:z.number().int().min(0).max(8),
  infants:z.number().int().min(0).max(9), cabin:z.enum(["any","economy","premium economy","business","first"]),
  stops:z.number().int().min(0).max(3),
}).strict().refine(t=>t.origin!==t.destination && (!t.back || t.back>=t.depart) &&
  t.adults+t.children<=9 && t.infants<=t.adults);
export const settings=z.object({
  trip,target:z.number().int().positive().max(100000000).nullable(),
  email:z.boolean(),drop:z.number().int().min(2).max(50).default(5)
}).strict();
export type Trip=z.infer<typeof trip>;
export type Settings=z.infer<typeof settings>;
export type Point={at:number,cents:number,kind:"cached"|"verified"};
export type Alert=Point & {id:string,reason:"Target reached"|"Price dropped"};
export type Watch=Settings & {
  id:string,paused:boolean,original?:Point,latest?:Point,history:Point[],alert?:Alert,
  lastCheck?:number,empty?:boolean, failed?:boolean
};
export const day=86400000;
export const date=(now:number)=>new Date(now).toISOString().slice(0,10);
export const usd=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
export function search(t:Trip){
  const q=[t.origin,"to",t.destination,t.depart,t.back?"return "+t.back:"one way",t.adults+" adults",t.children+" children",t.infants+" infants",t.cabin+" cabin",t.stops?"max "+t.stops+" stops":"nonstop"].join(" ");
  return "https://www.google.com/travel/flights?q="+encodeURIComponent(q);
}
export function prefill({input,decision:d}:Snapshot){
  const f=d.flight, costs=d.lines.filter(l=>l.included && l.category!=="flights");
  // Only confirmed, directly comparable costs, including deposits once, count.
  const flight=d.lines.filter(l=>l.category==="flights" && l.included);
  const verified=f.route.length===1 && d.currency==="USD" && d.scope==="total" && input.details?.confirmed &&
    d.gaps.every(g=>g.toLowerCase().startsWith("add flights ")) && costs.length>0 &&
    flight.length===1 && flight[0].paid===0 && flight[0].status==="missing" &&
    costs.every(l=>l.source==="customer" && l.status==="confirmed" && !l.example &&
      l.currency==="USD" && l.converted && l.converted.low===l.converted.high);
  const remaining=verified?d.budget-costs.reduce((sum,l)=>sum+l.converted!.high,0):0;
  return {origin:f.origin,destination:f.route[0],depart:f.departure,back:f.type==="return"?f.end:null,
    adults:f.adults,children:f.children,infants:f.infants,cabin:f.cabin,
    target:remaining>0 && remaining<=100000000?remaining:null};
}
