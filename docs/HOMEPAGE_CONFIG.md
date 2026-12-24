# 首页配置说明（公私一码）

## 原则

- **公版**：不填设置表格（`CONFIG_URL` 为空），首页自动使用代码内置默认内容——一套完整的姓氏文化产品页（源流、字辈、郡望堂号、族训、四张产品能力卡、影像）。
- **私版**：填一份设置表格（维格云键值对或本地 JSON），按下方点键逐项覆盖，即可展示本姓介绍与宗族文化。
- **逐键兜底**：表格里没写的键继续走公版默认，不会白屏；写了空值的键同样跳过。

---

## 一、完整配置项模板

### 1. 站点基本信息 `copy.*`

| 点键 | 默认值 | 说明 |
|---|---|---|
| `copy.siteName` | 天下族谱 | 顶栏 Logo 文字、页面标题后缀 |
| `copy.subtitle` | （空） | 站点副标题，进页面标题 |
| `copy.slogan` | 见代码 | Hero 主标语（首屏那句话） |
| `copy.contactEmail` | rao@shuichanga.cn | 页脚「联系方式」邮箱；填 `-` 隐藏 |
| `copy.blogUrl` | https://blog.shuichanga.cn/ | 页脚博客链接；填 `-` 隐藏 |
| `copy.blogLabel` | Rao's Blog | 页脚博客文字 |
| `copy.about` | 见代码 | 页脚「关于我们」，按换行分多段 |
| `copy.footerHall` | 天下族谱 | 页脚堂号匾额文字（如「汝南堂」）；填 `-` 隐藏 |
| `copy.footerSeals` | 族谱+传承 | 页脚两方朱印文字，用 `+` / `,` / `，` 分隔，取前两方 |
| `copy.footerMotto` | 木本水源 · 世代相承 | 页脚堂号匾额下的家训；填 `-` 隐藏 |

### 2. 资源与渊源 `assets.*` / `yuanyuan.*`

| 点键 | 默认值 | 说明 |
|---|---|---|
| `assets.bg` | /images/herobg.webp | Hero 背景；填 `.mp4`/`.webm` 时仅桌面端播放视频，移动端与「减少动态效果」回退 herobg.webp |
| `yuanyuan.bg` | /images/jiazuyuanyan.webp | 渊源区配图（home.origin.image 留空时回退到此） |
| `yuanyuan.text` | 见代码 | 渊源摘要（默认可见段） |
| `yuanyuan.more` | 见代码 | 渊源展开段（点「了解更多」后出现） |

### 3. 首页区块 `home.*`

#### 3.1 全局

| 点键 | 默认值 | 说明 |
|---|---|---|
| `home.sections` | `origin,zibei,hall,values,features,gallery` | 区块顺序与显隐，逗号分隔；见下方区块 id 表 |

#### 3.2 各区块字段

> 规律：`home.<区块id>.title` = 区块标题，`subtitle` = 副标题。下表只列各区块的专有字段。
> 所有字段留空 = 用公版默认；填了才覆盖。

