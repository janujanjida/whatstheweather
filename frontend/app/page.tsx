"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ethers } from "ethers";
import { useFhevm } from "@/fhevm/useFhevm";
import { useWeatherDiary } from "@/hooks/useWeatherDiary";
import { GenericStringInMemoryStorage } from "@/fhevm/GenericStringStorage";

const weatherEmojis: Record<string, string> = {
  "0": "☀️",
  "1": "⛅",
  "2": "🌧️",
  "3": "❄️",
};

const weatherNames: Record<string, string> = {
  "0": "Sunny",
  "1": "Cloudy",
  "2": "Rainy",
  "3": "Snowy",
};

export default function Page() {
  const [provider, setProvider] = useState<ethers.Eip1193Provider | undefined>(undefined);
  const [chainId, setChainId] = useState<number | undefined>(undefined);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | undefined>(undefined);
  const [rProvider, setRProvider] = useState<ethers.Provider | undefined>(undefined);
  const [connecting, setConnecting] = useState<boolean>(false);
  const [connectError, setConnectError] = useState<string | undefined>(undefined);

  // Connect to MetaMask
  const connect = async () => {
    if (connecting) return;
    setConnecting(true);
    setConnectError(undefined);
    try {
      const anyWin = window as any;
      if (!anyWin.ethereum) {
        throw new Error("MetaMask not detected. Please install MetaMask extension.");
      }
      const p = anyWin.ethereum as ethers.Eip1193Provider;
      await p.request({ method: "eth_requestAccounts" });
      setProvider(p);
      const networkHex = await p.request({ method: "eth_chainId" });
      setChainId(parseInt(networkHex as string, 16));
      const ep = new ethers.BrowserProvider(p);
      setRProvider(ep);
      setSigner(await ep.getSigner());
    } catch (e) {
      const msg = (e as any)?.message ?? String(e);
      setConnectError(msg);
    } finally {
      setConnecting(false);
    }
  };

  useEffect(() => {
    const anyWin = window as any;
    const p = anyWin?.ethereum as ethers.Eip1193Provider | undefined;
    if (!p) return;
    type Eip1193WithEvents = ethers.Eip1193Provider & {
      on?: (event: string, handler: (...args: any[]) => void) => void;
      removeListener?: (event: string, handler: (...args: any[]) => void) => void;
    };
    const pe = p as Eip1193WithEvents;
    const onChainChanged = (hex: string) => {
      try {
        const id = parseInt(hex as string, 16);
        setChainId(id);
        const ep = new ethers.BrowserProvider(p);
        setRProvider(ep);
        ep.getSigner().then(setSigner).catch(() => setSigner(undefined));
      } catch {
        // ignore
      }
    };
    const onAccountsChanged = (accounts: string[]) => {
      if (accounts && accounts.length > 0) {
        const ep = new ethers.BrowserProvider(p);
        setRProvider(ep);
        ep.getSigner().then(setSigner).catch(() => setSigner(undefined));
      } else {
        setSigner(undefined);
      }
    };
    pe.on?.("chainChanged", onChainChanged as any);
    pe.on?.("accountsChanged", onAccountsChanged as any);
    return () => {
      pe.removeListener?.("chainChanged", onChainChanged as any);
      pe.removeListener?.("accountsChanged", onAccountsChanged as any);
    };
  }, []);

  const { instance, status, error } = useFhevm({ provider, chainId, initialMockChains: { 31337: "http://localhost:8545" }, enabled: true });

  const storage = useMemo(() => new GenericStringInMemoryStorage(), []);

  const weather = useWeatherDiary({
    instance,
    storage,
    chainId,
    ethersSigner: signer,
    ethersReadonlyProvider: rProvider,
  });

  return (
    <div style={styles.container}>
      {/* Background */}
      <div style={styles.background}></div>
      
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerContent}>
          <h1 style={styles.title}>
            <span style={styles.emoji}>🌤️</span>
            What's The Weather
          </h1>
          <p style={styles.subtitle}>Encrypted Weather Diary powered by FHEVM</p>
        </div>
      </div>

      {/* Main Content */}
      <div style={styles.content}>
        {!signer ? (
          <div style={styles.connectCard}>
            <div style={styles.cardIcon}>🔐</div>
            <h2 style={styles.cardTitle}>Connect Your Wallet</h2>
            <p style={styles.cardDescription}>
              Connect with MetaMask to start recording your encrypted weather diary
            </p>
            <button 
              style={connecting ? {...styles.button, ...styles.buttonDisabled} : styles.button}
              disabled={connecting} 
              onClick={connect}
              onMouseEnter={(e) => !connecting && (e.currentTarget.style.transform = 'translateY(-2px)')}
              onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
            >
              {connecting ? "Connecting..." : "Connect MetaMask"}
            </button>
            {connectError ? <div style={styles.errorText}>{connectError}</div> : null}
          </div>
        ) : (
          <div style={styles.mainGrid}>
            {/* Status Card */}
            <div style={styles.card}>
              <div style={styles.cardHeader}>
                <h3 style={styles.cardTitle}>
                  <span style={styles.statusIcon}>⚡</span>
                  FHEVM Status
                </h3>
              </div>
              <div style={styles.cardBody}>
                <div style={styles.statusBadge}>
                  <span style={status === "ready" ? styles.statusDot : styles.statusDotError}></span>
                  {status}
                </div>
                {error ? <div style={styles.errorText}>{String(error)}</div> : null}
              </div>
            </div>

            {/* Add Record Card */}
            <div style={{...styles.card, gridColumn: '1 / -1'}}>
              <div style={styles.cardHeader}>
                <h3 style={styles.cardTitle}>
                  <span style={styles.statusIcon}>📝</span>
                  Add Weather Record
                </h3>
              </div>
              <div style={styles.cardBody}>
                <div style={styles.formGrid}>
                  <div style={styles.inputGroup}>
                    <label style={styles.label}>Weather Type</label>
                    <div style={styles.weatherSelector}>
                      {["0", "1", "2", "3"].map((code) => (
                        <button
                          key={code}
                          style={
                            weather.state.weatherCode === code
                              ? { ...styles.weatherButton, ...styles.weatherButtonActive }
                              : styles.weatherButton
                          }
                          onClick={() => weather.setWeatherCode(code)}
                        >
                          <div style={styles.weatherEmoji}>{weatherEmojis[code]}</div>
                          <div style={styles.weatherName}>{weatherNames[code]}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div style={styles.inputGroup}>
                    <label style={styles.label}>Date & Time</label>
              <input
                      style={styles.input}
                type="datetime-local"
                step={1}
                value={weather.state.dateTimeLocal}
                onChange={(e) => weather.setDateTimeLocal(e.target.value)}
              />
                  </div>
                  
                  <button 
                    style={weather.canAdd ? styles.buttonPrimary : {...styles.buttonPrimary, ...styles.buttonDisabled}}
                    disabled={!weather.canAdd} 
                    onClick={weather.addRecord}
                  >
                    🔒 Encrypt & Add Record
                  </button>
          </div>
          </div>
            </div>

            {/* Records Count Card */}
            <div style={styles.card}>
              <div style={styles.cardHeader}>
                <h3 style={styles.cardTitle}>
                  <span style={styles.statusIcon}>📊</span>
                  My Records
                </h3>
              </div>
              <div style={styles.cardBody}>
                <div style={styles.countDisplay}>
                  <div style={styles.countNumber}>{weather.count ?? "-"}</div>
                  <div style={styles.countLabel}>Total Records</div>
                </div>
                <button style={styles.buttonSecondary} onClick={() => weather.refreshCount()}>
                  🔄 Refresh Count
                </button>
              </div>
            </div>

            {/* Query Card */}
            <div style={{...styles.card, gridColumn: '1 / -1'}}>
              <div style={styles.cardHeader}>
                <h3 style={styles.cardTitle}>
                  <span style={styles.statusIcon}>🔍</span>
                  Query Records
                </h3>
              </div>
              <div style={styles.cardBody}>
                <div style={styles.queryGrid}>
                  <div style={styles.inputGroup}>
                    <label style={styles.label}>Offset</label>
                    <input 
                      style={styles.inputSmall}
                      value={weather.state.offset} 
                      onChange={(e) => weather.setOffset(e.target.value)} 
                    />
                  </div>
                  <div style={styles.inputGroup}>
                    <label style={styles.label}>Limit</label>
                    <input 
                      style={styles.inputSmall}
                      value={weather.state.limit} 
                      onChange={(e) => weather.setLimit(e.target.value)} 
                    />
                  </div>
                  <button style={styles.buttonSecondary} onClick={weather.fetchPage}>
                    🔍 Query
                  </button>
                  <button 
                    style={weather.canDecrypt ? styles.buttonSecondary : {...styles.buttonSecondary, ...styles.buttonDisabled}}
                    disabled={!weather.canDecrypt} 
                    onClick={weather.decryptPage}
                  >
                    🔓 Decrypt Page
                  </button>
                </div>
                
                {weather.message && (
                  <div style={styles.messageBox}>
                    {weather.message}
            </div>
                )}
                
                {weather.page.tsHandles.length > 0 && (
                  <div style={styles.resultsSection}>
                    <h4 style={styles.resultsTitle}>Query Results ({weather.page.tsHandles.length})</h4>
                    <div style={styles.resultsList}>
                      {weather.page.tsHandles.map((h, i) => {
                      const tsVal = weather.clearPage?.[h];
                      const wVal = weather.clearPage?.[weather.page.weatherHandles[i]];
                      const format = (d: Date) => {
                        const p = (n: number) => String(n).padStart(2, "0");
                        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
                      };
                        let tsText = "🔒 Encrypted";
                        let weatherText = "🔒 Encrypted";
                        let weatherCode = "";
                        
                      if (typeof tsVal === "string" || typeof tsVal === "bigint" || typeof tsVal === "number") {
                        const n = typeof tsVal === "bigint" ? Number(tsVal) : Number(tsVal);
                        if (Number.isFinite(n) && n > 0) {
                          const d = new Date(n * 1000);
                          tsText = format(d);
                        }
                      }
                        
                        if (wVal !== undefined && wVal !== null) {
                          weatherCode = String(wVal);
                          weatherText = `${weatherEmojis[weatherCode] || ""} ${weatherNames[weatherCode] || wVal}`;
                        }
                        
                      return (
                          <div key={i} style={styles.resultCard}>
                            <div style={styles.resultHeader}>
                              <span style={styles.resultIndex}>#{i + 1}</span>
                              {weatherCode && <span style={styles.weatherEmojiLarge}>{weatherEmojis[weatherCode]}</span>}
                            </div>
                            <div style={styles.resultBody}>
                              <div style={styles.resultRow}>
                                <span style={styles.resultLabel}>Date & Time:</span>
                                <span style={styles.resultValue}>{tsText}</span>
                              </div>
                              <div style={styles.resultRow}>
                                <span style={styles.resultLabel}>Weather:</span>
                                <span style={styles.resultValue}>{weatherText}</span>
                              </div>
                            </div>
                            <div style={styles.resultFooter}>
                              <details style={styles.details}>
                                <summary style={styles.detailsSummary}>Technical Details</summary>
                                <div style={styles.detailsContent}>
                                  <div style={styles.handleText}>TS Handle: {h}</div>
                                  <div style={styles.handleText}>Weather Handle: {weather.page.weatherHandles[i]}</div>
                                </div>
                              </details>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                </div>
            </div>
          </div>
        )}
        </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: "100vh",
    position: "relative",
    overflow: "hidden",
  },
  background: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)",
    zIndex: -1,
  },
  header: {
    background: "rgba(255, 255, 255, 0.1)",
    backdropFilter: "blur(10px)",
    borderBottom: "1px solid rgba(255, 255, 255, 0.2)",
    padding: "2rem 1rem",
    textAlign: "center" as const,
  },
  headerContent: {
    maxWidth: "1200px",
    margin: "0 auto",
  },
  title: {
    fontSize: "3rem",
    fontWeight: "700",
    color: "#ffffff",
    margin: "0 0 0.5rem 0",
    textShadow: "0 2px 10px rgba(0,0,0,0.2)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "1rem",
  },
  emoji: {
    fontSize: "3.5rem",
  },
  subtitle: {
    fontSize: "1.1rem",
    color: "rgba(255, 255, 255, 0.9)",
    margin: 0,
    fontWeight: "300",
  },
  content: {
    maxWidth: "1200px",
    margin: "2rem auto",
    padding: "0 1rem 2rem",
  },
  connectCard: {
    background: "rgba(255, 255, 255, 0.95)",
    backdropFilter: "blur(10px)",
    borderRadius: "20px",
    padding: "3rem 2rem",
    textAlign: "center" as const,
    boxShadow: "0 8px 32px rgba(0, 0, 0, 0.1)",
    maxWidth: "500px",
    margin: "0 auto",
  },
  cardIcon: {
    fontSize: "4rem",
    marginBottom: "1rem",
  },
  mainGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
    gap: "1.5rem",
  },
  card: {
    background: "rgba(255, 255, 255, 0.95)",
    backdropFilter: "blur(10px)",
    borderRadius: "16px",
    boxShadow: "0 4px 20px rgba(0, 0, 0, 0.1)",
    overflow: "hidden",
  },
  cardHeader: {
    padding: "1.5rem",
    borderBottom: "1px solid rgba(0, 0, 0, 0.08)",
  },
  cardTitle: {
    fontSize: "1.25rem",
    fontWeight: "600",
    color: "#1a202c",
    margin: 0,
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
  },
  cardDescription: {
    fontSize: "1rem",
    color: "#718096",
    marginBottom: "2rem",
    lineHeight: "1.6",
  },
  cardBody: {
    padding: "1.5rem",
  },
  statusIcon: {
    fontSize: "1.5rem",
  },
  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5rem",
    padding: "0.5rem 1rem",
    borderRadius: "20px",
    background: "rgba(102, 126, 234, 0.1)",
    color: "#667eea",
    fontWeight: "500",
    fontSize: "0.95rem",
  },
  statusDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    background: "#48bb78",
    animation: "pulse 2s ease-in-out infinite",
  },
  statusDotError: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    background: "#f56565",
  },
  formGrid: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "1.5rem",
  },
  inputGroup: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "0.5rem",
  },
  label: {
    fontSize: "0.875rem",
    fontWeight: "600",
    color: "#4a5568",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  },
  input: {
    padding: "0.75rem 1rem",
    borderRadius: "8px",
    border: "2px solid #e2e8f0",
    fontSize: "1rem",
    transition: "all 0.2s",
    outline: "none",
    background: "white",
    color: "#2d3748",
  },
  inputSmall: {
    padding: "0.75rem 1rem",
    borderRadius: "8px",
    border: "2px solid #e2e8f0",
    fontSize: "1rem",
    transition: "all 0.2s",
    outline: "none",
    width: "100%",
    background: "white",
    color: "#2d3748",
  },
  weatherSelector: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "0.75rem",
  },
  weatherButton: {
    padding: "1rem 0.5rem",
    borderRadius: "12px",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: "#e2e8f0",
    background: "white",
    cursor: "pointer",
    transition: "all 0.2s",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "0.5rem",
  },
  weatherButtonActive: {
    borderColor: "#667eea",
    background: "rgba(102, 126, 234, 0.1)",
    transform: "scale(1.05)",
  },
  weatherEmoji: {
    fontSize: "2rem",
  },
  weatherName: {
    fontSize: "0.875rem",
    fontWeight: "500",
    color: "#4a5568",
  },
  button: {
    padding: "0.875rem 2rem",
    borderRadius: "10px",
    border: "none",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    color: "white",
    fontSize: "1rem",
    fontWeight: "600",
    cursor: "pointer",
    transition: "all 0.3s",
    boxShadow: "0 4px 15px rgba(102, 126, 234, 0.4)",
  },
  buttonPrimary: {
    padding: "0.875rem 2rem",
    borderRadius: "10px",
    border: "none",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    color: "white",
    fontSize: "1rem",
    fontWeight: "600",
    cursor: "pointer",
    transition: "all 0.3s",
    boxShadow: "0 4px 15px rgba(102, 126, 234, 0.4)",
    width: "100%",
  },
  buttonSecondary: {
    padding: "0.75rem 1.5rem",
    borderRadius: "8px",
    border: "2px solid #667eea",
    background: "white",
    color: "#667eea",
    fontSize: "0.95rem",
    fontWeight: "600",
    cursor: "pointer",
    transition: "all 0.2s",
  },
  buttonDisabled: {
    opacity: 0.5,
    cursor: "not-allowed",
    transform: "none",
  },
  countDisplay: {
    textAlign: "center" as const,
    marginBottom: "1.5rem",
  },
  countNumber: {
    fontSize: "3rem",
    fontWeight: "700",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    backgroundClip: "text",
  },
  countLabel: {
    fontSize: "0.875rem",
    color: "#718096",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    marginTop: "0.5rem",
  },
  queryGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr 1fr 1fr",
    gap: "1rem",
    marginBottom: "1.5rem",
  },
  messageBox: {
    padding: "1rem",
    borderRadius: "8px",
    background: "rgba(102, 126, 234, 0.1)",
    color: "#4a5568",
    fontSize: "0.95rem",
    marginBottom: "1.5rem",
    border: "1px solid rgba(102, 126, 234, 0.2)",
  },
  resultsSection: {
    marginTop: "2rem",
  },
  resultsTitle: {
    fontSize: "1.1rem",
    fontWeight: "600",
    color: "#2d3748",
    marginBottom: "1rem",
  },
  resultsList: {
    display: "grid",
    gap: "1rem",
  },
  resultCard: {
    background: "rgba(249, 250, 251, 0.8)",
    borderRadius: "12px",
    padding: "1.25rem",
    border: "1px solid #e2e8f0",
  },
  resultHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "1rem",
  },
  resultIndex: {
    fontSize: "0.875rem",
    fontWeight: "600",
    color: "#667eea",
  },
  weatherEmojiLarge: {
    fontSize: "2rem",
  },
  resultBody: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "0.75rem",
  },
  resultRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  resultLabel: {
    fontSize: "0.875rem",
    fontWeight: "600",
    color: "#718096",
  },
  resultValue: {
    fontSize: "0.95rem",
    color: "#2d3748",
    fontWeight: "500",
  },
  resultFooter: {
    marginTop: "1rem",
    paddingTop: "1rem",
    borderTop: "1px solid #e2e8f0",
  },
  details: {
    fontSize: "0.875rem",
  },
  detailsSummary: {
    cursor: "pointer",
    color: "#667eea",
    fontWeight: "500",
    userSelect: "none" as const,
  },
  detailsContent: {
    marginTop: "0.75rem",
    padding: "0.75rem",
    background: "white",
    borderRadius: "6px",
    fontSize: "0.8rem",
  },
  handleText: {
    wordBreak: "break-all" as const,
    color: "#718096",
    marginBottom: "0.5rem",
    fontFamily: "monospace",
  },
  errorText: {
    color: "#f56565",
    fontSize: "0.9rem",
    marginTop: "1rem",
    padding: "0.75rem",
    background: "rgba(245, 101, 101, 0.1)",
    borderRadius: "6px",
  },
};