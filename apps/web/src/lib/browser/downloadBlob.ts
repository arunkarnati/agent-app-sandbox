/** Start a browser download for a Blob without depending on app-specific code. */
export function downloadBlob(blob: Blob, fileName: string): void {
  if (typeof document === "undefined") {
    throw new Error("downloadBlob must be called in a browser.");
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fileName;
  link.hidden = true;

  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }
}
