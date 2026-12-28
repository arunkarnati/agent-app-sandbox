const START_FRESH_CHAT_EVENT = "agent-stack:start-fresh-chat";

export type StartFreshChatRequest = {
  onStarted: () => void;
  onUnavailable: () => void;
};

export function dispatchStartFreshChatCommand(request: StartFreshChatRequest) {
  window.dispatchEvent(
    new CustomEvent<StartFreshChatRequest>(START_FRESH_CHAT_EVENT, {
      detail: request,
    }),
  );
}

export function listenForStartFreshChatCommand(
  callback: (request: StartFreshChatRequest) => void,
) {
  function handleRequest(event: Event) {
    callback((event as CustomEvent<StartFreshChatRequest>).detail);
  }

  window.addEventListener(START_FRESH_CHAT_EVENT, handleRequest);
  return () => window.removeEventListener(START_FRESH_CHAT_EVENT, handleRequest);
}
