import { execFileSync } from "node:child_process";
import { record } from "@soleone/showcase/capture";
import { preview } from "vite-plus";

const host = "127.0.0.1";
const port = 4311;
const url = `http://${host}:${port}/`;
execFileSync("pnpm", ["build:demo"], { stdio: "inherit" });
const server = await preview({ mode: "demo", preview: { host, port, strictPort: true } });

async function click(page, name, role) {
  try {
    await page.click(name, role);
  } catch (cause) {
    throw new Error(`Could not click ${name} during capture`, { cause });
  }
}

try {
  const take = await record({
    url,
    out: "docs/media/factory-demo.webp",
    crop: "iw:ih*0.9:0:0",
    attempts: 3,
    start: (page) => page.waitFor(`document.body.innerText.includes("Work stopped until you act")`),
    async drive(page) {
      await page.run("press", "Tab");
      await page.sleep(1600);
      await click(page, "atlas: Add CSV export tests");
      await page.sleep(900);
      await click(page, "Diff 2", "tab");
      await page.waitFor(
        `document.body.innerText.includes("quotes commas") || document.querySelector('nav[aria-label="Changed files"]')`,
      );
      await page.sleep(2600);
      await click(page, "Close");
      await page.waitFor(
        `Array.from(document.querySelectorAll('main [role="tab"]')).some((tab) => {
        if (!tab.textContent.startsWith("Queue")) return false;
        const { x, y, width, height } = tab.getBoundingClientRect();
        return tab.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      })`,
        { timeoutMs: 4000 },
      );
      await click(page, "Queue 3", "tab");
      await page.sleep(1200);
      await click(page, "Simulate run");
      await page.sleep(1600);
      await click(page, "Start simulation");
      await page.waitFor(`document.body.innerText.includes("Simulated: checking sample code")`);
      await page.sleep(2700);
      await click(page, "Stop simulation");
      await page.sleep(550);
      await click(page, "Inbox 7", "tab");
      await page.sleep(1800);
    },
    async verify(page) {
      if (!(await page.eval(`document.body.innerText.includes("Work stopped until you act")`)))
        return "The loop did not return to the Inbox.";
      const resources = await page.eval(`performance.getEntriesByType("resource").map((entry) => ({
        url: new URL(entry.name).origin,
        kind: entry.initiatorType,
      }))`);
      if (
        resources.some(
          ({ url: origin, kind }) =>
            `${origin}/` !== url || kind === "fetch" || kind === "xmlhttprequest",
        )
      )
        return "The demo requested something other than its own static assets.";
    },
  });
  console.log(`Recorded ${take.out}; frame sheet: ${take.grid}`);
} finally {
  server.httpServer.close();
}
