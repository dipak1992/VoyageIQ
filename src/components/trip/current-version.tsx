import {useState} from "react";
export default function CurrentVersion({id}:{id:string}){
  const [failed,setFailed]=useState(false);
  return <><button type="button" className="min-h-11 text-sea underline" onClick={async()=>{
    try{
      const res=await fetch("/api/trip/"+id,{cache:"no-store"});
      const data=await res.json();
      if(!res.ok || !data.rights?.headId) throw Error();
      window.location.assign("/trips/"+data.rights.headId);
    } catch {setFailed(true);}
  }}>Open current version</button>{failed && <a className="underline" href="/auth/login?redirect=/trips">Sign in again</a>}</>;
}
