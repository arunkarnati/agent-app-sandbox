import { redirect } from "next/navigation";

export const instant = false;

export default function LegacyTemplatePersistenceRedirect() {
  redirect("/probes/a2ui-template-cache");
}
