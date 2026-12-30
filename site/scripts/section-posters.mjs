// Hold the two Landing videos at their reference frames.
import { execFileSync } from "node:child_process";
import { mkdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const output = new URL("../public/library/sections/", import.meta.url);
await mkdir(output, { recursive: true });

async function poster(file, frame, name) {
  const target = fileURLToPath(new URL(name + ".webp", output));
  execFileSync("ffmpeg", [
    "-nostdin", "-loglevel", "error", "-i", "public/" + file + ".mp4",
    "-vf", "select=eq(n\\," + frame + ")", "-frames:v", "1",
    "-c:v", "libwebp", "-quality", "93", "-compression_level", "6", "-y", target,
  ]);
  const { size } = await stat(target);
  if (!size) throw Error("Missing frame for " + name);
  console.log(name, size, "bytes");
}

await poster("home-hero", 277, "landing"); // 11.10 s
await poster("Showreel-sticky-preview-480", 4, "portrait"); // 0.29 s
