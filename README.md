# Minecraft Server Aggregator API

> Lattice Team

聚合多个我的世界服务端核心数据源，提供统一的查询 API。

## 功能特性

- 支持 7 个数据源：PaperMC、PurpurMC、Fabric、MohistMC、Forge、Spigot、MSLMC
- 每日自动缓存，同一天只爬取一次
- RESTful API 查询接口
- SQLite 数据库存储
- Vue 3 前端 + Lucide Icons 专业图标库

## 首页

访问 `http://localhost:3000` 即可查看项目首页，包含：
- 项目介绍
- 实时统计数据
- API 端点列表
- 功能特性展示

## 快速开始

```bash
# 安装后端依赖
npm install

# 安装前端依赖
cd frontend && npm install

# 构建前端
cd frontend && npm run build

# 启动服务
npm start

# 开发模式（前端热更新）
# 终端1: npm start
# 终端2: cd frontend && npm run dev
```

## API 端点

### 基础信息

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/v1/` | GET | API 信息 |
| `/api/v1/health` | GET | 健康检查 |
| `/api/v1/stats` | GET | 统计信息 |

### 服务端相关

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/v1/mirrors` | GET | 查询镜像支持的服务端类型 |
| `/api/v1/server/:name` | GET | 查询特定服务端简介 |
| `/api/v1/categories` | GET | 查询服务端分类 |
| `/api/v1/server/:name/versions` | GET | 查询特定服务端支持的 MC 版本 |
| `/api/v1/server/:name/builds/:version` | GET | 获取服务端的所有构建信息 |
| `/api/v1/server/:name/download/:version` | GET | 获取服务端下载地址 |

### 管理

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/v1/scrape` | POST | 触发爬取（支持 force 参数） |
| `/api/v1/logs` | GET | 爬取日志 |

## 查询参数

### /api/v1/mirrors
- `category` - 按分类过滤（vanilla/modded/hybrid/proxy/bedrock）
- `source` - 按数据源过滤
- `search` - 搜索关键词
- `page` - 页码（默认 1）
- `limit` - 每页数量（默认 20）

### /api/v1/server/:name/versions
- `stable` - 是否只显示稳定版（true/false，默认 true）

## 示例

```bash
# 获取所有服务端
curl http://localhost:3000/api/v1/mirrors

# 获取 Paper 服务端详情
curl http://localhost:3000/api/v1/server/paper

# 获取 Paper 支持的版本
curl http://localhost:3000/api/v1/server/paper/versions

# 获取 Paper 1.21.11 的构建信息
curl http://localhost:3000/api/v1/server/paper/builds/1.21.11

# 获取 Paper 1.21.11 的下载地址
curl http://localhost:3000/api/v1/server/paper/download/1.21.11

# 强制重新爬取
curl -X POST http://localhost:3000/api/v1/scrape -H "Content-Type: application/json" -d '{"force": true}'
```

## 响应格式

```json
{
  "success": true,
  "data": { ... }
}
```

## 数据源

| 数据源 | 类型 | 项目 |
|--------|------|------|
| PaperMC | 官方 API | paper, folia, velocity, waterfall, travertine |
| PurpurMC | 官方 API | purpur, purformance |
| Fabric | 官方 API | fabric |
| MohistMC | 目录爬取 | mohist, banner |
| Forge | 网页爬取 | forge |
| Spigot | Jenkins | spigot, craftbukkit |
| MSLMC | 官方 API | 30+ 种服务端 |

## 缓存机制

- 数据库中记录最后一次爬取日期
- 每天首次启动时自动爬取
- 同一天内重启服务不会重复爬取
- 可通过 API 手动触发强制爬取

## 配置

环境变量配置（.env 文件）：

```env
PORT=3000
DB_PATH=./data/aggregator.db
REQUEST_TIMEOUT_MS=30000
```

## 项目结构

```
minecraft-server-aggregator/
├── frontend/             # Vue 3 前端
│   ├── src/
│   │   ├── components/   # Vue 组件
│   │   ├── assets/       # 静态资源
│   │   ├── App.vue       # 主组件
│   │   └── main.js       # 入口
│   ├── vite.config.js    # Vite 配置
│   └── package.json
├── src/
│   ├── index.js          # 入口文件
│   ├── app.js            # Express 应用
│   ├── config/           # 配置
│   ├── database/         # 数据库 schema
│   ├── scrapers/         # 爬虫模块
│   ├── services/         # 业务逻辑
│   ├── routes/           # API 路由
│   ├── public/           # 构建后的前端（自动生成）
│   └── utils/            # 工具函数
├── data/                 # SQLite 数据库
└── logs/                 # 日志文件
```

## License

ISC
