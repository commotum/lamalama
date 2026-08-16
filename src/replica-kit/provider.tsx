"use client";

import { createContext, useContext, useMemo } from "react";
import { lamaReplicaConfig, mergeReplicaKitConfig } from "./config";
import type {
  ReplicaKitConfig,
  ReplicaKitConfigInput,
  ReplicaKitProviderProps,
} from "./types";

const ReplicaKitContext = createContext<ReplicaKitConfig>(lamaReplicaConfig);
const EMPTY_REPLICA_CONFIG = Object.freeze({}) as ReplicaKitConfigInput;

export function ReplicaKitProvider({
  children,
  config = EMPTY_REPLICA_CONFIG,
}: ReplicaKitProviderProps) {
  const parent = useContext(ReplicaKitContext);
  const value = useMemo(() => mergeReplicaKitConfig(config, parent), [config, parent]);
  return <ReplicaKitContext.Provider value={value}>{children}</ReplicaKitContext.Provider>;
}

export function useReplicaKitConfig() {
  return useContext(ReplicaKitContext);
}
