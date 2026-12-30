// Preserve existing callers while limiting stock artwork to the local collection.
export async function getDestinationImage(cityName:string,country:string){return getContinentImage(cityName+country)}
export async function enrichDestinationsWithImages<
  T extends { name: string; country: string; imageUrl?: string | null }
>(destinations: T[]): Promise<T[]> {
  const results = await Promise.allSettled(
    destinations.map(async (dest) => {
      const imageUrl = await getDestinationImage(dest.name, dest.country);
      return { ...dest, imageUrl };
    })
  );

  return results.map((r, i) =>
    r.status === "fulfilled" ? r.value : destinations[i]
  );
}

export function getContinentImage(place:string){
  const art=["/art/summit.svg","/art/islands.svg","/art/river.svg","/art/old-town.svg","/art/temple.svg","/art/bay.svg","/art/desert.svg","/art/harbor.svg"];
  return art[Array.from(place).reduce((n,c)=>n+c.charCodeAt(0),0)%art.length];
}
