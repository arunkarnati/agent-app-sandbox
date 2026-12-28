let mermaidPromise: Promise<typeof import("mermaid")> | undefined;
let renderCount = 0;

async function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid").then((module) => {
      module.default.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "neutral",
      });
      return module;
    });
  }

  try {
    return await mermaidPromise;
  } catch (error) {
    mermaidPromise = undefined;
    throw error;
  }
}

export async function renderMermaidDiagram(source: string) {
  const mermaid = await loadMermaid();
  renderCount += 1;
  const { svg } = await mermaid.default.render(
    `sandbox-diagram-${renderCount}`,
    source,
  );
  return svg;
}
