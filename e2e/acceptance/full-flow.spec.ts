import { expect, test } from "@playwright/test";

test.setTimeout(240_000);

async function loginAdmin(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill("admin");
  await page.getByLabel("Mật khẩu").fill("admin123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL("**/statistics");
}

test("BLOG-01: provider generation persists, admin publishes, public page reloads", async ({ page, context }) => {
  await loginAdmin(page);
  await page.goto("/blog");
  await page.getByRole("button", { name: "Tạo bài viết" }).click();
  await page.getByPlaceholder(/Ví dụ: phủ ceramic/i).fill("phủ ceramic");

  const generation = page.waitForResponse((response) =>
    response.url().includes("/admin/blog/full-generate") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Tạo bài viết" }).last().click();
  const response = await generation;
  expect(response.status()).toBe(200);
  const generated = await response.json();
  expect(generated.persistence?.saved).toBe(true);
  expect(generated.article?.contentMarkdown?.length).toBeGreaterThan(1000);

  const preview = page.getByRole("dialog", { name: /preview bài viết/i });
  await expect(preview).toBeVisible({ timeout: 180_000 });
  const slugText = await preview.getByText(/^\/.+/).first().innerText();
  const slug = slugText.replace(/^\//, "").trim();
  expect(slug).toBe(generated.seoBrief.slug);
  await expect(preview.getByRole("button", { name: "Duyệt bài" })).toBeEnabled();

  const publicPage = await context.newPage();
  await publicPage.goto("http://localhost:5173/blog");
  await expect(publicPage.getByText(generated.seoBrief.title, { exact: true })).toHaveCount(0);

  const published = page.waitForResponse((res) =>
    res.url().includes("/status") && res.request().method() === "PATCH",
  );
  await preview.getByRole("button", { name: "Duyệt bài" }).click();
  expect((await published).status()).toBe(200);
  await expect(preview.getByText("Đã duyệt", { exact: false })).toBeVisible();

  await publicPage.goto("http://localhost:5173/blog");
  await expect(publicPage.getByText(generated.seoBrief.title, { exact: true })).toBeVisible({ timeout: 30_000 });
  await publicPage.getByText(generated.seoBrief.title, { exact: true }).click();
  await expect(publicPage).toHaveURL(new RegExp(`/blog/${slug}$`));
  await expect(publicPage.getByText(generated.seoBrief.title, { exact: true })).toBeVisible();
  await publicPage.reload();
  await expect(publicPage.getByText(generated.seoBrief.title, { exact: true })).toBeVisible();
});

test("AST-01/BOOK-04: real assistant draft requires confirmation and creates one appointment", async ({ page }) => {
  await page.goto("http://localhost:5173/booking");
  await page.getByRole("button", { name: "Mở trợ lý Shine Autowerkz" }).click();
  const chat = page.getByLabel("Tin nhắn cho trợ lý");
  await chat.fill(
    "Tôi muốn đặt lịch ngày mai lúc 15:30. Tên khách là Khách Test Fullflow, số điện thoại 0800000000, xe Honda CR-V cỡ M, chọn dịch vụ Rửa Tiêu Chuẩn mã SC0005. Ghi chú: kiểm tra quy trình test. Hãy tạo bản nháp yêu cầu hẹn để tôi xem lại.",
  );
  const chatResponse = page.waitForResponse((response) =>
    response.url().endsWith("/api/chat") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Gửi tin nhắn" }).click();
  expect((await chatResponse).status()).toBe(200);

  const draft = page.getByLabel("Thông tin yêu cầu hẹn");
  await expect(draft).toBeVisible({ timeout: 90_000 });
  const confirm = draft.getByRole("button", { name: "Xác nhận gửi yêu cầu hẹn" });
  await expect(confirm).toBeEnabled();
  await expect(draft).toContainText("Khách Test Fullflow");
  await expect(draft).toContainText("0800000000");
  await expect(draft).toContainText("Rửa Tiêu Chuẩn");

  const confirmation = page.waitForResponse((response) =>
    response.url().endsWith("/api/booking/confirm") && response.request().method() === "POST",
  );
  await confirm.click();
  expect((await confirmation).status()).toBe(200);
  await expect(page.getByRole("status").getByText(/^Mã hẹn:/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Đã nhận yêu cầu hẹn. Quản lý sẽ xác nhận lịch và giá với bạn.")).toBeVisible();
});
