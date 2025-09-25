## Project C · Decentralized Ordering and Delivery Platform (DApp + Express + Hardhat + Next.js)

This project aims to build a blockchain-based decentralized ordering and delivery platform, providing transparent order and fulfillment processes, verifiable pickup/delivery proofs, escrow payments with automatic settlement, and scalable dispute resolution and governance mechanisms.

This repository is structured into three main parts:
- Frontend DApp: Next.js + React + wagmi + viem
- Backend API: TypeScript + Express (with queues/subscriptions/indexing)
- Smart Contracts: Solidity + Hardhat (OpenZeppelin)

## Current Implementation Status

### ✅ Completed Features
- **Smart Contracts**
  - OrderManager: Order lifecycle (Created → Accepted → InTransit → Delivered → Completed/Refunded)
  - EscrowVault: Payment escrow and release
  - User roles: Sender, Courier, Both
  - Order cancellation (`cancelOrder`) and expired refund (`refundExpired`)
  - Courier registration and profile management
  - Multi-currency support: ETH and ERC20 stablecoins (USDC)
  - Platform fees and courier tips system
  - Comprehensive dispute handling system with evidence submission
  - Event-driven architecture with comprehensive logging

- **Frontend DApp**
  - Wallet connection (RainbowKit + wagmi)
  - Order creation with ETH/USDC payment and map-based address selection
  - Order listing and details with real-time status updates
  - Courier center with available orders and accepted orders management
  - Order cancellation and expired refund functionality
  - Dispute creation and management system
  - Admin panel for dispute resolution
  - Order filtering, sorting, and CSV export functionality
  - Courier profile management with statistics
  - Order audit trail and event history
  - Responsive UI with loading states and error handling
  - Custom modals for success/error notifications
  - Skeleton screens for smooth loading experience

- **IPFS Integration**
  - Pinata SDK integration for file storage
  - Evidence file upload and management
  - File validation and preview functionality
  - Gateway URL generation and fallback handling

- **User Experience**
  - Role-based access control (Sender/Courier/Admin views)
  - Order status tracking with visual progress indicators
  - Map integration for origin/destination selection
  - Real-time wallet connection status management
  - Mobile-responsive design
  - Advanced order management features

### 🚧 In Progress / Next Features
- Real-time notifications and event-driven updates
- Advanced order search and filtering
- Courier reputation and rating system
- Address privacy controls
- Backend API implementation

### 📋 Backend API (Planned)
- Express API with PostgreSQL/Redis
- Event indexing and notification system
- IPFS integration for proof storage

## Technical Implementation Details

### Smart Contract Architecture

#### OrderManager Contract
- **Order Lifecycle Management**: Complete state machine from Created to Completed/Refunded
- **Multi-Currency Support**: Native ETH and ERC-20 tokens (USDC)
- **User Role System**: Sender, Courier, Both roles with registration
- **Dispute Resolution**: Evidence submission, admin resolution, automatic fund distribution
- **Event-Driven Design**: Comprehensive event logging for frontend synchronization

#### EscrowVault Contract
- **Secure Payment Handling**: Multi-token escrow with automatic settlement
- **Platform Fee System**: Configurable fees with transparent distribution
- **Tip Mechanism**: Optional courier tips with separate accounting
- **Refund Logic**: Timeout-based and dispute-triggered refunds

### Frontend Architecture

#### Technology Stack
- **Framework**: Next.js 14 with App Router
- **Web3 Integration**: wagmi v2 + viem for contract interactions
- **UI Components**: Tailwind CSS with custom components
- **Form Management**: React Hook Form + Zod validation
- **State Management**: React Query for server state, React hooks for local state

#### Key Features Implementation
- **Multi-Currency Payment Flow**: ETH direct transfer + USDC approve/transferFrom pattern
- **Real-time Updates**: Event watching with automatic UI refresh
- **File Upload System**: IPFS integration with Pinata SDK
- **Advanced Filtering**: URL-synchronized filters with debounced search
- **Data Export**: Client-side CSV generation with human-readable formatting
- **Responsive Design**: Mobile-first approach with adaptive layouts

### IPFS Integration

#### Pinata SDK Implementation
- **File Upload**: Direct SDK integration for evidence submission
- **Gateway Management**: Automatic URL generation with fallback handling
- **File Validation**: Client-side validation for size and type restrictions
- **Preview System**: Image, PDF, and generic file preview functionality

