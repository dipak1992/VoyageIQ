import {randomUUID} from "node:crypto";
import {z} from "zod";
import type {Prisma,PrismaClient} from "@/generated/prisma/client";
import {hasActivePremiumAccess} from "../entitlements";
import {settings,date,day,type Alert,type Trip,type Point,type Watch} from "./model";
import {policy} from "./config";
import {supported} from "./provider";

type Tx=Pick<Prisma.TransactionClient,"$queryRaw"|"$executeRaw">;
type DB=Pick<PrismaClient,"$transaction"|"$queryRaw"|"$executeRaw">;
type State=Watch & {next:number,tries:number,mail?:{alert:Alert,attempt:number,due:number}};
type Account={email:string,emailVerified:boolean,isPremium:boolean,plan:string,planExpiresAt:Date|null};
export class WatchError extends Error {}
const command=z.discriminatedUnion("action",[
  z.object({action:z.literal("save"),id:z.uuid().optional(),settings}).strict(),
  z.object({action:z.enum(["pause","resume","delete","unsubscribe"]),id:z.uuid()}).strict()
]);
const expired=(w:State,now:number)=>w.trip.depart<=date(now);
const due=(w:State)=>Math.min(w.next,w.mail?.due??Infinity);

async function locked(tx:Tx,owner:string,now:number){
  const [user]=await tx.$queryRaw<Account[]>`SELECT email,"emailVerified","isPremium",plan,"planExpiresAt" FROM "User" WHERE id=${owner} FOR UPDATE`;
  if(!user)throw new WatchError("Please sign in again.");
  const plan=policy(hasActivePremiumAccess(user,new Date(now)));
  const rows=await tx.$queryRaw<{state:State}[]>`SELECT state FROM "FlightWatch" WHERE owner=${owner} ORDER BY created,id`;
  let active=0;
  for(const {state:w} of rows){
    const before=JSON.stringify(w);
    if(expired(w,now) || (!w.paused && ++active>plan.limit))w.paused=true;
    if(!plan.premium)w.drop=5;
    if(!user.emailVerified)w.email=false;
    if(w.paused || !w.email)delete w.mail;
    if(w.lastCheck)w.next=Math.max(w.next,w.lastCheck+plan.hours*day/24);
    w.history=w.history.filter(p=>p.at>now-plan.days*day);
    if(before!==JSON.stringify(w))await write(tx,owner,w);
  }
  return {user,plan,watches:rows.map(r=>r.state)};
}

