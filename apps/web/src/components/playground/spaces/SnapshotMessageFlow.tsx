import { summarizeSnapshotMessages } from "@/lib/a2ui/snapshotFlow";
import type { A2UIOperation } from "@/lib/a2ui/a2uiMessages";
import { SnapshotMessageCard } from "@/components/playground/spaces/SnapshotMessageCard";

export function SnapshotMessageFlow({
  operations,
  onSelectComponent,
  onSelectDataPath,
  selectedMessageNumber,
  onSelectMessage,
}: {
  operations: A2UIOperation[];
  onSelectComponent?: (componentId: string) => void;
  onSelectDataPath?: (messageNumber: number, path: string) => void;
  selectedMessageNumber?: number | null;
  onSelectMessage?: (messageNumber: number) => void;
}) {
  const messages = summarizeSnapshotMessages(operations);
  const activeMessageNumber = selectedMessageNumber ?? messages.length;

  return (
    <section aria-labelledby="snapshot-message-flow-title">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="snapshot-message-flow-title" className="text-sm font-semibold">
          Message sequence
        </h3>
        <p className="text-xs text-slate-500">
          See when component structure and data enter the surface.
        </p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {messages.map((message) => (
          <SnapshotMessageCard
            key={message.number}
            message={message}
            isSelected={activeMessageNumber === message.number}
            onSelectComponent={onSelectComponent}
            onSelectDataPath={onSelectDataPath}
            onSelectMessage={onSelectMessage}
          />
        ))}
      </ol>
    </section>
  );
}
