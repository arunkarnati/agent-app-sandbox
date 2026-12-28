import { Suspense } from "react";
import { notFound } from "next/navigation";
import { IntegrationWorkbench } from "@/components/integrations/IntegrationWorkbench";
import { getIntegration } from "@/components/integrations/integrationCatalog";

interface IntegrationPageProps {
  params: Promise<{ namespace: string }>;
}

export default function IntegrationPage({ params }: IntegrationPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-6 py-8">
          <p role="status" className="text-sm text-slate-600">
            Loading service workbench…
          </p>
        </div>
      }
    >
      <IntegrationPageContent params={params} />
    </Suspense>
  );
}

async function IntegrationPageContent({ params }: IntegrationPageProps) {
  const { namespace } = await params;
  const integration = getIntegration(namespace);
  if (!integration) {
    notFound();
  }

  return <IntegrationWorkbench integration={integration} />;
}