#### Evidence Management
- **Multi-file Upload**: Batch upload with progress tracking
- **Metadata Storage**: File names and types stored with IPFS hashes
- **Access Control**: Secure file access through gateway URLs
- Queue-based transaction processing

## Quick Start Guide

### Prerequisites
- Node.js 18+
- pnpm or npm
- MetaMask or compatible wallet

### Local Development
```bash
# 1. Install dependencies
pnpm install

# 2. Start local blockchain
cd contracts
pnpm run node

# 3. Deploy contracts (in new terminal)
cd contracts
pnpm run deploy:local

# 4. Start frontend (in new terminal)
cd frontend
pnpm run dev
```

### Usage

#### For Senders
1. **Connect Wallet**: Click "Connect Wallet" and select your preferred wallet
2. **Create Order**: 
   - Fill in order details (amount, origin/destination addresses)
   - Choose payment method (ETH or USDC)
   - Use map picker for location selection
   - Submit transaction to create order
3. **Manage Orders**:
   - View order details and status
   - Cancel orders (if not accepted)
   - Refund expired orders
   - Raise disputes if needed
   - Complete delivery workflow

#### For Couriers
1. **Register as Courier**: Access Courier Center and register
2. **Browse Available Orders**: View and filter available delivery orders
3. **Accept Orders**: Accept orders and manage delivery process
4. **Track Accepted Orders**: Monitor delivery progress and update status
5. **Complete Deliveries**: Mark orders as picked up and delivered

#### For Administrators
1. **Access Admin Panel**: Available to contract owner
2. **Review Disputes**: View submitted disputes and evidence
3. **Resolve Disputes**: Make resolution decisions and distribute funds
4. **Monitor System**: Track platform activity and performance

### Key Pages
- `/` - Homepage with order creation and quick access
- `/orders` - My Orders (sender view) with filtering and export
- `/orders/[id]` - Order details with actions and audit trail
- `/courier` - Courier Center (available + accepted orders) with statistics
- `/dispute/[orderId]` - Dispute creation form
- `/admin/disputes` - Admin panel for dispute resolution

### Goals and Roles
- **Goals**: Decentralized ordering and delivery, full-chain traceability and auditability, stablecoin escrow payments.
- **Roles**: Sender, Courier, Arbitrator/Governance DAO (optional).
- **Core Process**: Order → Escrow → Accept/Assign → Pickup → Transport → Delivery Proof → Release/Review → Dispute (optional).


## Architecture Overview

```mermaid
flowchart LR
  A[Next.js DApp] -- wagmi/viem --> B[Smart Contracts]
  A -- REST/GraphQL --> C[Express API]
  C -- DB/Cache --> D[(PostgreSQL/Redis)]
  C -- Workers/Queue --> E[Tasks & Indexing]
  C -- IPFS --> F[(web3.storage/Pinata)]
  E -- Subscribe/Index --> B
  E -- Notifications --> G[Push/Email/SMS]
```

- Read-heavy, write-light: Read states prioritize contract events/subgraphs, write operations orchestrated by backend, ensuring idempotency and retry.
- Metadata, images, etc. stored in IPFS (only hashes/URIs saved on-chain).


## Technology Stack

### Frontend (apps/web)
- Next.js 14+ (App Router)
- React 18+, TypeScript
- wagmi + viem (wallet and on-chain interaction), RainbowKit/WalletConnect
- UI: Tailwind CSS + Headless UI/Chakra/Ant Design (choose one)
- Forms and validation: React Hook Form + Zod
- Maps: Mapbox/Leaflet (or Gaode/Google, depending on region)
- Storage: web3.storage/Pinata SDK (upload delivery photos, etc.)

### Backend (apps/api)
- Express + TypeScript, express-async-errors, helmet, cors, compression, pino-http
- Database: PostgreSQL (Prisma/TypeORM choose one), Redis (cache/queue)
- Queue: BullMQ
- Web3: viem/ethers, The Graph (optional)
- Documentation/Testing: swagger-ui-express, Vitest/Jest + Supertest
- Monitoring (optional): OpenTelemetry + Loki/ELK

### Smart Contracts (contracts)
- Solidity 0.8.x
- Hardhat + OpenZeppelin contract library
- Preferred chains: Ethereum L2 (e.g., Base/Arbitrum/Polygon), testnet first
- Stablecoins: USDC/USDT (ERC-20)


## Feature Modules

### 1) User & Identity
- Wallet login, address binding with ENS/DID (optional)
- Role registration: Sender/Courier
- Reputation score and statistics (completion rate, timeout rate, dispute rate)

