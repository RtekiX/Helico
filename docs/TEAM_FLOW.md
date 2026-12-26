# FlashGuide 团队架构与交付规范（Team Flow v3）

> 确立于 **`v2.0.0` 用户 9 图红框复盘**之后。目标：彻底打破内部回音室与“自嗨式打勾”，以真实竞品基准、多状态整屏实测与 6 道硬性否决闸门，守住顶级消费级产品的审美与体验底线。  
> **v5.0 新增方法论与跨语言盲测规范**：详见 [SILENT_CRAFT_PLAYBOOK.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/SILENT_CRAFT_PLAYBOOK.md)（含零中文盲测员 `intl-blind-tester`、去文本分级标尺与反腐化验收流程）。  
> **正式发版与签名 APK/AAB 流程**：详见 [RELEASE_SOP.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/RELEASE_SOP.md)。

---

## 一、扩编后独立制衡编制（10 角色）

| 角色 | Subagent / 负责人 | 职责边界 | 否决权 / 门禁标准 |
| :--- | :--- | :--- | :--- |
| **主负责人（Head）** | 主代理 | 产品终局体验判断、跨角色冲突拍板、架构守门、向用户呈报决策 | 最终 Ship / Hold 裁决 |
| **产品经理** | `product-manager` | 真实证据需求门槛、逐句文案死刑清扫、防脑补功能 | 拦截无证据假设与废话文案 |
| **独立竞品调研员（新招）** | `competitor-ux-researcher` | **脱敏无提示**对标 Flighty / Apple Invites / DICE / Day One / Things 3 / Casa BRUTUS | 拦截“开发者拼装 Demo 味” |
| **字体与刊物排版总监（新招）** | `editorial-type-director` | 三声部 CJK/Latin/Numeral 字体配比、印刷级微排版、去字降噪、海报纵轴编排 | 拦截全默认字体与重心倒挂 |
| **品牌美术与空间构图总监（新招）** | `brand-art-director` | `0 / 1 / N` 多状态全屏空间构图、和纸与黑胶材质光影、真实封面视觉体系 | 拦截居中白盒死白与假色板 |
| **数据与编辑架构师** | `data-editorial-architect` | 真实可靠统计口径、场馆归并、跨语种标题识别、隐私红线 | 拦截自相矛盾数字与伪精确指标 |
| **交互体验设计师** | `interaction-designer` | 零摩擦手势（滑动切月历、智能场馆搜索）、`zIndex` 叠加栈、单手操作 | 保障 `360px` / `390px` 顺滑 |
| **设计系统评审官** | `design-critic` | 对照 [DESIGN_SYSTEM_V7_SORAORI.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/DESIGN_SYSTEM_V7_SORAORI.md) 与 7 道新铁律逐像素审查 | **审美一票否决权（Aesthetic Veto）** |
| **QA 工程师** | `qa-engineer` | 源码边界、隐私过滤、跨端兼容、状态回归、无控制台/网络报错 | **工程一票否决权（Engineering Veto）** |
| **内测用户** | `beta-user` | **无内部背景提示**的真实 Live / 远征玩家盲测打分 | 满意度门禁 **≥ 9.0 / 10** |
| **实机巡检** | `browser` | `390×844` + `360×640` 双视口、`0 / 1 / N` 三态实机截屏取证 | `ConsoleErrors = 0`、`Failed = 0` |

---

## 二、7 道不可妥协的全新发布铁律（Team Flow v3 Hard Gates）

> **任何一条不达标即无条件 VETO，严禁以“P2 以后再改”带病打标。**

1. **闸门 1 · 字体人格闸（Zero Default-Font Laziness）**
   - 严禁全站裸奔单一系统默认黑体。必须启用多声部字体体系（展示衬线 / 多语种人文无衬线 / 等宽表格数字），确保跨中/日/英/数字拥有清晰的刊物层级与品牌辨识度。
2. **闸门 2 · 逐句文案死刑与零脑补闸（Copy Deletion Gate & Zero Speculative Features）**
   - 任何非数据文案必须经受“删了会死吗”清扫：严禁内部会计免责声明（如 `另录 X 航班 · 已计入…不计入…`）、无意义伪编号（如 `FG-2026-JP-014`）、未验证假设工作流（如把抽选/放榜/入金焊死在新建必经之路）。
