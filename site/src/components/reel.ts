const reel = "/Showreel.mp4";
let resolved: Promise<string> | undefined;

// Native playback needs byte ranges. On a static server that ignores Range,
// the probe already contains the whole movie. Reuse it for all players in
// this document rather than issuing a second request for the full clip.
export function reelSource() {
  resolved ??= fetch(reel, { headers: { Range: "bytes=0-0" } }).then(async (response) => {
    if (response.status !== 200) return reel;
    const file = await response.blob();
    return URL.createObjectURL(file.slice(0, file.size, "video/mp4"));
  }).catch(() => reel);
  return resolved;
}

// Existing captured clips may already be mounted and playing.
export async function prepareReel(element: EventTarget) {
  if (!(element instanceof HTMLVideoElement) || element.getAttribute("src") !== reel) return;
  const url = await reelSource();
  if (url === reel || !element.isConnected || element.getAttribute("src") !== reel) return;
  const resume = !element.paused;
  const position = element.currentTime;
  element.src = url;
  if (position) element.currentTime = position;
  if (resume) void element.play().catch(() => undefined);
}
