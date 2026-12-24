# 家族族谱数字化管理与排版平台

基于 Vue 3 + sql.js 的族谱编修与排版工具：以宣纸、水墨、朱砂为视觉基调，将族谱录入、世系核对、统计分析、地图标注与成书排版整合在同一套界面中。

公开版默认零后端、纯前端运行，族谱数据以本地 `.db` 文件保存，不上传服务器；私版可按需启用在线只读库、账号权限、支付与设置表格。

![Vue](https://img.shields.io/badge/Vue-3.x-42b883)
![Vite](https://img.shields.io/badge/Vite-5.x-646cff)
![Element%20Plus](https://img.shields.io/badge/Element%20Plus-2.x-409eff)
![SQLite](https://img.shields.io/badge/SQLite-sql.js-003b57)
![License](https://img.shields.io/badge/License-MIT-yellow)

## 版式预览

排版引擎支持七类版式，均可选筒子页单面 / 单页双面、A4 / 大16开 / 正16开纸型及单页平装 / 筒子页线装。以下样张来自 `public/images/Pre/`：

| 欧式（筒子页单面） | 吊线图（卷轴横向展开） |
| --- | --- |
| ![欧式排版样张](public/images/Pre/欧式-1.jpg) | ![吊线图谱样张](public/images/Pre/吊线图-1.jpg) |

封面目录样张：

![封面目录样张](public/images/Pre/封面目录-1.jpg)

## 功能与页面

| 路由 | 功能 |
| --- | --- |
| `/` | 首页：姓氏源流、字辈派语、郡望堂号、族训家规、先贤风采、家族大事记、光影记忆、快捷入口与统计速览；支持后台表格自定义文案、图片与区块顺序 |
| `/management` | 族谱编修：族谱树 + 人员信息表单、谱首文页（八类文页与像赞配图）、行传实时拼接、世系排序、备份与导入合并；移动端人员详情为侧滑抽屉 |
| `/chart` | 吊线图：按世代展开的珠式世系图，朱砂吊线，支持缩放平移、触屏捏合与全览/始祖视角 |
| `/map` | 沉眠地图：高德地图标注先祖安葬/居住地，点击人员定位；移动端以地图阅读为主 |
| `/statistics` | 数据统计：世代人数趋势、字辈分布、性别金字塔、字段完整度与缺失清单下钻 |
| `/print` | 排版打印：嵌入本地排版引擎，按版式与纸型生成谱页并调用浏览器打印 / 另存为 PDF |
| `/pricing`、`/pay`、`/pay/result`、`/account` | 打印服务套餐、支付与用户中心（私版启用） |

## 技术栈

- **Vue 3** + **Vue Router 4**：单页应用与路由级懒加载
- **Vite 5**：开发与构建，支持同源代理本地排版引擎与维格云配置
- **Element Plus**：表单、弹窗与交互组件
- **sql.js**（SQLite WebAssembly）：浏览器内 `.db` 文件读写，通过 File System Access API 打开/保存
- **ECharts**：统计页图表
- **高德地图 JS API**：地图页标注与定位
- **本地排版引擎**：构建/预览期由 `vite.config.js` 挂载 `../ZPPaiBan/dist` 到 `/genealogy`

## 快速开始

默认 `SITE_MODE=public`，无需任何后端或密钥即可运行：

```bash
npm install
npm run dev          # 开发服务器，默认 http://localhost:3000
npm run build        # 生产构建，产物在 dist/
npm run preview      # 预览构建结果
```

将 `dist/` 部署到任意静态托管平台即可（GitHub Pages、Vercel、Netlify、EdgeOne 等）。

### 私版部署

复制 `.env.example` 为 `.env.local` 后按需填写：

| 变量 | 说明 |
| --- | --- |
| `VITE_SITE_MODE` | `public` 或 `private`；私版对数据页启用登录与查看权限校验 |
| `VITE_API_BASE` | 轻后端地址，提供账号、权限、在线库与支付接口 |
| `VITE_DB_ONLINE_URL` | 私版在线只读 `.db` 地址 |
| `VITE_CONFIG_URL` | 设置表格地址（JSON 或同源 `/vika-config` 代理），逐键兜底 |
| `VITE_AMAP_KEY` / `VITE_AMAP_SECURITY_CODE` | 高德地图 JS API Key 与安全密钥 |
| `VIKA_*` | 仅服务端代理使用（见 `functions/vika-config.js`），token 不进前端产物 |

运行时也可在页面加载前注入 `window.__APP_ENV__` 覆盖上述前端变量。站点文案、首页图片、页脚堂号/朱印/家训等运营配置，详见 [docs/HOMEPAGE_CONFIG.md](docs/HOMEPAGE_CONFIG.md)。

## 项目结构

```text
├── public/
│   ├── images/          # 站点与版式样张（Pre/ 为排版效果预览图）
│   ├── favicon.ico      # 公版图标（私版为 favicon-private.ico）
│   └── site.config.sample.json
├── docs/                # 配置说明、设计方案与源流时间轴素材
├── functions/           # 服务端代理（维格云设置表格）
├── scripts/             # 排版引擎构建脚本
├── src/
│   ├── assets/main.css  # 全站主题变量、宣纸纹理与书页卡片样式
│   ├── components/      # 族谱树、人员表单、吊线图、登录弹窗等
│   ├── utils/           # 数据库、配置、认证、在线库、行传拼接等
│   ├── views/           # 各路由页面
│   ├── App.vue
│   ├── main.js
│   └── router.js
├── .env.example
├── index.html
├── package.json
└── vite.config.js
```

## 数据与安全

- 本地库为 SQLite `.db` 文件，编修结果由浏览器直接写回本地文件，可自行备份、拷贝分享。
- 公开版不请求在线库与用户系统；私版在线库为只读展示，写入需新建或打开本地库。
- 私版设置表格 token 仅存在于服务端环境变量，不进入前端构建产物。

## 文档

- [首页与站点配置表格说明](docs/HOMEPAGE_CONFIG.md)
- [起源说法四 · 一衣带水时间轴工程](docs/origin-timeline/)

## 许可证

MIT License

## 贡献

欢迎通过 Issue 反馈问题，或提交 Pull Request。
