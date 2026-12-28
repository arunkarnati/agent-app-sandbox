"""Agent stack sandbox backend package."""


def main() -> None:
    """Run the local FastAPI server with development reload enabled."""
    import uvicorn

    # Uvicorn reloads the app by importing this path in its child process.
    uvicorn.run(
        "agent_api.main:app",
        host="127.0.0.1",
        port=8003,
        reload=True,
    )
