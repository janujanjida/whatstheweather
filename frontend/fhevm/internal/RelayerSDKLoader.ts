import { SDK_CDN_URL } from "./constants";

export type FhevmRelayerSDKType = {
  initSDK: (options?: unknown) => Promise<boolean>;
  createInstance: (config: any) => Promise<any>;
  SepoliaConfig: any;
  __initialized__?: boolean;
};

export type FhevmWindowType = Window & { relayerSDK: FhevmRelayerSDKType } & {
  [k: string]: any;
};

type TraceType = (message?: unknown, ...optionalParams: unknown[]) => void;

export function isFhevmRelayerSDKType(
  o: unknown,
  trace?: TraceType
): o is FhevmRelayerSDKType {
  if (typeof o !== "object" || o === null) return false;
  const obj = o as Record<string, unknown>;
  if (typeof obj["initSDK"] !== "function") return false;
  if (typeof obj["createInstance"] !== "function") return false;
  if (typeof obj["SepoliaConfig"] !== "object") return false;
  return true;
}

export function isFhevmWindowType(
  win: unknown,
  trace?: TraceType
): win is FhevmWindowType {
  if (typeof win !== "object" || win === null) return false;
  if (!("relayerSDK" in (win as any))) return false;
  return isFhevmRelayerSDKType((win as any).relayerSDK, trace);
}

export class RelayerSDKLoader {
  private _trace?: TraceType;
  constructor(options: { trace?: TraceType }) {
    this._trace = options.trace;
  }
  public load(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (typeof window === "undefined") {
        reject(new Error("RelayerSDKLoader: can only be used in the browser."));
        return;
      }
      if ("relayerSDK" in window) {
        if (!isFhevmRelayerSDKType((window as any).relayerSDK, this._trace)) {
          reject(new Error("RelayerSDKLoader: invalid relayerSDK object"));
          return;
        }
        resolve();
        return;
      }
      const existing = document.querySelector(`script[src="${SDK_CDN_URL}"]`);
      if (existing) {
        const check = () => {
          if (isFhevmWindowType(window, this._trace)) resolve();
          else setTimeout(check, 50);
        };
        check();
        return;
      }
      const script = document.createElement("script");
      script.src = SDK_CDN_URL;
      script.async = true;
      script.type = "text/javascript";
      script.onload = () => {
        if (!isFhevmWindowType(window, this._trace)) {
          reject(new Error("RelayerSDKLoader: relayerSDK missing after load"));
          return;
        }
        resolve();
      };
      script.onerror = () => {
        reject(new Error(`RelayerSDKLoader: Failed to load ${SDK_CDN_URL}`));
      };
      document.head.appendChild(script);
    });
  }
}


