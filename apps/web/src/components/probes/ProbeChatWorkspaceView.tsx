import {
  CopilotChatAssistantMessage,
  CopilotChatInput,
  CopilotChatMessageView,
  CopilotChatUserMessage,
  CopilotModalHeader,
  CopilotChatView,
  useAgent,
  useDefaultRenderTool,
} from "@copilotkit/react-core/v2";
import type { ComponentProps } from "react";
import { useState } from "react";
import { useProbeSessionControls } from "@/components/probes/ProbeSessionScope";
import { copyTextToClipboard } from "@/lib/browser/clipboard";
import { DeveloperToolActionButton } from "@/components/shared/DeveloperToolActionButton";
import { ProbeSmokeChecks } from "./ProbeSmokeChecks";
import { ProbeChatUserMessage } from "./ProbeChatUserMessage";
import { ProbeChatSidebarView } from "./ProbeChatSidebarView";
import {
  useProbeChatWorkspace,
  type ProbeWorkspaceTab,
} from "./ProbeChatWorkspaceContext";

function ProbeWorkspaceUserMessage(
  props: ComponentProps<typeof CopilotChatUserMessage>,
) {
  const { isReady, isRunning } = useProbeChatWorkspace();
  return <ProbeChatUserMessage {...props} disabled={!isReady || isRunning} />;
}

const ProbeWorkspaceUserMessageSlot = Object.assign(
  ProbeWorkspaceUserMessage,
  CopilotChatUserMessage,
);

function ProbeWorkspaceAssistantMessage(
  props: ComponentProps<typeof CopilotChatAssistantMessage>,
) {
  const hasToolCalls = Boolean(props.message.toolCalls?.length);
  return <CopilotChatAssistantMessage {...props} toolbarVisible={!hasToolCalls} />;
}

function formatToolPayload(value: unknown): string {
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  return JSON.stringify(value ?? {}, null, 2);
}

function ProbeToolCallCard({
  name,
  toolCallId,
  parameters,
  status,
  result,
}: {
  name: string;
  toolCallId: string;
  parameters: unknown;
  status: string;
  result?: unknown;
}) {
  let statusLabel = status;
  if (status === "complete") statusLabel = "Done";
  if (status === "executing") statusLabel = "Running";

  return (
    <details className="my-2 w-full rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-left">
        <span className="min-w-0 truncate text-sm font-semibold text-slate-900">
          {name}
        </span>
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
          {statusLabel}
        </span>
      </summary>
      <div className="mt-3 grid min-w-0 gap-3">
        <PayloadSection title="Arguments" value={parameters} />
        {result !== undefined ? <PayloadSection title="Result" value={result} /> : null}
        <div className="flex flex-wrap items-center gap-2">
          <DeveloperToolActionButton
            label="Open payload in developer tools"
            payload={{
              kind: "tool-payload",
              toolCallId,
              toolName: name,
              parameters,
              ...(result !== undefined ? { result } : {}),
            }}
          />
        </div>
      </div>
    </details>
  );
}

function PayloadSection({ title, value }: { title: string; value: unknown }) {
  return (
    <section className="min-w-0">
      <h4 className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
        {title}
      </h4>
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-slate-100 p-3 font-mono text-xs leading-5 text-slate-800">
        {formatToolPayload(value)}
      </pre>
    </section>
  );
}

const ProbeWorkspaceAssistantMessageSlot = Object.assign(
  ProbeWorkspaceAssistantMessage,
  CopilotChatAssistantMessage,
);

export function ProbeWorkspaceMessageView(
  props: ComponentProps<typeof CopilotChatMessageView>,
) {
  useDefaultRenderTool({
    render: ({ name, toolCallId, parameters, status, result }) => (
      <ProbeToolCallCard
        name={name}
        toolCallId={toolCallId}
        parameters={parameters}
        status={status}
        result={result}
      />
    ),
  });
  const {
    activeTab,
    hasSmokeChecks,
    isReady,
    isRunning,
    onRunPrompt,
    onRunScenario,
    probeId,
    returnToSmokeStep,
    smokeRunNotice,
  } = useProbeChatWorkspace();
  const messageViewClassName = "probe-chat-message-view min-w-0 max-w-full";

  if (!hasSmokeChecks) {
    return (
      <CopilotChatMessageView
        {...props}
        className={messageViewClassName}
        assistantMessage={ProbeWorkspaceAssistantMessageSlot}
        userMessage={ProbeWorkspaceUserMessageSlot}
        toolCallDisplay="separate"
      />
    );
  }

  const statusLabels = {
    running: "is running.",
    completed: "completed.",
    failed: "failed.",
  };

  return (
    <>
      <div
        id="probe-workspace-panel-chat"
        role="tabpanel"
        aria-labelledby="probe-workspace-tab-chat"
        tabIndex={0}
        hidden={activeTab !== "chat"}
      >
        <CopilotChatMessageView
          {...props}
          className={messageViewClassName}
          assistantMessage={ProbeWorkspaceAssistantMessageSlot}
          userMessage={ProbeWorkspaceUserMessageSlot}
          toolCallDisplay="separate"
        />
        {smokeRunNotice ? (
          <div
            className="mx-3 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-950"
            role="status"
            aria-live="polite"
          >
            <span>Smoke check prompt {statusLabels[smokeRunNotice.status]}</span>
            <button
              type="button"
              onClick={returnToSmokeStep}
              className="rounded px-2 py-1 font-medium text-indigo-800 underline underline-offset-2 hover:bg-indigo-100"
            >
              Back to Step {smokeRunNotice.stepNumber}
            </button>
          </div>
        ) : null}
      </div>
      <div
        id="probe-workspace-panel-smoke-checks"
        role="tabpanel"
        aria-labelledby="probe-workspace-tab-smoke-checks"
        tabIndex={0}
        hidden={activeTab !== "smoke-checks"}
      >
        <ProbeSmokeChecks
          probeId={probeId}
          isReady={isReady}
          isRunning={isRunning}
          onRunPrompt={onRunPrompt}
          onRunScenario={onRunScenario}
        />
      </div>
    </>
  );
}

