import {z} from "zod";
import type {Trip,Point} from "./model";

export const supported=(t:Trip)=> t.adults===1 && !t.children && !t.infants && t.cabin==="any";
const fare=z.object({
  origin:z.string(),destination:z.string(),departure_at:z.iso.datetime({offset:true}),
  return_at:z.iso.datetime({offset:true}).nullish(),transfers:z.number().int().nonnegative(),
  return_transfers:z.number().int().nonnegative().nullish(),price:z.number().positive().max(1000000),
  expires_at:z.iso.datetime({offset:true}).nullish()
});
export function cached(t:Trip,body:unknown,now:number):Point|null{
  if(!supported(t))return null;
  const {data}=z.object({success:z.literal(true), currency:z.string().optional(),data:z.array(fare).max(100)}).refine(
    b=>!b.currency || b.currency.toUpperCase()==="USD").parse(body);
  const prices=data.filter(f=>f.origin===t.origin && f.destination===t.destination &&
    f.departure_at.slice(0,10)===t.depart && f.transfers<=t.stops &&
    (!f.expires_at || Date.parse(f.expires_at)>now) &&
    (t.back ? f.return_at?.slice(0,10)===t.back && f.return_transfers!=null && f.return_transfers<=t.stops : !f.return_at)
  ).map(f=>Math.round(f.price*100)).filter(p=>p>0);
  return prices.length?{at:now,cents:Math.min(...prices),kind:"cached"}:null;
}
export async function observe(t:Trip,token:string){
  if(!token || !supported(t))throw Error("Unsupported monitoring");
  const query=new URLSearchParams({origin:t.origin,destination:t.destination,market:"us",currency:"usd",cy:"usd",
    departure_at:t.depart,one_way:String(!t.back),direct:String(!t.stops),sorting:"price",limit:"100"});
  if(t.back)query.set("return_at",t.back);
  const response=await fetch("https://api.travelpayouts.com/aviasales/v3/prices_for_dates?"+query,{
    headers:{"X-Access-Token":token},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(4500)
  });
  if(!response.ok)throw Error("Provider unavailable");
  return cached(t,await response.json(),Date.now());
}
