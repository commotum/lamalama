"use client";

import { useEffect, useRef, useState } from "react";

type CameraState = "idle" | "requesting" | "active" | "denied" | "unavailable";

export function DnaCameraExperience() {
  const [cameraState, setCameraState] = useState<CameraState>("idle");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gridSize, setGridSize] = useState(18);
  const [appearance, setAppearance] = useState<"dark" | "light">("dark");
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current;
  }, [cameraState]);

  useEffect(() => () => streamRef.current?.getTracks().forEach((track) => track.stop()), []);

  async function activateCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("unavailable");
      return;
    }
    setCameraState("requesting");
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      setCameraState("active");
    } catch {
      setCameraState("denied");
    }
  }

  function deactivateCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraState("idle");
  }

  return (
    <section className={`dna-experience dna-experience--${appearance}`} style={{ "--dna-grid": `${gridSize}px` } as React.CSSProperties}>
      <div className="dna-experience__top">
        <span className="eyebrow">[ Join in our DNA ]</span>
        {cameraState === "active" ? <button onClick={deactivateCamera} type="button">Back to contact</button> : null}
      </div>
      <div className="dna-experience__stage">
        {cameraState === "active" ? (
          <video ref={videoRef} autoPlay muted playsInline aria-label="Live camera preview" />
        ) : (
          <img src="/media/all-in.jpg" alt="Abstract Lama Lama artwork" />
        )}
        <div className="dna-grid" />
        <div className="dna-experience__prompt">
          <h2>Join in our DNA.</h2>
          {cameraState === "idle" ? <button onClick={activateCamera} type="button">Activate camera ↗</button> : null}
          {cameraState === "requesting" ? <p>Waiting for camera permission…</p> : null}
          {cameraState === "denied" ? <p>Camera access was not granted. You can still tune the grid and enjoy the fallback experience.</p> : null}
          {cameraState === "unavailable" ? <p>This browser does not expose a camera here. The fallback experience stays available.</p> : null}
        </div>
      </div>
      <div className="dna-settings">
        <button onClick={() => setSettingsOpen(!settingsOpen)} aria-expanded={settingsOpen} type="button">
          Grid settings <span aria-hidden="true">( {settingsOpen ? "−" : "+"} )</span>
        </button>
        {settingsOpen ? (
          <div className="dna-settings__panel">
            <label>Grid size <input type="range" min="8" max="48" value={gridSize} onChange={(event) => setGridSize(Number(event.target.value))} /></label>
            <div className="appearance-toggle" role="group" aria-label="Appearance">
              <button className={appearance === "dark" ? "is-active" : ""} onClick={() => setAppearance("dark")} type="button">Dark</button>
              <button className={appearance === "light" ? "is-active" : ""} onClick={() => setAppearance("light")} type="button">Light</button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
