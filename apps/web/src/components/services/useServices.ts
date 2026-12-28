"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import type { ServiceSnapshot } from "@/lib/services/types";

export function useServices({
  autoRefresh = false,
  enabled = true,
  pollWhileTransitioning = true,
} = {}) {
  const [data, setData] = useState<ServiceSnapshot>();
  const [loadError, setLoadError] = useState<string>();
  const [actionError, setActionError] = useState<string>();
  const [pendingService, setPendingService] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(autoRefresh);

  useEffect(() => {
    if (!enabled) return;

    let active = true;

    async function refreshServices() {
      setRefreshing(true);
      try {
        const result = await fetchJsonResponse<ServiceSnapshot>(
          "/api/dashboard",
          { cache: "no-store" },
          "Could not load service status.",
        );

        if (active) {
          setData(result);
          setLoadError(undefined);
        }
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : "Could not load service status.",
          );
        }
      } finally {
        if (active) {
          setRefreshing(false);
        }
      }
    }

    void refreshServices();
    return () => {
      active = false;
    };
  }, [enabled, refreshKey]);

  const hasTransitioningService = Object.values(data?.services ?? {}).some(
    ({ state }) => state === "starting" || state === "stopping",
  );

  useEffect(() => {
    if (
      !enabled ||
      (!autoRefreshEnabled && !(pollWhileTransitioning && hasTransitioningService))
    ) {
      return;
    }

    const interval = window.setInterval(
      () => {
        setRefreshKey((current) => current + 1);
      },
      hasTransitioningService ? 2000 : 5000,
    );

    return () => {
      window.clearInterval(interval);
    };
  }, [autoRefreshEnabled, enabled, hasTransitioningService, pollWhileTransitioning]);

  async function handleServiceAction(serviceId: string, action: "start" | "stop") {
    setPendingService(serviceId);
    setActionError(undefined);

    try {
      await fetchJsonResponse<{ ok: true }>(
        `/api/dashboard/services/${serviceId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        },
        `Could not ${action} ${serviceId}.`,
      );

      setData(
        await fetchJsonResponse<ServiceSnapshot>(
          "/api/dashboard",
          { cache: "no-store" },
          "Could not refresh service status.",
        ),
      );
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : `Could not ${action} ${serviceId}.`,
      );
    } finally {
      setPendingService(undefined);
    }
  }

  const refresh = useCallback(() => {
    setActionError(undefined);
    setRefreshKey((current) => current + 1);
  }, []);

  return {
    data,
    loadError: actionError ?? loadError,
    pendingService,
    refreshing,
    autoRefreshEnabled,
    onRefresh: refresh,
    onAutoRefreshChange: setAutoRefreshEnabled,
    onServiceAction: handleServiceAction,
  };
}
