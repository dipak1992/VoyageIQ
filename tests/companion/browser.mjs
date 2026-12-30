import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";

export async function browserJourney({ dep, handlers, tokens, origin, input, active, db }) {
  const source = dep("esbuild").buildSync({
    entryPoints: ["src/lib/companion/client.ts"],
    bundle: true,
    globalName: "Travel",
    platform: "browser",
    format: "iife",
    write: false,
  }).outputFiles[0].text;
  const browser = await dep("playwright").chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    let actor = "A",
      lost = false,
      drop = false;
    const form = `<meta charset=utf-8><h1>Lisbon · Portugal</h1><p>Weekend city guide</p>
   <input type=file><img width=240 hidden><button id=remove>Remove</button>
   <button id=recognize>Identify</button><input id=city><input id=country>
   <label>Travelers<input id=party type=number></label><label>Budget<input id=budget type=number></label>
   <button id=save>Generate and save</button><output></output>`;
    await page.route("**/*", async (route) => {
      const r = route.request(),
        url = new URL(r.url());
      if (url.origin !== origin) return route.abort();
      if (!url.pathname.startsWith("/api/")) return route.fulfill({ body: form, contentType: "text/html" });
      const path = url.pathname.slice(5);
      const headers = { ...r.headers(), cookie: "token=" + tokens[actor] };
      const req = new NextRequest(r.url(), {
        method: r.method(),
        headers,
        body: r.postDataBuffer() ?? undefined,
      });
      const res = await handlers[path][r.method()](req);
      if (drop && path === "companion" && r.postData()?.includes('"action":"apply"') && res.ok) {
        lost = true;
        drop = false;
        return route.abort("internetdisconnected");
      }
      await route.fulfill({ status: res.status, contentType: "application/json", body: await res.text() });
    });
    async function load() {
      await page.goto(origin);
      await page.addScriptTag({ content: source });
      await page.evaluate((input) => {
        window.client = new Travel.Companion();
        const file = document.querySelector("input"),
          image = document.querySelector("img"),
          out = document.querySelector("output");
        file.onchange = () => {
          image.src = client.select(file.files[0]);
          image.hidden = false;
        };
        document.querySelector("#remove").onclick = () => {
          client.reset();
          image.removeAttribute("src");
          image.hidden = true;
          file.value = "";
        };
        document.querySelector("#recognize").onclick = async () => {
          try {
            const result = await client.recognize(true);
            if (JSON.stringify(result).includes("private-test-ocr")) throw Error("OCR leak");
            city.value = result.location.city;
            country.value = result.location.country;
            out.textContent = result.altLocations[0].city;
          } catch (e) {
            out.textContent = e.message;
          }
        };
        document.querySelector("#save").onclick = async () => {
          try {
            const id = await client.generate(
              { ...input, budget: Number(budget.value), travelers: Number(party.value) },
              city.value,
              country.value,
              crypto.randomUUID(),
              false,
            );
            client.reset();
            image.removeAttribute("src");
            file.value = "";
            out.textContent = id;
            out.dataset.saved = id;
          } catch (e) {
            out.textContent = e.message;
          }
        };
      }, input);
    }
    await load();
    const screenshot = await page.screenshot({ clip: { x: 0, y: 0, width: 430, height: 108 } });
    const file = page.locator("input[type=file]"),
      img = page.locator("img"),
      out = page.locator("output");
    await file.setInputFiles({
      name: "camera.jpg",
      mimeType: "image/jpeg",
      buffer: await page.screenshot({ type: "jpeg" }),
    });
    assert(await img.isVisible());
    const camera = await page.evaluate(() => client.recognize(true));
    assert.equal(camera.location.country, "Portugal");
    await page.click("#remove");
    assert.equal(await img.getAttribute("src"), null);
    await file.setInputFiles({ name: "travel.png", mimeType: "image/png", buffer: screenshot });
    assert(
      await page.evaluate(() =>
        client.recognize(false).then(
          () => false,
          () => true,
        ),
      ),
    );
    await page.click("#recognize");
    await page.waitForFunction(() => document.querySelector("output").textContent);
    assert.equal(await out.textContent(), "Lisbon");
    assert.equal(await page.inputValue("#city"), "Porto");
    await page.fill("#city", "Lisbon");
    await page.fill("#budget", "2000");
    await page.fill("#party", "4");
    await page.evaluate(() => {
      document.querySelector("output").textContent = "";
    });
    await page.click("#save");
    await page.waitForFunction(() => document.querySelector("output").textContent);
    const id = await out.getAttribute("data-saved");
    assert(id, await out.textContent());
    assert(await db.savedTrip.findFirst({ where: { tripId: id, userId: "A" } }));
    await load();
    const reopened = await page.evaluate(
      async (id) => ({
        w: await client.open(id),
        a: await client.ask({ mode: "saved", tripId: id, question: "Can we afford this?" }),
      }),
      id,
    );
    assert.equal(reopened.w.context.destinations[0].name, "Lisbon");
    assert.equal(reopened.w.context.days.length, 4);
    assert.equal(reopened.a.answer.calculation.difference.low, 373000);
    assert(!JSON.stringify(reopened).includes("private-test-ocr"));
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
    const social = await page.evaluate(() => client.recognize(true, "https://www.instagram.com/p/fixture/"));
    assert.equal(social.location.city, "Porto");
    actor = "B";
    await load();
    assert.equal(await page.evaluate((id) => client.open(id).catch((e) => e.status), id), 404);
    actor = "A";
    await load();
    console.log(
      "F browser screenshot corrected, saved and reopened",
      reopened.w.context.days.length,
      reopened.a.reply,
    );
    const manual = await page.evaluate(async (input) => {
      const tripId = await client.generate(input, "Lisbon", "Portugal", crypto.randomUUID(), false);
      return (await client.open(tripId)).context.destinations[0].name;
    }, input);
    assert.equal(manual, "Lisbon");
    const confirmation = await page.evaluate(async (tripId) => {
      const request = { tripId, date: "2031-01-08", trigger: "rain" };
      const { variant, token, expires } = (await client.previewDay(request)).recommended;
      return { action: "apply", request, variant, approval: { tripId, token, expires }, confirm: true };
    }, active);
    drop = true;
    assert(
      await page.evaluate(
        (c) =>
          client.confirm(c).then(
            () => false,
            () => true,
          ),
        confirmation,
      ),
    );
    assert(lost);
    const retry = await page.evaluate((c) => client.confirm(c), confirmation);
    assert(retry.replayed);
    await load();
    const applied = await page.evaluate((id) => client.open(id), retry.tripId);
    assert.equal(applied.today.next.title, "Indoor 45");
    const undo = await page.evaluate(
      (approval) => client.confirm({ action: "undo", approval, confirm: true }),
      applied.undo,
    );
    assert.equal(undo.tripId, active);
    console.log("I browser discarded committed response, replayed and restored", applied.context.version);
  } finally {
    await browser.close();
  }
}
