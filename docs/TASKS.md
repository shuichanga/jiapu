# 任务记录（单文件接力用）

> 规则：任务完成由用户决策后更新状态；已完成记录保留 1 周，超期清除。
> 本文件为唯一接续文件（原 `jiapu-api\docs\HANDOFF.md` 已删除，其关键口径/工作规矩迁入本文件末尾）。
> 精简原则（2026-12-08）：只留状态表格 + 定案口径 + 踩坑教训；逐条改动清单由 git log / 代码本身承载，不再复述。

## 接续指引（2026-12-13 收口，全部任务已完结并推送）

- **任务线 9（2026-12-08 已完成并推送）**：谱名/名讳拆字段 + 行传重写（乙·时序顺叙），ZPPaiBan 与后端零改动。
- **任务线 7（已完成，2026-12-08 用户确认）**：支付宝 Vibe Pay 开通 + 后端上线全部落地，e1~e8 全绿（含 e5 签约生效/应用上线、e7 生产参数替换）。支付/权限/SYNC/ADMIN 全链生产可用。
- **任务线 8（已验收，2026-12-08 已推送）**：吊线图居中/缩放修复（补 worldStyle computed + fitView 留白 56px）。
- **任务线 10~12（2026-12-13 已验收并推送）**：照片存储目录默认化；人员基本信息布局优化；吊线图错位/均分/收缩规则（前端 + 排版引擎挂轴/长卷 + 世代签换行）。详见下方各线。
- **任务线 13（2026-12-13 已改完待验收）**：打开数据库改二选一弹窗恢复换库能力；发布按钮问题经澄清为未登录所致（`perm.sync=false`），非 bug、登录即显示。
- **任务线 14（2026-12-13 已改完待验收）**：发布对话框代数范围支持手输（allow-create）+ 正整数校验 + 预设动态生成。
- 下方「任务线 1~12」均为**历史线**（全部已验收并推送），勿再据此排期。
- **当前待验收：任务线 13、14**（均**未 commit 未 push**，用户确认后再提交）。

## 任务线 10：照片存储目录默认化（2026-12-13 已验收并推送）

用户拍板**路线 A（选文件夹打开）**。浏览器硬约束：`showOpenFilePicker` 的文件句柄**无法反推父目录**，所以"打开 .db 后自动定位同级 photos"在"选文件"交互下做不到，必须改为选文件夹（或记住首次目录）。

**定案行为（勿翻案）**：

- 打开/新建族谱都选**库文件夹**，`.db` 放文件夹内，照片存同级 `photos/<姓名>/`；整个文件夹拷走即完整备份。
- 目录句柄存 IndexedDB（新增 `dirHandleStore.js`）；下次打开复用，权限失效时只需一次轻点击重新授权，不再弹目录选择器。
- 打开库：有 `photo_path` 记录**且**缺 photos 文件夹才提示（可当场创建）；无记录完全不提示。
- 新建库：选文件夹后提示是否创建 photos；已存在则不提示。
- 添加照片：无 photos 时询问并创建，有则直接存、不打扰。
- App.vue 原"数据库一加载就弹照片目录选择框"整套移除。

| 项 | 内容 | 状态 |
|----|------|------|
| p1 | db.js：setDirectoryHandle 改为只检测不创建；新增 hasPhotosFolder / getPhotoRecordCount；openFile 支持外部句柄；saveAsFile 改选文件夹 + saveToFolder | 已完成 |
| p2 | 新增 src/utils/dirHandleStore.js（原生 IndexedDB 句柄持久化 / 权限恢复 / 枚举 .db） | 已完成 |
| p3 | Management.vue：打开与新建走选文件夹、多库选择对话框、按需提示；App.vue 删除旧弹窗与样式 | 已完成 |
| p4 | PersonEditor.vue：添加照片时按需提示创建 photos | 已完成 |
| verify | npm run build 通过；目录筛选与关键符号自测通过 | 已完成 |

## 任务线 11：人员表单基本信息布局修正（2026-12-13 已验收并推送）

