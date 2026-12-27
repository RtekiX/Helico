# FlashGuide 团队协作与交付规范（Team Flow v4）

> 升级于 **`Soraori v8.1.0 · 晴空碑影` 全站迁移、6 图红框复盘与 L0–L3 容器体系确立**之后。  
> 核心变化：明确**“用户只做第一体验反馈、主负责人独立拍板、专家池按问题域弹性编组”**的协作模式，并在原有 7 道发布铁律基础上新增 **Gate 8（单源 Token 与二级页一致性）** 与 **Gate 9（视觉—交互意符语法与 L0–L3 容器分层）**。  
> 相关文档：[SILENT_CRAFT_PLAYBOOK.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/SILENT_CRAFT_PLAYBOOK.md)（去文本与跨语言盲测规范）· [RELEASE_SOP.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/RELEASE_SOP.md)（正式发版流程）· [CHANGELOG.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/CHANGELOG.md)（版本变更留痕）。

---

## 一、协作模式与弹性专家编制（Team Flow v4）

### 1.1 决策权分工

| 角色 | 定位 | 职责边界 |
| :--- | :--- | :--- |
| **用户（First Experience User）** | **第一体验用户（仅反馈）** | 提供真实上手体感、红框批注截图、真实行程数据与偏好信号；**无需承担 A/B 方案拍板或设计选择题** |
| **主负责人（Executive Product Lead）** | **主代理（唯一拍板人）** | 对 APP 的终局视觉、交互、架构与可靠性负总责；**无诱导中立发题**组织专项讨论，综合多方论据直接拍板、推进落地并交付可验收结果 |

> **协作铁律**：凡属团队可调研、推演、实测解决的产品/视觉/交互取舍，**严禁把选择题丢回给用户**。只有涉及用户真实账户/权限/外部环境或重大方向变更时才向用户同步。

### 1.2 弹性专家池（按问题域按需增减/轮换）

不再死守固定人数，避免把压力堆在单个评审官身上。主负责人按本轮课题动态召集、裁撤或轮换专家：

| 专家池分组 | 代表角色 / Subagent | 典型召集场景 | 否决权 / 门禁标准 |
| :--- | :--- | :--- | :--- |
| **产品与数据** | `product-manager`、`competitor-ux-researcher`、`data-editorial-architect` | 需求取舍、文案死刑清扫、脱敏竞品对标、统计口径与场馆归并 | 拦截无证据功能、废话文案与伪精确指标 |
| **视觉与排版** | `brand-art-director`、`editorial-type-director`、`design-critic` | 品牌美学、材质光影、字体声部与 CJK 微排版、逐像素把关 | **审美一票否决权（Aesthetic Veto）** |
| **交互与容器** | `ixd-specialist`（交互与意符系统） | 视觉—交互映射、手势反馈、键盘弹层动效、L0–L3 容器边界 | 拦截误导性意符、嵌套半层与交互卡顿 |
| **零历史视觉研究组** | `D1–D8`（Clean-Slate 视觉研究员） | 跳出历史包袱做视觉体系调研、方案碰撞与独立批评 | 打破团队回音室与“老方案惯性” |
| **工程与验证** | `qa-engineer`、`browser` | 源码边界、自动化审计、跨端兼容、双视口与多状态实机取证 | **工程一票否决权（Engineering Veto）**；`ConsoleErrors = 0` |
| **零记忆盲测组** | `beta-user`、`intl-blind-tester` | **单次即抛、零历史记忆**的真实玩家盲测与去文本可懂度盲测 | 满意度门禁 **≥ 9.0 / 10**；严禁复用旧实例 |

---

## 二、9 道不可妥协的发布铁律（Team Flow v4 Hard Gates）

> **任何一条不达标即无条件 VETO，严禁以“P2 以后再改”带病交付。**

1. **闸门 1 · 字体人格闸（Zero Default-Font Laziness）**
   - 严禁全站裸奔单一系统默认黑体。启用三声部字体体系（`Sora` 展示、`Manrope` 西文人文无衬线、`IBM Plex Mono` 等宽表格数字 + 原生/按需 CJK 字体），确保跨中/日/英/数字拥有清晰的刊物层级与品牌辨识度。
