# Delivery3 本地开发设置指南

## 1. 启动本地区块链网络

### 启动 Hardhat 节点
```bash
cd contracts
pnpm run node
```

这会启动一个本地以太坊节点在 `http://127.0.0.1:8545`

## 2. 在 MetaMask 中添加 Localhost 网络

### 方法 1：手动添加
1. 打开 MetaMask
2. 点击网络下拉菜单
3. 选择 "Add network" → "Add a network manually"
4. 填写以下信息：
   - **Network Name**: `Hardhat Local`
   - **RPC URL**: `http://127.0.0.1:8545`
   - **Chain ID**: `31337`
   - **Currency Symbol**: `ETH`
   - **Block Explorer URL**: (留空)
5. 点击 "Save"

### 方法 2：通过 DApp 自动添加
1. 启动前端应用
2. 连接钱包
3. 点击 "Switch to Localhost" 按钮

## 3. 获取测试 ETH

Hardhat 节点会自动为前 20 个账户提供测试 ETH：
- 每个账户有 10,000 ETH
- 私钥从 `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` 开始

## 4. 部署智能合约

```bash
cd contracts
pnpm run deploy:local
```

## 5. 启动开发服务器

### 启动后端 API
```bash
cd backend
pnpm run dev
```

### 启动前端 DApp
```bash
cd frontend
pnpm run dev
```

## 6. 访问应用

- **前端 DApp**: http://localhost:3000
- **后端 API**: http://localhost:3001
- **Hardhat 节点**: http://localhost:8545

## 7. 测试流程

1. 连接 MetaMask 钱包
2. 切换到 Localhost 网络
3. 创建测试订单
4. 测试订单流程

## 故障排除

### 如果 MetaMask 无法连接
1. 确保 Hardhat 节点正在运行
2. 检查网络配置是否正确
3. 尝试刷新页面

### 如果交易失败
1. 确保账户有足够的 ETH
2. 检查合约是否已部署
3. 查看浏览器控制台错误信息
