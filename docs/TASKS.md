# 任务记录（单文件接力用）

> 规则：任务完成由用户决策后更新状态；已完成记录保留 1 周，超期清除。
> 详细背景另见 `D:\AI_biancheng\jiapu-api\docs\HANDOFF.md`「新任务线」节。

## 接续指引（2026-12-08，最新状态看这两条线）

- **任务线 8（已验收，2026-12-08 已推送）**：吊线图居中/缩放修复。改动在 `src/components/FamilyChart.vue`（补 worldStyle computed + fitView 留白 56px）。
- **任务线 7（阻塞中）**：支付宝 Vibe Pay 签约待生效 + 应用 2021007131656244 待审核上线；上线后做 e7 生产参数替换。其余子项（e1/e2/e3/e4/e6/e8）均已完成。
- 顶部「当前任务线：前端 UI 重构 + 谱牒字段补全」及其任务清单为**历史线**（全部已验收），勿再据此排期。

## 当前任务线：前端 UI 重构 + 谱牒字段补全

定案（用户已拍板）：
- ui1 = 方案A：PersonEditor 分组折叠 + 锚点 chips（5 组：①基本 ②生卒葬 ③婚姻子女 ④出继兼祧 ⑤履历简介）
- ui2 = 方案B：Management 树 + 抽屉式详情
- p3a = marriages.marriage_type（元配/继配/招赘/入赘）+ db.js ensureTableColumns 补列（参照「排行」列模式）
- p3b = persons.shang 早殇标记 + 齿录括注「殇」（谱例：殇不撰齿录，只括注）
- 手动导出备份功能保留；每阶段完工停下等用户验收，禁止自动 commit/push。

设计规范要点：4px 栅格 --space-*、字号 12/14/16/20/24/32px、卡片边框或阴影其一、圆角 6/8px、
主题色 #508674 系、禁内联样式/魔法数/渐变/emoji 图标、语义化标签。
engineAdapter 零导入纯函数，label/note 渲染时实时计算不进库，前端改完部署即生效。

## 任务清单

| ID | 内容 | 状态 |
|----|------|------|
| ui1 | PersonEditor.vue 分组折叠 + 锚点 chips（逻辑/字段/校验不动） | 已完成（2026-12-07 用户验收） |
| ui2 | Management.vue 树 + 抽屉式详情 | 已完成（2026-12-07 用户验收） |
| p3a | marriages.marriage_type 字段 + ensureTableColumns 补列 | 已完成（2026-12-07 用户验收） |
| p3b | persons.shang 早殇标记 + 齿录括注「殇」 | 已完成（2026-12-07 用户验收） |
| verify | build + label/note 不回归 + 交付验收清单 | 已完成（2026-12-07） |

## ui1 改动清单（2026-12-07）

文件：`src/components/PersonEditor.vue`（仅模板结构与样式 + 少量折叠状态 JS，字段/保存/删除/照片/字辈逻辑未动）

- 模板：5 组 `<section class="editor-group">` 分组折叠（v-show），组头为原生 button，含 ArrowDown 旋转指示
- 顶部新增锚点 chips（nav.group-chips），点击展开对应组并 scrollIntoView
- 「字辈管理」按钮移入「字辈/排行」行内
- 原散落的配偶/子女列表并入「③ 婚姻子女」组；新人员未保存时显示提示文案
- 「④ 出继兼祧」组加谱例说明文字
- JS：新增 groupChips/openGroups/toggleGroup/expandAndScroll；校验失败时展开全部分组保证错误可见
- 样式：删除旧 section-header/form-section-title/spouses-section 等，新增 chips/group 系列，全部走 --space/--text/design token
- 自测：npm run build 通过；label/note 渲染逻辑（engineAdapter）未触碰，无回归面

## p3a 改动清单（2026-12-07）

谱牒口径：婚配类型 元配/继配/招赘/入赘；配偶齿录 label「配/继配」（marriage_type 优先，回退 marriage_order）；招赘/入赘之夫注记「X家赘婿」。