2. **闸门 2 · 逐句文案死刑与零脑补闸（Copy Deletion Gate & Zero Speculative Features）**
   - 任何非数据文案必须经受“删了会死吗”清扫：严禁内部免责声明、无意义伪编号、未验证假设工作流（如把抽选/放榜/入金焊死在新建必经之路）。
3. **闸门 3 · 零假组件禁令（No Toy Widgets）**
   - 严禁用假色板冒充封面上传、用硬编码城市药丸冒充地图/场馆搜索、用死板 `< >` 小箭头冒充滑动月历。要么给真实能力（选图、手势滑动切月、OSM 智能检索），要么克制省略。
4. **闸门 4 · 多状态 × 双极性全屏矩阵必审（Mandatory `0 / 1 / N` + Light/Dark Matrix）**
   - 每次重大交付必须按真实数据验收以下状态矩阵：
     - **`0` 场待去**（归档艺术画布态，上下留白构成明确版式张力，无孤立白弹窗盒）；
     - **`1` 场待去**（主角海报倒计时态，零死灰废白）；
     - **`N` 场待去 + 无图/有图混排归档**（弹性主角 + 细线刊物列表）；
     - **浅色 / 暗色（Light / Dark）双极性**（确认对比度、材质透明感与阴影层级在双模式下均自洽，无发脏/渗字）。
5. **闸门 5 · 自然阅读轴与 3 秒重心闸（Natural Scan Axis & 3-Second Focal Test）**
   - 3 秒眯眼测试下，第一视觉焦点必须是**演出内容与情绪**，严禁巨型黑方块日期号喧宾夺主；年度海报按自然月份（`01`–`12`）纵轴分组，严禁强塞双栏 Z 字跳读，避免不合理换行与断词。
6. **闸门 6 · 脱敏竞品并排与单次零记忆盲测闸（Unprimed Competitor & Fresh-Instance Rule）**
   - `beta-user`、`intl-blind-tester` 与 `competitor-ux-researcher` 接收**原始实机截屏**（**不附带内部口径提示**），对标 Flighty / Apple Invites / DICE / Day One / Things 3 / Casa BRUTUS。
   - **单次即抛零记忆铁律**：每次盲测必须通过 `invoke_subagent` 创建**全新零历史实例**，严禁跨轮复用带有历史记忆的旧盲测者 `conversationId`。
7. **闸门 7 · 原创性与照片灵魂闸（Originality & Photo-Soul Gate）**
   - 视觉语言必须源自冻结的 **`Soraori v8.1.0 · 晴空碑影`**（以 [tokens.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/theme/v8/tokens.ts) 为单一真源，承接 [DESIGN_SYSTEM_V7_SORAORI.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/DESIGN_SYSTEM_V7_SORAORI.md) 品牌基因）：严禁退回泛滥的“AI 米白和纸 + 衬线 + 朱红圆章”伪文艺模板或低俗渐变；守住清透晴空底色、冷冽银辉几何标记与克制的材质层次。