| 区块 id | 点键 | 默认值 | 说明 |
|---|---|---|---|
| origin 渊源 | `home.origin.title` | 姓氏源流 | 区块标题 |
| | `home.origin.subtitle` | 源远流长，世代相传 | 正文上方小标题 |
| | `home.origin.text` | （空→回退 yuanyuan.text） | 默认可见的摘要段落，换行分段 |
| | `home.origin.more` | （空→回退 yuanyuan.more） | 「了解更多」展开的追加段落 |
| | `home.origin.moreLinkText` | （空） | 展开段末尾可点击链接的文字；留空则链接区不显示（文字留空时默认显示「阅读更多」） |
| | `home.origin.moreLinkUrl` | （空） | 展开段末尾链接地址，如 `/rao-yuanliu.html`；留空则链接区不显示 |
| | `home.origin.image` | （空→回退 yuanyuan.bg） | 右侧配图地址 |
| | `home.origin.quote` | （空→内置引文） | 底部引文；填 `-` 隐藏引文区 |
| | `home.origin.quoteBy` | （空→内置出处） | 引文出处 |
| | `home.origin.linkText` | 了解更多 | 展开按钮文字（收起时固定显示「收起 ↑」） |
| zibei 字辈 | `home.zibei.title` | 字辈派语 | 区块标题 |
| | `home.zibei.subtitle` | 一行字辈，串联起同宗同源的世代 | 副标题 |
| | `home.zibei.intro` | 见代码 | 字辈说明文字 |
| | `home.zibei.text` | 见代码（通用示例字辈） | 大字竖排展示的字辈，换行分句 |
| | `home.zibei.items` | （空） | 可选附加卡片，多行格式见第二节 |
| hall 郡望堂号 | `home.hall.title` | 郡望堂号 | 区块标题 |
| | `home.hall.subtitle` | 一个堂号，就是一段迁徙与奋斗史 | 副标题 |
| | `home.hall.intro` | 见代码 | 说明文字 |
| | `home.hall.items` | 见代码（郡望/堂号/堂联） | 卡片列表，多行格式 |
| values 族训 | `home.values.title` | 族训家规 | 区块标题 |
| | `home.values.subtitle` | 传家之本，在于德行 | 副标题 |
| | `home.values.intro` | 见代码 | 说明文字 |
| | `home.values.items` | 见代码（孝悌/耕读/忠信/勤俭） | 卡片列表，多行格式 |
| notables 先贤 | `home.notables.title` | 先贤风采 | 区块标题（默认不在 sections 中） |
| | `home.notables.subtitle` | 款款先贤，皆为后世榜样 | 副标题 |
| | `home.notables.intro` | （空） | 说明文字 |
| | `home.notables.items` | （空） | 人物卡片，多行格式 |
| timeline 大事记 | `home.timeline.title` | 家族大事记 | 区块标题（默认不在 sections 中） |
| | `home.timeline.subtitle` | 岁月流转，脉络可循 | 副标题 |
| | `home.timeline.intro` | （空） | 说明文字 |
| | `home.timeline.items` | （空） | 时间轴卡片，多行格式 |
| features 核心功能 | `home.features.title` | 核心功能 | 区块标题 |
| | `home.features.subtitle` | 从寻根到成书，让家族记忆真正落地 | 副标题 |
| | `home.features.enabled` | `true` | 填 `false` 隐藏整个区块 |
| | `home.features.items` | （空→内置四张产品卡） | 自定义功能卡，多行格式；留空即用内置「族谱树/吊线图/沉眠地图/排版打印」 |
| gallery 影像 | `home.gallery.title` | 家族影像 | 区块标题；图片来自 `photos` 字段 |
| | `home.gallery.subtitle` | 光影定格岁月，影像珍藏记忆 | 副标题 |
| actions 额外入口 | `home.actions.title` | 探索族谱 | 区块标题（默认不在 sections 中） |
| | `home.actions.subtitle` | 走进数字化的家族记忆 | 副标题 |
| | `home.actions.items` | （空） | 入口卡，多行格式；填了且列入 sections 才显示，避免与核心功能重复 |
| stats 数据速览 | `home.stats.title` | 数据速览 | 区块标题（默认不在 sections 中） |
| | `home.stats.subtitle` | （空） | 副标题 |
| | `home.stats.enabled` | `true` | 填 `false` 隐藏 |
| | `home.stats.items` | （空） | 指标卡，多行格式「指标\|数值」；未填则不显示 |

### 4. 影像 `photos`

设置表格里键名为 `photos`，值为多行文本，每行 `"标题","链接"`：

```
"祖宅老院","/images/old-house.jpg"
"家族合影","/images/family-1962.jpg"
```

不填则用公版默认的 5 张示例图。

### 5. SEO 与支付 `seo.*` / `pay.*`

| 点键 | 默认值 | 说明 |
|---|---|---|
| `seo.description` | （空） | 写入 meta description；空则不覆盖 index.html |
| `seo.keywords` | （空） | 写入 meta keywords |
| `pay.hint` | （空） | 打印服务页提示文字；价格由后端 `/api/pay/plans` 下发，不在表格配置 |

---

## 二、多行字段格式

`home.zibei.items`、`home.hall.items`、`home.values.items`、`home.notables.items`、`home.timeline.items`、`home.actions.items`、`home.stats.items`：每行一条，用 `|` 分段。

| 用途 | 格式 | 示例 |
|---|---|---|
| 普通卡片 | `标题\|说明` | `汝南堂\|郡望所在，族人以堂号相认` |
| 带图标/链接 | `标题\|说明\|链接\|图标` | `吊线图\|垂珠世系一目了然\|/chart\|collection` |
| 数据速览 | `指标\|数值` | `在谱人数\|128` |

