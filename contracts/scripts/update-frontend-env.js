const fs = require('fs');
const path = require('path');

async function main() {
  console.log('🔄 Updating frontend environment variables...');
  
  try {
    // Read the deployment artifacts
    const deploymentPath = path.join(__dirname, '../deployments/localhost');
    const orderManagerPath = path.join(deploymentPath, 'OrderManager.json');
    const escrowVaultPath = path.join(deploymentPath, 'EscrowVault.json');
    
    // Check if deployment files exist
    if (!fs.existsSync(orderManagerPath)) {
      console.error('❌ OrderManager deployment not found.');
      console.log('Please deploy contracts first by running:');
      console.log('  pnpm run deploy:local');
      console.log('  or');
      console.log('  pnpm run deploy-and-update');
      process.exit(1);
    }
    
    if (!fs.existsSync(escrowVaultPath)) {
      console.error('❌ EscrowVault deployment not found.');
      console.log('Please deploy contracts first by running:');
      console.log('  pnpm run deploy:local');
      console.log('  or');
      console.log('  pnpm run deploy-and-update');
      process.exit(1);
    }
    
    // Read deployment data
    const orderManagerData = JSON.parse(fs.readFileSync(orderManagerPath, 'utf8'));
    const escrowVaultData = JSON.parse(fs.readFileSync(escrowVaultPath, 'utf8'));
    
    const orderManagerAddress = orderManagerData.address;
    const escrowVaultAddress = escrowVaultData.address;
    
    console.log('📋 Contract addresses:');
    console.log(`   OrderManager: ${orderManagerAddress}`);
    console.log(`   EscrowVault:  ${escrowVaultAddress}`);
    
    // Frontend env file path
    const frontendEnvPath = path.join(__dirname, '../../frontend/env.local');
    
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
    console.error('❌ Error updating frontend environment:', error.message);
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