- `src/utils/db.js`：marriages CREATE TABLE 加 marriage_type TEXT；ensureTableColumns 增加 marriages 表补列块（存量库 ALTER 自动补）；addMarriage 加 marriageType 参数；新增 updateMarriageType；getSpouses 返回 marriage_id/marriage_type
- `src/utils/engineAdapter.js`：新增 wifeTypeOf/uxorilocalHusband 映射；label 配偶支 marriage_type 继配优先；noteOf 招赘/入赘之夫注记「X家赘婿」
- `src/views/Management.vue`：添加配偶对话框增「婚配类型」选择（默认按已有配偶数：无→元配，有→继配）；addMarriage 传入类型
- `src/components/PersonEditor.vue`：配偶列表 tag 显示 marriage_type（缺省回退 原配/继配N）；每条配偶行加婚配类型下拉可修改（只读库隐藏）
- 自测：npm run build 通过；engineAdapter 桩测 6 项全过（元配 label=配、继配=继配、招赘 note=张女赘婿、始祖/长女/空 note 不回归）

## p3b 改动清单（2026-12-07）

谱牒口径：殇不撰齿录传文，名下仅括注「殇」（仍保留在世序中，不除名）。

- `src/utils/db.js`：persons CREATE TABLE 加 shang INTEGER DEFAULT 0；ensureTableColumns 补列（存量库自动 ALTER）；addPerson/updatePerson 读写 shang
- `src/utils/engineAdapter.js`：noteOf 追加「殇」括注；内部 raw 记录 shang，齿录 bioText 对殇者清空；people 输出契约不变（只用既有 note/bioText 字段）
- `src/components/PersonEditor.vue`：「② 生卒葬」组加「早殇」复选框；form/reset/watch 联动
- `src/views/Management.vue`：添加人员对话框加「早殇」复选框（享年下方）
- 自测：npm run build 通过；engineAdapter 桩测 5 项全过（殇 note=「殇」、传文清空、正常者不回归、label 不回归、殇者仍在序）

## verify 收尾（2026-12-07）

- 合并回归桩测 12 项全过：marriage_type（元配→配、继配→继配、招赘→「张女赘婿」）、shang（note=「殇」、传文清空、殇者仍在序且占排行）、原有口径（始祖、长女、父名+次子、出继「出继张大为嗣」）
- `npm run build` 通过
- 变更面：4 文件修改 + docs/TASKS.md 新增（未 commit，推送由用户决定）
  - src/components/PersonEditor.vue（ui1 分组折叠 + p3a/p3b UI）
  - src/views/Management.vue（ui2 抽屉 + p3a/p3b UI）
  - src/utils/db.js（marriage_type/shang 建表 + 补列 + 读写）
  - src/utils/engineAdapter.js（婚配类型 label/note + 殇注记）

## 任务线总结

前端 UI 重构 + 谱牒字段补全全部完成并验收：ui1 分组折叠、ui2 抽屉详情、p3a 婚配类型、p3b 早殇标记。
谱牒口径全集：出继「出为XX嗣」（原有）、继配 label、招赘/入赘「X家赘婿」、殇「殇」括注不撰传文。
存量库兼容：marriage_type/shang 均由 ensureTableColumns 自动 ALTER 补列，打开旧 .db 即生效。
待办：无（2026-12-07 已 commit 6230c51 并推送）。

## 当前任务线 2：前端 UI 改进批次 1（已完成，d3cd5f4 已推送）

| 项 | 内容 | 状态 |
|----|------|------|
| t1 | 站名不写死：默认「天下族谱」，私版设置表格 copy.siteName 可覆盖 | 已验收 |
| t2 | 登录/注册改灯箱弹窗（用户已拍板）；打印服务保持独立页；头像上传暂缓 | 已验收 |
| t3 | 顶栏/用户中心圆形首字头像；页面贴导航条根因修复（--space-10/12 未定义→归零，全改 --space-8） | 已验收 |
| t4 | 灯箱迭代：按用户提供的 CSDN 经典滑动实现重写（双表单 absolute 50% + 200% 双提示层反向滑动，inner left:-100% 初始偏移，注册面板白底盖滑出表单）；横移根因=EP 内联 width calc(100%-8px) 补偿，已 !important 覆盖 | 已验收（备注：灯箱还可再美观一点，留后续批次） |
| t5 | 套餐次数动态显示分析：结论=链路已通（admin 改 KV config/plans → GET /api/pay/plans → Pricing/Pay 动态渲染），线上显示 10 次系前端部署滞后，无需改码 | 已完成（分析） |