- 身份卡（照片左 / 谱名·名讳右）此前未生效的两个根因：① `.identity-fields` 原 `flex:1 1 240px`，在约 348px 面板里 `147+16+240` 超宽被 `flex-wrap` 整块换行；② `@media(max-width:560px)` 把照片与字段都强制 `flex-basis:100%`。现改为 `flex:1 1 0; min-width:140px` 并删除该媒体查询，由 flex 自行按可用宽度同行排列。
- 字辈/排行由「两个 select（点开才出现输入框）」改为**输入框常驻 + 框内三角下拉**：三角用 `el-dropdown` 选预设，`el-input` 可直接手输；`el-input__suffix-inner` 默认 `pointer-events:none`，三角须显式 `pointer-events:auto` 才可点。类名 `zibei-paihing-row` 修正为 `zibei-paihang-row`。
- 排行预设按性别过滤（`rankOptionsByGender` / `rankPlaceholder`）：男 长子~五子，女 长女~五女，不再男女混排；性别切换后预设即时更新，已填文本不自动改写。六子及以上等非常规值直接输入。本生父房排行仍用全量 `rankOptions`（男女皆可，按本人实际房次填写）。
- 随后再按用户要求去掉照片的 `el-form-item` 上「照片」二字标签，使照片框顶部与右侧谱名/名讳标签顶部齐平（无头 Edge 实拍确认）。
- 验证：无头 Edge 实测 348px 面板下照片与谱名/名讳左右并排、顶部对齐、三角点击可弹出预设；`npm run build` 通过。

## 任务线 12：吊线图错位修复 + 子女均分 + 朱签移位 + 本生父虚线（2026-12-13；含四次纠错，已验收并推送）

用户反馈两张截图：吊线错位；上下代布局想均分（2 子左右、3 子左中右）；继出朱签与本体重叠、问是否连本生父虚线。

**⚠️ 二次纠错（最重要，勿再翻回去）**：本任务线第一版把「行 y 与连线统一用 `generation` 字段」当修复，结果用户实测**错位更严重**。原因：`generation` 是用户填写/引擎推导的**显示世次**，常与树结构深度不符（亲兄弟 gen 被填成 2 和 5、父子跨代），拿它当 y 会把亲兄弟拆到不同行、父子不相邻，吊线彻底乱。**正确口径：行 y 与连线中点一律用树深度 `depthOf`（父子恒相邻行），`generation` 只用于世代签显示，绝不作为布局坐标。** 构造用例（兄弟 gen=2/5）已证：用 gen 字段会把兄弟拆到 y=94/y=188 两行；用树深度三者同行且父居中。

**定案行为（勿翻案）**：
1. **行 y = 树深度**：dfs 时记录 `depthOf[id]`（根 0、每代 +1）；`rowY[depth]` 定珠子 y；连线中点 `rowY[depthOf[子]] - ROWGAP/2`，与珠子同口径。父子恒相邻、兄弟恒同行。
2. **世代签只显示世次**：标签取该深度行人员的 `generation`（`rowGen[d]`），不参与布局定位。
3. **子女按父居中均分（等宽槽口径必须一致）**：父子树宽 = `子女数 × slotW + 间隔`，`slotW = 最宽子女子树宽`；`measureW` 与 `place` 都用这一个口径。父落自己区间中点 = 首尾子女槽中点；2 子左右、3 子左中右，父恒居中。**错误写法**：父宽用「子女宽求和」而子槽用「最宽子树」——两口径不一致会让父偏离子女、子树溢出重叠（第一版就是这么错的）。
4. **朱签移到珠顶上方**：`.dx-ji` 从右侧（`right:-11px`）改为珠顶上方居中（`bottom:100%; left:50%`）；有签的行顶部预留 `JI_TOP=40`（两字竖排约 34px + 间距），保持同代顶对齐、签不压珠/不压入线墨点。
5. **补画本生父虚线**：按原始复刻方案 `docs/吊线图前端复刻方案.md:26,38`（T3「正珠在嗣父位 + 虚线连本生父」），出继/出养者到 `bf`（本生父，须在图中）画朱色点线 `.dx-bf-edge`，画在实线之下。

**"虚线退役"口径澄清（重要）**：组件头注释原写"虚线退役，古法注记统一"，经查是落码时把原始拍板方案（要虚线）误改，且该注释把决定归属"引擎同律"但本仓无引擎源码。文档 :65 明确网站吊线图是**屏显交互视图**、打印才走引擎、视觉允许差异。故网站吊线图按原方案**保留虚线**；若打印引擎某体例不用虚线，不影响此视图。

