export type HealthCheckStatus =
  | "healthy"
  | "unhealthy"
  | "unavailable"
  | "not_configured";

export interface HealthCheck {
  name: string;
  status: HealthCheckStatus;
  detail: string;
}
