# 任务记录（单文件接力用）

> 规则：任务完成由用户决策后更新状态；已完成记录保留 1 周，超期清除。
> 本文件为唯一接续文件（原 `jiapu-api\docs\HANDOFF.md` 已删除，其关键口径/工作规矩迁入本文件末尾）。
> 精简原则（2026-12-08）：只留状态表格 + 定案口径 + 踩坑教训；逐条改动清单由 git log / 代码本身承载，不再复述。

## 接续指引（2026-12-08 收口，全部任务已完结）

- **任务线 9（2026-12-08 已完成并推送）**：谱名/名讳拆字段 + 行传重写（乙·时序顺叙），ZPPaiBan 与后端零改动。
- **任务线 7（已完成，2026-12-08 用户确认）**：支付宝 Vibe Pay 开通 + 后端上线全部落地，e1~e8 全绿（含 e5 签约生效/应用上线、e7 生产参数替换）。支付/权限/SYNC/ADMIN 全链生产可用。
- **任务线 8（已验收，2026-12-08 已推送）**：吊线图居中/缩放修复（补 worldStyle computed + fitView 留白 56px）。
- 下方「任务线 1~8」均为**历史线**（全部已验收并推送），勿再据此排期。
- **当前无待办任务**。

---

# 历史任务线（全部已验收并推送，仅供追溯）

## 任务线 1：前端 UI 重构 + 谱牒字段补全

定案：ui1=PersonEditor 分组折叠 + 锚点 chips（5 组：①基本 ②生卒葬 ③婚姻子女 ④出继兼祧 ⑤履历简介）；ui2=Management 树 + 抽屉式详情；p3a=marriages.marriage_type（元配/继配/招赘/入赘）；p3b=persons.shang 早殇标记；手动导出备份功能保留。

设计规范要点：4px 栅格 --space-*、字号 12/14/16/20/24/32px、卡片边框或阴影其一、圆角 6/8px、主题色 #508674 系、禁内联样式/魔法数/渐变/emoji 图标、语义化标签。engineAdapter 零导入纯函数，label/note 渲染时实时计算不进库，前端改完部署即生效。

谱牒口径（定案）：出继「出为XX嗣」；继配 label；招赘/入赘「X家赘婿」；殇「殇」括注不撰传文（仍保留世序不除名）。存量库 marriage_type/shang 由 ensureTableColumns 自动 ALTER 补列，打开旧 .db 即生效。

| ID | 内容 | 状态 |
|----|------|------|
| ui1 | PersonEditor.vue 分组折叠 + 锚点 chips | 已验收 |
| ui2 | Management.vue 树 + 抽屉式详情 | 已验收 |
| p3a | marriages.marriage_type 字段 + 补列 | 已验收 |
| p3b | persons.shang 早殇标记 + 齿录括注「殇」 | 已验收 |
| verify | build + label/note 不回归 | 已完成 |

## 任务线 2：前端 UI 改进批次 1（d3cd5f4）

| 项 | 内容 | 状态 |
|----|------|------|
| t1 | 站名不写死：默认「天下族谱」，私版 copy.siteName 可覆盖 | 已验收 |
| t2 | 登录/注册改灯箱弹窗；打印服务保持独立页；头像上传暂缓（后续并入任务线5） | 已验收 |
| t3 | 顶栏/用户中心圆形首字头像；页面贴导航条根因修复（--space-10/12 未定义→归零，全改 --space-8） | 已验收 |
| t4 | 灯箱经典双表单滑动实现；横移根因=EP 内联 width calc(100%-8px) 补偿，已 !important 覆盖 | 已验收 |
| t5 | 套餐次数动态显示：链路已通，线上显示 10 次系前端部署滞后，无需改码 | 已完成（分析） |

## 任务线 3：唯一父母约束 BUG（9daf326）

