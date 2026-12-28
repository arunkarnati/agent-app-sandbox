import { SERVICE_CATALOG } from "@/lib/services/serviceCatalog";
import { isLocalDashboardRequest } from "@/lib/server/localDashboardRequest";
import { startService, stopService } from "@/lib/server/serviceManager";
import { ServiceProcessError } from "@/lib/server/serviceProcess";

export async function POST(
  request: Request,
  context: { params: Promise<{ serviceId: string }> },
) {
  if (!isLocalDashboardRequest(request)) {
    return Response.json(
      { error: "Service controls are available in local development only." },
      { status: 403 },
    );
  }

  const { serviceId } = await context.params;
  const service = SERVICE_CATALOG.find((item) => item.id === serviceId);
  if (!service?.launchable) {
    return Response.json(
      { error: "This service cannot be controlled from the dashboard." },
      { status: 404 },
    );
  }

  let action: unknown;
  try {
    ({ action } = (await request.json()) as { action?: unknown });
  } catch {
    return Response.json({ error: "Expected a JSON action." }, { status: 400 });
  }

  try {
    if (action === "start") {
      await startService(serviceId);
    } else if (action === "stop") {
      await stopService(serviceId);
    } else {
      return Response.json({ error: "Action must be start or stop." }, { status: 400 });
    }

    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof ServiceProcessError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    console.error(`Could not ${action} service ${serviceId}.`, error);
    return Response.json(
      {
        error: `Could not ${action} the service. Check its dashboard output and try again.`,
      },
      { status: 500 },
    );
  }
}
