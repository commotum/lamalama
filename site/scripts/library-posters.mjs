// Download the corresponding stills for the existing captured video inventory.
// Used for unavailable originals and the Contact street backdrop.
import { mkdir, writeFile } from "node:fs/promises";
import manifest from "../public/source-media/video-manifest.json" with { type: "json" };

const dir = process.env.POSTERS_DIR || "public/library/posters";
await mkdir(dir, { recursive: true });
const street = "bb87d135-ebad-4b23-8be9-209c564fa628";
const remaining = [
  ...manifest.files,
  { sourceMp4: `https://vz-f76b55f9-7b8.b-cdn.net/${street}/play_720p.mp4` },
];
async function worker() {
  while (remaining.length) {
    const { sourceMp4 } = remaining.shift();
    const url = new URL("thumbnail.jpg", sourceMp4);
    const id = url.pathname.split("/")[1];
    if (url.origin !== "https://vz-f76b55f9-7b8.b-cdn.net" || !/^[a-f0-9-]{36}$/.test(id)) throw Error("Unexpected media URL");
    try {
      const result = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!result.ok || result.headers.get("Content-Type") !== "image/jpeg") throw Error(String(result.status));
      const data = Buffer.from(await result.arrayBuffer());
      if (data.readUInt16BE() !== 0xffd8) throw Error("Bad JPEG");
      await writeFile(dir + "/" + id + ".jpg", data);
      console.log("Saved", id, data.length);
    } catch (error) {
      console.error("Missing poster", id, error.message);
      process.exitCode = 1;
    }
  }
}
await Promise.all([worker(), worker(), worker()]);