| 项 | 内容 | 状态 |
|----|------|------|
| b1 | 双挂根因：addChildToMother 无检查，parent_child 双母亲记录 + 显示走关系表 | 已完成 |
| b2 | 修复：addParentChild 唯一父/母约束（幂等+DUP_PARENT）；改挂确认；openFile 时 normalizeUniqueParents 清洗存量双挂 | 已验收 |
| b3 | 迭代修复：删除 persons 字段兜底；handleSelectPerson 改 getPerson 实时取库；改挂后 emit saved 刷树 | 已验收 |

教训：子女关系双轨（parent_child + persons.father_id/mother_id），写改挂类操作必须「预检→确认→删旧→写新→同步字段→刷树」全链路；树节点对象是缓存，进编辑器前必须 getPerson 取最新。

## 任务线 4：吊线图（自研吊线图，设计文档 `docs/吊线图前端复刻方案.md`）

拍板：世系图页只留吊线图（宝塔式/平行式移除）、页面/菜单/路由更名「吊线图」、全量渲染、按前端 UI 风格适配；**不拷贝引擎源码**（红线），参照算法自研 + 口径复用 engineAdapter。

| 项 | 内容 | 状态 |
|----|------|------|
| D1 | FamilyChart.vue 重写：tidy 布局 + 珠/线渲染 + wheel 缩放/拖拽/fit；db.js 加 getAllParentChild | 已验收 |
| D2 | 数据源切换 engineDataFromDb（label/note/长幼序/出继挂嗣父零漂移）；配偶珠、出继朱签、殇括注、note 悬停 | 已验收 |
| D3 | 点击珠弹人员卡、hover 高亮父子线、更名「吊线图」 | 已验收 |
| D4 | 引擎挂轴口径对齐：连线三段式+墨点、同代顶对齐、行首世代签、纸色系 --dx-* | 已验收 |
| D5 | 交互迭代：配偶珠主珠右侧挂 + 虚线框（组宽计入 tidy）；人员小弹窗弹树外空白角 | 已验收 |

关键教训（勿重蹈）：
1. **Vue scoped 样式不命中 body 下动态探针 DOM**——measure 探针在 document.body 下建珠无 data-v，量出无样式尺寸导致珠交叠/fit 崩坏。修复：珠体样式（dx-*）拆到**非 scoped 全局 style 块** + 探针套 1200px 固定容器。
2. 引擎挂轴（diaoxian.js dxLayoutHang）已对齐落码：连线三段式+墨点、同代顶对齐（行内居中会让有配偶者被抬升）、世代签让位 TAG_W=64、出继/兼祧朱色侧签。
3. 数据层直接复用 engineDataFromDb（includeDaughters:true），禁止在吊线图内重推 label/长幼序；shang 从 getAllPersons 补读（保 validate 契约）。
4. roots 数组元素是 id（字符串），遍历勿用 r.id。

## 任务线 5：账号资料功能

拍板：头像上传 + 昵称修改 + 改密码一并做。用户数据在 Blob 桶（jiapu-data）`user/<username>` JSON，「KV」仅是键值式叫法。**接口语义：字段缺省=不改、空串=清除；改密成功后所有设备需重登。**

| 项 | 内容 | 状态 |
|----|------|------|
| p1 | 后端 updateProfile/changePassword（scrypt 校验旧密码，改密后全端踢会话）+ me/login 补 nickname/avatar | 已完成 |
| p2 | 前端 auth.js 会话态扩展 + updateProfile/changePassword 封装 | 已完成 |
| p3 | Account.vue：头像上传（canvas 裁方 192px JPEG，服务端限 60KB）+ 昵称 inline 编辑 + 修改密码卡片 | 已完成 |
| p4 | App.vue 顶栏头像图优先/首字回退，显示名 昵称‖用户名 | 已完成 |

## 任务线 6：登录灯箱美化

用户以截图批注 + 参考图（Digprelia 绿板）迭代驱动，最终形态：

