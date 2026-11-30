// Export SVG (FR-24): the diagram as it looks, without selection and editing overlays, framed by
// its content bounds instead of the screen's zoom and pan. The inline <style> travels with it.
import type { Layout } from "../../model/index.ts";
import { contentBounds } from "./viewport.ts";

const EXPORT_MARGIN = 20;

export function exportSvg(svg: SVGSVGElement, layout: Layout): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  for (const el of [...clone.querySelectorAll(".overlay, .hit")]) el.remove();
  for (const el of [...clone.querySelectorAll(".selected")]) el.classList.remove("selected");
  clone.querySelector("g.viewport")?.removeAttribute("transform");
  const b = contentBounds(layout);
  const [x, y, w, h] = [b.x - EXPORT_MARGIN, b.y - EXPORT_MARGIN, b.w + 2 * EXPORT_MARGIN, b.h + 2 * EXPORT_MARGIN];
  clone.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
  clone.setAttribute("width", String(w));
  clone.setAttribute("height", String(h));
  clone.removeAttribute("class");
  clone.removeAttribute("xmlns"); // the serializer writes the SVG namespace itself; a second one is invalid XML
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone) + "\n";
}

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
