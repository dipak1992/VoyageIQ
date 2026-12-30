import { metadataFor, ToolPage } from "@/components/tools/page";

export const metadata = metadataFor("daily");

export default function Page() {
  return <ToolPage tool="daily" />;
}
