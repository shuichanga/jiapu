# 家族族谱管理系统

一个纯前端的族谱管理系统，使用 Vue 3 + SQLite (sql.js) 开发，无需后端，数据本地存储，安全可靠。

![Vue](https://img.shields.io/badge/Vue-3.x-green.svg)
![Vite](https://img.shields.io/badge/Vite-5.x-blue.svg)
![Element Plus](https://img.shields.io/badge/Element%20Plus-2.x-orange.svg)
![SQLite](https://img.shields.io/badge/SQLite-sql.js-blue.svg)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

## 🌟 页面特性

### 首页

- 快速访问常用功能
- 数据库状态展示
- 快捷操作入口

### 族谱树视图

- 树状结构展示家族关系
- 支持多配偶、多子女关系
- 交互式节点操作
- 点击展开/折叠分支

### 世系图

- 可视化展示祖先世系
- 横向/纵向布局切换
- 支持导出为图片

### 统计分析

- 家族人口统计
- 性别比例分析
- 年龄分布图表
- 数据可视化报表

### 地图面板

- 祖先安葬分布地图
- 高德地图集成
- 地理信息展示

### 打印导出

- 多种打印模板
- 现代风格布局
- 欧式风格布局
- 苏氏风格布局

### 管理中心

- 成员信息管理
- 家族分支管理
- 辈份设置
- 数据库导入/导出

## ✅ 功能特点

- ✅ 本地 SQLite 数据库存储，数据安全可控
- ✅ 树状结构展示家族关系
- ✅ 支持多配偶、多子女关系
- ✅ 可视化世系图
- ✅ 统计分析功能
- ✅ 数据库文件可拷贝分享
- ✅ 无需后端，可部署在静态托管平台
- ✅ 支持多种打印风格模板
- ✅ 地图可视化成员分布

## 🛠️ 技术栈

- **Vue 3** - 前端框架
- **Vite** - 构建工具
- **Element Plus** - UI组件库
- **sql.js** - SQLite WebAssembly
- **ECharts** - 数据可视化
- **Vue Router** - 路由管理
- **高德地图** - 地图服务

## 📦 安装部署

### 1. 安装依赖

```bash
npm install
```

### 2. 开发模式

```bash
npm run dev
```

### 3. 生产构建

```bash
npm run build
```

### 4. 预览构建结果

```bash
npm run preview
```

### 5. 静态部署

构建完成后，将 `dist` 目录部署到任意静态托管平台或直接克隆项目到仓库：

- GitHub Pages
- Vercel
- Netlify

## 📁 项目结构

```
├── public/           # 静态资源
│   ├── images/       # 图片资源
│   └── favicon.ico   # 网站图标
├── src/              # 源代码
│   ├── assets/       # 静态资源（CSS等）
│   ├── components/   # 组件
│   │   ├── print/    # 打印模板组件
│   │   └── *.vue     # 公共组件
│   ├── utils/        # 工具函数
│   ├── views/        # 页面视图
│   ├── App.vue       # 根组件
│   ├── main.js       # 入口文件
│   └── router.js     # 路由配置
├── .env.example      # 环境变量示例
├── index.html        # HTML模板
├── package.json      # 项目配置
└── vite.config.js    # Vite配置
```

## 🚀 快速开始

1. 克隆项目到本地
2. 安装依赖：`npm install`
3. 启动开发服务器：`npm run dev`
4. 访问浏览器查看效果

## 📄 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📧 联系方式

如有问题或建议，欢迎通过 Issue 反馈。