| 项 | 内容 | 状态 |
|----|------|------|
| 12.1 | 纠错：行 y/连线从 gen 字段改回树深度 depthOf；世代签改用 rowGen 显示 | 已完成 |
| 12.2 | 纠错：等宽槽口径统一（measureW 与 place 同用 子女数×slotW）；父恒居中、无溢出 | 已完成 |
| 12.3 | 朱签移珠顶 + JI_TOP=40 预留；补本生父虚线（dashLines/dashOut/dx-bf-edge） | 已完成 |
| 12.4 | Node 构造用例 4 场景全过；无头 Edge 实拍确认均分/签不压珠/虚线；npm run build | 已完成 |

**⚠️ 三次纠错（数值爆炸，2026-12-13，最重要）**：用户加载真实 20 世族谱（约 47 主珠）后**只看到一条横线、看不到珠**。取证脚本读到 `worldTransform: translate(-1.5e6px) scale(0.15)`、珠子 `left: 1.1376e7px`（千万级）——根因是 12.3 版横向 tidy 用「父宽 = 子女数 × 最宽子女子树宽」的等宽槽，宽度随树深**指数膨胀**（20 世多分支 → 千万 px），fitView 把 scale 压到下限 0.15、珠全被推出视口。

**最终定案（勿再改回）**：横向布局改为**线性 cursor tidy**——叶子沿 cursor 依次占槽（`cursorX += groupW + GAP_X`），父取首尾子女中心中点（`x0=(first+last)/2 - mainW/2`），总宽 = 叶子数 × 叶宽，随规模**线性**增长。删掉 `subtreeW`/`measureW` 递归。连线侧 `zs` 同步改为 `(childrenMap[id]||[]).filter(c => pos[c])` 与布局过滤口径一致。`measureW` 等宽槽那套（12.3 引入）永久废弃。

验证：无头 Edge 构造 1633 人深树 maxLeft 从千万降到 3.4 万；拟真 26 珠 20 世 scale 从 0.15 恢复到 0.415、珠全在视口内；`npm run build` 通过。

| 项 | 内容 | 状态 |
|----|------|------|
| 12.5 | 纠错：等宽槽改线性 cursor tidy，消除深树宽度指数爆炸 | 已完成（已验收） |

**⚠️ 四次纠错（线性 cursor 空档，2026-12-13，当前最终定案）**：用户指出线性 cursor 版仍有浪费——「文德公」有子树者被子树撑开，与无子树的「文智/文兴」兄弟之间裂出大段无意义空档（该横坐标上下两行均无珠）。用户给出草图：无子树兄弟应紧凑并排，有子树者的子树在下一行展开、不应反推上层兄弟间距。

**当前最终定案（取代 12.5 线性 cursor，勿再改回）**：横向布局改为**子树轮廓避让（tidy tree）**——
- 后序 `build(id)` 自底向上算 `contour[id][r]`（子树在相对深度 r 行的 `[l,r]` 占位）与 `rel[子女]`（相对父的左偏移）；
- 子女先紧凑初排（紧挨前一兄弟右侧 + GAP_X），仅当某子女子树与已排子女子树在**同一相对行**真实重叠才右移到刚好不碰；
- 父主珠中心 = 首尾子女主珠中心中点（`shift` 整段平移）；父自身轮廓 r=0；
- 绝对定位 `placeAbs` 子 x = 父 x + rel，根之间也做轮廓避让；最后统一右移保证最左珠不越过世代签列。
- 宽度随叶子数**线性**增长，不随深度膨胀（规避三次纠错的千万 px 事故）。`kidsOf` 过滤 `depthOf[c]===depthOf[id]+1` 剔除环/悬挂/跨层引用。连线 bxOf/行 y 口径不变。

验证：无头浏览器构造 26 珠（仲信公三子：文智/文兴无子树 + 文德带 4 子深链）——三兄弟 left=156/198/240 均匀紧凑、父=198 落首尾中点、文德四子在下一行 93~219 展开不推挤上层；坐标 72~240 正常量级、零重叠。再构造三兄弟**皆有子树**（31 珠）检验拥挤避让——maxX 429（必要时推开）、仍零重叠。`npm run build` 通过。

