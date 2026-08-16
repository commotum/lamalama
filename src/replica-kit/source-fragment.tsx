"use client";

import { useId, useLayoutEffect, useMemo, useRef } from "react";
import { createAssetResolver, mergeReplicaKitConfig } from "./config";
import { enhanceSourceFragment } from "./enhance-source-fragment";
import { rewriteFragmentAssetUrls } from "./fragment-markup";
import { useReplicaKitConfig } from "./provider";
import type {
  ReplicaFragmentCallbacks,
  ReplicaKitConfigInput,
  ReplicaTheme,
} from "./types";

const EMPTY_REPLICA_CONFIG = Object.freeze({}) as ReplicaKitConfigInput;

export type SourceFragmentProps = ReplicaFragmentCallbacks & {
  html: string;
  component?: string;
  className?: string;
  config?: ReplicaKitConfigInput;
  mode?: "block" | "page";
  rewriteAssets?: boolean;
  theme?: ReplicaTheme;
};

export function SourceFragment({
  html,
  component,
  className = "",
  config: configInput = EMPTY_REPLICA_CONFIG,
  mode = "block",
  rewriteAssets = true,
  theme = "dark",
  onBottomRailChange,
  onCalendarRequest,
  onHeaderChrome,
  onOpenOverlay,
  onReady,
}: SourceFragmentProps) {
  const providerConfig = useReplicaKitConfig();
  const config = useMemo(
    () => mergeReplicaKitConfig(configInput, providerConfig),
    [configInput, providerConfig],
  );
  const resolveAsset = useMemo(() => createAssetResolver(config), [config]);
  const markup = useMemo(
    () => (rewriteAssets ? rewriteFragmentAssetUrls(html, resolveAsset) : html),
    [html, resolveAsset, rewriteAssets],
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const instanceId = useId().replaceAll(":", "");

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return enhanceSourceFragment(root, {
      config,
      onBottomRailChange,
      onCalendarRequest,
      onHeaderChrome,
      onOpenOverlay,
      onReady,
    });
  }, [config, markup, onBottomRailChange, onCalendarRequest, onHeaderChrome, onOpenOverlay, onReady]);

  return (
    <div
      className={`ll-replica-fragment ${mode === "page" ? "source-page" : ""} ${className}`.trim()}
      data-replica-fragment-id={instanceId}
      data-source-component={component}
      data-theme={theme}
      ref={rootRef}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
