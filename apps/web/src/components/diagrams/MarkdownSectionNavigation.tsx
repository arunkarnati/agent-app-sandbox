"use client";

import { useEffect } from "react";

export function MarkdownSectionNavigation({ sourcePath }: { sourcePath: string }) {
  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    if (!fragment) {
      return;
    }

    // Streamed document headings may arrive after the browser's initial anchor scroll.
    document.getElementById(decodeURIComponent(fragment))?.scrollIntoView();
  }, [sourcePath]);

  return null;
}
