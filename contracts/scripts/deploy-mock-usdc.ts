import { ethers } from "hardhat";
import fs from 'fs';
import path from 'path';

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying MockUSDC with account:", deployer.address);

  const Mock = await ethers.getContractFactory("MockUSDC");
  const mock = await Mock.deploy();
  await mock.waitForDeployment();
  const address = await mock.getAddress();
  console.log("MockUSDC deployed at:", address);

  // Mint 1,000,000 USDC to deployer (6 decimals)
  const amount = ethers.parseUnits("1000000", 6);
  const tx = await mock.mint(deployer.address, amount);
  await tx.wait();
  console.log("Minted 1,000,000 USDC to:", deployer.address);

  // Write to frontend env (optional)
  const frontendEnv = path.resolve(__dirname, '../../frontend/.env');
  try {
    let content = '';
    if (fs.existsSync(frontendEnv)) content = fs.readFileSync(frontendEnv, 'utf8');
    const line = `NEXT_PUBLIC_USDC_ADDRESS=${address}`;
    const replaced = content.includes('NEXT_PUBLIC_USDC_ADDRESS')
      ? content.replace(/NEXT_PUBLIC_USDC_ADDRESS=.*/g, line)
      : content + (content.endsWith('\n') ? '' : '\n') + line + '\n';
    fs.writeFileSync(frontendEnv, replaced);
    console.log('Updated frontend .env with USDC address');
  } catch (e) {
    console.log('Could not update frontend env automatically, address:', address);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