改动（2026-12-07）：
- src/utils/siteConfig.js：copy.siteName 默认值 饶氏族谱→天下族谱；index.html 静态 title 同步
- 新建 src/components/LoginDialog.vue：全局登录/注册灯箱（v-model 绑 store.loginDialogOpen）
- src/utils/store.js：新增 loginDialogOpen/loginDialogRedirect + openLoginDialog/closeLoginDialog
- src/App.vue：挂 LoginDialog；顶栏「登录」菜单项改原地弹窗按钮（不跳页）；圆形首字头像（28px，取用户名首字）
- src/views/Login.vue：改为 /login 直链兼容触发器（弹灯箱 + replace 回 redirect 或首页）
- src/views/PrintExport.vue：未登录拦截改原地弹灯箱（不再整页跳 /login）
- src/views/Account.vue：48px 圆形首字头像居中；Account/Login/Pay/PayResult/Pricing 间距 token 修复
- 已知决策：打印服务页保持独立页（后续可加轻量开通引导弹窗）；头像上传与昵称/改密码账号资料功能一并做
- 自测：npm run build 通过；HMR 可验

## 当前任务线 3：唯一父母约束 BUG（已完成，9daf326 待推送确认）

| 项 | 内容 | 状态 |
|----|------|------|
| b1 | 双挂根因：addChildToMother 无检查，parent_child 双母亲记录 + 显示走关系表 | 已完成 |
| b2 | 修复：addParentChild 唯一父/母约束（幂等+DUP_PARENT）；addChildToMother 改挂确认；openFile 时 normalizeUniqueParents 清洗存量双挂 | 已验收 |
| b3 | 迭代修复：删除 persons 字段兜底（改挂流程误伤「已是该人员的母亲」）；handleSelectPerson 改 getPerson 实时取库（母亲栏不跟改根因）；改挂后 emit saved 刷树 | 已验收 |

教训记录：子女关系双轨（parent_child + persons.father_id/mother_id），写改挂类操作必须「预检→确认→删旧→写新→同步字段→刷树」全链路；树节点对象是缓存，进编辑器前必须 getPerson 取最新。

## 当前任务线 4：吊线图（世系图页重写为自研吊线图，已完成待推送）

设计文档：`docs/吊线图前端复刻方案.md`。用户拍板：世系图页只留吊线图（宝塔式/平行式移除）、页面/菜单/路由更名「吊线图」、全量渲染、按前端 UI 风格适配；**不拷贝引擎源码**（红线），参照算法自研 + 口径复用 engineAdapter。

| 项 | 内容 | 状态 |
|----|------|------|
| D1 | FamilyChart.vue 重写：tidy 布局（世代纵向、兄弟横向）+ 珠/线渲染 + wheel 缩放/拖拽/fit；db.js 加 getAllParentChild | 已验收 |
| D2 | 数据源切换 engineDataFromDb（口径零漂移：label/note/长幼序/出继挂嗣父）；配偶珠、出继朱签、殇括注、note 悬停 | 已验收 |
| D3 | 点击珠弹人员卡（主珠+配偶珠均可点）、hover 高亮父子线、更名「吊线图」（App.vue×2/router/FamilyChart） | 已验收 |
| D4 | 引擎挂轴口径对齐：连线「父底中出→行距中点横串→子顶中入」+ 墨点、同代顶对齐、行首世代签（中文数字）、纸色系 --dx-paper/--dx-ink/--dx-rule/--dx-zhu | 已验收 |
| D5 | 交互迭代（用户拍板）：配偶珠回归**主珠右侧挂 + 虚线框**（不用引擎垂下式，组宽计入 tidy）；人员小弹窗弹**树外空白角**（左上优先→右上→底部居中，不贴珠不固定遮一角） | 已验收 |

改动（2026-12-07）：
- src/components/FamilyChart.vue：全量重写（ECharts 移除，主 bundle 2209KB→1176KB；Statistics 页仍用 echarts，依赖保留）
- src/views/Chart.vue：刷新链路改 chartRef.reload()（原 resize 触发已失效）
- src/utils/db.js：新增 getAllParentChild()（全量关系一次取数）
- src/App.vue / src/router.js：菜单与 meta 更名「吊线图」

