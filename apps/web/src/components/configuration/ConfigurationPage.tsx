"use client";

import { useEffect, useState } from "react";
import { WorkspaceHeader } from "@/components/workspace/WorkspaceHeader";
import { fetchJsonResponse } from "@/lib/client/readJsonResponse";
import { WORKSPACE_PURPOSE_CATALOG } from "@/lib/workspace/workspacePurposeCatalog";

interface ConfigurationSetting {
  key: string;
  value: string;
}

interface SecretConfigurationStatus {
  key: string;
  configured: boolean;
}

interface ServiceConfiguration {
  id: string;
  name: string;
  status: "available" | "offline" | "invalid-response";
  settings: ConfigurationSetting[];
  secrets: SecretConfigurationStatus[];
}

interface ConfigurationResponse {
  services: ServiceConfiguration[];
  checkedAt: string;
}

const SERVICE_STATUS_PRESENTATION = {
  available: {
    label: "Available",
    className: "bg-emerald-50 text-emerald-800",
    message: "",
  },
  offline: {
    label: "Offline",
    className: "bg-slate-100 text-slate-600",
    message: "Start this service to inspect its loaded configuration.",
  },
  "invalid-response": {
    label: "Response error",
    className: "bg-amber-50 text-amber-800",
    message: "The service responded with an invalid configuration payload.",
  },
} satisfies Record<
  ServiceConfiguration["status"],
  { label: string; className: string; message: string }
>;

export function ConfigurationPage() {
  const [configuration, setConfiguration] = useState<ConfigurationResponse>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let isCurrent = true;

    async function loadConfiguration() {
      try {
        const result = await fetchJsonResponse<ConfigurationResponse>(
          "/api/configuration",
          { cache: "no-store" },
          "Could not load local configuration.",
        );
        if (isCurrent) {
          setConfiguration(result);
          setError(undefined);
        }
      } catch (loadError) {
        if (isCurrent) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load local configuration.",
          );
        }
      }
    }

    void loadConfiguration();
    return () => {
      isCurrent = false;
    };
  }, []);

  return (
    <main className="min-h-full bg-slate-50 px-5 py-8 text-slate-950 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <WorkspaceHeader
          eyebrow="Local development"
          title="Configuration"
          description={WORKSPACE_PURPOSE_CATALOG.configuration}
        />

        {error ? (
          <p
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            {error}
          </p>
        ) : null}

        {!configuration && !error ? (
          <p role="status" className="text-sm text-slate-600">
            Loading local configuration…
          </p>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-3">
          {configuration?.services.map((service) => {
            const presentation = SERVICE_STATUS_PRESENTATION[service.status];

            return (
              <section
                key={service.id}
                aria-labelledby={`${service.id}-configuration-heading`}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <header className="flex items-start justify-between gap-3">
                  <h2
                    id={`${service.id}-configuration-heading`}
                    className="text-lg font-semibold"
                  >
                    {service.name}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${presentation.className}`}
                  >
                    {presentation.label}
                  </span>
                </header>

                {service.status === "available" ? (
                  <dl className="mt-5 divide-y divide-slate-100">
                    {service.settings.map(({ key, value }) => (
                      <div key={key} className="grid gap-1 py-3">
                        <dt className="text-xs font-semibold text-slate-600">{key}</dt>
                        <dd className="break-all font-mono text-sm text-slate-900">
                          {value}
                        </dd>
                      </div>
                    ))}
                    {service.secrets.map(({ key, configured }) => (
                      <div key={key} className="grid gap-1 py-3">
                        <dt className="text-xs font-semibold text-slate-600">{key}</dt>
                        <dd className="text-sm text-slate-900">
                          {configured ? "Configured · value hidden" : "Not configured"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="mt-5 text-sm text-slate-600">{presentation.message}</p>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
