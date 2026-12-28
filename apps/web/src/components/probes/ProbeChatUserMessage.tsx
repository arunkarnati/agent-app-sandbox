"use client";

import { CopilotChatUserMessage } from "@copilotkit/react-core/v2";
import type { ComponentProps } from "react";
import { useProbeSessionControls } from "./ProbeSessionScope";

function getPromptText(
  content: ComponentProps<typeof CopilotChatUserMessage>["message"]["content"],
) {
  if (typeof content === "string") return content;
  if (!content.every((part) => part.type === "text")) return undefined;
  return content.map((part) => part.text).join("\n");
}

export function ProbeChatUserMessage({
  disabled,
  ...props
}: ComponentProps<typeof CopilotChatUserMessage> & { disabled: boolean }) {
  const { rerunInNewChat } = useProbeSessionControls();
  const prompt = getPromptText(props.message.content);

  return (
    <CopilotChatUserMessage
      {...props}
      toolbar={{ className: "cpk:visible" }}
      additionalToolbarItems={
        <>
          {props.additionalToolbarItems}
          <CopilotChatUserMessage.ToolbarButton
            title="Rerun in new chat"
            disabled={disabled || !prompt?.trim()}
            onClick={() => {
              if (prompt) rerunInNewChat(prompt);
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 11a9 9 0 1 1 2.6 6.4M3 4v7h7" />
            </svg>
          </CopilotChatUserMessage.ToolbarButton>
        </>
      }
    />
  );
}
