import type { ReactNode } from "react";

type ResponsiveComparisonProps = {
  first: ReactNode;
  second: ReactNode;
};

export function ResponsiveComparison({ first, second }: ResponsiveComparisonProps) {
  return (
    <div className="@container">
      <div className="grid min-w-0 grid-cols-1 gap-3 @md:grid-cols-2">
        {first}
        {second}
      </div>
    </div>
  );
}
