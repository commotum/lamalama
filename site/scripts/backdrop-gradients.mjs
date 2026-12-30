// Run with node scripts/backdrop-gradients.mjs to retune the two Home fades.
// Sample each contour once. At runtime CSS moves the strip, including its
// horizontal overscan, as a single surface in front of the video.
import { writeFile } from "node:fs/promises";
import { PNG } from "pngjs";

for (const [name, relief, softness] of [["landing", .07, 1], ["services", .21, .68]]) {
  const strip = new PNG({ width: 128, height: 64 });
  for (let x = 0; x < strip.width; x++) {
    const phase = 2 * Math.PI * x / strip.width;
    const wave = .52 * Math.sin(2 * phase + .3) + .32 * Math.sin(4 * phase - 1.2)
               + .21 * Math.sin(7 * phase) + .1 * Math.sin(11 * phase + .8);
    for (let y = 0; y < strip.height; y++) {
      // Taper displacement to zero at both ends so the strip always
      // starts transparent and finishes completely opaque.
      const dy = y / (strip.height - 1) - .5;
      const offset = relief * wave * (1 - 4 * dy * dy);
      const t = Math.max(0, Math.min(1, .5 + (dy - offset) / softness));
      const alpha = Math.round(255 * t * t * (3 - 2 * t));
      strip.data.set([26, 28, 28, alpha], (y * strip.width + x) * 4);
    }
  }
  await writeFile(new URL(`../app/${name}-fade.png`, import.meta.url), PNG.sync.write(strip, { filterType: 2, deflateStrategy: 0 }));
}
