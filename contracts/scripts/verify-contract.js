const { ethers } = require("hardhat");

async function main() {
  const contractAddress = "0x0165878A594ca255338adfa4d48449f69242Eb8F";
  
  console.log("🔍 Verifying contract at address:", contractAddress);
  
  try {
    // Get the contract
    const OrderManager = await ethers.getContractFactory("OrderManager");
    const contract = OrderManager.attach(contractAddress);
    
    // Test basic functions
    console.log("\n📋 Testing contract functions:");
    
    // Test getOrderCount
    try {
      const orderCount = await contract.getOrderCount();
      console.log("✅ getOrderCount():", orderCount.toString());
    } catch (error) {
      console.log("❌ getOrderCount() failed:", error.message);
    }
    
    // Test getUserOrders with a test address
    try {
      const testAddress = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
      const userOrders = await contract.getUserOrders(testAddress);
      console.log("✅ getUserOrders():", userOrders);
    } catch (error) {
      console.log("❌ getUserOrders() failed:", error.message);
    }
    
    // Test if contract is paused
    try {
      const isPaused = await contract.paused();
      console.log("✅ paused():", isPaused);
    } catch (error) {
      console.log("❌ paused() failed:", error.message);
    }
    
    // Test owner
    try {
      const owner = await contract.owner();
      console.log("✅ owner():", owner);
    } catch (error) {
      console.log("❌ owner() failed:", error.message);
    }
    
  } catch (error) {
    console.error("❌ Contract verification failed:", error.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
