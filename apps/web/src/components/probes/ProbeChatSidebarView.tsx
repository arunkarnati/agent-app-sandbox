"use client";

import {
  CopilotSidebarView,
  useAgent,
  useCopilotChatConfiguration,
} from "@copilotkit/react-core/v2";
import type { Message } from "@ag-ui/client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { useProbeSessionControls } from "./ProbeSessionScope";
import { listenForPanelShortcut } from "@/components/navigation/keyboardShortcutCatalog";

type ProbeChatSidebarViewProps = ComponentProps<typeof CopilotSidebarView> & {
  completeScenarioRun: (messages: Message[]) => void;
  failScenarioRun: (error: unknown) => void;
};

export function ProbeChatSidebarView({
  completeScenarioRun,
  failScenarioRun,
  ...props
}: ProbeChatSidebarViewProps) {
  const { threadId, consumeRerunPrompt } = useProbeSessionControls();
  const { agent } = useAgent();
  const messagesRef = useRef<Message[]>([]);
  const chatConfiguration = useCopilotChatConfiguration();
  const setModalOpen = chatConfiguration?.setModalOpen;
  const [error, setError] = useState<{ threadId: string; message: string }>();

  useLayoutEffect(() => {
    setModalOpen?.(props.defaultOpen ?? false);
  }, [props.defaultOpen, setModalOpen]);

  useEffect(
    () =>
      listenForPanelShortcut("chat", () => {
        setModalOpen?.(true);
      }),
    [setModalOpen],
  );

  useEffect(() => {
    messagesRef.current = agent.messages;
  }, [agent.messages]);

  useEffect(() => {
    if (!threadId || props.isConnecting || props.isRunning || !props.onSubmitMessage)
      return;
    const prompt = consumeRerunPrompt(threadId);
    if (prompt === undefined) return;
    const submit = props.onSubmitMessage;
    async function submitRerun(prompt: string, targetThreadId: string) {
      try {
        // Use the composer's submission path after the new thread has connected.
        await submit(prompt);
        completeScenarioRun(messagesRef.current);
      } catch (cause) {
        failScenarioRun(cause);
        setError({
          threadId: targetThreadId,
          message:
            cause instanceof Error ? cause.message : "Could not rerun the prompt.",
        });
      }
    }
    void submitRerun(prompt, threadId);
  }, [
    threadId,
    consumeRerunPrompt,
    props.isConnecting,
    props.isRunning,
    props.onSubmitMessage,
    completeScenarioRun,
    failScenarioRun,
  ]);

  return (
    <>
      <CopilotSidebarView {...props} />
      {error && error.threadId === threadId ? (
        <p
          role="alert"
          className="fixed bottom-20 right-4 z-50 max-w-sm rounded-lg border border-rose-200 bg-white p-3 text-sm text-rose-700 shadow-sm"
        >
          {error.message}
        </p>
      ) : null}
    </>
  );
}
