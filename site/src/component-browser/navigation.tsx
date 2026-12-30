"use client";

import { useSyncExternalStore, type ComponentProps } from "react";
import type { PreviewTheme } from "./catalog";

const changeEvent = "library:change";
const preferenceEvent = "library:preferences";

function subscribeLocation(change: () => void) {
  window.addEventListener("popstate", change);
  window.addEventListener(changeEvent, change);
  return () => {
    window.removeEventListener("popstate", change);
    window.removeEventListener(changeEvent, change);
  };
}

export function useLocationParams(initial: string) {
  const search = useSyncExternalStore(subscribeLocation, () => location.search.slice(1), () => initial);
  return new URLSearchParams(search);
}

export function navigate(href: string, replace = false) {
  // These are local workspace controls. Avoid remounting a playing specimen
  // through the framework's server navigation on every change.
  History.prototype[replace ? "replaceState" : "pushState"].call(history, history.state, "", href);
  window.dispatchEvent(new Event(changeEvent));
}

export function LocalLink({ href, onClick, children, ...rest }: ComponentProps<"a"> & { href: string }) {
  return <a {...rest} href={href} onClick={(event) => {
    onClick?.(event);
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    navigate(href);
  }}>{children}</a>;
}

function subscribePreferences(change: () => void) {
  window.addEventListener("storage", change);
  window.addEventListener(preferenceEvent, change);
  return () => {
    window.removeEventListener("storage", change);
    window.removeEventListener(preferenceEvent, change);
  };
}

// Embedded previews can run in a storage-restricted browsing context.
const memory = new Map<string, string>();

export function usePreference(name: string, fallback: string) {
  const key = `lamalama.library.${name}`;
  const value = useSyncExternalStore(subscribePreferences, () => {
    try { return localStorage.getItem(key) ?? fallback; }
    catch { return memory.get(key) ?? fallback; }
  }, () => fallback);
  const save = (next: string) => {
    memory.set(key, next);
    try { localStorage.setItem(key, next); } catch { /* In-memory preference. */ }
    window.dispatchEvent(new Event(preferenceEvent));
  };
  return [value, save] as const;
}

export function useLibraryTheme(): readonly [PreviewTheme, (next: PreviewTheme) => void] {
  const [theme, setTheme] = usePreference("theme", "dark");
  return [theme === "light" ? "light" : "dark", setTheme];
}

export async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const input = document.createElement("textarea");
    const active = document.activeElement;
    input.style.position = "fixed";
    input.style.opacity = "0";
    input.setAttribute("readonly", "");
    input.value = value;
    document.body.appendChild(input);
    input.select();
    try { return document.execCommand("copy"); }
    catch { return false; }
    finally {
      input.remove();
      if (active instanceof HTMLElement) active.focus({ preventScroll: true });
    }
  }
}
