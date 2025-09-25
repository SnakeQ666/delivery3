#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Parse command line arguments
const args = process.argv.slice(2);
const network = args[0] || 'localhost';
const skipDeploy = args.includes('--skip-deploy');
const skipUpdate = args.includes('--skip-update');

console.log('🚀 Delivery3 Contract Deployment & Frontend Update');
console.log('==================================================');
console.log(`Network: ${network}`);
console.log(`Skip Deploy: ${skipDeploy}`);
console.log(`Skip Update: ${skipUpdate}`);
console.log('');

try {
  // Step 1: Deploy contracts (if not skipped)
  if (!skipDeploy) {
    console.log('📦 Deploying contracts...');
    execSync(`pnpm hardhat run scripts/deploy.ts --network ${network}`, { 
      stdio: 'inherit',
      cwd: __dirname + '/..'
    });
    console.log('✅ Contracts deployed successfully!\n');
  } else {
    console.log('⏭️  Skipping contract deployment\n');
  }

  // Step 2: Update frontend environment (if not skipped)
  if (!skipUpdate) {
    console.log('🔄 Updating frontend environment variables...');
    execSync('node scripts/update-frontend-env.js', { 
      stdio: 'inherit',
      cwd: __dirname + '/..'
    });
    console.log('✅ Frontend environment updated successfully!\n');
  } else {
    console.log('⏭️  Skipping frontend update\n');
  }

  // Step 3: Show next steps
  console.log('🎉 Deployment and update completed!');
  console.log('');
  console.log('Next steps:');
  console.log('1. Start your local blockchain node (if using localhost):');
  console.log('   pnpm run node');
  console.log('');
  console.log('2. Start your frontend development server:');
  console.log('   cd ../frontend && pnpm run dev');
  console.log('');
  console.log('3. Start your backend server (optional):');
  console.log('   cd ../backend && pnpm run dev');
  console.log('');

} catch (error) {
  console.error('❌ Error during deployment/update:', error.message);
  process.exit(1);
}