3. **闸门 3 · 零假组件禁令（No Toy Widgets）**
   - 严禁用假色板（`暮色/静影/晴岚/微醺`）冒充封面上传、用硬编码城市药丸冒充地图/场馆搜索、用死板 `< >` 小箭头冒充滑动月历。要么给真实能力（`expo-image-picker`、手势滑动切月、智能场馆检索），要么克制省略。
4. **闸门 4 · 多状态全屏矩阵必审（Mandatory `0 / 1 / N` Matrix）**
   - 每次版本交付必须全屏截图验收三种真实状态：
     - **`0` 场待去**（归档艺术画布态，上下留白构成明确版式张力，无孤立白弹窗盒）；
     - **`1` 场待去**（如 `2027.02.03 She is Legend Live 2027 @ Zepp Haneda`，全幅倒计时主角海报态，零 65% 死灰废白）；
     - **`N` 场待去 + 无图/有图混排归档**（弹性主角 + 细线刊物列表，兼顾真实照片与纯文字美学）。
5. **闸门 5 · 自然阅读轴与 3 秒重心闸（Natural Scan Axis & 3-Second Focal Test）**
   - 3 秒眯眼测试下，第一视觉焦点必须是**演出内容与情绪**，严禁巨型黑方块日期号喧宾夺主；年度海报严禁强塞双栏 Z 字跳读，必须按自然月份（`01`–`12`）纵轴分组且保留真实区分主语（乐队名/副标）。
6. **闸门 6 · 脱敏竞品并排羞耻闸（Unprimed Competitor Side-by-Side Gate & Fresh-Instance Rule）**
   - `beta-user`、`intl-blind-tester` 与 `competitor-ux-researcher` 接收**原始实机截屏**（**不附带内部 PRD 口径提示或自夸指标**），直接与 Flighty / Apple Invites / DICE / Day One / Things 3 / Casa BRUTUS 并排对照；只要有一丝“开发者前端拼装 Demo 味”，直接 VETO。
   - **单次即抛零记忆铁律（Fresh-Instance Blind Testing，自下一轮起严格执行）**：每次盲测（包括 `beta-user` 与 `intl-blind-tester`）必须通过 `invoke_subagent` 全新创建一个零历史记忆的新盲测者实例，**严禁跨轮复用带有历史对话记忆的旧盲测者 `conversationId`**，彻底杜绝熟悉度偏差与确认偏误。
7. **闸门 7 · 原创性与照片灵魂闸（Originality & Photo-Soul Gate）**
   - 视觉语言必须源自 [DESIGN_SYSTEM_V7_SORAORI.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/DESIGN_SYSTEM_V7_SORAORI.md)（「空織 · Soraori」）：严禁退回全网泛滥的“AI 米白和纸 + 衬线 + 朱红圆章”伪文艺模板，同时严禁低俗二次元贴纸换皮或高饱和赛博紫渐变；必须守住 3 个 3 米外可辨的 FlashGuide 独家签名——**晴空斜光冠顶**、**拉丝银八芒星菱印（`✦` / `── ◇ ──`）**、**银铃纵线与织脊手帖卡**。

---

## 三、标准发布流水线

1. **Benchmark & Spec**：对照 6 道铁律与竞品基准输出规格（新增角色独立把关）；
2. **Engineering & Static Gate**：`npx tsc --noEmit`（`0`）、`npx @expo/agent-cli lint`（`0`）、`npx expo export --platform web`（`0`）+ 真实数据单测；
3. **Multi-State Browser Capture**：`browser` 在 `390×844` / `360×640` 完成 `0 / 1 / N` 全状态取证，`ConsoleErrors = 0`、`Failed = 0`；
4. **Triple + Independent Veto Gate**：`design-critic` + `qa-engineer` + `competitor-ux-researcher`（脱敏）+ 全新零记忆实例的 `beta-user`（≥ `9.0 / 10`，脱敏，禁止复用旧实例）+ 全新零记忆实例的 `intl-blind-tester`（禁止复用旧实例）；
5. **Changelog, Git Tag & Executive Deck**：更新 [CHANGELOG.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/CHANGELOG.md) + Commit + Annotated Tag + 图片汇报 PPT。