### 2) Orders & Delivery
- Create orders (budget, time window, origin/destination hash, item information)
- Accept orders/Bidding/Assignment (MVP can be simplified to direct order acceptance)
- State machine: Created → Accepted → InTransit → Delivered → Completed/Refunded

### 3) Payment & Escrow
- Escrow USDC/USDT to Escrow contract
- Release or refund based on delivery proof and timeout rules
- Platform fees/Tips/Deposits (optional)

### 4) Proof & Tracking
- Pickup and delivery proofs (photos/signatures/GPS hash)
- Map tracking (off-chain storage, on-chain hash)

### 5) Disputes & Arbitration (optional)
- Initiate disputes, submit evidence, arbitration/voting
- Result execution: release/refund/penalty

### 6) Notifications & Messages
- Order status change push notifications (Push Protocol/Email/SMS)

### 7) Governance (optional)
- Parameter governance for fees, staking thresholds, timeout strategies


## Smart Contract Design

### Contract List
1. ✅ OrderManager
   - Records order main information and state transitions, event-driven
   - Key methods: createOrder, createOrderWithETH, acceptOrder, markPicked, markDelivered, completeOrder, cancelOrder, refundExpired, raiseDispute, resolveDispute
   - User roles: registerAsCourier, getUserRole, getCourierOrders
   - Multi-currency support: ETH and ERC20 tokens (USDC)
   - Dispute system: raiseDispute, addDisputeEvidence, resolveDispute
   - Events: OrderCreated, OrderAccepted, OrderPicked, OrderDelivered, OrderCompleted, OrderRefunded, OrderDisputed, DisputeCreated, DisputeEvidenceAdded, DisputeResolved

2. ✅ EscrowVault
   - Handles escrow and settlement logic, supports ERC-20 stablecoins
   - Key methods: deposit, releaseToCourier, refundToSender, slash
   - Fees: Platform fees, optional milestones, optional tips

3. 📋 ProofRegistry (Planned)
   - Stores/validates proof hashes (IPFS CID, GPS hash, signatures/EIP-712)
   - Key methods: submitPickupProof, submitDeliveryProof

4. 📋 DisputeResolution (V1 optional)
   - Dispute initiation, arbitration, fund execution

5. 📋 ReputationAndStaking (V1 optional)
   - Staking and reputation score maintenance, completion/timeout/arbitration results affect reputation

### Order Structure (example)
```solidity
struct Order {
  uint256 id;
  address sender;
  address courier; // 0 means not accepted
  address token;   // USDC address
  uint256 amount;  // Total escrow amount
  bytes32 originHash;
  bytes32 destinationHash;
  uint64  expireAt; // Timeout deadline (seconds)
  uint8   status;   // 0 Created, 1 Accepted, 2 InTransit, 3 Delivered, 4 Completed, 5 Refunded
}
```

### Security Considerations
- ReentrancyGuard, Ownable/AccessControl, Pausable
- Signature verification (EIP-712), time window and timeout automation (can use Chainlink Automation)
- Upgradeability (UUPS/Transparent Proxy, as needed)


## Backend API Design (MVP)

Base path: `/api` (can be adjusted based on deployment prefix). Returns unified wrapper `{ success, data, error }`.

### Auth (Optional SIWE)
- `POST /auth/siwe/nonce` → { nonce }
- `POST /auth/siwe/verify` → { address, token }

### Orders
- `POST /orders`
  - body: { token, amount, originHash, destinationHash, expireAt, metadataCid }
  - Purpose: Create off-chain metadata record, trigger background queue for contract `createOrder` transaction
- `GET /orders?role=sender|courier&status=...` → list
- `GET /orders/:id` → details (on-chain status + off-chain extended fields)
- `POST /orders/:id/accept` → trigger contract `acceptOrder`
- `POST /orders/:id/picked` → upload pickup proof (IPFS) and trigger `markPicked`
- `POST /orders/:id/delivered` → upload delivery proof (IPFS) and trigger `markDelivered`
- `POST /orders/:id/confirm` → trigger `confirmComplete` (if sender confirmation needed)

### Proofs
- `POST /orders/:id/proofs`
  - body: { type: 'pickup'|'delivery', cid, gpsHash, signature }
  - Purpose: IPFS upload, ProofRegistry submission, index update

### Escrow
- `POST /orders/:id/deposit` → executed by backend contract `deposit` (or frontend direct contract call with service callback)
- `POST /orders/:id/release` → backend executes `releaseToCourier`
- `POST /orders/:id/refund` → backend executes `refundToSender`

