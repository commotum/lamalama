"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CoreSiteShell, ReplicaGlobalSpecimen } from "@/src/components/site-shell";
import { loadSourceMarkup, SourcePage } from "@/src/components/source-page";
import { prepareReel } from "@/src/components/reel";
import { fields, projectTypes } from "../controls";
import { prepareAboutContact } from "./about-contact";
import { handlePreviewClick, sectionLink } from "./actions";
import { selection, type Section } from "./catalog";

// Keep the capture's page, theme, scroller and layout wrappers. Only the
// chosen section ever enters the active document or starts loading media.
export function sectionMarkup(html: string, selector: string, landing: boolean) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content;
  const selected = root.querySelector(selector);
  if (!selected) throw new Error("Section missing from capture");
  for (const node of root.querySelectorAll(".ll-section, footer")) {
    if (node !== selected && !node.contains(selected)) node.remove();
  }
  // The live site rotates these messages. Keep a repeatable reference here.
  for (const block of root.querySelectorAll<HTMLElement>("[data-labels]")) {
    const labels = block.dataset.labels!.split("[/split/]");
    block.dataset.labels = labels.find((label) => label.includes("DO DAMAGE")) ?? labels[0];
  }
  // Use the library's local stills for archived CDN clips. Never contact
  // the original site's player while inspecting a layout.
  for (const clip of root.querySelectorAll<HTMLVideoElement>('video[src^="https:"]')) {
    const id = new URL(clip.src).pathname.split("/")[1];
    if (/^[a-f0-9-]{36}$/.test(id)) clip.poster = "/library/posters/" + id + ".jpg";
    clip.removeAttribute("src");
  }
  // Both source clips are intentionally held at reference frames. Remove
  // their playback URLs before the browser or the replica can start them.
  if (landing) {
    const backdrop = selected.querySelector<HTMLVideoElement>(".js-backdrop-video-item video");
    const teaser = selected.querySelector<HTMLVideoElement>(".js-sticky-item-showreel video");
    for (const clip of [backdrop, teaser]) clip?.removeAttribute("src");
    if (backdrop) backdrop.poster = "/library/sections/landing.webp";
    if (teaser) teaser.poster = "/library/sections/portrait.webp";
  }
  return template.innerHTML;
}

const briefPreview = {
  samples: {
    projectTypes: [projectTypes[0]], name: fields[1].value, email: "jane@example.com",
    company: fields[3].value, message: fields[4].value,
  },
};

function Shared({ section }: { section: Section }) {
  const { key, slide } = section;
  const pitch = key === "slide" || key === "contents";
  const demo = pitch ? "pitchdeck" : key === "showreel" ? "video-player" : key === "rail" ? "sticky-bar" : "header";
  return <ReplicaGlobalSpecimen demo={demo} options={{
    piece: "", solid: false, contact: true, label: "LET’S DO DAMAGE",
    menu: key === "menu" ? "Open" : "Closed", brief: briefPreview,
    onSectionSlide: pitch ? (index: number) => {
      document.dispatchEvent(new CustomEvent(sectionLink, { detail: "#slide" + (index + 1) }));
    } : undefined,
    opened: pitch, slide, thumbnails: key === "contents", previewControls: key === "showreel",
  }} />;
}

export function SectionFrame({ id, example }: { id: string; example?: string }) {
  const { section, route, landing } = selection(id, example);
  const [markup, setMarkup] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const selector = section.selector ?? ".ll-section--hero_extended";
  const target = useMemo(() => ({ selector }), [selector]);
  const onReady = useCallback((root: HTMLElement) => {
    const awards = root.querySelector<HTMLButtonElement>(".js-mobile-toggle-button");
    if (awards?.offsetWidth && awards.getAttribute("aria-expanded") !== "true") awards.click();
    // Expose the contents of the desktop grid disclosure for inspection. The
    // camera preview uses the replica’s local clip.
    const settings = root.querySelector<HTMLElement>(".js-settings-container");
    if (settings && getComputedStyle(settings).opacity !== "0" && settings.querySelector(".js-children-container[hidden]")) {
      const button = settings.querySelector<HTMLButtonElement>(".js-title-toggle");
      button?.click();
      if (button?.lastElementChild) button.lastElementChild.textContent = "( − )";
    }
    prepareAboutContact(root);
    setReady(true);
  }, []);

  useEffect(() => {
    let active = true;
    if (route) {
      loadSourceMarkup(route).then((html) => {
        if (active) setMarkup(sectionMarkup(html, selector, landing));
      }).catch(() => { if (active) setFailed(true); });
    } else {
      const player = section.key === "showreel" ? document.querySelector<HTMLVideoElement>(".replica-video-modal__video")
        : section.slide !== undefined && document.querySelectorAll(".js-pitchdeck-slide")[section.slide]?.querySelector("video");
      if (player) player.poster ||= "/Showreel-poster.jpg";
      if (section.key === "showreel" && player) {
        // The player resolves a seekable URL asynchronously. A deep link
        // to Play must pause it only after the initial play request.
        const ready = () => {
          void document.fonts.ready.then(() => { if (active) setReady(true); });
        };
        if (!player.paused) ready();
        else {
          player.addEventListener("play", ready, { once: true });
          player.addEventListener("error", ready, { once: true });
        }
        // Keep controls accessible if the browser blocks autoplay.
        const timer = window.setTimeout(ready, 5000);
        return () => {
          active = false;
          window.clearTimeout(timer);
          player.removeEventListener("play", ready);
          player.removeEventListener("error", ready);
        };
      }
      if (player) void prepareReel(player);
      void document.fonts.ready.then(() => {
        if (active) setReady(true);
      });
    }
    return () => { active = false; };
  }, [route, selector, landing, section.key, section.slide]);

  const context = landing || ["hero", "footer", "contact-section", "next-service"].includes(section.key);
  return (
    <div className={"section-frame component-preview " + (route ? "component-preview--page" : "component-preview--global show-video-controls")}
      data-section-kind={section.key} data-context={context || undefined}
      data-section-ready={failed ? "failed" : ready ? "true" : "false"}
      onClickCapture={handlePreviewClick}
      onAuxClickCapture={(event) => event.preventDefault()}
      onSubmitCapture={(event) => event.preventDefault()}>
      {route ? <CoreSiteShell preview pathname={route} briefPreview={briefPreview}>
        {markup && <SourcePage route={route} previewMarkup={markup} previewTarget={target} onPreviewReady={onReady} />}
      </CoreSiteShell> : <Shared section={section} />}
      {failed && <p role="alert">Section unavailable</p>}
    </div>
  );
}