8. **闸门 8 · `Soraori v8.1.0` 单源 Token 与二级页一致性闸（Single-Source Token & Secondary-Page Parity）**
   - **一级页与所有二级页/弹窗/选择器必须共享同一套 Token**，严禁“主页面精致、二级页裸奔旧色值或随意造语义字号 Token”。
   - 强制约束：内容无关的 **8 档封闭字号标尺**（`64 / 52 / 28 / 20 / 17 / 14 / 12 / 11`）、CJK **`400 ↔ 600` 字重规则**（`300` 仅限暗色 `≥ 52pt` 展示数字）、**APCA `≥ |Lc| 63`**、**Z1 平面卡片 `shadow.none`**、Light/Dark 双极性通过 [ThemeContext.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/theme/v8/ThemeContext.tsx) 统一下发。
   - **自动化静态门禁**：必须通过 `npm run audit:tokens`（[audit-tokens.mjs](file:///c:/CIAPF/摸鱼/FlashGuide/scripts/audit-tokens.mjs)），确保全仓 7 项指标全零：`legacyTokens=0`、`cedarMist=0`、`weight500=0`、`weight700=0`、`offScaleSizes=0`、`hardcodedTokyoUI=0`、`lotteryCopyUI=0`。
9. **闸门 9 · 视觉—交互意符语法与 L0–L3 容器分层闸（Affordance Grammar & Container Taxonomy）**
   - **5 类专用交互意符（严禁混用，纯文本严格只读）**：
     - **`⌄ / ⌃`**（紧贴文字右侧）→ `L0` 原地展开 / `L1` 锚定选择；
     - **`›`**（贴最右侧）→ 推入新页面或新流程；
     - **`⤢`**（全屏展开）→ 进入 `L3` 全屏沉浸视图；
     - **`↗`**（外跳）→ 内置/系统外链浏览器或外部地图；
     - **`+`**（空槽创建）→ 明确可添加的空位态，严禁画成灰暗禁用态；
     - **纯文本 / 顶栏静态锚点**：默认只读，零假按钮感（仅在真实可交互时赋予意符与反馈，如滚动后出现的回顶锚点）。
   - **4 级容器标准（严禁 92% 伪半层与 `L2 → L2` 嵌套）**：
     - **`L0`**（原地内联/手风琴）：轻量折叠、详情内补充字段、原地编辑；
     - **`L1`**（锚定浮层/确认，`blur.none`）：局部操作菜单、破坏性确认、长按封面操作（如`更换封面`/`移除封面`）；
     - **`L2`**（高不透明瓷白毛玻璃半层，`≤ 78%`，键盘展开 `94%`）：短表单、工具菜单（如 `UtilitySheet`）、快速筛选；必须确保背层真模糊且无残影文字透出；
     - **`L3`**（真全屏页面）：复杂地图、年鉴海报、外链浏览器（`YearReviewModal`、`JapanMapModal`、`InAppBrowserModal`），无抓手条、无底部 8% 漏边。
   - **真实用户内容韧性**：
     - **Split Gallery Plate**：用户上传带文字或高信息密度的 Hero 封面时，上半区保留纯净画面，下半区使用纯色深底托盘承接标题与倒计时，避免文字“打架”；长按触发 `L1` 更换/移除菜单；
     - **智能场馆—城市去重**：月份眉线保持纯粹（`12 —————`），由 `formatVenueWithSmartCity` 在场馆已含城市名时不重复拼接，缺失时补 ` · {city}`。

---

## 三、标准执行闭环（Execution Loop）

1. **Raw User Feedback（真实反馈输入）**：收集用户实机体验、红框截图与真实数据痛点，**原样保留用户视角**；
2. **Unprimed Multi-Role Debate（无诱导多角色辩论）**：主负责人按问题域召集相关专家（如视觉、排版、`ixd-specialist`、零历史研究组），**不预设答案**进行交叉质疑与方案收敛；
3. **Product Lead Executive Decision（主负责人拍板）**：主负责人综合权衡做出唯一明确决策，输出收敛的修改清单（不把选择题甩给用户）；
4. **Implementation & Automated Gates（落地与自动化门禁）**：执行代码改造并跑通全部静态门禁：
   - `npm run audit:tokens`（7/7 全绿）
   - `npx @expo/agent-cli typecheck`（`0` 错误）
   - `npx @expo/agent-cli lint`（本次改动文件 `0` 错误 / `0` 警告；发版前同步检查 Web 导出）
5. **Pixel Verification & Fresh-Instance Blind Test（实机像素验收、全高度截屏闸门与零记忆盲测）**：
   - **Full-Height Pixel QA Gate（强制）**：凡涉及视觉布局、SVG/Canvas 矢量图、背景渐变、海报或地图的改动，交付用户前**必须**使用真实渲染环境抓取完整视口高度的分段高清截图（顶部 / 中段 / 底部，严禁只看首屏或仅靠静态门禁替代肉眼验收），自检无任何硬边截断、接缝、错位或溢出后，提交 **`D8 Chief Visual Design Critic`** 独立审阅并拿到明确 **PASS** 方可交付；
   - 在可用视口与 Light/Dark 双模式下核验实机画面与动效质感，需要外部盲测时新建零记忆实例执行（尊重用户环境与权限，避免无谓高频弹窗）；
6. **Deliverable & Release SOP（留痕交付）**：更新 [CHANGELOG.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/CHANGELOG.md) 记录变更与可回滚边界；正式打标或产出安卓 APK/AAB 时严格执行 [RELEASE_SOP.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/RELEASE_SOP.md)，沉淀通用方法至 [SILENT_CRAFT_PLAYBOOK.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/SILENT_CRAFT_PLAYBOOK.md)。
