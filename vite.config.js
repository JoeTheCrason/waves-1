import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { resolve } from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const isProduction = process.env.NODE_ENV === "production";

// Read package.json for /api/stuff endpoint
let packageData = null;
try {
  packageData = JSON.parse(fs.readFileSync(resolve(__dirname, "package.json"), "utf8"));
} catch {}

// Custom plugin to handle API and static assets in dev
function devServerPlugin() {
  return {
    name: "dev-server-plugin",
    configureServer(server) {
      // Handle /api/stuff endpoint
      server.middlewares.use("/api/stuff", (req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store, max-age=0");
        res.end(JSON.stringify({
          version: packageData?.version || "unknown",
          build: "dev",
          location: "v0-preview",
        }));
      });

      // Serve /b/all.js bundle
      server.middlewares.use("/b/all.js", async (req, res) => {
        const bundleInputs = [
          resolve(__dirname, "node_modules", "@mercuryworkshop", "bare-mux", "dist", "index.js"),
          resolve(__dirname, "public", "b", "s", "jetty.all.js"),
          resolve(__dirname, "public", "b", "u", "bunbun.js"),
          resolve(__dirname, "public", "b", "u", "concon.js"),
        ];
        const pieces = [];
        for (const p of bundleInputs) {
          try {
            const code = fs.readFileSync(p, "utf-8")
              .replace(/\r\n/g, "\n")
              .replace(/^\/\/# sourceMappingURL=.*$/gm, "")
              .trim();
            pieces.push(code);
          } catch {}
        }
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
        res.end(pieces.join(";\n"));
      });

      // Serve bmux, epoxy, libcurl
      server.middlewares.use("/bmux", (req, res, next) => {
        const filePath = resolve(__dirname, "node_modules", "@mercuryworkshop", "bare-mux", "dist", req.url.slice(1) || "index.js");
        if (fs.existsSync(filePath)) {
          res.setHeader("Content-Type", "application/javascript; charset=utf-8");
          res.end(fs.readFileSync(filePath));
        } else {
          next();
        }
      });

      server.middlewares.use("/epoxy", (req, res, next) => {
        const filePath = resolve(__dirname, "node_modules", "@mercuryworkshop", "epoxy-transport", "dist", req.url.slice(1) || "index.js");
        if (fs.existsSync(filePath)) {
          const ext = filePath.split(".").pop();
          const mimeTypes = { js: "application/javascript", wasm: "application/wasm" };
          res.setHeader("Content-Type", mimeTypes[ext] || "application/octet-stream");
          res.end(fs.readFileSync(filePath));
        } else {
          next();
        }
      });

      server.middlewares.use("/libcurl", (req, res, next) => {
        const filePath = resolve(__dirname, "node_modules", "@mercuryworkshop", "libcurl-transport", "dist", req.url.slice(1) || "index.js");
        if (fs.existsSync(filePath)) {
          const ext = filePath.split(".").pop();
          const mimeTypes = { js: "application/javascript", wasm: "application/wasm" };
          res.setHeader("Content-Type", mimeTypes[ext] || "application/octet-stream");
          res.end(fs.readFileSync(filePath));
        } else {
          next();
        }
      });
    },
  };
}

export default defineConfig(async () => {
  const plugins = [
    devServerPlugin(),
    preact(),
  ];

  // Only load the build plugin in production (it uses Bun APIs)
  if (isProduction && typeof globalThis.Bun !== "undefined") {
    const { default: meow } = await import("./build.js");
    plugins.push(meow());
  }

  return {
    plugins,
    root: "src",
    publicDir: resolve(__dirname, "public"),
    server: {
      port: 3000,
      headers: {
        "Cross-Origin-Opener-Policy": "same-origin",
        "Cross-Origin-Embedder-Policy": "require-corp",
        "Cross-Origin-Resource-Policy": "cross-origin",
      },
    },
    build: {
      outDir: "../dist",
      emptyOutDir: true,
      sourcemap: false,
      target: "esnext",
      minify: "terser",
      terserOptions: {
        compress: { drop_console: true, passes: 2 },
        mangle: true,
      },
      cssMinify: "lightningcss",
      assetsInlineLimit: 8192,
      rollupOptions: {
        input: {
          main: resolve(__dirname, "src/index.html"),
          "404": resolve(__dirname, "src/404.html"),
          ed: resolve(__dirname, "src/ed.html"),
        },
        output: {
          manualChunks(id) {
            if (id.includes("node_modules/preact")) return "preact";
            if (id.includes("node_modules/zustand")) return "zustand";
            if (id.includes("node_modules")) return "vendor";
          },
        },
      },
    },
    css: {
      modules: {
        localsConvention: "camelCaseOnly",
        generateScopedName: "[name]__[local]___[hash:base64:5]",
      },
    },
    resolve: {
      alias: {
        react: "preact/compat",
        "react-dom": "preact/compat",
        "react/jsx-runtime": "preact/jsx-runtime",
      },
    },
  };
});
