import {environment} from "../environment";
export const bounded=(s:string|undefined,n:number,max:number)=>Number.isInteger(Number(s)) && Number(s)>0 && Number(s)<=max ? Number(s) : n;
export function policy(premium:boolean){
  return premium?{premium,limit:bounded(process.env.FLIGHT_PRO_LIMIT,10,10),hours:6,days:90}:
    {premium,limit:bounded(process.env.FLIGHT_FREE_LIMIT,2,2),hours:24,days:7};
}
export function enabled(){
  if(process.env.FLIGHT_WATCH!=="approved-us-cache")return false;
  const e=environment();
  return e.production && !!process.env.AVIASALES_DATA_TOKEN && !!e.cron && !!e.sender && !!e.mailKey &&
    bounded(process.env.FLIGHT_DAILY_REQUESTS,0,500)>0 && bounded(process.env.FLIGHT_DAILY_EMAILS,0,100)>0;
}
