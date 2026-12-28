import { redirect } from "next/navigation";

export const instant = false;

export default function LegacyTemplateHydrationRedirect() {
  redirect("/probes/a2ui-template-cache");
}