| 项 | 内容 | 状态 |
|----|------|------|
| m1 | 品牌行（20px favicon + 动态站名）、绿渐变底 + 低透明度几何装饰 | 已验收 |
| m2 | 绿板:表单 = 1:1.5（40%/60%），注册态平移量按自宽重算 | 已验收 |
| m3 | 标题/副文案居中、label 移入 placeholder、表单限宽 320px、按钮 pill 自宽居中 | 已验收 |
| m4 | 8px 圆角、白边根因修复（dialog custom class 在根元素自身，scoped :deep 命中不了 → 样式移全局块）、无关闭按钮 | 已验收 |

教训：el-dialog 的 custom class 挂在 .el-dialog 元素自身，scoped `:deep()` 只命中后代——dialog 根样式（padding/圆角/overflow）必须写全局 style 块；translateX 百分比按元素自身宽计算——面板宽度比例一改，所有平移量必须按 自宽↔容器宽 换算重算。

## 任务线 7：支付宝 Vibe Pay 开通 + 后端上线（✅ 全部完成，2026-12-08 用户确认）

| 项 | 内容 | 状态 |
|----|------|------|
| e1 | 后端 jiapu-api 上线 api.shuichanga.cn（EdgeOne Node Functions，handler 模式无 express） | ✅ 已上线 |
| e2 | 存储切 Blob（@edgeone/pages-blob，命名空间 jiapu-data，KV 桥已弃用删除） | ✅ |
| e3 | 支付链路沙箱联调（下单/查单/回跳/自动开通 perm.print） | ✅ |
| e4 | AUTH + /admin 管理后台（ADMIN_TOKEN 登录、权限管理、手工兜底开通、退款关单） | ✅ |
| e5 | Vibe Pay 开通：类目「在线工具 A0003_B0112」签约生效；应用 2021007131656244 已上线 | ✅ 2026-12-08 用户确认 |
| e6 | SYNC 模块（.db Blob 上传/经 /api/db/online 下发 + /api/sync/db 读写 + 管理后台授予同步权限；前端发布对话框选代数范围→整库替换，仅本地库模式+hasSyncPerm 显示） | ✅ 已部署 |
| e7 | 生产参数替换（APPID 2021007131656244 + 应用私钥 + 支付宝公钥 + 生产网关 openapi.alipay.com，EdgeOne 环境变量） | ✅ 2026-12-08 用户确认 |
| e8 | 前端支付/权限接线（Pay.vue 未登录拦截 + Authorization Bearer 下单 + 成功后 refreshMe 刷权限） | ✅ 已核对 |

收口结论：签约与应用上线均已生效，生产参数替换完成，支付链路进入生产态。全线 e1~e8 完成，无遗留。

## 任务线 8：吊线图居中/缩放修复（已验收并推送，2026-12-08）

根因与教训：**模板绑定了 `:style="worldStyle"` 但组件从未定义该 computed**——scale/tx/ty 只改数字无任何渲染效果（滚轮缩放/重置按钮全部失效的统一根因）。修复：补 worldStyle computed（`translate(tx,ty) scale(s)` + `transformOrigin:'0 0'`）+ fitView 四周留白 ≥56px 再等比适配双居中。

## 任务线 9：谱名/名讳拆字段 + 行传重写（2026-12-08 已推送）

定案口径（勿翻案）：

- **谱名 `name`**：谱面大字——树、吊线图、大字栏、`label` 的「父名+长子」、出继 note 的「出继某公为嗣」都用它，填「某某公」。
- **名讳 `hui`**：仅行传「公讳XX」的 XX，**选填**；缺则整段「公讳」省略，**不回退谱名**（用户拍板，覆盖此前"不写名"方案）。
- 现有 15 条 `name` 全是本名，按用户选择**保持原样当谱名、`hui` 留空**（零数据损失），之后在人员信息栏逐条补填名讳即生效。
- 列名 `hui` 与 `zi`/`hao` 风格一致；旧库/在线库打开时 `ensureTableColumns` 自动 ALTER 补列，无需手工迁移。
- **女眷不写「公讳XX」**：借父讳定位（父谱名+讳，同根去重，如「文渊公」+「文渊」→「文渊公之女」），无父用本人谱名（如「程氏。」）；**履历简介照常拼接**——现代人入谱有信息就写，旧谱无则自然留空，不硬造。
- 行传组织＝**乙·时序顺叙**：男丁起首「公讳hui，字zi，号hao。」→ 少时←学历 → 及长←职业/官职 → 生平←成就/评价/事迹 → 生卒葬并入末尾。空字段连同连接词整段跳过；换行归一为「。」、已有句号不重复；殇者 `bioText` 清空。
- **引擎零改动**：ZPPaiBan `bridge.js` 本就把 `name` 当谱面大字、`bioText` 独立整段进 `.p-bio`；后端只存 .db 二进制不解析列，均不用动。

