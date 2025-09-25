// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title EscrowVault
 * @dev Handles payment escrow and release for delivery orders
 */
contract EscrowVault is ReentrancyGuard, Ownable, Pausable {
    using SafeERC20 for IERC20;
    
    // Escrow structure
    struct Escrow {
        uint256 orderId;
        address sender;
        address courier;
        address token;
        uint256 amount;
        uint256 platformFee;
        uint256 courierAmount;
        bool isActive;
        uint256 createdAt;
        uint256 releasedAt;
    }
    
    // State variables
    mapping(uint256 => Escrow) public escrows;
    mapping(address => uint256[]) public userEscrows;
    
    uint256 public platformFeeRate = 250; // 2.5% (250 basis points)
    uint256 public constant BASIS_POINTS = 10000;
    
    // Events
    event EscrowCreated(
        uint256 indexed orderId,
        address indexed sender,
        address token,
        uint256 amount,
        uint256 platformFee
    );
    
    event PaymentReleased(
        uint256 indexed orderId,
        address indexed courier,
        uint256 amount,
        uint256 timestamp
    );
    
    event PaymentRefunded(
        uint256 indexed orderId,
        address indexed sender,
        uint256 amount,
        uint256 timestamp
    );
    
    event PlatformFeeCollected(
        uint256 indexed orderId,
        uint256 amount,
        uint256 timestamp
    );
    
    event PlatformFeeRateUpdated(
        uint256 oldRate,
        uint256 newRate,
        uint256 timestamp
    );
    
    // Modifiers
    modifier onlyOrderManager() {
        require(
            msg.sender == owner() || msg.sender == address(0), // Allow owner and OrderManager
            "EscrowVault: Only OrderManager can call this function"
        );
        _;
    }
    
    modifier escrowExists(uint256 orderId) {
        require(escrows[orderId].orderId != 0, "EscrowVault: Escrow does not exist");
        _;
    }
    
    modifier escrowActive(uint256 orderId) {
        require(escrows[orderId].isActive, "EscrowVault: Escrow is not active");
        _;
    }
    
    // Constructor
    constructor() Ownable(msg.sender) {}
    
    /**
     * @dev Create escrow for an order
     * @param orderId ID of the order
     * @param sender Address of the sender
     * @param courier Address of the courier
     * @param token ERC-20 token address
     * @param amount Order amount
     */
    function createEscrow(
        uint256 orderId,
        address sender,
        address courier,
        address token,
        uint256 amount
    ) external onlyOrderManager {
        require(escrows[orderId].orderId == 0, "EscrowVault: Escrow already exists");
        require(token != address(0), "EscrowVault: Invalid token address");
        require(amount > 0, "EscrowVault: Amount must be greater than 0");
        
        uint256 platformFee = (amount * platformFeeRate) / BASIS_POINTS;
        uint256 courierAmount = amount - platformFee;
        
        Escrow memory newEscrow = Escrow({
            orderId: orderId,
            sender: sender,
            courier: courier,
            token: token,
            amount: amount,
            platformFee: platformFee,
            courierAmount: courierAmount,
            isActive: true,
            createdAt: block.timestamp,
            releasedAt: 0
        });
        
        escrows[orderId] = newEscrow;
        userEscrows[sender].push(orderId);
        userEscrows[courier].push(orderId);
        
        emit EscrowCreated(orderId, sender, token, amount, platformFee);
    }
    
    /**
     * @dev Deposit tokens into escrow
     * @param orderId ID of the order
     * @param amount Amount to deposit
     */
    function deposit(uint256 orderId, uint256 amount) 
        external 
        nonReentrant 
        whenNotPaused 
        escrowExists(orderId)
        escrowActive(orderId)
    {
        Escrow storage escrow = escrows[orderId];
        require(msg.sender == escrow.sender, "EscrowVault: Only sender can deposit");
        require(amount == escrow.amount, "EscrowVault: Amount mismatch");
        
        IERC20(escrow.token).safeTransferFrom(msg.sender, address(this), amount);
    }
    
    /**
     * @dev Release payment to courier
     * @param orderId ID of the order
     */
    function releaseToCourier(uint256 orderId) 
        external 
        nonReentrant 
        whenNotPaused 
        escrowExists(orderId)
        escrowActive(orderId)
        onlyOrderManager
    {
        Escrow storage escrow = escrows[orderId];
        require(escrow.courier != address(0), "EscrowVault: No courier assigned");
        
        // Transfer platform fee to owner
        if (escrow.platformFee > 0) {
            IERC20(escrow.token).safeTransfer(owner(), escrow.platformFee);
            emit PlatformFeeCollected(orderId, escrow.platformFee, block.timestamp);
        }
        
        // Transfer courier amount
        if (escrow.courierAmount > 0) {
            IERC20(escrow.token).safeTransfer(escrow.courier, escrow.courierAmount);
        }
        
        escrow.isActive = false;
        escrow.releasedAt = block.timestamp;
        
        emit PaymentReleased(orderId, escrow.courier, escrow.courierAmount, block.timestamp);
    }
    
    /**
     * @dev Refund payment to sender
     * @param orderId ID of the order
     */
    function refundToSender(uint256 orderId) 
        external 
        nonReentrant 
        whenNotPaused 
        escrowExists(orderId)
        escrowActive(orderId)
        onlyOrderManager
    {
        Escrow storage escrow = escrows[orderId];
        
        // Refund full amount to sender
        IERC20(escrow.token).safeTransfer(escrow.sender, escrow.amount);
        
        escrow.isActive = false;
        escrow.releasedAt = block.timestamp;
        
        emit PaymentRefunded(orderId, escrow.sender, escrow.amount, block.timestamp);
    }
    
    /**
     * @dev Get escrow details
     * @param orderId ID of the order
     */
    function getEscrow(uint256 orderId) external view returns (Escrow memory) {
        return escrows[orderId];
    }
    
    /**
     * @dev Get user's escrows
     * @param user User address
     */
    function getUserEscrows(address user) external view returns (uint256[] memory) {
        return userEscrows[user];
    }
    
    /**
     * @dev Update platform fee rate (owner only)
     * @param newRate New fee rate in basis points
     */
    function updatePlatformFeeRate(uint256 newRate) external onlyOwner {
        require(newRate <= 1000, "EscrowVault: Fee rate too high (max 10%)");
        
        uint256 oldRate = platformFeeRate;
        platformFeeRate = newRate;
        
        emit PlatformFeeRateUpdated(oldRate, newRate, block.timestamp);
    }
    
    /**
     * @dev Withdraw platform fees (owner only)
     * @param token Token address to withdraw
     * @param amount Amount to withdraw
     */
    function withdrawPlatformFees(address token, uint256 amount) external onlyOwner {
        require(token != address(0), "EscrowVault: Invalid token address");
        require(amount > 0, "EscrowVault: Amount must be greater than 0");
        
        IERC20(token).safeTransfer(owner(), amount);
    }
    
    /**
     * @dev Pause contract (emergency only)
     */
    function pause() external onlyOwner {
        _pause();
    }
    
    /**
     * @dev Unpause contract
     */
    function unpause() external onlyOwner {
        _unpause();
    }
    
    /**
     * @dev Emergency withdraw (owner only)
     */
    function emergencyWithdraw(address token) external onlyOwner {
        uint256 balance = IERC20(token).balanceOf(address(this));
        require(balance > 0, "EscrowVault: No balance to withdraw");
        
        IERC20(token).safeTransfer(owner(), balance);
    }
}
