import { expect, test } from "@playwright/test";

test("the guide is public, starts paused and silent, and follows the interface language", async ({ page, context, baseURL }) => {
  const heavy: string[] = [];
  page.on("request", (r) => { if (/\/user-guide\/guide-(ar|en)\.mp4/.test(r.url())) heavy.push(r.url()); });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "دليل استخدام المنصة" }).first()).toBeVisible();
  expect(heavy).toEqual([]); // the homepage never loads the video

  await page.getByRole("link", { name: "دليل استخدام المنصة" }).first().click();
  await expect(page).toHaveURL(/\/user-guide$/);
  await expect(page.getByRole("heading", { name: "دليل استخدام المنصة" })).toBeVisible();
  const video = page.getByTestId("guide-video");
  await expect(video.locator("source")).toHaveAttribute("src", "/user-guide/guide-ar.mp4");
  await expect(video).toHaveAttribute("controls", "");
  await expect(video).toHaveAttribute("preload", "none");
  expect(await video.evaluate((v: HTMLVideoElement) => ({ paused: v.paused, autoplay: v.autoplay }))).toEqual({ paused: true, autoplay: false });
  await expect(video.locator("track")).toHaveAttribute("kind", "subtitles");
  expect(await video.locator("track").getAttribute("default")).toBeNull(); // subtitles stay optional
  expect(heavy).toEqual([]);

  await page.getByRole("button", { name: "English" }).click();
  await expect(video.locator("source")).toHaveAttribute("src", "/user-guide/guide-en.mp4");
  await expect(page.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "العربية" }).click();
  await expect(video.locator("source")).toHaveAttribute("src", "/user-guide/guide-ar.mp4");

  await context.addCookies([{ name: "ensaf_locale", value: "en", url: baseURL! }]);
  await page.goto("/user-guide");
  await expect(page.getByRole("heading", { name: "User Guide" })).toBeVisible();
  await expect(page.getByTestId("guide-video").locator("source")).toHaveAttribute("src", "/user-guide/guide-en.mp4");
});

test("both videos and subtitle files are served with range support", async ({ request }) => {
  for (const l of ["ar", "en"]) {
    const v = await request.get(`/user-guide/guide-${l}.mp4`, { headers: { Range: "bytes=0-1023" } });
    expect(v.status()).toBe(206);
    expect(v.headers()["content-type"]).toContain("video/mp4");
    const s = await request.get(`/user-guide/subtitles-${l}.vtt`);
    expect(s.status()).toBe(200);
    expect(await s.text()).toMatch(/^WEBVTT/);
  }
});

test("the beneficiary dashboard links to the guide", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill("mohammed@example.test");
  await page.locator('input[name="password"]').fill("Ensaf@2026");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL(/\/beneficiary/);
  await page.getByRole("link", { name: "دليل استخدام المنصة" }).first().click();
  await expect(page).toHaveURL(/\/user-guide$/);
});