| 项 | 内容 | 状态 |
|----|------|------|
| 12.6 | 线性 cursor 改子树轮廓避让（tidy tree），无子树兄弟紧凑、子树不反推上层、零重叠 | 已验收 |

**12.7（排版引擎同步收缩规则，2026-12-13）**：用户确认前端 12.6 效果符合预期，但打印排版引擎（`D:/AI_biancheng/ZPPaiBan`，私有仓）的吊线图仍是旧效果（有子树兄弟撑开无子树兄弟、留大段空档），要求**只把收缩规则移植给它、其它不动**。
- 改动范围：仅 `ZPPaiBan/src/js/tieli/diaoxian.js` 的 `dxLayoutHang()` 内 `layout(gx)` 一个函数（挂轴横向布局）；卷轴 `dxLayout()`、行 y（`yOf=rowY[gen]`）、连线、签、镜像、DOM 渲染、样式全部不动。
- 移植要点：与前端同律的轮廓避让，但适配引擎两处口径差异——①引擎行 y 由 `gen` 字段决定（非树深度），故轮廓相对行用 `d = gen − gen[id]`，与渲染行同口径；②配偶珠垂在夫珠下方不占横向宽，自身行占宽用 `size[id].w`（非前端 groupW）。保留 `gx` 自适应收紧循环、`{xOf,treeW}` 返回契约、统一右移使最左珠 x=0（后续居中镜像口径不变）。
- 验证：`npm install` + `npm run build`（引擎单文件 dist/index.html）通过；无头 Edge 加载真实引擎 iframe、setData 构造「仲信公三子：文德带4子 + 文兴/文答无子树」——三兄弟 left=1068/1149/1230（间隔81=珠宽59+gx22，紧凑均匀）、父=1149 落首尾中点、文德四子在下一行 947~1190 展开不推挤；截图目视确认；卷轴模式 dxAxis=scroll 同数据 9 珠正常渲染（未受影响）。
- 注意：引擎仓 `dist/` 在 .gitignore（构建产物不入版本库），改动在引擎源码；dev server 已读新 dist。

| 项 | 内容 | 状态 |
|----|------|------|
| 12.7 | 排版引擎 dxLayoutHang 移植子树轮廓避让收缩规则，仅改横向 layout 一个函数 | 已验收 |

**12.8（排版引擎长卷同步收缩规则，2026-12-13）**：用户确认引擎挂轴改好后，要求长卷（`dxLayout`）同样应用收缩规则，**注意方向对调**。
- 改动范围：仅 `ZPPaiBan/src/js/tieli/diaoxian.js` 的 `dxLayout()` 内 `layout(gy)` 一个函数（长卷纵向布局）；`dxLayoutHang()`、行/列定位、连线、书脊、签、镜像、DOM、样式全部不动。
- 方向对调（与 12.7 挂轴的关键差异）：长卷**兄弟沿 y 纵排、世代沿 x 分列**（挂轴相反）；纵向占高用 `size[id].h`（配偶横挂夫珠右侧不占纵向，挂轴用 `size[id].w`）；相对行仍 `d=gen−gen[id]` 与 `colX[gen]` 同口径；间隔用 `gy`；保留 `gy` 自适应收紧循环、`{yOf,treeH}` 返回契约、版心 `top0` 居中、统一上移使最上珠 y=0。
- 验证：`npm run build` 通过；无头 Edge 加载真实引擎、注入仲信公三子构造数据（dxAxis=scroll, ltr）——世代沿 x 分列 left=68/129/190/251（一~四世），三兄弟 top=973.99/1074.99/1175.99（间隔101=珠高+gy，紧凑均匀）、父仲信=1074.99 落首尾中点、文德四子在下一列 top 823.7~1126.7 展开不推挤；截图目视确认；挂轴模式回归 9 珠正常渲染未被影响。
| 项 | 内容 | 状态 |
|----|------|------|
| 12.8 | 排版引擎 dxLayout(长卷) 移植子树轮廓避让，方向对调(h/w、y/x)，仅改纵向 layout 一个函数 | 已验收 |

