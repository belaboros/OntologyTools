// Export SVG (FR-24): the package writes the file (`toSvg`); this one hands it to the browser.
/** Saves text as a file through a Blob link; the browser's download setting decides where. */
export function downloadSvg(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
