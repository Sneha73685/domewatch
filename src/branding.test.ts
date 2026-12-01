import { describe, expect, it } from "vitest";
import indexHtml from "../index.html?raw";
import faviconSvg from "../public/favicon.svg?raw";
import logoSource from "./components/Logo.tsx?raw";

// Browser-facing branding: the tab icon and page metadata must be DomeWatch's own.
const publicFiles = Object.keys(import.meta.glob("../public/**/*")).map(path => path.replace("../public", ""));

describe("Browser branding", () => {
  it("declares the DomeWatch favicons, and every declared icon exists in public/", () => {
    const iconLinks = [...indexHtml.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="([^"]+)"/g)].map(m => m[1]);

    expect(iconLinks).toEqual(["/favicon.ico", "/favicon.svg", "/apple-touch-icon.png"]);
    for (const href of iconLinks) expect(publicFiles).toContain(href);
  });

  it("uses the DomeWatch shield as the SVG favicon", () => {
    expect(faviconSvg).toContain("DomeWatch shield mark");
  });

  it("keeps the DomeWatch title and description", () => {
    expect(indexHtml).toMatch(/<title>DomeWatch - AI-Powered Anti-Drone Defense System<\/title>/);
    expect(indexHtml).toMatch(/<meta name="theme-color" content="#0F0F0F" \/>/);
  });

  it("has no Lovable branding in metadata or public assets", () => {
    const head = indexHtml.slice(0, indexHtml.indexOf("</head>"));
    expect(head).not.toMatch(/lovable/i);
    expect(publicFiles.filter(path => /lovable/i.test(path))).toEqual([]);
    expect(logoSource).toContain('src="/logo.png"');
    expect(publicFiles).toContain("/logo.png");
  });
});
