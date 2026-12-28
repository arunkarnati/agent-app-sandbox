import { redirect } from "next/navigation";

export const instant = false;

export default function ChatSurfaceProbeRedirect() {
  redirect("/probes/a2ui-chat-and-preview");
}
