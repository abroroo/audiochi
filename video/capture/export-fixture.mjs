// Writes fixture45.json: the app's 45-night test fixture (src/sleep/__fixtures__/nights.js) as
// an audiochi-sleep export. A tiny resolve hook adds the ".js" (or "/index.js") the app's imports leave out.
import fs from "node:fs";
import { register } from "node:module";

const hook = `export async function resolve(s, c, next) {
  try { return await next(s, c); } catch (e) {
    if (!s.startsWith(".") || /\\.m?js$/.test(s)) throw e;
    try { return await next(s + ".js", c); } catch { return next(s + "/index.js", c); }
  }
}`;
register(`data:text/javascript,${encodeURIComponent(hook)}`);
const { manyNights, exportDoc } = await import("../../src/sleep/__fixtures__/nights.js");
fs.writeFileSync(new URL("./fixture45.json", import.meta.url), JSON.stringify(exportDoc(manyNights())));
console.log("wrote fixture45.json");