**12.9（挂轴左开世代签换行修复，2026-12-13）**：用户反馈挂轴左开(ltr)三字世次签「十一世/十二世…」折成两行，右开(rtl)正常。
- 根因：挂轴签横排（`writing-mode: horizontal-tb`）但 `.dx-tag span` **漏了 `white-space: nowrap`**；左开签贴版心右缘（`tagX=frameW-TAG_W-TAG_GAP`）、右侧无展开空间，三字签折行；右开贴左缘、向右有空间故不折。量测：修复前 ltr 三字签 46×32（两行）、rtl 53×20（单行）。
- 修复：仅 `ZPPaiBan/src/styles/tieli-sushi.css` 挂轴签规则补 `white-space: nowrap`（一条 CSS 声明，不动定位/布局 JS；三字签 53px < 预留 TAG_W=64，不溢出版心）。
- 验证：`npm run build` 通过；引擎实测量测 ltr/rtl 三字签均 53×20（单行）、二字签 41×20，左右一致。

**12.10（出继本生父虚线——古谱口径考证，2026-12-13）**：用户问引擎是否要给出继者与本生父也加虚线。考证结论（用户已拍板，见末条）：
- 引擎现行依据是**谱法文献萧显兵《回线法》**：「出继兼祧同宗血缘用实线，识别靠名旁注记」——10-18 二轮已明确「虚线退役，古法注记统一，实线=血缘承继、虚线预留异血缘挂线」；引擎长卷/挂轴/苏式均只画朱色侧签注记（出继/兼祧），**不画本生父虚线**。
- 网站前端 FamilyChart 的虚线来自原始复刻方案 T3「正珠在嗣父位 + 虚线连本生父」，2026-12-13 已按此补画（朱色点线 `.dx-bf-edge`）。
- 两套口径并存的原因（TASKS 前文已定）：网站吊线图=屏显交互视图，打印才走引擎，视觉允许差异。
- **用户拍板（2026-12-13）：保持古法、引擎不加虚线**。理由：古谱本无虚线、打印是正式谱面宜从古、引擎系有意退役。故引擎两体例**不改**；前端 FamilyChart 的朱色虚线（屏显辅助）保留不变。此问题结案。

**12.11（收口推送，2026-12-13）**：用户验收通过，明确要求推送。主仓 jiapu（任务线 10~12 + 文档）与排版引擎私仓 ZPPaiBan（12.7/12.8 收缩规则 + 12.9 世代签 nowrap）各自单独提交并推送。引擎仓 `dist/` 不入版本库，部署机需重新 `npm run build` 才会更新打印页产物。

## 任务线 13：打开数据库换库 + 发布按钮回归修复（2026-12-13，已改完待验收）

用户反馈两问题（均由任务线 10「选文件夹打开」引入）：
1. 打开库后再点「打开数据库」提示已打开，**无法换另一个库**；
2. **「发布在线库」按钮完全看不到**，无法发布线上库。

**根因（同源）**：`handleOpenDb` 第一步调 `restoreLastFolder()` 静默复用上次目录句柄（权限 granted 直接返回、不弹选择），用户想换库时反复被拉回旧库 → 既换不了库，也无法切到本地库 → `state.readOnly` 一直为 true（在线库只读）→ 发布按钮 `v-if="!state.readOnly && hasSyncPerm()"` 不成立而隐藏。发布按钮条件本身未被改动、链路无误。

**定案修复（仅 `src/views/Management.vue`）**：
- `handleOpenDb` 改为每次先弹**二选一对话框**：「打开上次的库」（有历史记录才显示，含库名）/「换一个文件夹」（用户选定方案）。删除 `restoreLastFolder`，拆出 `openLastFolder`（授权 prompt 时走重新授权确认，失败则回退手选）/ `pickNewFolder`（showDirectoryPicker）/ `resolveDbInFolder`（列 .db，单库直开、多库复用原选择对话框）。
- 换库能力恢复后，`doOpenDb` 的 `setDbSource('local')` → `readOnly=false` 正常执行，发布按钮随之恢复（未改 doOpenDb / store / 发布逻辑）。
- 照片目录按需提示、多库选择、句柄持久化全部保持原行为。

**验证**：`npm run build` 通过；无头 Edge 实测——无历史记录时弹窗仅 1 张「换一个文件夹」卡片；构造历史记录后弹窗 2 张卡片且正确显示「我的族谱.db」，二选一逻辑成立。