| 项 | 内容 | 状态 |
|----|------|------|
| n1 | db.js：DDL/`ensureTableColumns`/`addPerson`/`updatePerson`/`buildTreeNode` 五处加 hui；INSERT 列数=占位符=32 | 已验收 |
| n2 | PersonEditor.vue：「姓名」→「谱名」+ 新增「名讳」输入；form/rules/reset/watch 四处同步 | 已验收 |
| n3 | engineAdapter.js：`bioTextOf` 重写（起首/时序词/生卒葬并入/空字段跳过/殇清空）+ 头注释同步 | 已验收 |
| n4 | Node 六类人物输出测试 + 真实库内存副本补列/CRUD + esbuild 语法检查 | 已完成 |

教训：女眷起首要防「谱名与名讳同根」重复（曾出现「文渊公讳文渊之女」），须去重；「公讳」只认 `hui`，缺值不回退，与旧「不写名」方案不可混用。

---

# 项目背景与工作规矩（原 `jiapu-api\docs\HANDOFF.md` 迁入，接力必读）

> 密钥明文永不入仓（ADMIN_TOKEN/支付宝密钥只在 EdgeOne 控制台与本机 .env）。

## 项目一句话与仓库路径

族谱工具：Vue3+Vite 前端（jiapu，公开仓）+ EdgeOne Pages Functions 轻后端（jiapu-api，私有仓）+ 排版引擎（ZPPaiBan 私有仓，**宿主零改动约定**）。

| 仓库 | 路径 | 说明 |
|---|---|---|
| shuichanga/jiapu | D:\AI_biancheng\jiapu | 前端，EdgeOne Pages 自动部署（push 即部署） |
| shuichanga/jiapu-api | D:\AI_biancheng\jiapu-api | 后端，EdgeOne Node Functions 自动部署 |
| shuichanga/ZPPaiBan | D:\AI_biancheng\ZPPaiBan | 排版引擎私仓，嵌入契约见 src/embed/bridge.js |

## 关键口径（定案，勿翻案）