export const ProbeWorkspaceMessageViewSlot = Object.assign(
  ProbeWorkspaceMessageView,
  CopilotChatMessageView,
);

export function ProbeWorkspaceChatInput(
  props: ComponentProps<typeof CopilotChatInput>,
) {
  const { activeTab } = useProbeChatWorkspace();
  return activeTab === "chat" ? (
    <CopilotChatInput
      {...props}
      textArea={{ id: "probe-chat-input", name: "probeChatInput" }}
    />
  ) : null;
}

function ProbeChatHeader(props: ComponentProps<typeof CopilotModalHeader>) {
  const { startFreshChat, threadId } = useProbeSessionControls();
  const { agent } = useAgent();
  const {
    activeTab,
    clearSmokeRunNotice,
    hasSmokeChecks,
    setActiveTab,
    smokeScenarioCount,
  } = useProbeChatWorkspace();
  const [copyResult, setCopyResult] = useState<{
    threadId: string;
    message: string;
  }>();

  async function copyThreadId() {
    if (!threadId) return;
    try {
      await copyTextToClipboard(threadId);
      setCopyResult({ threadId, message: "Thread ID copied." });
    } catch {
      setCopyResult({ threadId, message: "Could not copy thread ID." });
    }
  }

  const currentCopyMessage =
    copyResult && copyResult.threadId === threadId ? copyResult.message : "";

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!hasSmokeChecks) return;
    const tabs: ProbeWorkspaceTab[] = ["chat", "smoke-checks"];
    const currentIndex = tabs.indexOf(activeTab);
    let nextIndex: number | undefined;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
    if (event.key === "ArrowLeft")
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === undefined) return;

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    setActiveTab(nextTab);
    document.getElementById(`probe-workspace-tab-${nextTab}`)?.focus();
  }

  return (
    <CopilotModalHeader {...props}>
      {({ titleContent, closeButton, drawerLauncher }) => (
        <div className="border-b border-slate-200 bg-white px-3 py-2">
          <div className="flex min-h-10 items-center gap-2">
            {drawerLauncher}
            <div className="min-w-0 flex-1">{titleContent}</div>
            <button
              type="button"
              className="shrink-0 rounded-md px-2 py-1 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={agent.isRunning}
              onClick={startFreshChat}
              title="Start a new conversation for this probe"
            >
              Start fresh chat
            </button>
            {closeButton}
          </div>
          <div className="flex items-center gap-2 pt-2">
            <span className="shrink-0 text-xs font-medium text-slate-500">
              Thread ID
            </span>
            <code className="min-w-0 flex-1 break-all font-mono text-xs leading-4 text-slate-700">
              {threadId ?? "Connecting…"}
            </code>
            <button
              type="button"
              className="shrink-0 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!threadId}
              onClick={() => void copyThreadId()}
            >
              {currentCopyMessage === "Thread ID copied." ? "Copied" : "Copy ID"}
            </button>
          </div>
          <p className="sr-only" role="status" aria-live="polite">
            {currentCopyMessage}
          </p>
          {hasSmokeChecks ? (
            <div
              aria-label="Probe workspace"
              aria-orientation="horizontal"
              className="mt-2 flex gap-1 border-t border-slate-200 pt-2"
              onKeyDown={handleTabKeyDown}
              role="tablist"
            >
              <button
                id="probe-workspace-tab-chat"
                type="button"
                role="tab"
                aria-selected={activeTab === "chat"}
                aria-controls="probe-workspace-panel-chat"
                tabIndex={activeTab === "chat" ? 0 : -1}
                onClick={() => setActiveTab("chat")}
                className={`rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${activeTab === "chat" ? "bg-indigo-100 text-indigo-900" : "text-slate-600 hover:bg-slate-100"}`}
              >
                Chat
              </button>
              <button
                id="probe-workspace-tab-smoke-checks"
                type="button"
                role="tab"
                aria-label={`Smoke checks, ${smokeScenarioCount} ${smokeScenarioCount === 1 ? "scenario" : "scenarios"}`}
                aria-selected={activeTab === "smoke-checks"}
                aria-controls="probe-workspace-panel-smoke-checks"
                tabIndex={activeTab === "smoke-checks" ? 0 : -1}
                onClick={() => {
                  setActiveTab("smoke-checks");
                  clearSmokeRunNotice();
                }}
                className={`rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${activeTab === "smoke-checks" ? "bg-indigo-100 text-indigo-900" : "text-slate-600 hover:bg-slate-100"}`}
              >
                Smoke checks
                <span className="ml-1.5 text-xs font-normal text-slate-500">
                  {smokeScenarioCount}
                </span>
              </button>
            </div>
          ) : null}
        </div>
      )}
    </CopilotModalHeader>
  );
}

export function ProbeWorkspaceChatView(props: ComponentProps<typeof CopilotChatView>) {
  const { completeScenarioRun, failScenarioRun } = useProbeChatWorkspace();
  return (
    <ProbeChatSidebarView
      {...props}
      header={ProbeChatHeader}
      completeScenarioRun={completeScenarioRun}
      failScenarioRun={failScenarioRun}
      width={400}
      defaultOpen
    />
  );
}
