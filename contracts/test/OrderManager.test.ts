import { expect } from "chai";
import { ethers } from "hardhat";
import { OrderManager } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("OrderManager", function () {
  let orderManager: OrderManager;
  let owner: SignerWithAddress;
  let sender: SignerWithAddress;
  let courier: SignerWithAddress;
  let token: SignerWithAddress; // Mock token address

  beforeEach(async function () {
    [owner, sender, courier, token] = await ethers.getSigners();

    const OrderManager = await ethers.getContractFactory("OrderManager");
    orderManager = await OrderManager.deploy();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await orderManager.owner()).to.equal(owner.address);
    });

    it("Should start with 0 orders", async function () {
      expect(await orderManager.getOrderCount()).to.equal(0);
    });
  });

  describe("Order Creation", function () {
    it("Should create a new order", async function () {
      const amount = ethers.parseEther("100");
      const originHash = ethers.keccak256(ethers.toUtf8Bytes("Origin"));
      const destinationHash = ethers.keccak256(ethers.toUtf8Bytes("Destination"));
      const expireAt = BigInt(Math.floor(Date.now() / 1000) + 3600); // 1 hour from now

      await expect(
        orderManager.connect(sender).createOrder(
          token.address,
          amount,
          originHash,
          destinationHash,
          expireAt
        )
      )
        .to.emit(orderManager, "OrderCreated")
        .withArgs(1, sender.address, token.address, amount, originHash, destinationHash, expireAt);

      expect(await orderManager.getOrderCount()).to.equal(1);
    });

    it("Should reject order with zero amount", async function () {
      const originHash = ethers.keccak256(ethers.toUtf8Bytes("Origin"));
      const destinationHash = ethers.keccak256(ethers.toUtf8Bytes("Destination"));
      const expireAt = BigInt(Math.floor(Date.now() / 1000) + 3600);

      await expect(
        orderManager.connect(sender).createOrder(
          token.address,
          0,
          originHash,
          destinationHash,
          expireAt
        )
      ).to.be.revertedWith("OrderManager: Amount must be greater than 0");
    });

    it("Should reject order with past expiration", async function () {
      const amount = ethers.parseEther("100");
      const originHash = ethers.keccak256(ethers.toUtf8Bytes("Origin"));
      const destinationHash = ethers.keccak256(ethers.toUtf8Bytes("Destination"));
      const expireAt = BigInt(Math.floor(Date.now() / 1000) - 3600); // 1 hour ago

      await expect(
        orderManager.connect(sender).createOrder(
          token.address,
          amount,
          originHash,
          destinationHash,
          expireAt
        )
      ).to.be.revertedWith("OrderManager: Invalid expiration time");
    });
  });

  describe("Order Acceptance", function () {
    let orderId: bigint;

    beforeEach(async function () {
      const amount = ethers.parseEther("100");
      const originHash = ethers.keccak256(ethers.toUtf8Bytes("Origin"));
      const destinationHash = ethers.keccak256(ethers.toUtf8Bytes("Destination"));
      const expireAt = BigInt(Math.floor(Date.now() / 1000) + 3600);

      const tx = await orderManager.connect(sender).createOrder(
        token.address,
        amount,
        originHash,
        destinationHash,
        expireAt
      );
      const receipt = await tx.wait();
      orderId = 1n; // First order
    });

    it("Should allow courier to accept order", async function () {
      await expect(
        orderManager.connect(courier).acceptOrder(orderId)
      )
        .to.emit(orderManager, "OrderAccepted")
        .withArgs(orderId, courier.address, await ethers.provider.getBlock("latest"));

      const order = await orderManager.getOrder(orderId);
      expect(order.courier).to.equal(courier.address);
      expect(order.status).to.equal(1); // Accepted
    });

    it("Should not allow sender to accept own order", async function () {
      await expect(
        orderManager.connect(sender).acceptOrder(orderId)
      ).to.be.revertedWith("OrderManager: Sender cannot accept own order");
    });
  });

  describe("Access Control", function () {
    it("Should allow owner to pause contract", async function () {
      await orderManager.pause();
      expect(await orderManager.paused()).to.be.true;
    });

    it("Should not allow non-owner to pause contract", async function () {
      await expect(
        orderManager.connect(sender).pause()
      ).to.be.revertedWith("Ownable: caller is not the owner");
    });
  });
});
