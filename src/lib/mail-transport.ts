import { Resend } from "resend";
import { environment } from "./environment";

type Message = Parameters<Resend["emails"]["send"]>[0];
const inbox: Message[] = [];
export function capturedMail() {
  return environment().local ? inbox.slice() : [];
}

export async function deliver(message: Message, idempotencyKey?:string) {
  const env = environment();
  if (!env.production) {
    // Never forward arbitrary customer content to a catch-all or schedule a later send.
    if (!env.mailKey || message.to !== env.recipient || message.cc || message.bcc || message.scheduledAt) {
      if (env.local) {
        inbox.push(message);
        if (inbox.length > 50) inbox.shift();
      }
      console.info(JSON.stringify({ event: "mail_suppressed", environment: env.name }));
      return { error: null };
    }
    if (typeof message.html !== "string" || [...message.html.matchAll(/href\s*=\s*["']([^"']+)/gi)]
        .some(([, href]) => !href.startsWith(env.origin + "/") && href !== env.origin))
      return { error: "Unexpected email link" };
  }
  if (!env.mailKey) return { error: "Mail disabled" };
  return new Resend(env.mailKey).emails.send(message,idempotencyKey ? {idempotencyKey} : undefined);
}