关键教训（重要，勿重蹈）：
1. **Vue scoped 样式不命中 body 下动态探针 DOM**——measure 探针在 document.body 下建珠，无 data-v 属性，scoped 类样式不生效，量出无样式尺寸（小一半）导致珠交叠/fit 崩坏。修复：珠体样式（dx-*）拆到**非 scoped 全局 style 块** + 探针照引擎套 1200px 固定容器。
2. 引擎挂轴（diaoxian.js dxLayoutHang）关键口径已对齐并落码：连线三段式+墨点、同代顶对齐（行内居中会让有配偶者被抬升）、世代签签列让位 TAG_W=64、出继/兼祧朱色侧签（虚线退役）。
3. 数据层直接复用 engineDataFromDb（includeDaughters:true），禁止在吊线图内重推 label/长幼序；shang 从 getAllPersons 补读（engineAdapter 输出不加字段，保 validate 契约）。
4. roots 数组元素是 id（字符串），遍历勿用 r.id（曾致 undefined 混入树遍历）。

## 当前任务线 5：账号资料功能（已完成待推送）

用户拍板：头像上传 + 昵称修改 + 改密码一并做。存储确认：用户数据在 Blob 桶（jiapu-data）`user/<username>` JSON 记录，「KV」仅是键值式用法叫法，无新增存储。

| 项 | 内容 | 状态 |
|----|------|------|
| p1 | 后端 updateProfile/changePassword（scrypt 校验旧密码，改密后全端踢会话：kvList session/ 逐个判归属删除）+ me/login 补 nickname/avatar | 已完成 |
| p2 | 前端 auth.js 会话态扩展 + updateProfile/changePassword 封装 | 已完成 |
| p3 | Account.vue：头像上传（canvas 居中裁方 192px JPEG ≈15-40KB，服务端限 60KB）+ 昵称 inline 编辑（空=清除）+ 修改密码卡片 | 已完成 |
| p4 | App.vue 顶栏头像图优先/首字回退，显示名 昵称‖用户名 | 已完成 |

推送确认（2026-12-08）：jiapu（a31a087/fefdb8d/41b6198）与 jiapu-api（ac0854f）均已在远端，无未推送提交。

改动（2026-12-08）：
- jiapu-api：src/auth/service.js（updateProfile/changePassword/me/login）、src/pay/router.js、node-functions/[[default]].js（各加 POST /api/auth/profile、/api/auth/password）
- jiapu：src/utils/auth.js、src/views/Account.vue、src/App.vue
- 接口语义：字段缺省=不改、空串=清除；改密成功后所有设备需重登
- 自测：前端 build 通过，后端三文件 node --check 通过

## 当前任务线 6：登录灯箱美化（已完成待推送）

用户以截图批注 + 参考图（Digprelia 绿板）迭代驱动，最终形态：

| 项 | 内容 | 状态 |
|----|------|------|
| m1 | 品牌区：左上角品牌行（20px favicon + 动态站名），绿渐变底（#47836e→#7fb8a0 对角）+ 低透明度几何装饰（左下圆/右上菱/右下环） | 已验收 |
| m2 | 布局：绿板:表单 = **1:1.5**（40%/60%），注册态平移量按自宽重算（表单 66.67%、overlay -150%） | 已验收 |
| m3 | 表单：标题/副文案居中（衬线+竖条装饰已按批注去除）、label 移入 placeholder（登录态用户名仅「用户名」）、表单限宽 320px 居中、按钮 pill 自宽居中与绿板按钮同大 | 已验收 |
| m4 | 弹窗本体：8px 圆角、白边根因修复（dialog custom class 在根元素自身，scoped :deep 命中不了 → dialog 样式移全局块）、无关闭按钮 | 已验收（推送确认见任务线5） |

## 当前任务线 7：支付宝 Vibe Pay 开通 + 后端上线（进行中，2026-12-08）

