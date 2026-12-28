# HTTP error codes in this sandbox

This guide describes the error statuses used by the sandbox's web app and
services. It is a local project convention, not a complete HTTP reference.
Read the response message too: the status tells you what kind of failure the
request boundary saw, while the message points to the next step.

| Status | Meaning here | What to check |
| --- | --- | --- |
| `400 Bad Request` | The request is malformed or incomplete: invalid JSON, unsupported action, or invalid query or identifier format. | Correct the request fields or format, then retry. |
| `403 Forbidden` | The endpoint is restricted to local development and the request did not pass that check. | Open the local sandbox app and use its local workbench. |
| `404 Not Found` | The requested route, agent, tool, trace, or other item is unknown. | Check the ID or refresh the available items. |
| `409 Conflict` | The request is valid, but the current service or run state does not allow it. | Finish or stop the existing operation, or use the probe that owns the required run context. |
| `413 Content Too Large` | The uploaded PDF exceeds the 5 MiB limit. | Choose a smaller PDF. |
| `415 Unsupported Media Type` | The document extraction endpoint did not receive a PDF. | Upload a PDF file. |
| `422 Unprocessable Content` | The JSON is readable, but its fields or tool arguments do not meet the endpoint's schema or validation rules. | Compare the submitted values with the displayed schema and fix the reported field. |
| `500 Internal Server Error` | An unexpected error occurred inside the web app or service. | Check the service logs; the response avoids exposing internal exception details. |
| `501 Not Implemented` | A configured integration does not support the requested operation. | Use a supported operation or provider. |
| `502 Bad Gateway` | An upstream service responded with an error or unusable data, such as malformed JSON. | Check the upstream service output and its response. |
| `503 Service Unavailable` | A required service is stopped, unreachable, not configured, or not ready. | Start the service, correct its local configuration, or wait for readiness. |

## Common distinctions

- **`400` vs `422`:** `400` means the request itself could not be used as
  submitted. `422` means the request was readable, but its contents failed
  validation.
- **`502` vs `503`:** `502` means the upstream answered but its result was
  unsuccessful or unusable. `503` means the required service or configuration
  was unavailable before a usable upstream result was obtained.
- **Unexpected errors:** Known input, state, and dependency failures should
  return a specific status and an actionable message. Unexpected exceptions
  should keep their details in server logs and return a safe `500` or `502`
  response; do not relabel every exception as a client error.

The web app accepts either an `error` or `detail` string in JSON error
responses. Proxy routes should preserve an upstream status and useful message
when possible. See the [service workbench guide](service-workbench.md) for the
service boundary and the [Agent API guide](integrations/agent-api.md) for the
local backend.
