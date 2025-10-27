import { promises as fs } from "fs";
import path from "path";

async function main() {
  const artifactsDir = path.resolve(__dirname, "../artifacts/contracts/WeatherDiary.sol");
  const outDir = path.resolve(__dirname, "../../frontend/abi");
  const factoryJson = path.join(artifactsDir, "WeatherDiary.json");

  await fs.mkdir(outDir, { recursive: true });

  const json = JSON.parse(await fs.readFile(factoryJson, "utf8"));
  const abi = json.abi;
  const outFile = path.join(outDir, "WeatherDiaryABI.ts");

  await fs.writeFile(
    outFile,
    `export const WeatherDiaryABI = ${JSON.stringify({ abi }, null, 2)} as const;\n`
  );

  // 如果存在部署地址，导出地址映射，供前端查找
  const deploymentsDir = path.resolve(__dirname, "../deployments");
  try {
    const networks = await fs.readdir(deploymentsDir);
    const mapping: Record<string, { address: string; chainId?: number; chainName?: string }> = {};
    for (const net of networks) {
      const f = path.join(deploymentsDir, net, "WeatherDiary.json");
      try {
        const deployed = JSON.parse(await fs.readFile(f, "utf8"));
        mapping[net] = { address: deployed.address };
      } catch {}
    }
    const addrOut = path.join(outDir, "WeatherDiaryAddresses.ts");
    await fs.writeFile(
      addrOut,
      `export const WeatherDiaryAddresses = ${JSON.stringify(mapping, null, 2)} as const;\n`
    );
  } catch {}
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


