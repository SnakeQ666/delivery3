const { ethers } = require("hardhat");

async function main() {
  // Get the contract
  const orderManagerAddress = "0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9";
  const OrderManager = await ethers.getContractFactory("OrderManager");
  const orderManager = OrderManager.attach(orderManagerAddress);

  // Get signer
  const [signer] = await ethers.getSigners();
  console.log("Using account:", signer.address);

  // Check if contract is paused
  try {
    const isPaused = await orderManager.paused();
    console.log("Contract paused:", isPaused);
  } catch (error) {
    console.log("Error checking pause status:", error.message);
  }

  // Test parameters
  const originHash = "0x267c7062e3d97f470e6c0b600a47e78869b992b8edd48ea091a4baef39c417de";
  const destinationHash = "0xe6e67fa0917f7cdeaae4d3e82cdb88588ae1edee5e39ed35e8b977ba6934cc2c";
  const expireAt = 1759527600; // This is in the future
  const amount = ethers.utils.parseEther("0.01"); // 0.01 ETH

  console.log("Test parameters:");
  console.log("Origin hash:", originHash);
  console.log("Destination hash:", destinationHash);
  console.log("Expire at:", expireAt);
  console.log("Amount:", ethers.utils.formatEther(amount), "ETH");

  // Check current timestamp
  const currentTime = Math.floor(Date.now() / 1000);
  console.log("Current timestamp:", currentTime);
  console.log("Expire timestamp:", expireAt);
  console.log("Is expire in future:", expireAt > currentTime);

  try {
    // Try to create order
    console.log("Attempting to create order...");
    const tx = await orderManager.createOrderWithETH(
      originHash,
      destinationHash,
      expireAt,
      { value: amount }
    );
    
    console.log("Transaction hash:", tx.hash);
    const receipt = await tx.wait();
    console.log("Transaction confirmed in block:", receipt.blockNumber);
    
    // Get the order ID from events
    const event = receipt.events.find(e => e.event === "OrderCreated");
    if (event) {
      console.log("Order created with ID:", event.args.orderId.toString());
    }
    
  } catch (error) {
    console.error("Error creating order:", error.message);
    
    // Try to get more details about the error
    if (error.data) {
      console.log("Error data:", error.data);
    }
    if (error.reason) {
      console.log("Error reason:", error.reason);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
