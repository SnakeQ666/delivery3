// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title OrderManager
 * @dev Manages delivery orders with state transitions and events
 */
contract OrderManager is ReentrancyGuard, Ownable, Pausable {
    using SafeERC20 for IERC20;
    
    // Order status enum
    enum OrderStatus {
        Created,        // 0: Order created, waiting for courier
        Accepted,       // 1: Order accepted by courier
        InTransit,      // 2: Package picked up, in transit
        Delivered,      // 3: Package delivered, waiting confirmation
        Completed,      // 4: Order completed, payment released
        Refunded,       // 5: Order refunded to sender
        Disputed        // 6: Order in dispute
    }
    
    // Order structure
    struct Order {
        uint256 id;
        address sender;
        address courier;
        address token;
        uint256 amount;
        bytes32 originHash;
        bytes32 destinationHash;
        uint64 expireAt;
        OrderStatus status;
        uint256 createdAt;
        uint256 updatedAt;
        uint256 tip;          // optional tip in native token or ERC20 units
    }
    
    // User role enum
    enum UserRole {
        None,      // 0: 未注册用户
        Sender,    // 1: 发送者
        Courier,   // 2: 快递员
        Both       // 3: 既是发送者也是快递员
    }
    
    // Courier profile structure
    struct CourierProfile {
        string name;
        string contactInfo;
        uint256 rating;
        uint256 completedOrders;
        bool isActive;
        uint256 joinedAt;
    }
    
    // Dispute details structure
    struct DisputeDetails {
        string description;
        string[] evidenceHashes;
        uint256 createdAt;
        address initiator;
        bool resolved;
        uint8 resolution; // 0: pending, 1: favor sender, 2: favor courier, 3: partial refund
        string adminReason;
        uint256 resolvedAt;
    }
    
    // State variables
    uint256 private _orderCounter;
    uint256 public platformFeeBps = 200; // 2% by default
    address public feeRecipient;         // defaults to owner
    mapping(uint256 => Order) public orders;
    mapping(address => uint256[]) public userOrders;
    
    // Role management
    mapping(address => UserRole) public userRoles;
    mapping(address => CourierProfile) public courierProfiles;
    mapping(address => uint256[]) public courierOrders; // Orders accepted by courier
    address[] public registeredCouriers;
    
    // Dispute management
    mapping(uint256 => DisputeDetails) public disputeDetails; // orderId => dispute details
    uint256[] public disputedOrders;
    
    // Events
    event OrderCreated(
        uint256 indexed orderId,
        address indexed sender,
        address token,
        uint256 amount,
        bytes32 originHash,
        bytes32 destinationHash,
        uint64 expireAt
    );
    
    event OrderAccepted(
        uint256 indexed orderId,
        address indexed courier,
        uint256 timestamp
    );
    
    event OrderPicked(
        uint256 indexed orderId,
        address indexed courier,
        uint256 timestamp
    );
    
    event OrderDelivered(
        uint256 indexed orderId,
        address indexed courier,
        uint256 timestamp
    );
    
    event OrderCompleted(
        uint256 indexed orderId,
        uint256 timestamp
    );
    
    event OrderRefunded(
        uint256 indexed orderId,
        address indexed sender,
        uint256 timestamp
    );
    
    event OrderDisputed(
        uint256 indexed orderId,
        address indexed initiator,
        uint256 timestamp
    );
    
    // Role management events
    event UserRoleUpdated(
        address indexed user,
        UserRole oldRole,
        UserRole newRole,
        uint256 timestamp
    );
    
    event CourierRegistered(
        address indexed courier,
        string name,
        string contactInfo,
        uint256 timestamp
    );
    
    event CourierProfileUpdated(
        address indexed courier,
        string name,
        string contactInfo,
        uint256 timestamp
    );
    
    event DisputeCreated(
        uint256 indexed orderId,
        address indexed initiator,
        string description,
        uint256 timestamp
    );
    
    event DisputeEvidenceAdded(
        uint256 indexed orderId,
        string evidenceHash,
        uint256 timestamp
    );
    
    event DisputeResolved(
        uint256 indexed orderId,
        uint8 resolution,
        string adminReason,
        uint256 timestamp
    );
    
    // Modifiers
    modifier onlyOrderParticipant(uint256 orderId) {
        Order storage order = orders[orderId];
        require(
            msg.sender == order.sender || msg.sender == order.courier,
            "OrderManager: Not authorized"
        );
        _;
    }
    
    modifier orderExists(uint256 orderId) {
        require(orders[orderId].id != 0, "OrderManager: Order does not exist");
        _;
    }
    
    modifier validStatus(uint256 orderId, OrderStatus expectedStatus) {
        require(
            orders[orderId].status == expectedStatus,
            "OrderManager: Invalid order status"
        );
        _;
    }
    
    modifier onlyAdmin() {
        require(msg.sender == owner(), "OrderManager: Not admin");
        _;
    }
    
    // Constructor
    constructor() Ownable(msg.sender) {
        feeRecipient = msg.sender;
    }

    event SettlementPaid(uint256 indexed orderId, uint256 courierReceived, uint256 platformFee, uint256 tip);
    event PlatformFeeUpdated(uint256 oldFeeBps, uint256 newFeeBps);
    event FeeRecipientUpdated(address oldRecipient, address newRecipient);

    function setPlatformFeeBps(uint256 newFeeBps) external onlyOwner {
        require(newFeeBps <= 1000, "OrderManager: fee too high"); // <=10%
        emit PlatformFeeUpdated(platformFeeBps, newFeeBps);
        platformFeeBps = newFeeBps;
    }

    function setFeeRecipient(address newRecipient) external onlyOwner {
        require(newRecipient != address(0), "OrderManager: zero address");
        emit FeeRecipientUpdated(feeRecipient, newRecipient);
        feeRecipient = newRecipient;
    }
    
    /**
     * @dev Create a new delivery order
     * @param token ERC-20 token address for payment
     * @param amount Order amount in token units
     * @param originHash Hash of origin location data
     * @param destinationHash Hash of destination location data
     * @param expireAt Expiration timestamp
     */
    function createOrder(
        address token,
        uint256 amount,
        bytes32 originHash,
        bytes32 destinationHash,
        uint64 expireAt
    ) external whenNotPaused returns (uint256) {
        require(token != address(0), "OrderManager: Invalid token address");
        require(amount > 0, "OrderManager: Amount must be greater than 0");
        require(expireAt > block.timestamp, "OrderManager: Invalid expiration time");
        
        // Transfer ERC20 tokens from sender to this contract
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        
        _orderCounter++;
        uint256 orderId = _orderCounter;
        
        Order memory newOrder = Order({
            id: orderId,
            sender: msg.sender,
            courier: address(0),
            token: token,
            amount: amount,
            originHash: originHash,
            destinationHash: destinationHash,
            expireAt: expireAt,
            status: OrderStatus.Created,
            createdAt: block.timestamp,
            updatedAt: block.timestamp,
            tip: 0
        });
        
        orders[orderId] = newOrder;
        userOrders[msg.sender].push(orderId);
        
        emit OrderCreated(
            orderId,
            msg.sender,
            token,
            amount,
            originHash,
            destinationHash,
            expireAt
        );
        
        return orderId;
    }
    
    /**
     * @dev Create an order with native ETH payment
     * @param originHash Hash of origin location
     * @param destinationHash Hash of destination location
     * @param expireAt Expiration timestamp
     * @return orderId ID of the created order
     */
    function createOrderWithETH(
        bytes32 originHash,
        bytes32 destinationHash,
        uint64 expireAt
    ) external payable whenNotPaused returns (uint256) {
        require(msg.value > 0, "OrderManager: ETH amount must be greater than 0");
        require(expireAt > block.timestamp, "OrderManager: Invalid expiration time");
        
        _orderCounter++;
        uint256 orderId = _orderCounter;
        
        Order memory newOrder = Order({
            id: orderId,
            sender: msg.sender,
            courier: address(0),
            token: address(0), // address(0) represents native ETH
            amount: msg.value,
            originHash: originHash,
            destinationHash: destinationHash,
            expireAt: expireAt,
            status: OrderStatus.Created,
            createdAt: block.timestamp,
            updatedAt: block.timestamp,
            tip: 0
        });
        
        orders[orderId] = newOrder;
        userOrders[msg.sender].push(orderId);
        
        // Update user role to Sender if not already registered
        _updateUserRole(msg.sender, UserRole.Sender);
        
        // ETH is automatically held in this contract as escrow
        // No need to transfer to external vault for now
        
        emit OrderCreated(
            orderId,
            msg.sender,
            address(0), // ETH
            msg.value,
            originHash,
            destinationHash,
            expireAt
        );
        
        return orderId;
    }

    /**
     * @dev Create order with ETH and tip for courier
     */
    function createOrderWithETHAndTip(
        bytes32 originHash,
        bytes32 destinationHash,
        uint64 expireAt,
        uint256 tip
    ) external payable whenNotPaused returns (uint256) {
        require(msg.value > tip && tip >= 0, "OrderManager: invalid tip/amount");
        require(expireAt > block.timestamp, "OrderManager: Invalid expiration time");
        _orderCounter++;
        uint256 orderId = _orderCounter;

        uint256 amountOnly = msg.value - tip;
        Order memory newOrder = Order({
            id: orderId,
            sender: msg.sender,
            courier: address(0),
            token: address(0),
            amount: amountOnly,
            originHash: originHash,
            destinationHash: destinationHash,
            expireAt: expireAt,
            status: OrderStatus.Created,
            createdAt: block.timestamp,
            updatedAt: block.timestamp,
            tip: tip
        });
        orders[orderId] = newOrder;
        userOrders[msg.sender].push(orderId);
        _updateUserRole(msg.sender, UserRole.Sender);
        emit OrderCreated(orderId, msg.sender, address(0), amountOnly, originHash, destinationHash, expireAt);
        return orderId;
    }
    
    /**
     * @dev Accept an order by a courier
     * @param orderId ID of the order to accept
     */
    function acceptOrder(uint256 orderId) 
        external 
        whenNotPaused 
        orderExists(orderId)
        validStatus(orderId, OrderStatus.Created)
    {
        Order storage order = orders[orderId];
        require(msg.sender != order.sender, "OrderManager: Sender cannot accept own order");
        require(block.timestamp < order.expireAt, "OrderManager: Order expired");
        
        order.courier = msg.sender;
        order.status = OrderStatus.Accepted;
        order.updatedAt = block.timestamp;
        
        userOrders[msg.sender].push(orderId);
        courierOrders[msg.sender].push(orderId);
        
        // Update user role to Courier if not already registered
        _updateUserRole(msg.sender, UserRole.Courier);
        
        emit OrderAccepted(orderId, msg.sender, block.timestamp);
    }
    
    /**
     * @dev Mark order as picked up (in transit)
     * @param orderId ID of the order
     */
    function markPicked(uint256 orderId) 
        external 
        whenNotPaused 
        orderExists(orderId)
        validStatus(orderId, OrderStatus.Accepted)
        onlyOrderParticipant(orderId)
    {
        Order storage order = orders[orderId];
        require(msg.sender == order.courier, "OrderManager: Only courier can mark picked");
        
        order.status = OrderStatus.InTransit;
        order.updatedAt = block.timestamp;
        
        emit OrderPicked(orderId, msg.sender, block.timestamp);
    }
    
    /**
     * @dev Mark order as delivered
     * @param orderId ID of the order
     */
    function markDelivered(uint256 orderId) 
        external 
        whenNotPaused 
        orderExists(orderId)
        validStatus(orderId, OrderStatus.InTransit)
        onlyOrderParticipant(orderId)
    {
        Order storage order = orders[orderId];
        require(msg.sender == order.courier, "OrderManager: Only courier can mark delivered");
        
        order.status = OrderStatus.Delivered;
        order.updatedAt = block.timestamp;
        
        emit OrderDelivered(orderId, msg.sender, block.timestamp);
    }
    
    /**
     * @dev Complete order (called by sender or automatically after timeout)
     * @param orderId ID of the order
     */
    function completeOrder(uint256 orderId) 
        external 
        whenNotPaused 
        orderExists(orderId)
        validStatus(orderId, OrderStatus.Delivered)
        onlyOrderParticipant(orderId)
    {
        Order storage order = orders[orderId];
        require(msg.sender == order.sender, "OrderManager: Only sender can complete order");
        
        order.status = OrderStatus.Completed;
        order.updatedAt = block.timestamp;

        // Settlement for both ETH and ERC20 tokens
        if (order.token == address(0)) {
            // Native ETH settlement
            uint256 fee = (order.amount * platformFeeBps) / 10000;
            uint256 toCourier = order.amount - fee + order.tip;
            (bool s1,) = payable(order.courier).call{value: toCourier}("");
            require(s1, "OrderManager: payout to courier failed");
            if (fee > 0) {
                (bool s2,) = payable(feeRecipient).call{value: fee}("");
                require(s2, "OrderManager: fee transfer failed");
            }
            emit SettlementPaid(orderId, toCourier, fee, order.tip);
        } else {
            // ERC20 token settlement
            uint256 fee = (order.amount * platformFeeBps) / 10000;
            uint256 toCourier = order.amount - fee;
            
            // Transfer to courier
            IERC20(order.token).safeTransfer(order.courier, toCourier);
            
            // Transfer platform fee
            if (fee > 0) {
                IERC20(order.token).safeTransfer(feeRecipient, fee);
            }
            
            // Transfer tip in ETH if any
            if (order.tip > 0) {
                (bool success,) = payable(order.courier).call{value: order.tip}("");
                require(success, "OrderManager: tip transfer failed");
            }
            
            emit SettlementPaid(orderId, toCourier, fee, order.tip);
        }
        emit OrderCompleted(orderId, block.timestamp);
    }
    
    /**
     * @dev Cancel order by sender before it is accepted
     * @param orderId ID of the order
     */
    function cancelOrder(uint256 orderId)
        external
        whenNotPaused
        orderExists(orderId)
        validStatus(orderId, OrderStatus.Created)
    {
        Order storage order = orders[orderId];
        require(msg.sender == order.sender, "OrderManager: Only sender can cancel");
        
        order.status = OrderStatus.Refunded;
        order.updatedAt = block.timestamp;

        // Refund funds
        if (order.token == address(0)) {
            uint256 refundAmount = order.amount + order.tip;
            (bool s,) = payable(order.sender).call{value: refundAmount}("");
            require(s, "OrderManager: refund failed");
        }
        emit OrderRefunded(orderId, order.sender, block.timestamp);
    }
    
    /**
     * @dev Refund order to sender (for order participants to cancel/refund)
     * @param orderId ID of the order
     */
    function refundOrder(uint256 orderId) 
        external 
        whenNotPaused 
        orderExists(orderId)
        onlyOrderParticipant(orderId)
    {
        Order storage order = orders[orderId];
        require(
            order.status == OrderStatus.Created || 
            order.status == OrderStatus.Accepted ||
            order.status == OrderStatus.Disputed,
            "OrderManager: Cannot refund in current status"
        );
        
        order.status = OrderStatus.Refunded;
        order.updatedAt = block.timestamp;

        if (order.token == address(0)) {
            // ETH refund
            uint256 refundAmount = order.amount + order.tip;
            (bool s,) = payable(order.sender).call{value: refundAmount}("");
            require(s, "OrderManager: refund failed");
        } else {
            // ERC20 token refund
            IERC20(order.token).safeTransfer(order.sender, order.amount);
            
            // Refund tip in ETH if any
            if (order.tip > 0) {
                (bool success,) = payable(order.sender).call{value: order.tip}("");
                require(success, "OrderManager: tip refund failed");
            }
        }
        emit OrderRefunded(orderId, order.sender, block.timestamp);
    }

    /**
     * @dev Refund expired order. Permissionless – anyone can trigger if expired.
     * @param orderId ID of the order
     */
    function refundExpired(uint256 orderId)
        external
        whenNotPaused
        orderExists(orderId)
    {
        Order storage order = orders[orderId];
        require(block.timestamp >= order.expireAt, "OrderManager: Not expired");
        require(
            order.status == OrderStatus.Created || order.status == OrderStatus.Accepted,
            "OrderManager: Only before delivery flow"
        );
        
        order.status = OrderStatus.Refunded;
        order.updatedAt = block.timestamp;
        
        // Refund based on token type
        if (order.token == address(0)) {
            // ETH refund
            uint256 refundAmount = order.amount + order.tip;
            (bool s,) = payable(order.sender).call{value: refundAmount}("");
            require(s, "OrderManager: refund failed");
        } else {
            // ERC20 token refund
            IERC20(order.token).safeTransfer(order.sender, order.amount);
            
            // Refund tip in ETH if any
            if (order.tip > 0) {
                (bool success,) = payable(order.sender).call{value: order.tip}("");
                require(success, "OrderManager: tip refund failed");
            }
        }
        
        emit OrderRefunded(orderId, order.sender, block.timestamp);
    }
    
    /**
     * @dev Raise a dispute for an order with description and evidence
     * @param orderId ID of the order
     * @param description Description of the dispute
     * @param evidenceHashes Array of evidence hashes (IPFS hashes)
     */
    function raiseDispute(
        uint256 orderId, 
        string memory description, 
        string[] memory evidenceHashes
    ) 
        external 
        whenNotPaused 
        orderExists(orderId)
        onlyOrderParticipant(orderId)
    {
        Order storage order = orders[orderId];
        require(
            order.status != OrderStatus.Completed && 
            order.status != OrderStatus.Refunded &&
            order.status != OrderStatus.Disputed,
            "OrderManager: Cannot dispute this order"
        );
        
        // Create dispute details
        disputeDetails[orderId] = DisputeDetails({
            description: description,
            evidenceHashes: evidenceHashes,
            createdAt: block.timestamp,
            initiator: msg.sender,
            resolved: false,
            resolution: 0, // pending
            adminReason: "",
            resolvedAt: 0
        });
        
        // Add to disputed orders list
        disputedOrders.push(orderId);
        
        // Update order status
        order.status = OrderStatus.Disputed;
        order.updatedAt = block.timestamp;
        
        emit OrderDisputed(orderId, msg.sender, block.timestamp);
        emit DisputeCreated(orderId, msg.sender, description, block.timestamp);
    }
    
    /**
     * @dev Add evidence to an existing dispute
     * @param orderId ID of the order
     * @param evidenceHash IPFS hash of the evidence
     */
    function addDisputeEvidence(uint256 orderId, string memory evidenceHash) 
        external 
        whenNotPaused 
        orderExists(orderId)
        onlyOrderParticipant(orderId)
    {
        require(orders[orderId].status == OrderStatus.Disputed, "OrderManager: Order not in dispute");
        require(!disputeDetails[orderId].resolved, "OrderManager: Dispute already resolved");
        
        disputeDetails[orderId].evidenceHashes.push(evidenceHash);
        
        emit DisputeEvidenceAdded(orderId, evidenceHash, block.timestamp);
    }
    
    /**
     * @dev Resolve a dispute (admin only)
     * @param orderId ID of the order
     * @param resolution 1: favor sender, 2: favor courier, 3: partial refund
     * @param reason Admin's reason for the decision
     */
    function resolveDispute(
        uint256 orderId, 
        uint8 resolution, 
        string memory reason
    ) 
        external 
        whenNotPaused 
        orderExists(orderId)
        onlyAdmin
    {
        require(orders[orderId].status == OrderStatus.Disputed, "OrderManager: Order not in dispute");
        require(resolution >= 1 && resolution <= 3, "OrderManager: Invalid resolution");
        require(!disputeDetails[orderId].resolved, "OrderManager: Dispute already resolved");
        
        DisputeDetails storage dispute = disputeDetails[orderId];
        Order storage order = orders[orderId];
        
        // Mark dispute as resolved
        dispute.resolved = true;
        dispute.resolution = resolution;
        dispute.adminReason = reason;
        dispute.resolvedAt = block.timestamp;
        
        // Execute resolution
        if (resolution == 1) {
            // Favor sender - refund full amount
            order.status = OrderStatus.Refunded;
            _refundOrderInternal(orderId);
        } else if (resolution == 2) {
            // Favor courier - complete order
            order.status = OrderStatus.Completed;
            _completeOrder(orderId);
        } else if (resolution == 3) {
            // Partial refund - refund 50% to sender, 50% to courier
            _partialRefund(orderId);
        }
        
        emit DisputeResolved(orderId, resolution, reason, block.timestamp);
    }
    
    /**
     * @dev Internal function to refund order (used in dispute resolution)
     */
    function _refundOrderInternal(uint256 orderId) internal {
        Order storage order = orders[orderId];
        
        if (order.token == address(0)) {
            // ETH refund
            uint256 refundAmount = order.amount + order.tip;
            (bool success,) = payable(order.sender).call{value: refundAmount}("");
            require(success, "OrderManager: refund failed");
        } else {
            // ERC20 token refund
            IERC20(order.token).safeTransfer(order.sender, order.amount);
            
            // Refund tip in ETH if any
            if (order.tip > 0) {
                (bool success,) = payable(order.sender).call{value: order.tip}("");
                require(success, "OrderManager: tip refund failed");
            }
        }
        
        order.updatedAt = block.timestamp;
        emit OrderRefunded(orderId, order.sender, block.timestamp);
    }
    
    /**
     * @dev Internal function to complete order (used in dispute resolution)
     */
    function _completeOrder(uint256 orderId) internal {
        Order storage order = orders[orderId];
        
        // Settlement for both ETH and ERC20 tokens
        if (order.token == address(0)) {
            // Native ETH settlement
            uint256 fee = (order.amount * platformFeeBps) / 10000;
            uint256 toCourier = order.amount - fee + order.tip;
            (bool s1,) = payable(order.courier).call{value: toCourier}("");
            require(s1, "OrderManager: payout to courier failed");
            if (fee > 0) {
                (bool s2,) = payable(feeRecipient).call{value: fee}("");
                require(s2, "OrderManager: fee transfer failed");
            }
        } else {
            // ERC20 token settlement
            uint256 fee = (order.amount * platformFeeBps) / 10000;
            uint256 toCourier = order.amount - fee;
            
            // Transfer to courier
            IERC20(order.token).safeTransfer(order.courier, toCourier);
            
            // Transfer platform fee
            if (fee > 0) {
                IERC20(order.token).safeTransfer(feeRecipient, fee);
            }
            
            // Transfer tip in ETH if any
            if (order.tip > 0) {
                (bool success,) = payable(order.courier).call{value: order.tip}("");
                require(success, "OrderManager: tip transfer failed");
            }
        }
        
        order.updatedAt = block.timestamp;
        emit OrderCompleted(orderId, block.timestamp);
    }
    
    /**
     * @dev Internal function for partial refund (50% to sender, 50% to courier)
     */
    function _partialRefund(uint256 orderId) internal {
        Order storage order = orders[orderId];
        
        if (order.token == address(0)) {
            // ETH partial refund
            uint256 halfAmount = order.amount / 2;
            uint256 fee = (halfAmount * platformFeeBps) / 10000;
            uint256 toCourier = halfAmount - fee;
            uint256 toSender = halfAmount + order.tip;
            
            (bool s1,) = payable(order.courier).call{value: toCourier}("");
            require(s1, "OrderManager: courier payout failed");
            
            (bool s2,) = payable(order.sender).call{value: toSender}("");
            require(s2, "OrderManager: sender refund failed");
            
            if (fee > 0) {
                (bool s3,) = payable(feeRecipient).call{value: fee}("");
                require(s3, "OrderManager: fee transfer failed");
            }
        } else {
            // ERC20 partial refund
            uint256 halfAmount = order.amount / 2;
            uint256 fee = (halfAmount * platformFeeBps) / 10000;
            uint256 toCourier = halfAmount - fee;
            uint256 toSender = halfAmount;
            
            IERC20(order.token).safeTransfer(order.courier, toCourier);
            IERC20(order.token).safeTransfer(order.sender, toSender);
            
            if (fee > 0) {
                IERC20(order.token).safeTransfer(feeRecipient, fee);
            }
            
            // Refund tip in ETH if any
            if (order.tip > 0) {
                (bool success,) = payable(order.sender).call{value: order.tip}("");
                require(success, "OrderManager: tip refund failed");
            }
        }
        
        order.status = OrderStatus.Completed;
        order.updatedAt = block.timestamp;
        emit OrderCompleted(orderId, block.timestamp);
    }
    
    /**
     * @dev Get order details
     * @param orderId ID of the order
     */
    function getOrder(uint256 orderId) external view returns (Order memory) {
        return orders[orderId];
    }
    
    /**
     * @dev Check whether an order has expired
     */
    function isExpired(uint256 orderId) external view returns (bool) {
        return orders[orderId].expireAt <= block.timestamp;
    }
    
    /**
     * @dev Get user's orders
     * @param user User address
     */
    function getUserOrders(address user) external view returns (uint256[] memory) {
        return userOrders[user];
    }
    
    /**
     * @dev Get total order count
     */
    function getOrderCount() external view returns (uint256) {
        return _orderCounter;
    }
    
    /**
     * @dev Get dispute details
     * @param orderId ID of the order
     */
    function getDisputeDetails(uint256 orderId) external view returns (DisputeDetails memory) {
        return disputeDetails[orderId];
    }
    
    /**
     * @dev Get all disputed orders
     */
    function getDisputedOrders() external view returns (uint256[] memory) {
        return disputedOrders;
    }
    
    /**
     * @dev Get pending disputes (not resolved)
     */
    function getPendingDisputes() external view returns (uint256[] memory) {
        uint256[] memory pending = new uint256[](disputedOrders.length);
        uint256 count = 0;
        
        for (uint256 i = 0; i < disputedOrders.length; i++) {
            if (!disputeDetails[disputedOrders[i]].resolved) {
                pending[count] = disputedOrders[i];
                count++;
            }
        }
        
        // Resize array to actual count
        uint256[] memory result = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            result[i] = pending[i];
        }
        
        return result;
    }
    
    /**
     * @dev Register as a courier
     * @param name Courier's name
     * @param contactInfo Contact information
     */
    function registerAsCourier(string memory name, string memory contactInfo) external {
        require(bytes(name).length > 0, "OrderManager: Name cannot be empty");
        require(bytes(contactInfo).length > 0, "OrderManager: Contact info cannot be empty");
        
        UserRole currentRole = userRoles[msg.sender];
        UserRole newRole;
        
        if (currentRole == UserRole.None) {
            newRole = UserRole.Courier;
        } else if (currentRole == UserRole.Sender) {
            newRole = UserRole.Both;
        } else {
            revert("OrderManager: Already registered as courier");
        }
        
        userRoles[msg.sender] = newRole;
        
        courierProfiles[msg.sender] = CourierProfile({
            name: name,
            contactInfo: contactInfo,
            rating: 0,
            completedOrders: 0,
            isActive: true,
            joinedAt: block.timestamp
        });
        
        registeredCouriers.push(msg.sender);
        
        emit UserRoleUpdated(msg.sender, currentRole, newRole, block.timestamp);
        emit CourierRegistered(msg.sender, name, contactInfo, block.timestamp);
    }
    
    /**
     * @dev Update courier profile
     * @param name New name
     * @param contactInfo New contact information
     */
    function updateCourierProfile(string memory name, string memory contactInfo) external {
        require(userRoles[msg.sender] == UserRole.Courier || userRoles[msg.sender] == UserRole.Both, 
                "OrderManager: Not registered as courier");
        require(bytes(name).length > 0, "OrderManager: Name cannot be empty");
        require(bytes(contactInfo).length > 0, "OrderManager: Contact info cannot be empty");
        
        courierProfiles[msg.sender].name = name;
        courierProfiles[msg.sender].contactInfo = contactInfo;
        
        emit CourierProfileUpdated(msg.sender, name, contactInfo, block.timestamp);
    }
    
    /**
     * @dev Get user role
     * @param user User address
     * @return User's role
     */
    function getUserRole(address user) external view returns (UserRole) {
        return userRoles[user];
    }
    
    /**
     * @dev Get courier profile
     * @param courier Courier address
     * @return Courier's profile
     */
    function getCourierProfile(address courier) external view returns (CourierProfile memory) {
        return courierProfiles[courier];
    }
    
    /**
     * @dev Get courier's accepted orders
     * @param courier Courier address
     * @return Array of order IDs
     */
    function getCourierOrders(address courier) external view returns (uint256[] memory) {
        return courierOrders[courier];
    }
    
    /**
     * @dev Get all registered couriers
     * @return Array of courier addresses
     */
    function getAllCouriers() external view returns (address[] memory) {
        return registeredCouriers;
    }
    
    /**
     * @dev Check if user is a courier
     * @param user User address
     * @return True if user is a courier
     */
    function isCourier(address user) external view returns (bool) {
        UserRole role = userRoles[user];
        return role == UserRole.Courier || role == UserRole.Both;
    }
    
    /**
     * @dev Check if user is a sender
     * @param user User address
     * @return True if user is a sender
     */
    function isSender(address user) external view returns (bool) {
        UserRole role = userRoles[user];
        return role == UserRole.Sender || role == UserRole.Both;
    }
    
    /**
     * @dev Internal function to update user role
     * @param user User address
     * @param newRole New role to assign
     */
    function _updateUserRole(address user, UserRole newRole) internal {
        UserRole currentRole = userRoles[user];
        
        // Only update if user doesn't have a role or needs role expansion
        if (currentRole == UserRole.None) {
            userRoles[user] = newRole;
            emit UserRoleUpdated(user, currentRole, newRole, block.timestamp);
        } else if (currentRole == UserRole.Sender && newRole == UserRole.Courier) {
            userRoles[user] = UserRole.Both;
            emit UserRoleUpdated(user, currentRole, UserRole.Both, block.timestamp);
        } else if (currentRole == UserRole.Courier && newRole == UserRole.Sender) {
            userRoles[user] = UserRole.Both;
            emit UserRoleUpdated(user, currentRole, UserRole.Both, block.timestamp);
        }
        // If user already has the role or Both, no need to update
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
}
