import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}
async function shot(page: Page, name: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(width);
  await expect(page.locator(".toast")).toHaveCount(0);
  await page.screenshot({
    path: "../docs/screenshots/" + name + ".png",
    fullPage: true,
  });
}

test("navigation, topic selection, fake-device capture and track release", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const tracks: MediaStreamTrack[] = [];
    Object.assign(window, { tracks });
    const get = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (opts) => {
      const stream = await get(opts);
      tracks.push(...stream.getTracks());
      return stream;
    };
  });
  await page.goto("/");
  await expect(page.getByText("Choose your practice")).toBeVisible();
  await shot(page, "desktop", 1440, 900);
  await shot(page, "mobile", 390, 844);
  await button(page, "Open navigation").click();
  await button(page, "JAM Practice").click();
  await button(page, "Random topic").click();
  await button(page, "Favorite").click();
  await button(page, "30s").click();
  await expect(page.getByLabel("Custom seconds")).toHaveValue("30");
  await shot(page, "tablet", 820, 1080);
  await button(page, "Record video").click();
  await expect(page.getByText(/Camera active|Low light/)).toBeVisible();
  await expect(
    page.getByText(
      /No face detected|One face in frame|Multiple faces|Step back|Move slightly closer|Center your face/,
    ),
  ).toBeVisible({ timeout: 30000 });
  await button(page, "Start recording").click();
  await expect(page.getByText(/Starting ·/)).toBeVisible();
  await button(page, "Pause").click();
  await button(page, "Resume").click();
  await page.waitForTimeout(1250);
  await button(page, "Stop recording").click();
  await expect(button(page, "Remove recording")).toBeVisible();
  await button(page, "Audio").click();
  await button(page, "Record audio").click();
  await button(page, "Start recording").click();
  await expect(button(page, "Stop recording")).toBeVisible();
  await page.waitForTimeout(1200);
  await button(page, "Stop recording").click();
  await expect(button(page, "Remove recording")).toBeVisible();
  expect(
    await page.evaluate(() =>
      (window as Window & { tracks?: MediaStreamTrack[] }).tracks?.every(
        (t) => t.readyState === "ended",
      ),
    ),
  ).toBeTruthy();
  await button(page, "Remove recording").click();
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "invalid.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("bad"),
    });
  await expect(page.getByRole("alert")).toContainText("Unsupported");
  expect(errors).toEqual([]);
});

test("real video analysis, playback, report, history, comparison and deletion", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const path = info.outputPath("spoken.mp4");
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "color=s=320x180:r=10:d=12",
    "-f",
    "lavfi",
    "-i",
    "flite=text='Reading books helps me learn new ideas. I read a book every evening and share my favorite stories with friends.':voice=slt",
    "-af",
    "adelay=1000:all=1,apad",
    "-t",
    "12",
    path,
  ]);
  await page.goto("/");
  await button(page, "Settings").click();
  await button(page, "dark").click();
  await page.getByLabel(/Save session metrics/).check();
  await page.getByLabel(/Also save transcripts/).check();
  await page.getByLabel("Include AI content review").uncheck();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  for (let i = 0; i < 2; i++) {
    await button(page, "JAM Practice").click();
    await page.getByLabel("Topic (optional)").fill("Reading books");
    await page.locator("input[type=file]").setInputFiles(path);
    const saved = page.waitForResponse(
      (r) => r.url().endsWith("/sessions") && r.request().method() === "POST",
      { timeout: 60000 },
    );
    await button(page, "Analyze video").click();
    await expect(button(page, "Overview")).toBeVisible({ timeout: 60000 });
    expect((await saved).ok()).toBeTruthy();
    if (!i) {
      await shot(page, "report", 1366, 900);
      const download = page.waitForEvent("download");
      await button(page, "JSON").click();
      expect((await download).suggestedFilename()).toContain(".json");
      await button(page, "Playback").click();
      await page.locator(".events").last().getByRole("button").last().click();
      await expect
        .poll(() => page.locator("video").evaluate((v) => v.currentTime))
        .toBeGreaterThan(0);
      await button(page, "Replay segment").click();
      await button(page, "Measurements").click();
      await expect(page.getByText("Speech & pauses")).toBeVisible();
      const pdf = await page.pdf({
        path: info.outputPath("report.pdf"),
        format: "A4",
        printBackground: true,
      });
      expect(pdf.length).toBeGreaterThan(10000);
      await shot(page, "measurements-mobile", 390, 844);
      await page.setViewportSize({ width: 1366, height: 900 });
    }
  }
  await button(page, "Session History").click();
  await expect(page.getByRole("checkbox")).toHaveCount(2);
  for (const input of await page.getByRole("checkbox").all())
    await input.check();
  await expect(page.getByText("Session comparison")).toBeVisible();
  await button(page, "Performance Analytics").click();
  await expect(page.getByText("2 comparable JAM sessions")).toBeVisible();
  await shot(page, "analytics", 1366, 900);
  await button(page, "Practice Plan").click();
  await page.getByRole("checkbox").first().check();
  await button(page, "Session History").click();
  await button(page, "View report").first().click();
  await expect(button(page, "AI coach")).toBeVisible();
  await button(page, "Session History").click();
  page.on("dialog", (d) => d.accept());
  await button(page, "Clear history").click();
  await expect(page.getByText("No saved practice yet")).toBeVisible();
  expect(errors).toEqual([]);
});
test("malformed audio returns a recoverable server error and valid WAV renders", async ({
  page,
}, info) => {
  await page.goto("/");
  await button(page, "New Analysis").click();
  await button(page, "Audio").click();
  const input = page.locator("input[type=file]");
  await input.setInputFiles({
    name: "empty.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from("not a recording"),
  });
  await page
    .getByRole("button", { name: /Analyze audio|Retry analysis/ })
    .click();
  await expect(page.getByRole("alert")).toBeVisible();
  await button(page, "Remove recording").click();
  const file = info.outputPath("silence.wav");
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "anullsrc=r=16000:cl=mono",
    "-t",
    "6",
    file,
  ]);
  await input.setInputFiles(file);
  await button(page, "Analyze audio").click();
  await expect(
    page.getByText(/No speech detected. Check the microphone/),
  ).toBeVisible();
  await expect(button(page, "JSON")).toBeVisible();
});