| 项 | 内容 | 状态 |
|----|------|------|
| e1 | 后端 jiapu-api 上线 api.shuichanga.cn（EdgeOne Node Functions，handler 模式无 express） | ✅ 已上线 |
| e2 | 存储切 Blob（@edgeone/pages-blob，命名空间 jiapu-data，KV 桥已弃用删除） | ✅ |
| e3 | 支付链路沙箱联调（下单/查单/回跳/自动开通 perm.print） | ✅ |
| e4 | AUTH（登录/会话/权限）+ /admin 管理后台（ADMIN_TOKEN 登录、权限管理、手工兜底开通、退款关单） | ✅ |
| e5 | Vibe Pay 开通：类目「在线工具 A0003_B0112」签约已提交待生效；应用 2021007131656244 已提审待上线 | ⏳ 等支付宝 |
| e6 | SYNC 模块（在线库 .db Blob 上传/经 /api/db/online 下发） | ✅ 已实现并部署（2026-12-08 核实：后端 uploadOnlineDb/downloadOnlineDb/getOnlineDbMeta + /api/sync/db 读写 + 管理后台「授予同步权限」；前端 Management.vue 发布对话框：选代数范围→exportSubsetDb→整库替换。发布按钮仅在本地库模式 + hasSyncPerm 时显示） |
| e7 | 生产参数替换（APPID 2021007131656244 + 应用私钥 + 支付宝公钥 + 生产网关 openapi.alipay.com，EdgeOne 环境变量） | ⏳ 等应用上线 |
| e8 | 前端支付/权限接线（Pay.vue 未登录拦截 + Authorization Bearer 下单 + 成功后 refreshMe 刷权限，已实现） | ✅ 已核对 |

## 当前任务线 8：吊线图居中/缩放修复（已验收，2026-12-08 已推送）

用户报：树贴左上、顶部无呼吸空间、缩放无效。根因：**模板绑定了 `:style="worldStyle"` 但组件从未定义该 computed**——scale/tx/ty 只改数字无任何渲染效果（滚轮缩放/重置按钮全部失效的统一根因）。

改动（2026-12-08，仅 src/components/FamilyChart.vue）：
- 补 worldStyle computed：`translate(tx,ty) scale(s)` + `transformOrigin: '0 0'`（fit 公式按左上推导）
- fitView 加呼吸空间：四周留白 ≥56px（avail = rect - 2*56）再等比适配，树主体水平垂直双居中
- 滚轮缩放（围绕指针）/拖拽平移/重置 既有逻辑不变，绑定修复后自然生效
- 自测：build 通过；浏览器实测三项 PASS（水平居中差 1px、顶部留白 248px、滚轮围绕光标缩放、重置还原）

关键事实：后端环境变量（沙箱期）ALIPAY_APP_ID=9021000173664878、私钥拆 KEY/KEY_2 两段、网关 sandbox、CORS_ORIGIN=rao.shuichanga.cn,zupu.shuichanga.cn、PUBLIC_BASE_URL=https://api.shuichanga.cn、ADMIN_TOKEN 用户自设。平台坑记录：Node Functions 产物含 express 会强制 Express 模式且 POST body 挂起 → 入口必须 handler 模式 + 自带轻路由；含中文用户名的 %LOCALAPPDATA% 路径会让 jq --slurpfile 失败 → 调 Skill runtime 命令时 LOCALAPPDATA=C:\eo-local（junction）。公版 zupu 曾部署滞后（旧构建），2026-12-08 用户重新部署已生效。

补充（2026-12-08，任务线 6 登录灯箱收尾，仅 src/components/LoginDialog.vue）：
- 滑动机制保持经典双面板结构不变；全部为视觉/布局层修改
- 关键教训：**el-dialog 的 custom class 挂在 .el-dialog 元素自身**，scoped `:deep()` 只命中后代——dialog 根样式（padding/圆角/overflow）必须写全局 style 块
- 关键教训：**translateX 百分比按元素自身宽计算**——面板宽度比例一旦改动，所有平移量必须按 自宽↔容器宽 换算重算，否则面板滑不到位/滑出边界
- 自测：build 通过；浏览器实测四项全 PASS（比例、注册态表单完整可见、pill 圆角、切换往返）

## 历史已完成（保留 1 周内）

- 2026-12-07 任务线3 唯一父母约束（9daf326 用户手动推送成功）
- 2026-12-07 任务线2 前端 UI 改进批次 1（d3cd5f4 已推送）
- 2026-12-07 任务线1 前端 UI 重构 + 谱牒字段补全（6230c51 已推送）
- 2026-12-07 之前：登录/付费/打印拦截链路（auth.js、Login、Pay、PrintExport、CORS）；女儿称谓（长女/次女/三女，jiapu 2ad9042 已推送）
