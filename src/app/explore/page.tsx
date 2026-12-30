import ExploreContent from "./community";
import { countries } from "@/lib/countries";
import { getDestinationContent } from "@/lib/destinations/content";
import { photoFor } from "@/experience/assets/photos";

export default function ExplorePage(){
  const places=countries.map(({code,name,continent})=>{
    const guide=getDestinationContent(code);
    return {code,name,region:continent,photo:photoFor(name),guide:!!guide,bestTime:guide?.bestTime};
  });
  return <ExploreContent places={places}/>;
}
