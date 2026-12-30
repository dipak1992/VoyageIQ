import type { Category, DraftCost, TripDraft } from "@/experience/contracts";
import { emptyDraft, toTripInput } from "@/experience/adapters/trip-input";
import { toDecisionView } from "@/experience/adapters/decision-view";
import { checkBudget } from "@/lib/decision/check";
import type { StageSample } from "@/experience/home/trip-stage";

function cost(category:Category,price:number,paid=0):DraftCost {
  return {example:true,category,price,paid,unit:"trip",currency:"USD"};
}
const family:TripDraft = {
  ...emptyDraft, country:"Portugal", places:["Lisbon"], days:4, startDate:"2027-04-10", budget:2000,
  origin:"Dallas", party:{adults:2,children:2,childAges:[4,7],infants:0,rooms:2},
};
const examples: (Omit<StageSample,"from"|"decision"|"href"> & {draft:TripDraft})[] = [
  {id:"japan",tab:"Japan",to:"Japan",photo:"kyoto",next:"Review the family’s costs",
    sentence:"7 days in Japan for two adults and two children, flying from Dallas with a $5,000 budget.",
    draft:{...family,country:"Japan",places:["Kyoto"],days:7,startDate:"2027-04-03",budget:5000,
      costs:[cost("flights",3600),cost("accommodation",1080),cost("food",700),cost("transport",280),
        cost("activities",350),cost("other",190),cost("taxes",0),cost("visa_permits",0),cost("airport_transfer",0)]}},
  {id:"portugal",tab:"Portugal family",to:"Portugal",photo:"porto",next:"Review flights first",
    sentence:"4 days in Portugal for two adults and two children, flying from Dallas with a $2,000 budget.",
    draft:{...family,places:["Porto"],costs:[cost("flights",2800),cost("airport_transfer",100),cost("taxes",130),cost("visa_permits",0),
      cost("food",800),cost("accommodation",1200),cost("transport",300),cost("activities",400)]}},
  {id:"lisbon",tab:"Lisbon city break",to:"Lisbon",photo:"lisbon",focus:"100% 60%",next:"See what’s paid and what’s left",
    sentence:"4 days in Lisbon for two adults and two children, flying from Dallas with a $4,200 budget.",
    draft:{...family,budget:4200,costs:[cost("flights",1650,1650),cost("accommodation",720,240),cost("airport_transfer",80),
      cost("taxes",60),cost("visa_permits",0),cost("food",640),cost("transport",160),cost("activities",380,95)]}},
];
export function workedExamples() {
  return examples.map(({draft,...s})=>({...s,draft,startDate:draft.startDate,from:draft.origin,href:"/plan/check",
    decision:toDecisionView(checkBudget(toTripInput(draft)).decision,[])}));
}
