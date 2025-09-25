import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);
  console.log("Account balance:", (await deployer.provider?.getBalance(deployer.address))?.toString());

  // Deploy OrderManager
  const OrderManager = await ethers.getContractFactory("OrderManager");
  const orderManager = await OrderManager.deploy();
  await orderManager.waitForDeployment();
  const orderManagerAddress = await orderManager.getAddress();
  console.log("OrderManager deployed to:", orderManagerAddress);

  // Deploy EscrowVault
  const EscrowVault = await ethers.getContractFactory("EscrowVault");
  const escrowVault = await EscrowVault.deploy();
  await escrowVault.waitForDeployment();
  const escrowVaultAddress = await escrowVault.getAddress();
  console.log("EscrowVault deployed to:", escrowVaultAddress);

  // Set OrderManager as authorized caller for EscrowVault
  await escrowVault.transferOwnership(orderManagerAddress);
  console.log("EscrowVault ownership transferred to OrderManager");

  console.log("\nDeployment Summary:");
  console.log("===================");
  console.log("OrderManager:", orderManagerAddress);
  console.log("EscrowVault:", escrowVaultAddress);
  console.log("Network:", (await ethers.provider.getNetwork()).name);
  console.log("Deployer:", deployer.address);

  // Save deployment info for frontend/backend
  const deploymentInfo = {
    network: (await ethers.provider.getNetwork()).name,
    contracts: {
      OrderManager: orderManagerAddress,
      EscrowVault: escrowVaultAddress,
    },
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
  };

  console.log("\nDeployment info for configuration:");
  console.log(JSON.stringify(deploymentInfo, null, 2));

  // Save deployment info to file
  const fs = require('fs');
  const path = require('path');
  
  const deploymentDir = path.join(__dirname, '../deployments/localhost');
  if (!fs.existsSync(deploymentDir)) {
    fs.mkdirSync(deploymentDir, { recursive: true });
  }
  
  // Save OrderManager deployment info
  const orderManagerDeployment = {
    address: orderManagerAddress,
    abi: OrderManager.interface.format('json'),
    transactionHash: (await orderManager.deploymentTransaction()?.hash) || '',
    blockNumber: await orderManager.deploymentTransaction()?.blockNumber || 0,
    network: (await ethers.provider.getNetwork()).name,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
  };
  
  // Save EscrowVault deployment info
  const escrowVaultDeployment = {
    address: escrowVaultAddress,
    abi: EscrowVault.interface.format('json'),
    transactionHash: (await escrowVault.deploymentTransaction()?.hash) || '',
    blockNumber: await escrowVault.deploymentTransaction()?.blockNumber || 0,
    network: (await ethers.provider.getNetwork()).name,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
  };
  
  fs.writeFileSync(
    path.join(deploymentDir, 'OrderManager.json'),
    JSON.stringify(orderManagerDeployment, null, 2)
  );
  
  fs.writeFileSync(
    path.join(deploymentDir, 'EscrowVault.json'),
    JSON.stringify(escrowVaultDeployment, null, 2)
  );
  
  console.log(`\n📁 Deployment info saved to: ${deploymentDir}`);

  // Update frontend environment variables directly
  console.log("\n🔄 Updating frontend environment variables...");
  try {
    const frontendEnvPath = path.join(__dirname, '../../frontend/.env');
    
    // Read existing env file or create default content
    let envContent = '';
    if (fs.existsSync(frontendEnvPath)) {
      envContent = fs.readFileSync(frontendEnvPath, 'utf8');
    } else {
      envContent = `# Contract Addresses (from deployment)
NEXT_PUBLIC_ORDER_MANAGER_ADDRESS=
NEXT_PUBLIC_ESCROW_VAULT_ADDRESS=

# WalletConnect Project ID (you can get this from https://cloud.walletconnect.com/)
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your_walletconnect_project_id

# Backend API URL
NEXT_PUBLIC_API_URL=http://localhost:3001/api
`;
    }
    
    // Update contract addresses
    envContent = envContent.replace(
      /NEXT_PUBLIC_ORDER_MANAGER_ADDRESS=.*/,
      `NEXT_PUBLIC_ORDER_MANAGER_ADDRESS=${orderManagerAddress}`
    );
    
    envContent = envContent.replace(
      /NEXT_PUBLIC_ESCROW_VAULT_ADDRESS=.*/,
      `NEXT_PUBLIC_ESCROW_VAULT_ADDRESS=${escrowVaultAddress}`
    );
    
    // Write updated env file
    fs.writeFileSync(frontendEnvPath, envContent);
    
    console.log('✅ Frontend environment variables updated successfully!');
    console.log(`📁 Updated file: ${frontendEnvPath}`);
    
    // Also update the web3.ts file with the new addresses
    const web3Path = path.join(__dirname, '../../frontend/lib/web3.ts');
    if (fs.existsSync(web3Path)) {
      let web3Content = fs.readFileSync(web3Path, 'utf8');
      
      // Update the default addresses in web3.ts
      web3Content = web3Content.replace(
        /orderManager: process\.env\.NEXT_PUBLIC_ORDER_MANAGER_ADDRESS \|\| '[^']*'/,
        `orderManager: process.env.NEXT_PUBLIC_ORDER_MANAGER_ADDRESS || '${orderManagerAddress}'`
      );
      
      web3Content = web3Content.replace(
        /escrowVault: process\.env\.NEXT_PUBLIC_ESCROW_VAULT_ADDRESS \|\| '[^']*'/,
        `escrowVault: process.env.NEXT_PUBLIC_ESCROW_VAULT_ADDRESS || '${escrowVaultAddress}'`
      );
      
      fs.writeFileSync(web3Path, web3Content);
      console.log('✅ web3.ts file updated with new addresses!');
    }
    
    console.log('\n🚀 Next steps:');
    console.log('   1. Restart your frontend development server');
    console.log('   2. The new contract addresses will be automatically loaded');
    
  } catch (error) {
    console.warn('⚠️  Failed to update frontend environment automatically:', error.message);
    console.log('Please update manually:');
    console.log(`   OrderManager: ${orderManagerAddress}`);
    console.log(`   EscrowVault:  ${escrowVaultAddress}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
