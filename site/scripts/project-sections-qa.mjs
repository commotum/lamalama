import assert from "node:assert/strict";

const featured = "Featured (Project List)";
const all = "All (Project List)";
const related = "Related (Project List)";
const jack = "Jack & AI (Project Row)";
const moov = "Moov (Project Row)";
const preview = "Preview (Media Gallery)";
const expanded = "Expanded (Media Gallery)";
const indicator = "Plus / Minus (Text)";
const categories = "Categories";
const view = "View Case (Link)";
const website = "Visit Website (Link)";
const media = ["01 (Video)", "02 (Video)", ...["03", "04", "05", "06", "07", "08"].map((n) => n + " (Image)")];
const first = ".js-case-item:first-child";
const title = first + " div.ll-block--case-item-title";

export async function checkProjects({ page, visit, ready, pressPart, pressControl, expand, rows, waitForPart }, phone) {
  const projectRows = async (name) => (await rows(name)).filter((item) => item.endsWith("(Project Row)"));

  async function clear() {
    await page.mouse.move(2, 2);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("iframe").contentDocument.querySelector(".section-spotlight"));
  }

  async function checkCase(slug) {
    await ready("C1");
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get("example"), slug);
    assert.equal(params.get("size"), phone ? "phone" : null);
    assert.equal(await page.$eval(".ks-example select", (select) => select.value), slug);
  }

  // Check the native state, the actual location of the media and the branch
  // together. The row is still moving when aria-expanded alone changes.
  async function state(name, open, position = 0) {
    await page.waitForFunction((name, state, gallery, position) => {
      const doc = document.querySelector("iframe").contentDocument;
      const row = doc.querySelectorAll(".js-case-item")[position];
      const branch = [...document.querySelectorAll(".ks-name")].find((el) => el.textContent === name)?.closest("li");
      return branch && row?.dataset.replicaCaseState === state && row.ariaExpanded === String(state === "open") &&
        row.querySelector(state === "open" ? ".js-content-slider .js-image-item" : ".js-highlighted-images .js-image-item") &&
        [...branch.querySelectorAll(".ks-name")].some((item) => item.textContent === gallery);
    }, {}, name, open ? "open" : "closed", open ? expanded : preview, position);
    const children = await rows(name);
    for (const child of ["Title (Text)", categories, indicator]) assert.ok(children.includes(child), name + " → " + child);
    for (const child of ["Summary (Text)", view, expanded]) assert.equal(children.includes(child), open, name + " → " + child);
    assert.equal(children.includes(preview), !open);
    if (name === jack || name === moov) assert.equal(children.includes(website), open && name === jack);
  }

  async function checkIndicator() {
    await pressPart(indicator);
    await page.waitForFunction((title) => {
      const doc = document.querySelector("iframe").contentDocument;
      const mark = doc.querySelector(title + " .js-plus").closest(".ll-add-tag");
      const spot = doc.querySelector(".section-spotlight")?.getBoundingClientRect();
      // Both parentheses are text nodes outside the animated plus/minus.
      const edges = [...mark.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((node) => {
        const range = doc.createRange();
        range.selectNodeContents(node);
        return range.getBoundingClientRect();
      });
      return spot && edges.length === 2 && Math.abs(edges[0].left - spot.left - 5) < 1 &&
        Math.abs(spot.right - edges[1].right - 5) < 1;
    }, {}, title);
    await clear();
  }

  async function checkGallery(name) {
    await expand(name);
    assert.deepEqual(await rows(name), media);
    await pressPart("08 (Image)");
    await page.waitForFunction((selector) => {
      const doc = document.querySelector("iframe").contentDocument;
      const spot = doc.querySelector(".section-spotlight")?.getBoundingClientRect();
      const item = [...doc.querySelectorAll(selector)].at(-1)?.getBoundingClientRect();
      return spot && item?.width && item.left >= 0 && item.right <= doc.defaultView.innerWidth + 1 &&
        spot.left <= item.left && spot.right >= item.right - 1 && spot.top <= item.top && spot.bottom >= item.bottom - 1;
    }, {}, first + " .js-image-item :is(img, video)");
    if (name === preview) {
      const clipped = await page.$eval("iframe", (frame, first) => {
        const doc = frame.contentDocument;
        const tile = doc.querySelector(first + " .js-highlighted-images .js-image-item");
        const box = tile.getBoundingClientRect();
        if (box.right <= 0) return true;
        const previous = tile.style.pointerEvents;
        tile.style.pointerEvents = "auto";
        const hit = doc.elementsFromPoint(box.right / 2, box.top + box.height / 2).includes(tile);
        tile.style.pointerEvents = previous;
        return !hit;
      }, first);
      assert.ok(clipped, "Moving to the last thumbnail must not paint the first over the title");
    }
    await clear();
    await page.waitForFunction((first) => {
      const row = document.querySelector("iframe").contentDocument.querySelector(first);
      return !row.querySelector(".js-content-slider").scrollLeft && !row.querySelector(".js-highlighted-images").style.translate &&
        !row.querySelector(".js-highlighted-images").style.clipPath &&
        [...row.querySelectorAll(".js-image-item")].at(-1).getBoundingClientRect().left > row.ownerDocument.defaultView.innerWidth;
    }, {}, first);
  }

  async function dragGallery() {
    // Keep the trusted mouse gesture inside both the iframe and the slider.
    const [x, y, distance] = await page.$eval("iframe", (frame, first) => {
      const slider = frame.contentDocument.querySelector(first + " .js-content-slider");
      slider.scrollIntoView({ block: "center" });
      const area = slider.querySelector(".js-image-item").getBoundingClientRect();
      const box = frame.getBoundingClientRect();
      const scale = box.width / frame.clientWidth;
      return [box.x + (area.x + area.width * .8) * scale, box.y + (area.y + area.height / 2) * scale, area.width * .5 * scale];
    }, first);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - distance, y, { steps: 8 });
    await page.mouse.up();
    await page.waitForFunction((first) => document.querySelector("iframe").contentDocument
      .querySelector(first + " .js-content-slider").scrollLeft > 50, {}, first);
    await state(jack, true);
  }

  await visit("H2", phone);
  assert.deepEqual(await rows("Section Header"), ["Headline (Text)", "Featured Work (Text)"]);
  assert.deepEqual(await projectRows(featured), [jack, moov, ...["Gardeners", "Neurons Lab", "Prazeres United", "Home", "Ajax"]
    .map((name) => name + " (Project Row)")]);
  await expand("Work (Link)");
  assert.deepEqual(await rows("Work (Link)"), ["Work (Text)", "Plus (Text)"]);
  await expand(jack);
  if (phone) {
    const children = await rows(jack);
    assert.ok(children.includes(view) && children.includes("Media Gallery"));
    for (const child of [indicator, "Summary (Text)", website]) assert.ok(!children.includes(child));
    await expand(view);
    const link = await rows(view);
    for (const child of ["Title (Text)", categories, "Plus (Text)"]) assert.ok(link.includes(child), child);
    await checkGallery("Media Gallery");
    await pressControl(first + " a.ll-block--case-item-title");
  } else {
    await state(jack, false);
    await expand(categories);
    assert.deepEqual(await rows(categories), ["Branding (Tag)", "Experience (Tag)", "Portfolio (Tag)"]);
    await pressPart(preview);
    await page.waitForFunction((first) => {
      const doc = document.querySelector("iframe").contentDocument;
      const spot = doc.querySelector(".section-spotlight")?.getBoundingClientRect();
      const tile = doc.querySelector(first + " .js-highlighted-images .js-image-item").getBoundingClientRect();
      return spot && tile.left - spot.left >= 4 && tile.left - spot.left <= 23;
    }, {}, first);
    await clear();
    await checkGallery(preview);
    await checkIndicator();
    // A hover-only word can be inspected from the keyboard without moving
    // the mouse off its row in the specimen.
    const [x, y] = await page.$eval("iframe", (frame, title) => {
      const box = frame.getBoundingClientRect();
      const row = frame.contentDocument.querySelector(title).getBoundingClientRect();
      return [box.x + (row.x + 30) * box.width / frame.clientWidth, box.y + (row.y + 20) * box.height / frame.clientHeight];
    }, title);
    await page.mouse.move(x, y);
    await waitForPart("View (Text)");
    assert.ok((await rows(jack)).includes("View (Text)"));
    assert.equal(await page.$('[aria-label="Expand ' + indicator + '"]'), null);
    await page.evaluate(() => [...document.querySelectorAll(".ks-name")]
      .find((el) => el.textContent === "View (Text)").focus({ preventScroll: true }));
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.textContent === "View (Text)" &&
      document.querySelector("iframe").contentDocument.querySelector(".section-spotlight"));
    await pressControl(title);
    await state(jack, true);
    await checkIndicator();
    for (const link of [view, website]) {
      await expand(link);
      assert.deepEqual(await rows(link), [link.replace("(Link)", "(Text)"), "Arrow (Icon)"]);
    }
    await pressPart(website);
    await page.waitForFunction((name) => document.querySelector('.ks-name[aria-pressed="true"]')?.textContent === name, {}, website);
    await clear();
    await checkGallery(expanded);
    await dragGallery();
    await pressPart(jack);
    await state(jack, false);
    await expand(moov);
    await pressPart(moov);
    await state(moov, true, 1);
    await pressPart(moov);
    await state(moov, false, 1);
    await pressPart(jack);
    await state(jack, true);
    await pressPart(view);
  }
  await checkCase("jack-and-ai");

  for (const [id, list, count, slug] of [["W2", all, 37, "hear"], ["S8", related, 4, "moov"], ["C3", related, 3, "hear"]]) {
    await visit(id, phone);
    if (id === "W2") {
      await expand("Floating (Filter Bar)");
      await expand(all);
      assert.equal((await projectRows(all)).length, 37);
      await pressPart("Branding (Button)");
      await page.waitForFunction(() => {
        const doc = document.querySelector("iframe").contentDocument;
        return doc.querySelector('.js-tag-item[data-tag="branding"][aria-pressed="true"]') &&
          doc.querySelectorAll(".js-case-item:not(.hidden)").length === 27 &&
          doc.querySelector(".js-filter-count").textContent.includes("27") &&
          [...document.querySelectorAll(".ks-name")].filter((el) => el.textContent.endsWith("(Project Row)")).length === 27;
      });
      await pressControl('.js-tag-item[data-tag="all"]');
      await waitForPart("All (Project List)");
      await page.waitForFunction(() => [...document.querySelectorAll(".ks-name")]
        .filter((el) => el.textContent.endsWith("(Project Row)")).length === 37);
    }
    const projects = await projectRows(list);
    assert.equal(projects.length, count, id);
    const row = projects[0];
    await expand(row);
    if (phone) {
      assert.ok((await rows(row)).includes("Media Gallery"), id);
      await pressPart(view);
      await checkCase(slug);
    } else {
      await state(row, false);
      await pressPart(row);
      await state(row, true);
      await clear();
      await pressControl(title);
      await state(row, false);
    }
  }
  await visit("C2", phone);
  await page.select(".ks-example select", "prazeres-united");
  await page.waitForSelector('iframe[src*="example=prazeres-united"]');
  await ready("C2");
  const credits = "Credits (Detail List)";
  await expand(credits);
  assert.deepEqual(await rows(credits), ["Credits (Text)", "Photography (Detail Row)", "Motion (Detail Row)"]);
  assert.equal((await rows()).includes("Open Project (Link)"), phone);
  assert.ok(!(await rows()).includes("Recognition (Detail List)"));
  await expand("Media Gallery");
  assert.equal((await rows("Media Gallery")).length, 7);

  console.log("Project rows, galleries, filters and case navigation checked on " + (phone ? "phone" : "desktop"));
}