### Disputes (Optional)
- `POST /orders/:id/disputes` → initiate dispute
- `GET /disputes/:id` → dispute details

### Notifications
- `POST /notifications/subscribe` → subscribe to address/order events


## Data Model (Off-chain DB Example)

```sql
-- orders
id (pk), chain_id, order_id_onchain, sender, courier, token, amount, status,
origin_hash, destination_hash, expire_at, metadata_cid,
created_at, updated_at

-- proofs
id (pk), order_id_fk, type ('pickup'|'delivery'), cid, gps_hash, signer,
tx_hash, created_at

-- users
address (pk), role_flags, reputation_score, created_at, updated_at

-- events (index table)
id (pk), order_id_fk, event_name, tx_hash, block_number, payload_json,
created_at
```


## Directory Structure

```
delivery-web3/
  apps/
    web/                # Next.js Frontend
      src/
      public/
      package.json
    api/                # Express Backend
      src/
        app.ts
        server.ts
        routes.ts
        modules/
          orders/
          proofs/
          escrow/
          notifications/
        libs/
          db/
          web3/
          ipfs/
          queue/
      package.json
  contracts/            # Hardhat Smart Contracts
    contracts/
    scripts/
    test/
    hardhat.config.ts
    package.json
  .env.example
  README.md
```


## Environment & Configuration

### Frontend Environment Variables
Create `frontend/.env.local` with the following variables:

```env
# Contract Addresses (from deployment)
NEXT_PUBLIC_ORDER_MANAGER_ADDRESS=0x...
NEXT_PUBLIC_ESCROW_VAULT_ADDRESS=0x...

# WalletConnect Project ID
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your_walletconnect_project_id

# Backend API URL
NEXT_PUBLIC_API_URL=http://localhost:3001/api

# Pinata Configuration (for IPFS file storage)
NEXT_PUBLIC_PINATA_JWT=your_pinata_jwt_token
NEXT_PUBLIC_PINATA_GATEWAY=your-gateway.mypinata.cloud
```

### Contract Deployment
```bash
# Deploy to local network
cd contracts
pnpm run deploy:local

# Deploy to testnet (Base Sepolia)
pnpm run deploy:base-sepolia

# Deploy Mock USDC for testing
pnpm run deploy:mock-usdc
```

