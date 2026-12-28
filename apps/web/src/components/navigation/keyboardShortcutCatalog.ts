export type GlobalShortcut = {
  key: string;
  code: string;
  display: readonly string[];
  description: string;
};

export const GLOBAL_SHORTCUTS = {
  search: {
    key: "k",
    code: "KeyK",
    display: ["⌘ K", "Ctrl + K"],
    description: "Open route search",
  },
  shortcuts: {
    key: "\\",
    code: "Backslash",
    display: ["⌘ \\", "Ctrl + \\"],
    description: "Show keyboard shortcuts",
  },
} as const satisfies Record<string, GlobalShortcut>;

export const PANEL_SHORTCUTS = {
  chat: {
    sequence: ["g", "c"],
    display: ["G then C"],
    description: "Open the chat panel",
  },
  inspector: {
    sequence: ["g", "i"],
    display: ["G then I"],
    description: "Toggle the inspector panel",
  },
} as const;

export type PanelShortcutTarget = keyof typeof PANEL_SHORTCUTS;

const PANEL_SHORTCUT_EVENT = "agent-stack:panel-shortcut";

export function dispatchPanelShortcut(target: PanelShortcutTarget) {
  window.dispatchEvent(
    new CustomEvent<PanelShortcutTarget>(PANEL_SHORTCUT_EVENT, { detail: target }),
  );
}

export function listenForPanelShortcut(
  target: PanelShortcutTarget,
  callback: () => void,
) {
  function handlePanelShortcut(event: Event) {
    if ((event as CustomEvent<PanelShortcutTarget>).detail === target) callback();
  }

  window.addEventListener(PANEL_SHORTCUT_EVENT, handlePanelShortcut);
  return () => window.removeEventListener(PANEL_SHORTCUT_EVENT, handlePanelShortcut);
}

export function matchesGlobalShortcut(
  event: Pick<
    KeyboardEvent,
    "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey"
  >,
  shortcut: GlobalShortcut,
) {
  const matchesKey =
    event.key.toLowerCase() === shortcut.key || event.code === shortcut.code;

  return (
    matchesKey && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey
  );
}

type ShortcutEntry = {
  keys: readonly string[];
  description: string;
};

type ShortcutSection = {
  title: string;
  entries: readonly ShortcutEntry[];
};

export const KEYBOARD_SHORTCUT_SECTIONS: readonly ShortcutSection[] = [
  {
    title: "Global",
    entries: Object.values(GLOBAL_SHORTCUTS).map((shortcut) => ({
      keys: shortcut.display,
      description: shortcut.description,
    })),
  },
  {
    title: "Panels",
    entries: Object.values(PANEL_SHORTCUTS).map((shortcut) => ({
      keys: shortcut.display,
      description: shortcut.description,
    })),
  },
  {
    title: "Search results",
    entries: [
      { keys: ["↑", "↓"], description: "Move through matching routes" },
      { keys: ["Enter"], description: "Open the selected route" },
      { keys: ["Esc"], description: "Close the active search or shortcuts panel" },
    ],
  },
  {
    title: "Tabs and stages",
    entries: [
      {
        keys: ["←", "→"],
        description: "Move between horizontal probe, chat, and inspector tabs",
      },
      {
        keys: ["↑", "↓"],
        description: "Move between vertical probe stages",
      },
      {
        keys: ["Home", "End"],
        description: "Select the first or last tab or stage",
      },
    ],
  },
  {
    title: "Inspector",
    entries: [
      {
        keys: ["←", "→"],
        description:
          "Decrease or increase inspector width when its resize handle is focused",
      },
      {
        keys: ["Shift + ←", "Shift + →"],
        description: "Resize the inspector in larger steps",
      },
      {
        keys: ["Tab", "Shift + Tab"],
        description: "Move focus within the open inspector drawer",
      },
      { keys: ["Esc"], description: "Close the open mobile inspector drawer" },
    ],
  },
] as const;
