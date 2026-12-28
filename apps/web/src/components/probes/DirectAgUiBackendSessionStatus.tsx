"use client";

import { useAgent } from "@copilotkit/react-core/v2";

export function DirectAgUiBackendSessionStatus() {
  const { isReady } = useAgent();

  if (isReady) {
    return null;
  }

  return (
    <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
      The probe session is waiting for the local AG-UI backend. Follow the startup steps
      below; if the session stays disconnected after the backend is ready, reload this
      page.
    </p>
  );
}
