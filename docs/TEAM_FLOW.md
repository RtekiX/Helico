# FlashGuide 团队架构与交付规范（Team Flow v2）

> 确立于 **`v0.9.0-annual-chronicle`** 启动前。目标：根绝“拼凑式交差”和“审美滑坡”，以精干协作流与双否决门禁保障每一次交付都达到**真实质变**。

---

## 一、重组后精干编制（7 核心角色）

| 角色 | Subagent / 负责人 | 职责边界 | 否决权 / 门禁标准 |
| :--- | :--- | :--- | :--- |
| **主负责人（Head）** | 主代理 | 产品终局体验判断、冲突拍板、架构守门、正式向用户做演示汇报 | 最终 Ship / Hold 裁决 |
| **产品经理** | `product-manager` | 场景取舍、防臃肿红线、真实样本配比 | 拦截无价值堆料 |
| **数据与编辑架构师（新招）** | `data-editorial-architect` | 真实地理里程（Haversine）、周期与品类数据建模、瑞士编辑信息层级 | 拦截假图表、平票错算、隐私泄漏 |
| **视觉系统建筑师** | `visual-designer` | 「矿雾 · Mineral Light v5」Token、海报/地图/排版视觉规格 | 对齐 [DESIGN_SYSTEM.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/DESIGN_SYSTEM.md) |
| **交互体验设计师** | `interaction-designer` | 零摩擦操作流、动态 `zIndex` 叠加栈、手势与安全区 | 保障 `360px` / `390px` 单手顺滑 |
| **设计系统评审官（恢复实权）** | `design-critic` | 逐像素对照 `DESIGN_SYSTEM.md` 严审实机截图 | **审美一票否决权（Aesthetic Veto）** |
| **QA 工程师** | `qa-engineer` | 源码边界、隐私过滤、多屏尺寸、回归验证 | **工程一票否决权（Engineering Veto）** |
| **内测用户** | `beta-user` | 真实赴日 Live / 逛展玩家盲测视角评分 | 满意度门禁 **≥ 9.0 / 10** |
| **实机巡检** | `browser` | `390×844` + `360×640` 双视口实机交互与截图取证 | `ConsoleErrors = 0`、`Failed = 0` |

**已下线退役角色**：早期遗留的 `ui-designer`、初代 `visual-designer`（v1），以及所有低生产价值的独立生图演示角色（`image-generator` 系列）。

---

## 二、6 阶段版本发布流水线

1. **Discovery & Brief**：主负责人对齐目标，并行采集 `product-manager` / `data-editorial-architect` / `visual-designer` / `interaction-designer` 规格；
2. **Engineering & Static Gate**：落地代码后必须通过 `npx tsc --noEmit`（`0`）、`npx @expo/agent-cli lint`（`0`）、`npx expo export --platform web`（`0`）；
3. **Live Dual-Viewport Verification**：`browser` 在 `390×844` 与 `360×640` 完成全链路实操与截图采集，零报错、零失败请求；
4. **Dual Veto Gate（并行硬门禁）**：
   - `design-critic` 逐像素审核：无透底脏污、无套娃容器、无瘦弱细体、无无图例假图表、无英文装饰眉标、零 `1px` 边框拐杖；
   - `qa-engineer` 审查边界：0 场/少数据/平票/自定义城市/隐私红线（分享不含 `note` 与 `seatInfo`）/`BackHandler` 栈/小屏安全区；
   - **任一 REJECT / FAIL 立即回修复测，严禁带病打标。**
5. **Beta User Acceptance**：`beta-user` 盲测评分 ≥ `9.0 / 10`，痛点优先收口；
6. **Version Trace & Release**：更新 [CHANGELOG.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/CHANGELOG.md) + Git Commit + Annotated Tag。

---

## 三、汇报纪律

- 不再向用户做“例行小步请示”；仅在跨版本积累出**可肉眼感知的质变提升**并全员通过双否决门禁后，由主负责人呈递一份精炼、诚实、带实机证据的演示汇报。
