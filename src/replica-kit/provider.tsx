"use client";

import { createContext, useContext, useMemo } from "react";
import { lamaReplicaConfig, mergeReplicaKitConfig } from "./config";
import type { ReplicaKitConfig, ReplicaKitProviderProps } from "./types";

const ReplicaKitContext = createContext<ReplicaKitConfig>(lamaReplicaConfig);

export function ReplicaKitProvider({ children, config = {} }: ReplicaKitProviderProps) {
  const parent = useContext(ReplicaKitContext);
  const value = useMemo(() => mergeReplicaKitConfig(config, parent), [config, parent]);
  return <ReplicaKitContext.Provider value={value}>{children}</ReplicaKitContext.Provider>;
}

export function useReplicaKitConfig() {
  return useContext(ReplicaKitContext);
}
