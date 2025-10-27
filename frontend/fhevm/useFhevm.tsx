"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Eip1193Provider } from "ethers";
import { createFhevmInstance, FhevmAbortError, FhevmRelayerStatusType } from "./internal/fhevm";
import type { FhevmInstance } from "./fhevmTypes";

export type FhevmGoState = "idle" | "loading" | "ready" | "error";

export function useFhevm(parameters: {
  provider: string | Eip1193Provider | undefined;
  chainId: number | undefined;
  enabled?: boolean;
  initialMockChains?: Readonly<Record<number, string>>;
}): {
  instance: FhevmInstance | undefined;
  refresh: () => void;
  error: Error | undefined;
  status: FhevmGoState;
} {
  const { provider, chainId, enabled = true, initialMockChains } = parameters;

  const [instance, _setInstance] = useState<FhevmInstance | undefined>(undefined);
  const [status, _setStatus] = useState<FhevmGoState>("idle");
  const [error, _setError] = useState<Error | undefined>(undefined);

  const _abortControllerRef = useRef<AbortController | null>(null);
  const _providerRef = useRef<string | Eip1193Provider | undefined>(provider);
  const _chainIdRef = useRef<number | undefined>(chainId);
  const [_providerChanged, _setProviderChanged] = useState<number>(0);
  const [_isRunning, _setIsRunning] = useState<boolean>(enabled);
  const _mockChainsRef = useRef<Record<number, string> | undefined>(initialMockChains as Record<number, string> | undefined);

  useEffect(() => {
    _setIsRunning(enabled);
  }, [enabled]);

  const refresh = useCallback(() => {
    if (_abortControllerRef.current) {
      _abortControllerRef.current.abort();
      _abortControllerRef.current = null;
    }
    _providerRef.current = provider;
    _chainIdRef.current = chainId;
    _setInstance(undefined);
    _setError(undefined);
    _setStatus("idle");
    if (provider !== undefined) {
      _setProviderChanged((prev) => prev + 1);
    }
  }, [provider, chainId]);

  useEffect(() => {
    if (!_isRunning || !_providerRef.current) return;
    _abortControllerRef.current = new AbortController();
    const signal = _abortControllerRef.current.signal;
    let mounted = true;
    const onStatusChange = (s: FhevmRelayerStatusType) => console.log(`[useFhevm] status: ${s}`);

    const run = async () => {
      try {
        _setStatus("loading");
        _setError(undefined);
        const newInstance = await createFhevmInstance({
          signal,
          provider: _providerRef.current!,
          mockChains: _mockChainsRef.current,
          onStatusChange,
        });
        if (signal.aborted || !mounted) return;
        _setInstance(newInstance);
        _setStatus("ready");
      } catch (e) {
        if (signal.aborted || !mounted) return;
        if (e instanceof FhevmAbortError) return;
        _setInstance(undefined);
        _setError(e as Error);
        _setStatus("error");
      }
    };
    run();
    return () => {
      mounted = false;
      _abortControllerRef.current?.abort();
      _abortControllerRef.current = null;
    };
  }, [_isRunning, _providerChanged]);

  // React to external provider/chainId changes automatically
  useEffect(() => {
    if (provider !== undefined) {
      refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, chainId]);

  return { instance, refresh, error, status };
}


