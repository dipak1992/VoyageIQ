import {type NextRequest,NextResponse} from "next/server";
import {verifyToken} from "@/lib/auth";
import {environment} from "@/lib/environment";
import {prisma} from "@/lib/prisma";
import {enabled} from "@/lib/flights/config";
import {manage,WatchError} from "@/lib/flights/service";

export async function POST(request:NextRequest){
  if(!enabled())return new Response(null,{status:404});
  if(request.headers.get("origin")!==environment().origin || request.headers.get("content-type")!=="application/json")
    return new Response(null,{status:403});
  const user=await verifyToken(request.cookies.get("token")?.value??"");
  if(!user)return NextResponse.json({error:"Please sign in again."},{status:401});
  try{
    const text=await request.text();
    if(text.length>2048)throw new WatchError("Invalid input.");
    const data=await manage(prisma,user.id,JSON.parse(text));
    return NextResponse.json(data,{headers:{"Cache-Control":"private, no-store"}});
  }catch(e){
    return NextResponse.json({error:e instanceof WatchError?e.message:"Unable to update watches. Reload and try again."},{status:e instanceof WatchError?400:503});
  }
}