- _LINK_ 可填站内路由（`/chart`）或页内锚点（`#sec-zibei`）；留空则卡片不可点。
- ICON 可用：`grid`、`reading`、`user`、`search`、`collection`、`school`、`location`、`star`、`flag`、`document`、`calendar`、`picture`、`data`；留空默认 `grid`。

### 卡片内换行

单元格里**真实换行 = 新卡片**。若想在**同一张卡片内**另起一行（如堂联写多对），在值里写字面量 `\n`（反斜杠 + 小写 n），页面会显示为换行：

```
堂联|上联：汝南世泽\n下联：饶氏家声\n横批：根深叶茂
```

填进 `home.hall.items` 后，页面上是**一张**「堂联」卡片，说明分三行显示。标题、说明都支持 `\n`；链接与图标段不解析。数据速览的「数值」列不建议换行。

## 三、区块 id 表（`home.sections` 可用值）

| id | 区块 | 默认是否显示 |
|---|---|---|
| `origin` | 渊源 / 姓氏源流 | ✅ |
| `zibei` | 字辈派语 | ✅ |
| `hall` | 郡望堂号 | ✅ |
| `values` | 族训家规 | ✅ |
| `notables` | 先贤风采 | ❌ |
| `timeline` | 家族大事记 | ❌ |
| `features` | 核心功能（产品能力） | ✅ |
| `gallery` | 家族影像 | ✅ |
| `actions` | 额外入口 | ❌ |
| `stats` | 数据速览 | ❌ |

顺序即书写顺序；不列出的区块不渲染；留空则按上表全开。

> 私版若要加先贤/大事记/数据速览，把对应 id 加进 `home.sections` 并填好 `items` 即可。

---

## 四、维格云表格填写示例

键值对模式：键列写点键，值列写内容。下表可直接复制为模板（值中 `|` 为字段分隔，单元格内换行用真实换行）：

| 键 | 值 |
|---|---|
| copy.siteName | 饶氏族谱 |
| copy.subtitle | 汝南堂 |
| copy.slogan | 汝南世泽，饶氏家声——追溯源流，铭记根本 |
| assets.bg | /images/beijing.webp |
| home.sections | origin,zibei,hall,values,notables,timeline,features,gallery,stats |
| home.origin.title | 饶姓源流 |
| home.origin.text | 饶姓得姓悠久，源出姬姓，以邑为氏…… |
| home.origin.more | 我族自先祖迁徙以来，重视教育传承…… |
| home.origin.moreLinkText | 阅读《饶氏源流考》全文 |
| home.origin.moreLinkUrl | /rao-yuanliu.html |
| home.origin.quote | 参天之木，必有其根；怀山之水，必有其源。 |
| home.origin.quoteBy | —— 族谱序 |
| home.origin.linkText | 了解更多 |
| home.zibei.text | 文 德 承 家 学　仁 厚 启 后 昆 |
| home.hall.items | 汝南堂\|郡望所在，族人以堂号相认 |
| home.values.items | 孝悌\|敬长慈幼，和睦宗族 |
| home.notables.items | （示例）先祖名讳\|年代 · 事迹简介 |
| home.timeline.items | 始迁祖定居\|年代 |
| home.features.enabled | true |
| home.stats.items | 在谱人数\|128 |
| photos | "祖宅老院","/images/old-house.jpg" |

多行字段的值在表格单元格里直接换行；`photos` 用「标题,链接」逐行。

> 本地 JSON 写法（嵌套对象或扁平点键均可）可参考 `public/site.config.sample.json`——该文件已被 `.gitignore` 排除，仅供本地填写示例，不会推送到仓库。

## 五、折叠与空值规则

- `home.origin.text` = 摘要，`home.origin.more` = 展开段；两者都空时回退 `yuanyuan.text/more`；展开段为空则「了解更多」按钮不出现。
- 展开段末尾的延伸阅读链接由 `home.origin.moreLinkText`（文字）与 `home.origin.moreLinkUrl`（地址，如 `/rao-yuanliu.html`）控制：地址留空则不显示；只填地址、文字留空时显示「阅读更多」。链接只在展开后出现，新标签页打开。
- `home.origin.quote` 填 `-` 隐藏引文区。
- 任何字段填空字符串或留空行 = 跳过该键，用默认值；不会显示空白卡片。