### IPFS Setup
1. **Register with Pinata**: Create account at [pinata.cloud](https://pinata.cloud)
2. **Get API Credentials**: 
   - JWT Token from API Keys section
   - Gateway domain from Gateways section
3. **Configure Environment**: Add credentials to `.env.local`
4. **Test Upload**: Verify file upload functionality in dispute form


## Local Development & Startup

### Prerequisites
- Node.js 18+
- pnpm or npm (examples use pnpm)
- PostgreSQL, Redis (local or container)

### Initialization (one-time setup)
```bash
# Frontend
cd apps/web
pnpm init
pnpm add next react react-dom typescript @types/react @types/node -D
pnpm add wagmi viem @rainbow-me/rainbowkit tailwindcss postcss autoprefixer zod react-hook-form

# Backend
cd ../../apps/api
pnpm init
pnpm add express express-async-errors cors helmet compression pino pino-http zod
pnpm add dotenv swagger-ui-express bullmq ioredis
pnpm add viem ethers
pnpm add -D typescript ts-node-dev @types/express vitest supertest @types/supertest

# Smart Contracts
cd ../../contracts
pnpm init
pnpm add -D hardhat @nomicfoundation/hardhat-toolbox typescript ts-node
pnpm add @openzeppelin/contracts
npx hardhat init --typescript
```

### Running (Development)
```bash
# 1) Start local contract chain
cd contracts
pnpm run node

# 2) Deploy to local (in new terminal)
cd contracts
pnpm run deploy:local

# 3) Start frontend DApp (in new terminal)
cd frontend
pnpm run dev

# 4) Start backend API (optional, when implemented)
cd apps/api
pnpm ts-node-dev src/server.ts
```


## Key Interaction Flow (Sequence Diagram)

```mermaid
sequenceDiagram
  participant U as User(DApp)
  participant API as Express API
  participant W as Worker/Queue
  participant SC as Smart Contracts
  participant IPFS as IPFS

  U->>API: POST /orders (metadata)
  API->>W: enqueue createOrder
  W->>SC: createOrder(tx)
  SC-->>W: OrderCreated(event)
  W->>API: index & persist
  U->>API: POST /orders/:id/accept
  API->>W: enqueue acceptOrder
  W->>SC: acceptOrder(tx)

  U->>API: POST /orders/:id/proofs (pickup)
  API->>IPFS: upload CID
  API->>W: enqueue markPicked with CID
  W->>SC: markPicked(tx)

  U->>API: POST /orders/:id/proofs (delivery)
  API->>IPFS: upload CID
  W->>SC: markDelivered(tx)
  SC-->>W: OrderDelivered(event)
  W->>SC: releaseToCourier(tx)
```


## Security & Compliance
- Amount and fee boundary checks, use stablecoins to reduce volatility
- Only store necessary privacy off-chain, store hashes on-chain; comply with data regulations
- Signature replay protection, delay and timeout handling, pausable
- Unit/integration/property testing and static analysis (Slither/Echidna)


## Testing & Quality
- Smart Contracts: Hardhat + Foundry (optional), cover core state machines and boundary conditions
- Backend: Vitest/Jest + Supertest, Mock viem/ethers calls and DB
- Frontend: Playwright/Cypress (key flows: order creation/acceptance/proofs/release)


## Roadmap (Milestones)
1. ✅ Smart contract skeleton (OrderManager/Escrow/Proof) + deployment scripts + basic events
2. ✅ Frontend DApp (wallet connection + order creation/list/details + map integration)
3. ✅ Order lifecycle management + user roles + cancellation/refund
4. ✅ Multi-currency support (ETH + USDC) + platform fees + tips
5. ✅ Dispute handling system + evidence management + admin resolution
6. ✅ IPFS integration for file storage and evidence management
7. ✅ Advanced UI features (filtering, sorting, export, audit trail, statistics)
8. 🚧 Backend minimal API (order creation/acceptance/proofs) + queues + indexing
9. 🚧 Real-time notifications and event-driven updates
10. 📋 Courier reputation and rating system
11. 📋 Bidding mechanism + automated timeouts (Chainlink Automation)


## Key Innovations & Features

### Technical Innovations
- **Multi-Currency Payment System**: Seamless integration of ETH and ERC-20 stablecoins
- **Decentralized Dispute Resolution**: Evidence-based dispute handling with IPFS storage
- **Real-time Event Synchronization**: Automatic UI updates through contract event watching
- **Advanced Order Management**: Filtering, sorting, and export functionality
- **Comprehensive Audit Trail**: Complete order history with event tracking

### User Experience Innovations
- **Role-based Interface**: Tailored experiences for senders, couriers, and administrators
- **Progressive Web App**: Mobile-responsive design with offline capabilities
- **Intuitive File Management**: Drag-and-drop evidence upload with preview
- **Smart Form Validation**: Real-time validation with helpful error messages
- **Contextual Help**: Inline guidance and tooltips throughout the application

### Security & Trust Features
- **Escrow-based Payments**: Secure fund holding until delivery completion
- **Immutable Order Records**: Blockchain-based order history
- **Evidence Preservation**: IPFS-stored evidence with cryptographic verification
- **Admin Oversight**: Contract owner can resolve disputes and manage platform
- **Transparent Fee Structure**: Clear platform fees and tip mechanisms

## Project Impact

### Industry Applications
- **Last-mile Delivery**: Optimize local delivery services
- **Cross-border Shipping**: Reduce international shipping disputes
- **Food Delivery**: Enhance restaurant-to-customer delivery
- **E-commerce**: Improve package delivery tracking and resolution

### Technical Contributions
- **Web3 Integration Patterns**: Demonstrates best practices for DApp development
- **Multi-token Architecture**: Shows how to handle multiple payment methods
- **IPFS Integration**: Practical implementation of decentralized storage
- **Event-driven UI**: Real-time updates without polling

## Future Enhancements

### Short-term (Next 3 months)
- Backend API with PostgreSQL integration
- Real-time notifications via WebSocket
- Mobile app development
- Enhanced analytics dashboard

### Long-term (6-12 months)
- Courier reputation and rating system
- Automated dispute resolution using AI
- Integration with IoT devices for tracking
- Cross-chain compatibility

## Contributing Guidelines
- Run lint/test before committing, maintain type safety and no warnings
- Use Conventional Commits for commit messages
- Follow the established code structure and naming conventions
- Add comprehensive tests for new features

## License
MIT

---

**Project Status**: ✅ **COMPLETED** - Full-featured MVP with comprehensive functionality

**Last Updated**: December 2024

**Author**: Li Qiao - The University of Sydney


