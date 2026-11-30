// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import postcss from "postcss";
import cascadeLayers from "@csstools/postcss-cascade-layers";
import type { Plugin } from "vite";

// Old Safari (13–15.3) ignores CSS inside @layer, so flatten layers in the final CSS.
const legacyCss: Plugin = {
  name: "legacy-css-layers",
  apply: "build",
  enforce: "post",
  async generateBundle(_, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type === "asset" && file.fileName.endsWith(".css")) {
        const src = typeof file.source === "string" ? file.source : new TextDecoder().decode(file.source);
        file.source = (await postcss([cascadeLayers()]).process(src, { from: undefined })).css;
      }
    }
  },
};

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    server: { entry: "server" },
  },
  vite: {
    plugins: [legacyCss],
    // Support 2014 MacBooks that were never updated (Safari 13+).
    build: { target: ["safari13", "chrome80", "firefox78", "edge88"], cssTarget: ["safari13", "chrome80"] },
  },
});
