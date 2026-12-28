import { redirect } from "next/navigation";

export const instant = false;

export default function A2UIActivitySnapshotsRedirect() {
  redirect("/probes/a2ui-run-replay");
}