- **域名角色**：rao.shuichanga.cn=私版（有在线库只读展示，**在线库发布/私版环境变量都在 rao**），zupu.shuichanga.cn=公版（不配维格云、不涉及在线库）；后端 api.shuichanga.cn；**两前端共用一个后端**（CORS_ORIGIN 逗号分隔多域名，且下单 siteOrigin 白名单校验后用于支付回跳，各站回各的 /pay/result）
- **收费模式**：打印/导出 PDF 收费（支付宝个人收款 alipay.trade.page.pay）；进入打印页免登录，点打印/导出才要求登录+perm.print；无权限引导 /pricing → /pay
- **套餐模型**：count(次数包,默认10次/9.90) / month(12.90,30天) / year(29.90) / forever(99.00)；single 已下架（PLAN_CHARS 保留 S 仅兼容历史订单号）。价格/次数后台可改：KV `config/plans`，公开目录 `GET /api/pay/plans`
- **权限口径**：打印权限只显示"有/无"；month/year 显示日期、forever"永久"、count 显示剩余 x/y 次；次数包 quota 与会员并存互不覆盖
- **支付链路**：下单（登录态+生效价）→ 新标签打开收银台，原页面轮询 `/api/pay/orders/:id` 就地确认；回跳 returnUrl = 发起站 `/pay/result?out_trade_no=...`（siteOrigin 命中 CORS_ORIGIN 白名单才用，防开放重定向；回退 PAY_RETURN_SITE_URL，再回退后端确认页）
- **在线库**：站长（perm.sync）选代数范围发布完整子集 .db → Blob 整文件替换 → 私版启动自动拉取只读展示；照片 base64 内嵌进 photos 表
- **存储**：EdgeOne Pages Blob（@edgeone/pages-blob），key 分层 user/ session/ order/ online/ config/plans；族谱数据不上数据库
- **退款**：全链路已真实验证（0.01 REFUND_SUCCESS）；out_request_no 自编、重试必须复用同一号；全额退款且 fund_change=Y 自动回收权益（count 扣 quota；month/year/forever 清有效期关 print，次数包余额未用尽保留 print）；部分退款/fund_change=N 不回收；幂等 revokedAt
- **订单时效**：time_expire=2 小时（北京时间），支付宝自动关单 → TRADE_CLOSED 映射 CLOSED；无定时任务
- zupu 端 /vika-config 返回 500 是**有意设计**（公版不配维格云变量，前端回退默认文案），勿修
- **多站复用**：支付宝 webpay 开通在应用（APP_ID）级别，其它独立后端网站配同一套 APP_ID/密钥即可收款，无需再签约；不共用后端与 KV

## 环境变量清单（值在 EdgeOne 控制台，勿入仓）

- 前端：VITE_SITE_MODE / VITE_API_BASE / VITE_DB_ONLINE_URL / VITE_CONFIG_URL（+VIKA_* 服务端变量走 vite 代理 /vika-config）
- 后端：ADMIN_TOKEN、CORS_ORIGIN（须含 zupu+rao 两站，同时是支付回跳 siteOrigin 白名单）、ALIPAY_APP_ID/ALIPAY_PUBLIC_KEY/ALIPAY_NOTIFY_URL、ALIPAY_PRIVATE_KEY(_2)（超 1000 字符拆两个自动拼接）、PUBLIC_BASE_URL=https://api.shuichanga.cn；PAY_RETURN_SITE_URL（可选兜底）
- 本地联调：jiapu-api `npm start`（8787，沙箱配置 .alipay-sandbox.json 不入 git）；jiapu `npm run dev`；本地无 Blob 凭证 → auth/sync 返回 503 KV_UNREADY 属预期；本地 data/ 可写所以退款复现不了线上问题

## 工作规矩（必读）

- **禁止自动 commit/push**：修完先交根因分析+改动清单+自测结果，用户确认后才推；push 时严禁 git add -A / add .，严格按文件暂存
- 阶段完工停下等验收；修复先取证再改码（抓包/F12 Network 是首选取证手段）
- **引擎仓库零改动**；JS 动态 DOM 不能依赖 scoped class（用 :deep 或公开 API 参数）
- 平台坑速查：EdgeOne Functions 用 handler 模式命名导出 onRequest（禁 express 出现在打包产物、禁默认导出函数）；部署包目录只读 → store.js 已加 memOrders 进程内缓存（真相源=支付宝+KV，勿回退纯磁盘实现）；KV store 级 strong 不生效须每次读显式传 strong；单环境变量限 1000 字符；Node22 Windows lstat dev 恒 0（跑沙箱命令用便携 node24）；金额比较一律用 amountToCents（BigInt 不支持小数）；含中文用户名的 %LOCALAPPDATA% 路径会让 jq --slurpfile 失败 → 调 Skill runtime 命令时设 LOCALAPPDATA=C:\eo-local（junction）

## 验证要点

- 前端改完 `npm run build`；后端 `node --check` 各文件
- 浏览器冒烟优先验证：/print 打印拦截+扣次、/pay 未登录引导、/login 注册回跳、/account 权限显示、/pay 下单新标签+轮询确认、/pay/result 回跳显示、/admin 价格管理表加载
- 测试临时文件一律清理，恢复公版默认态
