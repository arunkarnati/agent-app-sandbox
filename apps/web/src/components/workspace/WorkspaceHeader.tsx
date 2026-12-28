import type { ReactNode } from "react";
import { PurposeDisclosure } from "@/components/workspace/PurposeDisclosure";

export interface WorkspaceHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}

export function WorkspaceHeader({
  eyebrow,
  title,
  description,
  children,
}: WorkspaceHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-700">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {title}
        </h1>
        <PurposeDisclosure description={description} />
      </div>
      {children}
    </header>
  );
}
