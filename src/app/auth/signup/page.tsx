import { Suspense } from "react";
import { environment } from "@/lib/environment";
import { AccountEntry } from "../account-entry";

export default function SignupPage() {
  return (
    <Suspense fallback={<p role="status">Checking your session…</p>}>
      <AccountEntry mode="signup" google={!!environment().clientId} />
    </Suspense>
  );
}
