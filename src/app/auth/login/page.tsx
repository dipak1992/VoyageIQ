import { Suspense } from "react";
import { environment } from "@/lib/environment";
import { AccountEntry } from "../account-entry";

export default function LoginPage() {
  return (
    <Suspense fallback={<p role="status">Checking your session…</p>}>
      <AccountEntry mode="login" google={!!environment().clientId} />
    </Suspense>
  );
}