| 项 | 内容 | 状态 |
|----|------|------|
| 13.1 | 打开数据库改二选一弹窗（上次的库 / 换一个文件夹），恢复换库能力 | 已完成（待用户验收） |
| 13.2 | 发布按钮问题——**根因更正见下**：非换库同源，实为未登录（`perm.sync=false`）；登录即显示，非 bug、未改码 | 已澄清（非代码问题） |
| 13.3 | 构建 + 无头浏览器双分支验证 | 已完成 |

**13.2 根因更正（2026-12-13，用户实测澄清）**：发布按钮 `v-if="!state.readOnly && hasSyncPerm()"` 两个条件——本地库满足第一条，但 `hasSyncPerm()` 要求 `authState.perm.sync === true`（仅站长账号登录后持有）。用户当时处于**未登录态**（导航栏显示「登录」），`/auth/me` 返回 401 触发 `refreshMe()` 内 `clearSession()` 清会话，故按钮隐藏——这是设计预期，非任务线 10/13 引入的回归。**重新登录即显示**，无需改码。此前"换库卡住导致 readOnly 恒 true"的判断有误，特此更正。

---

## 任务线 14：发布对话框代数范围支持手输（2026-12-13，已改完待验收）

**问题**：发布在线库对话框的「代数范围」是写死下拉 `[1,2,3,5,10,12]` + 「全部」，库超过 12 代时只能选「全部」，无法发布中间跨度（如 1~18 代）。

**定案修复（仅 `src/views/Management.vue`）**：
- 下拉改 `filterable + allow-create + default-first-option`：保留选择、`placeholder="选择或输入代数（如 18）"` 支持手输任意正整数。
- 预设选项由写死 6 项改为 `computed` 按库内最大代数动态生成（可覆盖到 20 代等）。
- 新增 `pubRangeInvalid`（`'all'` 或正整数才合法；空/0/负数/小数/字母判非法）：非法时显示红色提示、禁用发布按钮、`handlePublish` 再拦一道。
- `pubEndGen` 与 `handlePublish` 的导出 `endGen` 统一口径（手输超库内最大代数时 clamp 到 max，避免子集与 URL 上报不一致）。`exportSubsetDb` 调用参数 `v-model` 字符串值经 `Number()` 兼容（allow-create 产生字符串）。

**验证**：`npm run build` 通过；复刻计算口径 10/10 用例通过（全部/预设12/手输18/超界25/起始偏移/空/0/负/小数/字母）；真实 ElSelect + allow-create 无头浏览器实测——预设 20 项、手输 `'18'`→endGen 18、`'abc'`→invalid=true、数字 12→endGen 12，字符串/数字混用无冲突。临时文件清理、验证浏览器已关闭。

| 项 | 内容 | 状态 |
|----|------|------|
| 14.1 | 代数范围下拉改可选可输（allow-create）+ 预设动态生成 | 已完成（待用户验收） |
| 14.2 | 手输值正整数校验 + UI 禁用/提示 + 导出口径统一 | 已完成（待用户验收） |
| 14.3 | 构建 + 计算用例 + 真实 ElSelect 浏览器验证 | 已完成 |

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
- 公版（zupu）零配置：不读设置表格/在线库；`loadSiteConfig` 在 public 下**不发 CONFIG_URL 请求**（即使误配也跳过，2026-12-12 加防御），因此不会再有 /vika-config 500 与「设置表格拉取失败」告警。私版 CONFIG_URL 留空或 public 模式下配了值都不请求——公版部署请把 CONFIG_URL 留空，维格云变量只留在私版（rao）。
- `/api/auth/me` 未登录/会话失效返回 401 是有意设计：前端校验失败自动清会话，浏览器控制台 401 红字是固有行为，不影响功能，勿改为 200 空态
- **照片目录**：库文件夹与同级 `photos/` 是固定打包结构；`showOpenFilePicker` 无法从文件反推父目录，所以打开/新建均走「选文件夹」（2026-12-12 用户拍板路线 A），目录句柄存 IndexedDB 由 `dirHandleStore.js` 管理；App.vue 不再弹照片目录选择框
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
