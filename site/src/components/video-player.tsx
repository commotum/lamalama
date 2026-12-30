"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { enhanceSourceButtons } from "@/src/replica-kit/enhance-source-buttons";
import { Video } from "./elements";
import { reelSource } from "./reel";
import { Button, Clock, formatTime, LabelContents, OverlayClose, Slider } from "./shell-controls";

type VideoPlayerProps = {
  src: string;
  label: string;
  onClose: () => void;
  initialMuted?: boolean;
  autoPlay?: boolean;
  poster?: string;
  children?: ReactNode;
};

export function VideoPlayer({ src, label, onClose, poster, initialMuted = false, autoPlay = true, children }: VideoPlayerProps) {
  const overlay = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(initialMuted);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);

  // A preview can change its playback setting while the source is loading.
  const shouldPlay = useRef(autoPlay);
  useLayoutEffect(() => { shouldPlay.current = autoPlay; }, [autoPlay]);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 2000);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;
    // Select a seekable source before playback starts. Both the viewer and
    // the site use the player's native media events for all control states.
    const start = async () => {
      const url = src === "/Showreel.mp4" ? await reelSource() : src;
      if (disposed) return;
      video.src = url;
      if (!shouldPlay.current) return;
      try {
        await video.play();
      } catch {
        if (!disposed) setPlaying(false);
      }
    };
    void start();
    return () => {
      disposed = true;
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
      video.pause();
    };
  }, [src]);

  useLayoutEffect(() => {
    if (overlay.current) return enhanceSourceButtons(overlay.current);
  }, [muted, playing]);

  const togglePlaying = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => setPlaying(false));
    else video.pause();
    showControls();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (video) video.muted = !video.muted;
    showControls();
  };

  return (
    <section data-ui="Video Player" className={`replica-video-modal ${controlsVisible ? "show-controls" : ""}`}
      role="dialog" aria-modal="true" aria-label={label} onMouseMove={showControls} onFocus={showControls} ref={overlay}>
      <Video
        className="replica-video-modal__video"
        onClick={togglePlaying}
        onDurationChange={(event) => setDuration(event.currentTarget.duration || 0)}
        onEnded={() => setPlaying(false)}
        onPause={() => setPlaying(false)}
        onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
        onPlay={() => { setPlaying(true); showControls(); }}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        muted={muted}
        poster={poster}
        playsInline
        preload="metadata"
        ref={videoRef}
      >
        {children}
      </Video>
      <OverlayClose label="Close video" onClick={onClose} />
      <div className="replica-video-controls">
        <Slider variant="timeline" label="Seek video" className="replica-video-controls__progress"
          value={current} max={duration} step={5} valueText={formatTime(current) + " of " + formatTime(duration)}
          onValueChange={(time) => {
            // A paused video can defer timeupdate until decoding finishes.
            // Keep repeated keyboard seeks relative to the last command.
            if (videoRef.current) {
              videoRef.current.currentTime = time;
              setCurrent(time);
            }
            showControls();
          }} />
        <div className="replica-video-controls__left">
          <Button className="replica-video-control-label ll-part--buttons-label" key={playing ? "pause" : "play"} onClick={togglePlaying}>
            <LabelContents label={playing ? "Pause" : "Play"} plus={false} />
          </Button>
          <Clock elapsed={current} duration={duration} />
        </div>
        <Button className="replica-video-control-label ll-part--buttons-label" key={muted ? "unmute" : "mute"} onClick={toggleMute}>
          <LabelContents label={muted ? "Unmute" : "Mute"} plus={false} />
        </Button>
      </div>
    </section>
  );
}
