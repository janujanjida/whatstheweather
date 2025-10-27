import { promises as fs } from 'fs';
import path from 'path';

async function main() {
  const backendArtifacts = path.resolve(process.cwd(), '../backend/artifacts/contracts/WeatherDiary.sol/WeatherDiary.json');
  const outDir = path.resolve(process.cwd(), './abi');
  await fs.mkdir(outDir, { recursive: true });
  const json = JSON.parse(await fs.readFile(backendArtifacts, 'utf8'));
  await fs.writeFile(path.join(outDir, 'WeatherDiaryABI.ts'), `export const WeatherDiaryABI = ${JSON.stringify({ abi: json.abi }, null, 2)} as const;\n`);
  // copy addresses if any from backend deployments
  const depDir = path.resolve(process.cwd(), '../backend/deployments');
  try {
    const nets = await fs.readdir(depDir);
    const mapping = {};
    for (const n of nets) {
      try {
        const dj = JSON.parse(await fs.readFile(path.join(depDir, n, 'WeatherDiary.json'), 'utf8'));
        mapping[n] = { address: dj.address };
      } catch {}
    }
    await fs.writeFile(path.join(outDir, 'WeatherDiaryAddresses.ts'), `export const WeatherDiaryAddresses = ${JSON.stringify(mapping, null, 2)} as const;\n`);
  } catch {}
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


