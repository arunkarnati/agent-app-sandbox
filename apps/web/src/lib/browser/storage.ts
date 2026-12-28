export type BrowserStorageArea = "local" | "session";

type BrowserStorageDefinition = {
  label: string;
  key: string;
  area: BrowserStorageArea;
  description: string;
};

export const BROWSER_STORAGE_ITEMS = {
  agUiRuntimeBoundaryCapture: {
    label: "AG-UI runtime boundary capture",
    key: "ag-ui-runtime-boundary:v1",
    area: "session",
    description:
      "Keeps up to three captured runs, messages, events, and the selected run for the current tab.",
  },
  activeProbeChatThreads: {
    label: "Active probe chat threads",
    key: "agent-stack-sandbox:active-probe-chat-threads:v1",
    area: "local",
    description:
      "Remembers the current thread ID for each probe so fresh chats resume after reloads.",
  },
  a2uiDeveloperToolHandoff: {
    label: "A2UI developer tool handoff",
    key: "agent-stack-sandbox:a2ui-developer-tool-handoff:v1",
    area: "session",
    description:
      "Temporarily passes one A2UI surface snapshot from chat to the developer tools in the current tab.",
  },
} as const satisfies Record<string, BrowserStorageDefinition>;

export type BrowserStorageItemId = keyof typeof BROWSER_STORAGE_ITEMS;

type BrowserStorageChange = {
  key: string;
  area: BrowserStorageArea;
};

const STORAGE_CHANGE_EVENT = "agent-stack-sandbox:browser-storage-change";

function getStorage(area: BrowserStorageArea): Storage | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }

  try {
    return area === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return undefined;
  }
}

function getItemDefinition(itemId: BrowserStorageItemId) {
  return BROWSER_STORAGE_ITEMS[itemId];
}

function publishChange(key: string, area: BrowserStorageArea) {
  window.dispatchEvent(
    new CustomEvent<BrowserStorageChange>(STORAGE_CHANGE_EVENT, {
      detail: { key, area },
    }),
  );
}

export function readBrowserStorageItem(itemId: BrowserStorageItemId): string | null {
  const { key, area } = getItemDefinition(itemId);
  try {
    return getStorage(area)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeBrowserStorageItem(
  itemId: BrowserStorageItemId,
  value: string,
): boolean {
  const { key, area } = getItemDefinition(itemId);
  const storage = getStorage(area);
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(key, value);
    publishChange(key, area);
    return true;
  } catch {
    return false;
  }
}

export function removeBrowserStorageItem(itemId: BrowserStorageItemId): boolean {
  const { key, area } = getItemDefinition(itemId);
  const storage = getStorage(area);
  if (!storage) {
    return false;
  }

  try {
    storage.removeItem(key);
    publishChange(key, area);
    return true;
  } catch {
    return false;
  }
}

export function subscribeToBrowserStorageItem(
  itemId: BrowserStorageItemId,
  onChange: () => void,
) {
  const { key, area } = getItemDefinition(itemId);
  if (typeof window === "undefined") {
    return () => {};
  }

  function handleBrowserStorageChange(event: Event) {
    const { detail } = event as CustomEvent<BrowserStorageChange>;
    if (detail.key === key && detail.area === area) {
      onChange();
    }
  }

  function handleCrossTabStorageChange(event: StorageEvent) {
    if (
      (event.key === key || event.key === null) &&
      event.storageArea === getStorage(area)
    ) {
      onChange();
    }
  }

  window.addEventListener(STORAGE_CHANGE_EVENT, handleBrowserStorageChange);
  window.addEventListener("storage", handleCrossTabStorageChange);
  return () => {
    window.removeEventListener(STORAGE_CHANGE_EVENT, handleBrowserStorageChange);
    window.removeEventListener("storage", handleCrossTabStorageChange);
  };
}

export function createBrowserStorageItem(itemId: BrowserStorageItemId) {
  return {
    get: () => readBrowserStorageItem(itemId),
    set: (value: string) => writeBrowserStorageItem(itemId, value),
    remove: () => removeBrowserStorageItem(itemId),
    subscribe: (onChange: () => void) =>
      subscribeToBrowserStorageItem(itemId, onChange),
  };
}
