"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { ethers } from "ethers";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { WeatherDiaryABI } from "@/abi/WeatherDiaryABI";
import { WeatherDiaryAddresses } from "@/abi/WeatherDiaryAddresses";

export function useWeatherDiary(parameters: {
  instance: any | undefined;
  storage: GenericStringStorage;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.Provider | undefined;
}) {
  const { instance, storage, chainId, ethersSigner, ethersReadonlyProvider } = parameters;

  const [message, setMessage] = useState<string>("");
  const [count, setCount] = useState<number | undefined>(undefined);
  const [page, setPage] = useState<{ tsHandles: string[]; weatherHandles: string[] }>({ tsHandles: [], weatherHandles: [] });
  const [clearPage, setClearPage] = useState<Record<string, string | bigint | boolean> | undefined>(undefined);

  // 以本地“YYYY-MM-DDTHH:mm:ss”形式存储输入
  const formatDateTimeLocalInput = (d: Date) => {
    const p = (n: number) => String(n).padStart(2, "0");
    const y = d.getFullYear();
    const m = p(d.getMonth() + 1);
    const day = p(d.getDate());
    const h = p(d.getHours());
    const mi = p(d.getMinutes());
    const s = p(d.getSeconds());
    return `${y}-${m}-${day}T${h}:${mi}:${s}`;
  };
  const [dateTimeLocal, setDateTimeLocal] = useState<string>(formatDateTimeLocalInput(new Date()));
  const [weatherCode, setWeatherCode] = useState<string>("0");
  const [offset, setOffset] = useState<string>("0");
  const [limit, setLimit] = useState<string>("10");

  const isBusyAddRef = useRef<boolean>(false);
  const isBusyFetchRef = useRef<boolean>(false);
  const isBusyDecryptRef = useRef<boolean>(false);

  const contractInfo = useMemo(() => {
    if (!chainId) return {} as { address?: `0x${string}`; chainId?: number };
    const e = (WeatherDiaryAddresses as any)[String(chainId)];
    if (!e || !e.address) return {} as { address?: `0x${string}`; chainId?: number };
    return { address: e.address as `0x${string}`, chainId };
  }, [chainId]);

  const canAdd = useMemo(() => Boolean(instance && ethersSigner && contractInfo.address), [instance, ethersSigner, contractInfo.address]);
  const canDecrypt = useMemo(() => Boolean(instance && ethersSigner && contractInfo.address && page.tsHandles.length > 0), [instance, ethersSigner, contractInfo.address, page.tsHandles.length]);

  const addRecord = useCallback(async () => {
    if (!canAdd || isBusyAddRef.current) return;
    if (!contractInfo.address || !instance || !ethersSigner) return;
    isBusyAddRef.current = true;
    setMessage("Starting encryption...");
    try {
      // Convert local datetime to timestamp in seconds
      const ms = new Date(dateTimeLocal).getTime();
      const tsSec = Number.isFinite(ms) ? Math.floor(ms / 1000) : Math.floor(Date.now() / 1000);
      const input = instance.createEncryptedInput(contractInfo.address, ethersSigner.address);
      input.add64(BigInt(tsSec));
      input.add32(BigInt(weatherCode));
      await new Promise((r) => setTimeout(r, 100));
      const enc = await input.encrypt();
      const c = new ethers.Contract(contractInfo.address, WeatherDiaryABI.abi, ethersSigner);
      const tx = await c.addRecord(enc.handles[0], enc.handles[1], enc.inputProof);
      setMessage(`Waiting for transaction confirmation ${tx.hash}...`);
      await tx.wait();
      setMessage(`Record added successfully!`);
    } catch (e) {
      setMessage("Failed to add record: " + (e as Error).message);
    } finally {
      isBusyAddRef.current = false;
    }
  }, [canAdd, instance, ethersSigner, contractInfo.address, dateTimeLocal, weatherCode]);

  const refreshCount = useCallback(async () => {
    // Must use signer to ensure msg.sender is current wallet address
    if (!contractInfo.address || !ethersSigner) return;
    if (isBusyFetchRef.current) return;
    isBusyFetchRef.current = true;
    try {
      const c = new ethers.Contract(contractInfo.address, WeatherDiaryABI.abi, ethersSigner);
      const n = await c.getMyRecordCount();
      setCount(Number(n));
    } catch (e) {
      setMessage("Failed to get count: " + (e as Error).message);
    } finally {
      isBusyFetchRef.current = false;
    }
  }, [contractInfo.address, ethersSigner]);

  const fetchPage = useCallback(async () => {
    // Must use signer to ensure msg.sender is current wallet address
    if (!contractInfo.address || !ethersSigner) return;
    if (isBusyFetchRef.current) return;
    isBusyFetchRef.current = true;
    setMessage("Querying records...");
    try {
      const c = new ethers.Contract(contractInfo.address, WeatherDiaryABI.abi, ethersSigner);
      const res = await c.getMyRecords(BigInt(offset), BigInt(limit));
      const ts = res[0] as string[];
      const we = res[1] as string[];
      setPage({ tsHandles: ts, weatherHandles: we });
      setClearPage(undefined);
      setMessage(`Query successful, ${ts.length} record(s) returned`);
    } catch (e) {
      setMessage("Query failed: " + (e as Error).message);
    } finally {
      isBusyFetchRef.current = false;
    }
  }, [contractInfo.address, ethersSigner, offset, limit]);

  const decryptPage = useCallback(async () => {
    if (!canDecrypt || isBusyDecryptRef.current) return;
    if (!instance || !ethersSigner || !contractInfo.address) return;
    isBusyDecryptRef.current = true;
    setMessage("Starting decryption...");
    try {
      const sig = await FhevmDecryptionSignature.loadOrSign(
        instance,
        [contractInfo.address],
        ethersSigner,
        storage
      );
      if (!sig) {
        setMessage("Unable to construct user decryption signature");
        return;
      }
      const items = [
        ...page.tsHandles.map((h) => ({ handle: h, contractAddress: contractInfo.address })),
        ...page.weatherHandles.map((h) => ({ handle: h, contractAddress: contractInfo.address })),
      ];
      const res = await instance.userDecrypt(
        items,
        sig.privateKey,
        sig.publicKey,
        sig.signature,
        sig.contractAddresses,
        sig.userAddress,
        sig.startTimestamp,
        sig.durationDays
      );
      setClearPage(res);
      setMessage("Decryption completed successfully");
    } catch (e) {
      setMessage("Decryption failed: " + (e as Error).message);
    } finally {
      isBusyDecryptRef.current = false;
    }
  }, [canDecrypt, instance, ethersSigner, storage, contractInfo.address, page.tsHandles, page.weatherHandles]);

  return {
    message,
    count,
    page,
    clearPage,
    state: { dateTimeLocal, weatherCode, offset, limit },
    setDateTimeLocal,
    setWeatherCode,
    setOffset,
    setLimit,
    addRecord,
    refreshCount,
    fetchPage,
    decryptPage,
    canAdd,
    canDecrypt,
  } as const;
}