async function write(tx:Tx,owner:string,w:State){
  await tx.$executeRaw`INSERT INTO "FlightWatch"(id,owner,expires,paused,due,state)
    VALUES(${w.id},${owner},${w.trip.depart}::date,${w.paused},${new Date(due(w))},${JSON.stringify(w)}::jsonb)
    ON CONFLICT(id) DO UPDATE SET expires=excluded.expires,paused=excluded.paused,due=excluded.due,state=excluded.state
    WHERE "FlightWatch".owner=excluded.owner`;
}
export async function manage(db:DB,owner:string,raw?:unknown,now=Date.now()){
  return db.$transaction(async tx=>{
    const {user,plan,watches}=await locked(tx,owner,now);
    if(raw!==undefined){
      const result=command.safeParse(raw);
      if(!result.success)throw new WatchError("Check the airport codes, party, dates and price.");
      const c=result.data;
      let w=watches.find(x=>x.id===c.id);
      if(c.id && !w)throw new WatchError("Watch unavailable.");
      if(c.action==="delete"){
        await tx.$executeRaw`DELETE FROM "FlightWatch" WHERE owner=${owner} AND id=${c.id}`;
        watches.splice(watches.findIndex(x=>x.id===c.id),1);
      }else{
        if(c.action==="save"){
          const s=c.settings;
          if(s.trip.depart<=date(now))throw new WatchError("Choose a future departure date.");
          if(!supported(s.trip))throw new WatchError("Only one adult with any cabin can be monitored from this cache. Search directly for other parties or cabins.");
          if(!plan.premium && s.drop!==5)throw new WatchError("A custom drop threshold requires Premium.");
          if(s.email && !user.emailVerified)throw new WatchError("Verify your email first.");
          if(!w && watches.length>=Math.max(30,plan.limit*3))throw new WatchError("Delete an old watch to make room.");
          if(watches.some(x=>x.id!==c.id && JSON.stringify(x.trip,Object.keys(s.trip).sort())===JSON.stringify(s.trip,Object.keys(s.trip).sort())))
            throw new WatchError("You already track this search. Edit the existing watch.");
          const same=w && Object.keys(s.trip).every(k=>w!.trip[k as keyof Trip]===s.trip[k as keyof Trip]);
          if(same && w){
            if(w.target!==s.target || w.drop!==s.drop){delete w.mail;}
            Object.assign(w,s);
          }else{
            const replacement:State={...s,id:c.id??randomUUID(),paused:w?.paused??false,history:[],next:now,tries:0};
            if(w)watches[watches.indexOf(w)]=replacement;else watches.push(replacement);
            w=replacement;
          }
        }
        if(!w)throw new WatchError("Watch unavailable.");
        if(c.action==="pause")w.paused=true;
        if(c.action==="unsubscribe")w.email=false;
        if(c.action==="resume"){
          if(expired(w,now))throw new WatchError("Choose new dates first.");
          w.paused=false;
        }
        if(w.paused || !w.email)delete w.mail;
        if(watches.filter(x=>!x.paused).length>plan.limit)throw new WatchError("Active watch limit reached. Pause another watch first.");
        await write(tx,owner,w);
      }
    }
    return {plan,verified:user.emailVerified,today:date(now),watches:watches.map(w=>{
      const {next,mail,tries,...view}=w;
      return {...view, retrying:!!(mail?.attempt || (tries && next>now))};
    })};
  });
}
export type Dashboard=Awaited<ReturnType<typeof manage>>;
export type Services={
  lookup:(t:Trip)=>Promise<Point|null>,
  send:(to:string,w:Watch,alert:Alert)=>Promise<void>,
  calls:number,emails:number,cooldownHours:number
};
async function reserve(db:DB,key:string,limit:number){
  if(!Number.isInteger(limit)||limit<1)return false;
  const rows=await db.$queryRaw<{used:number}[]>`INSERT INTO "FlightUsage" AS f VALUES (${key},1)
    ON CONFLICT(bucket) DO UPDATE SET used=f.used+1 WHERE f.used<${limit} RETURNING used`;
  return !!rows.length;
}
function record(w:State,p:Point|null,now:number,s:Services,days:number){
  w.lastCheck=now;
  w.empty=!p;
  w.failed=false;
  w.tries=0;
  if(!p)return;
  const last=w.latest;
  w.original??=p;
  w.latest=p;
  w.history=[...w.history.filter(x=>x.at>now-days*day),p];
  const target=w.target!==null && p.cents<=w.target && (!last || last.cents>w.target);
  const drop=last && (last.cents-p.cents)>=Math.max(1000,last.cents*w.drop/100);
  if(!(drop||target) || (w.alert && (now-w.alert.at<s.cooldownHours*3600000 ||
    (w.alert.cents===p.cents && last?.cents===p.cents && w.alert.reason===(target?"Target reached":"Price dropped")))))return;
  w.alert={...p,id:randomUUID(),reason:target?"Target reached":"Price dropped"};
  if(w.email)w.mail={alert:w.alert,attempt:0,due:now};
}
// Account locks serialize plan changes and opt-outs. Reserve capacity on a separate
// committed connection before each external attempt, including failed requests.
export async function tick(db:DB,s:Services,now=Date.now()){
  const jobs=await db.$queryRaw<{id:string,owner:string}[]>`SELECT id,owner FROM "FlightWatch"
    WHERE NOT paused AND (due<=${new Date(now)} OR expires<=${date(now)}::date) ORDER BY due,id LIMIT 4`;
  for(const job of jobs){
    await db.$transaction(async tx=>{
      const {plan,watches}=await locked(tx,job.owner,now);
      const w=watches.find(x=>x.id===job.id);
      if(!w || w.paused || due(w)>now)return;
      if(w.next<=now){
        if(!supported(w.trip)){w.paused=true;delete w.mail;await write(tx,job.owner,w);return;}
        const allowed=await reserve(db,"minute-"+Math.floor(now/60000),10) &&
          await reserve(db,"data-"+date(now),Math.min(s.calls,500));
        if(!allowed)w.next=now+3600000;
        else try{
          const p=await s.lookup(w.trip);
          record(w,p,now,s,plan.days);
          w.next=now+plan.hours*day/24;
        }catch{
          w.failed=true;
          w.next=now+Math.min(plan.hours*60,15*2**Math.min(7,w.tries++))*60000;
        }
      }
      await write(tx,job.owner,w);
    },{timeout:10000});
    // Persist the alert and its idempotency key before contacting the mail service.
    // Recheck consent after the lookup and on every retry.
    await db.$transaction(async tx=>{
      const {user,watches}=await locked(tx,job.owner,now);
      const w=watches.find(x=>x.id===job.id);
      if(!w || w.paused)return;
      const m=w.mail;
      if(!m || m.due>now)return;
      if(now-m.alert.at>=23*3600000 || !w.email || !user.emailVerified || w.empty || w.latest?.cents!==m.alert.cents)delete w.mail;
      else if(!await reserve(db,"mail-"+date(now),Math.min(100,s.emails)))m.due=now+3600000;
      else try{await s.send(user.email,w,m.alert);delete w.mail;}
      catch{if(++m.attempt>=6)delete w.mail;else m.due=now+2**m.attempt*300000;}
      await write(tx,job.owner,w);
    },{timeout:10000});
  }
  await db.$executeRaw`DELETE FROM "FlightUsage" WHERE bucket LIKE 'minute-%' AND bucket<${"minute-"+(Math.floor(now/60000)-1440)}`;
}
