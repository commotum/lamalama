import assert from "node:assert/strict";

export async function checkAboutContact({ page, visit, pressPart, pressControl, expand, rows, waitForPart }, phone) {
  await visit("B2", phone);
  const gallery = "Culture (Media Gallery)";
  await expand(gallery);
  assert.deepEqual(await rows(gallery), ["Explore Our Culture (Text)", "01 (Image)", "02 (Image)", "03 (Image)"]);

  await visit("B4", phone);
  const list = "Awards (Detail List)";
  if (phone) {
    const awards = "View Our Awards (Disclosure)";
    await waitForPart(list);
    assert.ok((await rows(awards)).includes("Plus / Minus (Text)"));
    await pressPart(awards);
    await page.waitForFunction((name) => document.querySelector("iframe").contentDocument
      .querySelector('.js-mobile-toggle-button[aria-expanded="false"]') &&
      ![...document.querySelectorAll(".ks-name")].some((el) => el.textContent === name), {}, list);
    await pressControl(".js-mobile-toggle-button");
    await waitForPart(list);
    assert.ok(await page.$eval("iframe", (frame) => {
      const box = frame.contentDocument.querySelector(".js-mobile-awards-content");
      return box.clientHeight >= box.scrollHeight - 1;
    }), "The final award must fit after fonts load");
  }
  await expand(list);
  assert.equal((await rows(list)).length, 9);
  const nomination = "Awwwards · Agency of the Year (Detail Row)";
  await expand(nomination);
  assert.deepEqual(await rows(nomination), ["Organization (Text)", "Award (Text)", "Count (Text)", "Nomination (Text)"]);

  await visit("B5", phone);
  await expand("Team (Backdrop)");
  assert.deepEqual(await rows("Team (Backdrop)"), ["Team (Video)"]);
  await expand("Team List");
  const team = await rows("Team List");
  assert.equal(team.length, 17);
  for (const index of [0, team.length - 1]) {
    await pressPart(team[index]);
    await page.waitForFunction((index) => {
      const doc = document.querySelector("iframe").contentDocument;
      const active = doc.querySelector(".js-member-item.is-replica-active");
      const box = active?.getBoundingClientRect();
      return active === doc.querySelectorAll(".js-member-item")[index] &&
        box.top >= 0 && box.bottom <= doc.documentElement.clientHeight;
    }, {}, index);
    await page.keyboard.press("Escape");
  }

  await visit("B6", phone);
  const photos = "Photographs (Media Gallery)";
  const heading = phone ? ["Culture Caught on Camera (Text)"] : ["Eyebrow (Text)", "Headline (Text)"];
  assert.deepEqual(await rows(), [...heading, photos, "Progress Bar"]);
  await expand(photos);
  assert.deepEqual(await rows(photos), Array.from({ length: 7 }, (_, i) => "0" + (i + 1) + " (Image)"));

  await visit("T1", phone);
  await expand("Contact Details");
  const details = await rows("Contact Details");
  assert.deepEqual(details.slice(-3), ["Address (Text)", "Telephone (Link)", "Email (Link)"]);
  assert.equal(details.includes("Get in Touch (Text)"), !phone);
  await expand("Telephone (Link)");
  assert.deepEqual(await rows("Telephone (Link)"), ["Phone Number (Text)"]);
  await expand("Email (Link)");
  assert.deepEqual(await rows("Email (Link)"), ["Email Address (Text)"]);
  if (!phone) {
    await expand("Sticky Stack");
    await expand("Camera (Mini Card)");
    await pressPart("Expand / Collapse (Button)");
    await page.waitForFunction(() => document.querySelector("iframe").contentDocument
      .querySelector(".js-sticky-video-room .js-children-container").hidden);
    await pressControl(".js-sticky-video-room .js-title-toggle");
    await waitForPart("Activate Camera (Button)");
  }
  await pressPart("Activate Camera (Button)");
  await waitForPart("Back to Contact (Button)");
  await expand("Camera (Backdrop)");
  assert.deepEqual(await rows("Camera (Backdrop)"), ["Camera (Video)"]);
  assert.ok(!(await rows()).includes("Contact Details"));
  assert.ok(await page.$eval("iframe", (frame) => {
    const clip = frame.contentDocument.querySelector(".js-video-room-backdrop-video-item");
    return clip.getAttribute("src") === "/Showreel.mp4" && !clip.srcObject && clip.muted;
  }), "Camera uses the local muted showreel");
  await expand("Sticky Stack");
  await expand("Grid Settings (Mini Card)");
  if (!(await rows("Grid Settings (Mini Card)")).includes("Appearance (Toggle Group)")) {
    await pressControl(".js-settings-container .js-title-toggle");
    await waitForPart("Appearance (Toggle Group)");
  }
  await expand("Appearance (Toggle Group)");
  await expand("Grid Size (Slider)");
  assert.deepEqual(await rows("Grid Size (Slider)"), ["Track", "Thumb"]);
  for (const name of ["Dark", "Light"]) {
    await expand(name + " (Button)");
    assert.deepEqual(await rows(name + " (Button)"), [name + " (Text)"]);
  }
  await pressPart("Light (Button)");
  await page.waitForFunction(() => document.querySelector("iframe").contentDocument
    .querySelector('.js-light[aria-pressed="true"]'));
  await pressControl(".js-dark");
  await page.waitForFunction(() => document.querySelector("iframe").contentDocument
    .querySelector('.js-dark[aria-pressed="true"]'));
  await pressPart("Grid Size (Slider)");
  const previous = await page.$eval("iframe", (frame) => frame.contentDocument.querySelector(".js-grid-size-slider").value);
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction((previous) => {
    const section = document.querySelector("iframe").contentDocument.querySelector(".ll-section--contact");
    const value = section.querySelector(".js-grid-size-slider").value;
    return value !== previous && section.style.getPropertyValue("--preview-grid") === value + "px";
  }, {}, previous);
  await pressControl(".js-revert-to-contact-button");
  await waitForPart("Contact Details");
  assert.ok(!(await rows()).includes("Camera (Backdrop)"));
}
