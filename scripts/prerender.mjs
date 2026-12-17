// Prerenderiza la landing en dist/index.html para que los buscadores y las
// redes sociales reciban contenido real sin ejecutar JavaScript.
import { createServer } from "vite";
import { renderToString } from "react-dom/server";
import React from "react";
import fs from "node:fs";

const file = "dist/index.html";
const html = fs.readFileSync(file, "utf8");

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

try {
  const { default: App } = await server.ssrLoadModule("/src/App.jsx");
  const markup = renderToString(React.createElement(App));
  const pattern = /<div id="root">[\s\S]*?<\/noscript>\s*<\/div>/;

  if (!pattern.test(html)) {
    throw new Error("No se encontró el contenedor #root en dist/index.html");
  }

  const result = html.replace(pattern, () => `<div id="root">${markup}</div>`);
  fs.writeFileSync(file, result);
  console.log(`Prerender OK (${markup.length} bytes de HTML)`);
} finally {
  await server.close();
}
