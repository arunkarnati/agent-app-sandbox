import { ServiceStatusBadge } from "@/components/services/ServiceStatusBadge";
import type {
  CommandPaletteModel,
  PaletteCommand,
} from "@/components/navigation/commandPaletteModel";

export function CommandPaletteResults({
  model,
  activeIndex,
  onSelect,
  onHover,
}: {
  model: CommandPaletteModel;
  activeIndex: number;
  onSelect: (index: number) => void;
  onHover: (index: number) => void;
}) {
  const resultIndexes = new Map(
    model.commands.map((command, index) => [command.id, index]),
  );

  return (
    <div
      id="command-palette-results"
      role="listbox"
      aria-label="Sandbox commands"
      className="max-h-[min(55dvh,28rem)] min-h-0 flex-1 overflow-y-auto p-2"
    >
      {model.navigationGroups.map(({ type, commands }) => (
        <section key={type} role="group" aria-label={type} className="pb-2">
          <h3 className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {type}
          </h3>
          {commands.map((command) => {
            const index = resultIndexes.get(command.id) ?? 0;
            return (
              <CommandOption
                key={command.id}
                command={command}
                index={index}
                active={activeIndex === index}
                onSelect={onSelect}
                onHover={onHover}
              />
            );
          })}
        </section>
      ))}
      {model.actionCommands.length > 0 ? (
        <section role="group" aria-label="Actions" className="pb-2">
          <h3 className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Actions
          </h3>
          {model.actionCommands.map((command) => {
            const index = resultIndexes.get(command.id) ?? 0;
            return (
              <CommandOption
                key={command.id}
                command={command}
                index={index}
                active={activeIndex === index}
                onSelect={onSelect}
                onHover={onHover}
              />
            );
          })}
        </section>
      ) : null}
      {model.serviceCommands.length > 0 || model.serviceEndpointCommands.length > 0 ? (
        <section role="group" aria-label="Services" className="pb-2">
          <h3 className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Services
          </h3>
          {model.serviceCommands.map((command) => {
            const index = resultIndexes.get(command.id) ?? 0;
            return (
              <CommandOption
                key={command.id}
                command={command}
                index={index}
                active={activeIndex === index}
                onSelect={onSelect}
                onHover={onHover}
              />
            );
          })}
          {model.serviceEndpointCommands.map((command) => {
            const index = resultIndexes.get(command.id) ?? 0;
            return (
              <CommandOption
                key={command.id}
                command={command}
                index={index}
                active={activeIndex === index}
                onSelect={onSelect}
                onHover={onHover}
              />
            );
          })}
        </section>
      ) : null}
      {model.commands.length === 0 ? (
        <p className="px-3 py-8 text-center text-sm text-slate-500">
          No matching commands
        </p>
      ) : null}
    </div>
  );
}

function CommandOption({
  command,
  index,
  active,
  onSelect,
  onHover,
}: {
  command: PaletteCommand;
  index: number;
  active: boolean;
  onSelect: (index: number) => void;
  onHover: (index: number) => void;
}) {
  const isServiceCommand =
    command.kind === "service" || command.kind === "service-endpoint";
  const disabled = isServiceCommand && command.disabled;

  return (
    <button
      type="button"
      id={`command-result-${index}`}
      role="option"
      aria-selected={active}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      aria-label={
        isServiceCommand
          ? `${command.label}, status ${command.statusLabel}`
          : command.label
      }
      onClick={() => onSelect(index)}
      onMouseMove={() => onHover(index)}
      className={`flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 ${
        active ? "bg-indigo-50 text-indigo-950" : "text-slate-700 hover:bg-slate-50"
      }`}
    >
      <span className="truncate text-sm font-medium">{command.label}</span>
      {isServiceCommand ? <ServiceStatusBadge status={command.status} /> : null}
    </button>
  );
}
