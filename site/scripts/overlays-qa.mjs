import assert from "node:assert/strict";

export async function checkOverlays({ page, visit, ready, pressPart, pressControl, expand, rows, waitForPart }, phone) {
  const current = () => page.$eval("iframe", (frame) => {
    const video = frame.contentDocument.querySelector(".replica-video-modal__video");
    return { paused: video.paused, muted: video.muted, time: video.currentTime / video.duration };
  });
  const close = "Close (Button)";
  const contents = "Contents (Disclosure)";
  const player = "Showreel (Video Player)";
  const seek = "Seek (Slider)";
  const clock = "Timecode (Clock)";
  const checkClose = async () => {
    await expand(close);
    assert.deepEqual(await rows(close), ["Close (Icon)"]);
  };
  await visit("G2", phone);
  const source = page.url();
  await pressPart("Open Showreel (Button)");
  await ready("G4");
  // Production can ignore byte ranges. Wait for the library's local,
  // seekable copy to replace the unseekable response before exercising it.
  await page.waitForFunction(() => {
    const video = document.querySelector("iframe").contentDocument.querySelector(".replica-video-modal__video");
    return video.duration > 0 && video.seekable.length && video.seekable.end(0) > video.duration * .7;
  });
  await waitForPart("Pause (Button)");
  await waitForPart("Unmute (Button)");
  await pressPart("Pause (Button)");
  await waitForPart("Play (Button)");
  assert.ok((await current()).paused);
  assert.deepEqual(await rows(), [player]);
  assert.deepEqual(await rows(player), ["Showreel (Video)", "Playback", close]);
  assert.deepEqual(await rows("Playback"), [seek, "Play (Button)", clock, "Unmute (Button)"]);
  await expand(seek);
  assert.deepEqual(await rows(seek), ["Track", "Fill"]);
  await expand(clock);
  assert.deepEqual(await rows(clock), ["Dot", "Time (Text)"]);
  await checkClose();
  await pressControl(".replica-video-controls__progress");
  assert.ok(Math.abs((await current()).time - .5) < .03, "The seek control uses the pointer position within the frame");
  await pressPart(seek);
  await page.keyboard.press("ArrowRight");
  assert.ok((await current()).time > .53, "The timeline keeps arrow keys inside the player");
  await pressPart("Unmute (Button)");
  await waitForPart("Mute (Button)");
  assert.equal((await current()).muted, false);
  await pressControl(".replica-video-controls > .replica-video-control-label");
  await waitForPart("Unmute (Button)");
  await pressControl(".replica-video-controls__left button");
  await waitForPart("Pause (Button)");
  assert.equal((await current()).paused, false);
  await pressControl(".replica-overlay-close");
  await ready("G2");
  assert.equal(page.url(), source);

  await pressPart("Our Pitchdeck (Button)");
  await ready("P1");
  const backdrop = "Showreel (Backdrop)";
  await expand(backdrop);
  assert.deepEqual(await rows(backdrop), ["Showreel (Video)"]);
  await checkClose();
  assert.deepEqual(await rows(contents), []);
  await pressPart(contents);
  await waitForPart("What We Do (Mini Card)");
  const slides = await rows(contents);
  assert.equal(slides.length, 10);
  assert.ok(slides.every(name => name.endsWith(" (Mini Card)")));
  await pressPart("What We Do (Mini Card)");
  await ready("P3");
  await waitForPart("Capabilities (List Group)");
  await expand("Capabilities (List Group)");
  if (phone) {
    await expand("Marketing (Card)");
    assert.deepEqual(await rows("Marketing (Card)"), ["Marketing (List)"]);
  }
  await expand("Marketing (List)");
  const [heading, ...items] = await rows("Marketing (List)");
  assert.equal(heading, "Marketing (Text)");
  assert.ok(items.length > 0 && items.every(name => name.endsWith(" (Text)")));
  // A later slide has already moved the phone strip beyond the viewport.
  // Exercise the real tap regions and desktop wheel above the column list.
  const [x, y] = await page.$eval("iframe", (frame) => {
    const rect = frame.getBoundingClientRect();
    return [rect.x + rect.width * .25, rect.y + rect.height * .2];
  });
  if (phone) {
    await page.touchscreen.tap(x, y);
    await ready("P2");
  } else {
    await page.mouse.move(x, y);
    await page.mouse.wheel({ deltaY: 400 });
    await ready("P4");
  }
  await pressPart(close);
  await ready("G2");
  assert.equal(page.url(), source, "Changing slides retains the opening section");

  await visit("P0", phone);
  await waitForPart("Welcome (Mini Card)");
  await expand("Welcome (Mini Card)");
  assert.deepEqual(await rows("Welcome (Mini Card)"), ["Preview (Image)", "Welcome (Text)"]);
  await pressControl(".js-pitchdeck-thumbnail:first-child");
  await ready("P1");
  await pressControl(phone ? ".js-toggle-thumbnails" : ".js-open-thumbnails");
  await waitForPart("Let's Talk (Mini Card)");
  await pressPart("Let's Talk (Mini Card)");
  await ready("P10");
  await expand("Action Group");
  assert.deepEqual(await rows("Action Group"), ["Start a Project (Button)", "Schedule a Call (Link)"]);
  if (phone) {
    await pressPart(contents);
    await waitForPart("Let's Talk (Mini Card)");
    assert.ok(await page.$eval("iframe", (frame) => {
      const rail = frame.contentDocument.querySelector(".js-pitchdeck-thumbnails");
      const current = rail.querySelector('[aria-current="true"]').getBoundingClientRect();
      return current.left >= 0 && current.right <= rail.clientWidth;
    }), "Opening Contents brings the selected slide into view");
    await pressPart(contents);
    await waitForPart("Slide Navigation");
  }
  await pressControl('.js-pitchdeck-slide[aria-hidden="false"] a[href="#form"]');
  await ready("G2");
  await waitForPart("Project Brief (Multi-step Form)");

  await visit("P2", phone);
  const photos = "Photographs (Media Gallery)";
  await expand(photos);
  assert.deepEqual(await rows(photos), ["01 (Image)", "02 (Image)", "03 (Image)"]);

  await visit("P5", phone);
  const values = (await rows()).filter(name => name.endsWith(phone ? "(Card)" : "(Detail Row)"));
  assert.equal(values.length, 4);
  await expand(values[0]);
  assert.deepEqual(await rows(values[0]), [
    ...(phone ? [] : ["Divider"]), "Eyebrow (Text)", "Headline (Text)", "Description (Text)",
  ]);
}
