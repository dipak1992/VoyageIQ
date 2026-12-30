import Link from "next/link";
import { getCountryByCodeOrName } from "@/lib/countries";
import { paths } from "@/lib/tools/paths";
export function GuideLink({ country }: { country: string }) {
  // Only a public guide ID travels in the fragment, including before hydration.
  const code = getCountryByCodeOrName(country)?.code;
  return (
    <Link className="mt-4 inline-block font-semibold text-sea underline" prefetch={false}
      href={paths.trip + (code ? "#guide-" + code : "")}>
      Check your {country} trip budget
    </Link>
  );
}
