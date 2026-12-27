# FlashGuide 版本演进与回滚日志

本文档记录每次经过验证的里程碑版本，配合 Git 提交与 Annotated Tag 实现可追溯、可随时回滚的迭代流程。

## 回滚与版本管理规范
- 查看全部版本标签：`git tag -l --sort=-creatordate`
- 查看某版本详情：`git show <tag>`
- 安全回滚到某版本（新建分支查看）：`git checkout -b rollback-check <tag>`
- 撤销单次迭代提交：`git revert <commit-sha>`
- **设计及交互红线**：所有产品迭代必须严格遵循 [DESIGN_SYSTEM.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/DESIGN_SYSTEM.md)（92/6/2 色度预算、零边框明度阶梯、纯图标底部 TabBar 轮廓正交、单层内联月历、零打字日本选时器、In-Tree Sheet Host、可逆 Undo Toast、Android `BackHandler` 退场栈与草稿保护）。

---

## `v0.5.0-mineral-ux` — 矿雾 v5 视觉体系与系统级交互升级基线
- **范围**：
  - 「矿雾 · Mineral Light v5」全量视觉重构（低色度矿釉色阶、无边框开放画布、24×24 / 1.85px 双色 SVG 图标、`In-Tree Sheet Host`）。
  - 底部纯图标重绘：将「足迹」图标从相册框重绘为独立「印记/印章」图标，与「计划」日历轮廓正交区分。
  - 系统交互升级：单行无损 Smart Paste + `expo-clipboard` 一键粘贴、单层内联月历（近 12 月 4×3 直跳）、零打字 `2×7` 日本选时器（默认聚焦 `开演` + 一键 `开场 -1h / -30m`）、Hero `✓ 打卡` 胶囊 + `16pt` 安全间距、根树 `StatusPopover` 4 态浮层 + `3.6s` `[填座位] / [撤销]` Toast、详情原地补座/备注 + 深链返回、足迹 `CheckInModal` 精修态与草稿保护。
- **验证状态**：`tsc` 0 错误、`lint` 0 错误/0 警告、`expo export --platform web` 通过、内测用户二轮复测 `9.2/10`。
- **已知待修**：移动设备上输入键盘拉起/落下存在卡顿与闪烁位移（已在 `v0.5.1-fix-keyboard` 专项修复）。

---

## `v0.5.1-fix-keyboard` — 输入键盘拉起/落下卡顿与闪烁位移专项修复（QA PASS）
- **专项根因**：
  1. Android `app.json` 使用 `softwareKeyboardLayoutMode: "pan"` 与手动上抬叠加导致双重位移抖动。
  2. `BottomSheet` 内调用 `useWindowDimensions()`，软键盘过渡期每帧触发整树重渲染及监听反复拆装。
  3. 退场瞬间提前执行 `keyboardLiftY.setValue(0)`，导致弹层关闭前 1 帧向下瞬移。
  4. 缺少无缝底裙且 Web `blur(24px)` 过重、`visualViewport` 未防抖，导致升降期间闪烁透底与掉帧。
  5. `EventEditorModal` 向 `TicketPreviewCard` / `DialPanelCard` 传入内联回调，按键输入打破 `React.memo`。
- **修复内容**：
  - [app.json](file:///c:/CIAPF/摸鱼/FlashGuide/app.json)：Android `softwareKeyboardLayoutMode` 改为 `"resize"`。
  - [BottomSheet.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/motion/BottomSheet.tsx)：移除 `useWindowDimensions` 改用 `Dimensions` ref 监听；退场期间保留 `keyboardLiftY` 至卸载回调归零；增加 `420pt` 同色无缝底裙；区分 Android `<15` resize 与 `15+` edge-to-edge 防双抬竞态（含 `isKeyboardOpenRef` + `Keyboard.isVisible()` 守卫）；iOS 对齐 `keyboardWillShow/WillHide` 贝塞尔曲线；Web 降载至 `blur(14px) saturate(135%)` 并对 `visualViewport` 做 `40ms + rAF` 防抖与 `visibleRef` 退场保护；修复 `Reduce Motion` 保留 `keyboardLiftY` 与 `onPanResponderTerminate` 恢复遮罩。
  - **QA 首轮拦截并修复的 P0**：`maxHeight` 错放在 `sheetCarrier` 内部导致按内容高度再缩 `8%`（`30–46px`）裁切底栏并露出底层 `TabBar`；已上移 `maxHeight/height` 至 `sheetCarrier` 彻底根治。
  - [App.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/App.tsx)：Web 端锁定 `html/body` `overscrollBehavior: 'none'` 与 `overflow: 'hidden'` 防橡皮筋滚动位移。
  - [EventEditorModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventEditorModal.tsx)：全部传给 `TicketPreviewCard` / `DialPanelCard` 的回调完整 `useCallback` 稳定化。
- **验证与 QA 签收**：
  - `npx tsc --noEmit` 退出码 `0`、`npx @expo/agent-cli lint` `0 errors / 0 warnings`、`npx expo export --platform web` 退出码 `0`（`477` 模块）。
  - 浏览器压测（`390×844` 与 `390×520` 压缩模拟）：`Composer` 保存键精确落位 `y=786` / `462`、`Detail` 三键 `y=782..828` 完整无透底、`CheckIn`「轻点落印」完整可见、`0` 控制台错误、`0` 失败请求。
  - 独立 `qa-engineer` 二轮审查裁决：**PASS**。
- **回滚命令**：`git checkout -b rollback-v0.5.0 v0.5.0-mineral-ux` 或 `git revert HEAD`。

---

## `v0.6.0-trip-pulse` — 抽选放榜脉搏、品类语义时间、跨城行程眉标与回忆编辑抛光（QA PASS / Beta 9.5）
- **协作评审**：`product-manager` + `visual-designer` + `interaction-designer` 联合拍板；`beta-user` 实测 `9.5/10` 验收通过；`qa-engineer` 复审 **PASS**。
- **核心改动**：
  - [event.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/types/event.ts)、[date.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/date.ts)：新增 `TicketDeadlineKind`（`payment` 入金 / `result` 放榜 / `issue` 领票）、`ticketDeadline`；新增品类感知时间文案（Live=`开场/开演`，非 Live=`入场/开始`）及 `<= 3 天` 轻量紧急提示 `getUrgentDeadlineWhisper`（如 `明日放榜` / `今日入金`）。
  - [smartPaste.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/smartPaste.ts)：解析日本抽选/入金/放榜/出票截止日，优先截取关键词后子串避免单行误抓演出日期。
  - [trips.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/trips.ts)、[PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx)：抽离公共 `clusterEventsIntoTrips`（供计划页、地图航迹与年终总结共用），修复 3+ 城标签为 `等N城`、移除无引用旧函数，并按内测用户建议在每趟行程结束后的下一条增加 `14pt` 呼吸留白。
  - [EventEditorModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventEditorModal.tsx)、[DialDeck.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/composer/DialDeck.tsx)、[TouchTimePicker.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/composer/TouchTimePicker.tsx)：支持内联设置截止日；完整补齐 `DraftState` / `ParseSnapshot` 的 `ticketDeadline` 暂存与撤销同步；切至 `issued/none` 编辑期内保持可逆；无障碍清除按钮标签动态化。
  - [EventDetailModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventDetailModal.tsx)、[CheckInModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/CheckInModal.tsx)、[SlidingLens.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/SlidingLens.tsx)：详情页品类化时间显示、非免费待去活动常驻 `+ 添加座位 / 整理番号` 与截止日行、已打卡回忆右上角新增 `[edit]` 入口；打卡感想升级多行输入；修复 `SlidingLens` `reduced` 偏移与滑块居中。
  - [BottomSheet.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/motion/BottomSheet.tsx)、[seed.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/seed.ts)：Web 毛玻璃底色微调至 `0.91`；示例数据京瓷巨蛋增加放榜期限示例。
- **验证与签收**：
  - `npx tsc --noEmit` -> `TSC=0`；`npx @expo/agent-cli lint` -> `LINT=0`；`npx expo export --platform web` -> `EXPORT=0`（`478` modules）。
  - 独立 `qa-engineer` 复审：**PASS**（P1 + 全部 P2 已清零）。
  - `beta-user` 盲测：**9.5/10 PASS**。
- **回滚命令**：`git checkout -b rollback-v0.5.1 v0.5.1-fix-keyboard` 或 `git revert HEAD`。

---

## `v0.7.0-japan-map` — 离线白瓷浮雕日本足迹与计划版图（QA PASS / Beta 9.0）
- **协作评审**：`product-manager`（零冗余入口 & 离线版图红线）+ `visual-designer`（白瓷浮雕地形与 `'map'` 三折双色 SVG）+ `interaction-designer`（图上感知×图下联动 & `zIndex` 叠加栈）；`qa-engineer` 独立审查 **PASS**；`beta-user` 盲测 **9.0/10 PASS**。
- **核心改动**：
  - [AppIcon.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/AppIcon.tsx)：新增 `'map'` 矿雾双色三折建筑地图 SVG 图标（`24×24 / 1.85px`）。
  - [japanGeo.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/japanGeo.ts)：自研离线日本列岛 SVG 轮廓（本州/北海道/四国/九州/冲绳插角）、3 套区域视角 `viewBox`（全日本/关东/关西）、21 城坐标与中/日/英别名表、未知自定义城市无损兜底、都会圈聚落与基于 `clusterEventsIntoTrips` 的跨城虚线航迹（无向去重）。
  - [JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx)：In-Tree Frosted Sheet（`zIndex={38}`），`全部 / 足迹 / 计划` 分段器 + `全日本 / 关东 / 关西` 视角联动过滤下方胶囊条与活动列表 + 精确投影透明 `Pressable` 热区叠加层（零 Web responder 警告）+ 底部安全区适配 + 点开详情无损回返 + 一键 Google Maps 导航。
  - [PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx)、[MemoriesScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/MemoriesScreen.tsx)、[App.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/App.tsx)、[EventDetailModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventDetailModal.tsx)、[EventEditorModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventEditorModal.tsx)、[CheckInModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/CheckInModal.tsx)：双页顶栏纯图标 `[map]` 圆球（绝不新增第 3 个 Tab）、分层 `zIndex`（Map `38` < Detail `45` < Editor/CheckIn `48`）与 Android `BackHandler` 精确退场栈。
- **验证与签收**：
  - `npx tsc --noEmit` -> `TSC=0`；`npx @expo/agent-cli lint` -> `LINT=0`；`npx expo export --platform web` -> `EXPORT=0`（`480` modules）。
  - 实机验证（`390×844`）：`ConsoleErrors = 0`、`Failed requests = 0`、聚落气泡点击与详情回返状态保留全部通过。
  - 独立 `qa-engineer`：**PASS**；`beta-user`：**9.0/10 PASS**（区域列表联动建议已一并落地）。
- **回滚命令**：`git checkout -b rollback-v0.6.0 v0.6.0-trip-pulse` 或 `git revert HEAD`。

---

## `v0.8.0-year-review` — 杂志感 4 卡年度巡礼画册（QA PASS / Beta 9.3 / 全三连发 9.5）
- **协作评审**：`product-manager`（仅计入真实足迹 & 4 不做红线）+ `visual-designer`（深暮封面 / 离线白瓷版图+月度节律 / 剧照拼版 / 缺口纪念票根）+ `interaction-designer`（4 段可直跳进度条 & 纯离线一键复制摘要）；`qa-engineer` 复审 **PASS**（已修复 `360×640` 动态高度 P1 + 并列文案 + `reducedRef`）；`beta-user` 终轮验收 **9.3/10**（`v0.6.0 → v0.8.0` 三连发总评 **9.5/10**）。
- **核心改动**：
  - [yearReview.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/yearReview.ts)：纯函数年度聚合引擎（严格仅统计 `status === 'attended'`），复用 `clusterEventsIntoTrips` 计算远征趟数与单趟最多连看场次；`formatYearReviewShareText` 严格遵守隐私红线（绝不包含 `note` 与 `seatInfo`）。
  - [YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx)：In-Tree Frosted Sheet（`zIndex={38}`），支持 `全部 / 指定年份` 切换、4 段可直跳进度条、横滑 + 左右点击区 + 底部拇指栏、`Dimensions` 动态自适应卡片高度（兼容 `360×640` 小屏）、0 场虚线空白票根智能引导、1–2 场少数据精选卡降级、并列月份/品类自然文案、`copyText` + `MorphIcon` + Toast 闭环与 `reducedRef` 无障碍同步。
  - [MemoriesScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/MemoriesScreen.tsx)、[App.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/App.tsx)：足迹页顶栏 `N 场 · M 城` 升级为轻胶囊入口 `✦ 3 场 · 2 城 ›`（绝不污染首页与底栏），完善 `anySheetOpen` 与 Android `BackHandler` 栈。
- **验证与签收**：
  - `npx tsc --noEmit` -> `TSC=0`；`npx @expo/agent-cli lint` -> `LINT=0`；`npx expo export --platform web` -> `EXPORT=0`（`482` modules）。
  - 实机验证（`390×844`）：`ConsoleErrors = 0`、`Failed requests = 0`、补拍确认已打卡详情页右上 `[edit]` 圆球对称无裁切。
  - 独立 `qa-engineer`：**PASS**；`beta-user`：**9.3/10 PASS**（三连发综合 **9.5/10**）。
- **回滚命令**：`git checkout -b rollback-v0.7.0 v0.7.0-japan-map` 或 `git revert HEAD`。

---

## `v0.9.0-annual-chronicle` — 全屏年度巡礼白皮书、Haversine 跨城里程与高清海报导出（Triple PASS · Beta 9.6）
- **团队重组与双否决门禁**：新建 [TEAM_FLOW.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/TEAM_FLOW.md)，新招 `data-editorial-architect`、恢复 `design-critic` 审美一票否决权、下线低价值生图角色。
- **核心改动**：
  - [japanGeo.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/japanGeo.ts)：21 城补齐真实 WGS-84 经纬度与日本 7 大地理大区归属，新增 `haversineDistanceKm`、`computePilgrimageDistance`（防 NaN 保护、同城严格 0 km）、`islandStatus` 淡染状态及 `tripLensItems` 远征聚类数据。
  - [seed.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/seed.ts)、[EventsContext.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/store/EventsContext.tsx)：示例数据升级至贴近真实玩家的 12 场（5 待去 + 7 足迹覆盖 5 城/3 大区/`2,605 km`）；`@flashguide_seed_ver_v4` 迁移增加 `createdAt === updatedAt && !photoUri` 严格护栏，绝不覆写用户改动或已打卡记录。
  - [yearReview.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/yearReview.ts)：全面升级为深度年鉴模型（4 格核心遥测、城市排行、12 月节律+四季+周末率、全标签品类与情绪、Top 会场按品类权重破平票、零截断 `chronicleByMonth / chronicleByTrip` 与 `filterChronicle`）；百分比统一诚实四舍五入（同等场次严格相同占比）；分享文本严守隐私红线剔除 `note` 与 `seatInfo`。
  - [YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx)：彻底推翻 4 页半层小卡片，重构为 **100% 全屏实色 `#F1F3F6` 沉浸式画布**（零透底、零套娃、3 元素极简顶栏 `2026 ▾ | 年鉴 / 海报 | ×`、纯中文编辑标题）：含深暮刊头（粗体 `2026`）、高反差 `#E5E9F1` 白瓷地图卡（点击叠开 `JapanMapModal` `zIndex: 41`）、带数值 12 月节律柱尺、全标签矿釉品类/情绪、完整 `全年巡礼一览`（点任意场次无损叠开详情保留滚位）、以及垂直居中的 **`白瓷 / 深暮` 双主题纪念海报**（暗凹槽撕口 + `保存海报` 主钮 + 次级文本复制圆钮）。
  - [posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts)：Web 端离屏 Canvas 生成 **`1080px` 高清 PNG 纪念海报**一键下载（原生端平滑回退系统 `Share.share`）。
  - [JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx)、[App.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/App.tsx)：支持年鉴叠开 `2026 ×` 筛选；分段滑块改用百分比定位彻底消除错位压字；完善 `BackHandler` 逆序栈。
- **验证与签收**：
  - `npx tsc --noEmit` -> `TSC=0`；`npx @expo/agent-cli lint` -> `LINT=0`；`npx expo export --platform web` -> `EXPORT=0`（`483` modules）。
  - 双视口实机（`390×844` + `360×640`）：`ConsoleErrors = 0`、`Failed requests = 0`、实机下载 `flashguide-2026-poster.png`（`990 KB`）。
  - `design-critic`：**PASS**（4 项 Blocking Fixes 全清）｜`qa-engineer`：**PASS**（P1 迁移护栏与全部 P2 全清）｜`beta-user`：**9.6/10 PASS**。
- **回滚命令**：`git checkout -b rollback-v0.8.0 v0.8.0-year-review` 或 `git revert HEAD`。

---

## `v1.0.0-japan-companion` — 地图 v2（Trip Lens 航迹聚光灯 & 地域矿釉淡染）、全站符号统一与首页静默脉冲（Triple PASS · Beta 9.8）
- **核心改动**：
  - [JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx)：
    - 顶栏副标题展示真实地理遥测（`已点亮 6 城 · 覆盖 3/7 大区 · 约 3,425 km`）。
    - 五岛轮廓按 `islandStatus` 叠加克制矿釉淡染（未踏足纯白 / 仅计划靛青微雾 / 已打卡淡朱宣晕）。
    - **Unified Scope Rail**：单轨横向胶囊融合 `[全部 N]` + 跨城行程胶囊 + `[城市]`（零额外 Tab 层级）。
    - **Trip Lens 航迹聚光灯**：选中任一跨城行程自动聚焦对应区域、点亮 **`① → ②`** 序号针点与发光有序弧线、隐退无关城市、展示单行航线摘要（`大阪 → 京都 · 3天 · 2场 · 43 km`）与带 **`D1 / D3`** 标签的日序清单。
    - **全站视觉词典统一**：旧版 8px 孤立圆点全面替换为与首页同源的 `26×26pt` 矿釉状态圆盘；只读已打卡行统一切换为**双环空心纪念 `済` 印**（明确区分「实心=主动打卡/年鉴终章，双环空心=已完成只读钢印」）。
  - [PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx)：在 `HeroNextCard` 正下方新增静默单行 **紧急截止微条**（严格仅未筛选且存在 `≤3 天` 放榜/入金时浮现 1 条，支持 `+N` 收拢与一键直达详情；无急事 `0px` 占位）。
  - [App.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/App.tsx)、[BottomSheet.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/motion/BottomSheet.tsx)：Web 端 `html/body`、`appFrame` 与 `BottomSheet.sheet` 锁定 `overflow: 'clip'`，彻底根治点击横向胶囊触发 Chromium `scrollIntoView` 引发的上移裁切与底部灰条。
- **验证与签收**：
  - `npx tsc --noEmit` -> `TSC=0`；`npx @expo/agent-cli lint` -> `LINT=0`；`npx expo export --platform web` -> `EXPORT=0`（`483` modules）。
  - 双视口实机（`390×844` + `360×640`）：`ConsoleErrors = 0`、`Failed requests = 0`、零裁切零灰条。
  - `design-critic`：**PASS**｜`qa-engineer`：**PASS**｜`beta-user`：**9.8/10 PASS**（`v0.9.0 → v1.0.0` 综合 **9.7/10**）。
- **回滚命令**：`git checkout -b rollback-v0.9.0 v0.9.0-annual-chronicle` 或 `git revert HEAD`。

---

## `v1.1.0-home-and-composer` — 首页动态月份刊头与去折叠全量流、Composer v2 原地手风琴矿瓷工作台（Triple PASS · Beta 9.6）
- **解决的用户痛点**：彻底取消远期计划折叠、移除无意义 `TOKYO HH:mm` 实时钟、将视觉与交互质变拉回每天打开 App 第一眼可见的「首页」与最高频的「`+` 添加行程」，告别暗色预览卡与底部 5 圆球盲盒抽屉。
- **核心改动**：
  - [PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx)：
    - 彻底移除 `HORIZON_THRESHOLD` / `PREVIEW_ROWS_AFTER_HERO` 远期折叠，全部待去活动在开放画布中平铺展开。
    - 移除 `TOKYO HH:mm` 静态时钟与呼吸绿点，替换为 **滚动同步动态月份刊头**（`12月 2026` → `1月 2027` 矿靛年标，含 `16pt hysteresis` 防边界抖动、`140ms` 纵向棘轮过渡，点按一键平滑回顶）；右侧三颗圆钮统一收束至 `36×36pt` 平衡配重。
    - 建立三档垂直呼吸律动（同趟远征紧凑 + `2pt` 矿靛竖线串联 / 独立活动 `14pt` 舒展间距 / 跨月 `18pt` 无横线留白 / 跨年 `28pt` 粗体年标）；Hero 下方已有紧急微条时行内不再重复显示 `明日放榜` 胶囊。
    - 行程眉标（`大阪 · 京都 01/31–02/02 ›`）升级为可点击入口，一键直达地图 Trip Lens 并自动缩放至 `recommendedRegion`（如 `关西` 视角，`① 大阪 → ② 京都` 零重叠）。
  - [trips.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/trips.ts)、[EventCard.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/EventCard.tsx)、[JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx)：`tripId` 与地图端 `upcoming:${firstDate}:${clusterIdx}` 严格对齐；行副标题升级为 `venue || city` 直显日文场馆；新增 `initialTripId` 打开时同步 `recommendedRegion`。
  - [EventEditorModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventEditorModal.tsx)（**Composer v2**）：
    - 彻底废除 `TicketPreviewCard` 与底部 5 颗 `DialTabBar` 盲盒圆球（已清理退役死代码）。
    - 重构为 **3+1 组纯白无边框 `#FFFFFF` 矿瓷分组块 + 原地手风琴展开**（顶栏居中 `新行程` + 独立 `粘贴` 胶囊；块1 大号标题 + 6 品类直选；块2 `日期 / 时间 / 地点` 原地展开 `InlineCalendar`、`TouchTimePicker` 与城市/会场联想；块3 明面 4 态票务分段器 + 按需显露放榜/入金截止日与座位行；块4 可折叠「备注与封面」；底部吸底曜石黑 `保存`）。
    - **彻底解耦智能粘贴与标题输入**：去除 150ms 防抖抢焦点，支持顶栏一键读剪贴板或展开内联「粘贴识别」卡片（含 `填入示例`），并支持多行直接粘入标题框解析；`ParseSnapshot` 完整保存并回滚 `ticketStatus` 等全部字段。
- **验证与签收**：
  - `npx tsc --noEmit` -> `TSC=0`；`npx @expo/agent-cli lint` -> `LINT=0`；`npx expo export --platform web` -> `EXPORT=0`。
  - 双视口实机（`390×844` + `360×640`）：`ConsoleErrors = 0`、`FailedRequests = 0`、跨月实时切换 `1月 2027` 实测通过、首页直达 `关西` 视角 `①→②` 零重叠通过、解耦粘贴与 `撤销` 完整回滚 `ticketStatus` 通过。
  - `design-critic`：**PASS**｜`qa-engineer`：**PASS**（P1 `initialTripId` 自动缩放与 P2 `ticketStatus` 撤销均已闭环）｜`beta-user`：**9.6/10 PASS**。
- **回滚命令**：`git checkout -b rollback-v1.0.0 v1.0.0-japan-companion` 或 `git revert HEAD`。

---

## `v2.0.0-real-expedition` — 2026 真实 17 条远征数据驱动的架构重构（Triple PASS · Beta 9.2）
- **核心契机**：接入用户真实 2026 远征记录（14 场日/港/韩 Live & 展会 + 2 趟携程/航司航班 `JL894` / `MU539` + 1 次奈良观光），围绕「诚实纪念、零断头台标题、三本账隔离、海外版图纯洁、瑞士双栏海报与一键批量导入」完成质变级重构。
- **核心改动**：
  - **三本账数据模型与真实数据基线**（[event.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/types/event.ts)、[real2026.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/real2026.ts)、[EventsContext.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/store/EventsContext.tsx)）：新增 `'flight'` 品类及 `flightNo`/`departure`/`arrival`/`endTime`/`externalUrl` 字段；迁移至 `@flashguide_seed_ver_v5` 无损载入 17 条真实记录；新增原子级 `deleteEvents(ids)` 消除批量导入撤销过期闭包；清除 `Bushiroad Expo South Korea` 重复场馆字段。
  - **诚实无图编年史与零断头台标题**（[titleFormat.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/titleFormat.ts)、[MemoryCard.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/MemoryCard.tsx)、[MemoriesScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/MemoriesScreen.tsx)）：无图纪念改为无边框 `#FFFFFF` 矿瓷档案存根（仅 `photoUri` 存在时渲染满版暗罩卡）；渲染层无损拆解 `BanG Dream! 13th☆LIVE` `DAY1/DAY2/DAY3` 徽章与主副双行并保留 `-FINAL-`；顶栏口径对齐 `共 14 场现场 · 另录 2 趟航班 · 1 次观光`（14+2+1=17）。
  - **交通 ≠ 演出**（[FlightStrip.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/FlightStrip.tsx)、[EventDetailModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventDetailModal.tsx)、[PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx)）：新建 `#E7EAF1` 凹槽登机微条（零抽选圆片、零 `済` 印、消除嵌套 `<button>` 水合报错）；`JL894` 详情精简为单航线卡 + 底部单一 `打开订单链接` 按钮；空计划页新增归档桥接直达足迹与年度白皮书。
  - **日本与海外足迹版图隔离**（[japanGeo.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/japanGeo.ts)、[JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx)）：日本白瓷 SVG 保持纯洁零 `(0,0)` 鬼影热区，新增 `海外站 · 首尔 1 · 香港 1` 角标与 Scope Rail 筛选；关西视角下调 `大阪 2` 标签避让虚线弧，与 `奈良 1` 清晰分离；跨城里程 `7,349 km`。
  - **2026 年度年鉴与 14 场瑞士双栏海报**（[venueNormalize.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/venueNormalize.ts)、[yearReview.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/yearReview.ts)、[posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts)、[YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx)）：NFKC 场馆归并（`SGCホール有明` ×2、`東京ガーデンシアター` ×4、`Kアリーナ横浜` ×2）、最长连战 `3 天`、本命企划（`夢限大みゅーたいぷ ×4` / `BanG Dream! ×4` / `HEAVEN BURNS RED ×2`）；分离 6 城到访（含奈良）与 5 城演出榜（`东京 8 · 大阪 2 · 横滨 2 · 首尔 1 · 香港 1`，占比和 `99% ≤ 100%`，消除 `106%` 与空筛）；无情绪数据时自动收敛为 `品类构成`；`>=10` 场启用瑞士双栏白瓷/深暮海报与 `1080px` PNG 无损导出（实测 `1,269 KB`），眉标去重、单行页脚并严格剥离订单 URL/备注/座位号。
  - **通用多段批量导入**（[smartPaste.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/smartPaste.ts)、[BulkImportModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/BulkImportModal.tsx)、[UtilitySheet.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/UtilitySheet.tsx)）：新增 `parseBulkJapanEvents` 与 `isLabeledTitleStarter` 边界切分，17 条真实混贴文本一键 `17/17` 准确识别并支持自动/全足迹/全计划分流。
- **验证与签收**：
  - `TSC=0`、`LINT=0`、`BUILD=0`（486 modules）、`SUITE=0`（`scratch/test_real2026.cjs` 17/17 全过）。
  - 双视口实机（`390×844` + `360×640`）：`ConsoleErrors = 0`、`FailedRequests = 0`。
  - `design-critic`：**PASS**｜`qa-engineer`：**PASS**｜`beta-user`：**9.2/10 PASS**。
- **回滚命令**：`git checkout -b rollback-v1.1.0 v1.1.0-home-and-composer` 或 `git revert HEAD`。

---

## `v3.0.0-soraori` — 「空織 · Soraori」v7 原创设计体系全量重构（4-Way PASS · Beta 9.1）
- **设计灵魂与防劣化体系**（[DESIGN_SYSTEM_V7_SORAORI.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/DESIGN_SYSTEM_V7_SORAORI.md)、[soraori.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/theme/soraori.ts)、[TEAM_FLOW.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/TEAM_FLOW.md)）：
  - 直接从用户 2026 年度最满意摄影提炼原创色彩与光影：晴空画布 `#F4F7FB`、杉影墨 `#1D292F`、低彩织紫 `#5F4E94`、星夜幕布 `#1B2438 → #2A3454`、微金点缀 `#D6A54B`（`<=1%`），彻底告别通用 AI 米黄模板与红色 `済` 章堆叠。
  - 引入三声部字体（`Sora 300Light/600SemiBold` + `Manrope 400/500/600` + `IBM Plex Mono 400/500` + Web `Zen Kaku Gothic New`），锁死 `Sora` 字重下限为 `300Light`。
  - 沉淀 6 个封闭原语（`SoraSkyCanvas`、`SoraStarMark`/`SoraMedallion`、`SoraCoverFrame`、`SoraText`、`SoraCard`、`SoraBadge`）与 ESLint `no-restricted-syntax` 规则防审美劣化；在「数据与管理」底部新增隐藏长按入口 [DesignSpecimenSheet.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/DesignSpecimenSheet.tsx)。
- **核心产品与交互重构**：
  - **2026–2027 真实数据基线（18 条）**（[real2026.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/real2026.ts)、[EventsContext.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/store/EventsContext.tsx)）：在 2026 年 17 条已打卡记录基础上新增 **`2027-02-03 · She is Legend Live 2027 · Zepp Haneda (TOKYO)`**，迁移升级至 `@flashguide_seed_ver_v6`。
  - **多态首页 `0 / 1 / N`**（[PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx)）：State 0 为全屏晴空列岛星图画布（无悬浮白盒）；State 1 为星纱倒计时海报（`39 天` + 柔化 `HND` 水印 + 直传 `+ 添加封面` + `场馆` / `关联往返航班` 双辅助卡），适配 `360×640` 小屏响应式高度；拆分兄弟 `<Pressable>` 消除嵌套 `<button>` 水合报错。
  - **新赴约 Composer v3**（[EventEditorModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventEditorModal.tsx)、[InlineCalendar.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/composer/InlineCalendar.tsx)、[venueSearch.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/venueSearch.ts)）：去抽选态、去 4 渐变色块、去 8 城市胶囊与虚线框；顶部 `62px` 无框封面上传横条保证 `保存行程` 默认首屏 100% 露出；左右滑动切月日历；40+ 离线 0ms 日/港/韩场馆联想（命中本地时不请求外部 Photon、移除经纬度与英文红线）；修复 `App.tsx` 保存与删除后未自动关闭弹层的 P0/交互问题。
  - **足迹杂志编年轴 & Folio 详情**（[MemoriesScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/MemoriesScreen.tsx)、[EventDetailModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventDetailModal.tsx)）：月内正序阅读（`10.09 MU539` 先于 `DAY1 ◇ DAY2 ◇ DAY3`）、`<=3` 天真连战银铃纵线；`#FFFFFF` 阅读纸底详情页保留右上角已打卡编辑铅笔按钮与 `+ 封面`；消除 `SoraSkyCanvas` 顶部天光渐层水平断层。
  - **口径统一的巡礼年鉴与一屏全月海报**（[YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx)、[posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts)、[titleFormat.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/titleFormat.ts)、[JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx)）：彻底移除 `FG-2026-JP-014`、航班/观光免责声明、虚假 `7,349 km` 累计里程与黑底 `12` 大方块；全站统一 **`14 场现场 · 5 座城`**（`东京 8 / 大阪 2 / 横滨 2 / 首尔 1 / 香港 1`），地图明确标注 `已点亮 6 城（日本 4 · 海外 2 · 含观光）`；**晴空 / 星夜** 单列按月年报海报在 `390×844` 一屏完整呈现 `01–12` 全月 14 场与银星 `26` 徽章，完整保留乐队名与 `DAY2` 并支持 `1080px` PNG 导出。
- **质量门禁与四方盲测签收**：
  - `TSC=0`、`LINT=0`（0 errors / 0 warnings）、`SUITE=0`（`test_v30_soraori.cjs`）、`BUILD=0`（Expo Web 527 modules），`expo go: compatible`。
  - 双视口实机（`390×844` + `360×640`）：`ConsoleErrors = 0`、`FailedRequests = 0`（50/50）、`saveAutoClosed = true`、删除自动关闭通过。
  - Team Flow v3 四方闸门：**`design-critic` PASS（7/7 闸门全绿）｜`qa-engineer` PASS｜`competitor-ux-researcher` PASS（无剧透盲测）｜`beta-user` 9.1/10 PASS（无剧透盲测）**。
- **回滚命令**：`git checkout -b rollback-v2.0.0 v2.0.0-real-expedition` 或 `git revert HEAD`。

---

## `v3.1.0-product-craft` — 极简表单去噪、图标重绘、期刊式年报海报与纯产品视角介绍（PASS · Beta 9.6）
- **响应用户 4 项直觉反馈**：
  1. **去除过于具体的示例占位符**（[EventEditorModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventEditorModal.tsx)）：移除 `JL894`、`MU539`、`上海浦东 T1`、`东京羽田 T3`、`Zepp Haneda`、`She is Legend Live` 等具体示例词，恢复安静克制的通用提示词（`活动名称`、`航班名称`、`选填`、`机场 / 航站楼`、`搜索场馆或地点`）。
  2. **重绘清晰直白的特色图标**（[AppIcon.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/AppIcon.tsx)、[TabBar.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/TabBar.tsx)、[SoraStarMark.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/SoraStarMark.tsx)）：底栏「足迹」图标升级为极简**书签 + 单颗四芒星**轮廓，与左侧「计划」日历正交且语义一目了然；双层八芒星简化为利落的凹边四芒星；年鉴与海报圆章简化为**单细环 + 三刻线 + 12 点微星 + `26`**。
  3. **年报海报升级为期刊章节版式**（[YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx)、[posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts)）：去除内层双框与压缩小字，升级为与足迹目录一脉相承的横向月份章节眉行、双层完整主副标题 + `DAY1/2/3` 角标 + 场馆名 + 银紫连战纵线，同步至 `1080px` 无损导出 PNG（`flashguide-2026-monograph.png`）。
  4. **重做纯产品视角介绍 PPT**：彻底剔除内部工程指标与协作过程记录，用面向使用者的产品叙事完整呈现 FlashGuide。
- **验证与签收**：
  - `TSC=0`、`LINT=0`、`SUITE=0`、`BUILD=0`、`ConsoleErrors=0`、`FailedRequests=0`。
  - `design-critic`：**PASS**｜`beta-user`：**9.6 / 10 PASS**（历史最高盲测分）。
- **回滚命令**：`git checkout -b rollback-v3.0.0 v3.0.0-soraori` 或 `git revert HEAD`。

---

## `v4.0.0-borderless-craft` — 「空織 · 无界器物」跨语言直觉语法与星谱年报海报（5-Way PASS · Intl 9.0 · Beta 9.8）
- **核心命题**：不增加臃肿双语切换按钮、不牺牲中文温暖度，仅凭设计品味与无界印刷原语，让**不懂简体中文的国际乐迷**也能 2 秒看懂 App 用法、年鉴节奏并愿意把海报直接发到 X (`#2026ライブ振り返り`)。
- **核心新增与升级**：
  - **无界印刷工具原语**（[cityCodes.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/cityCodes.ts)、[SoraStarScore.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/SoraStarScore.tsx)、[SoraStarMark.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/SoraStarMark.tsx)）：
    - 新增城市本地原名 + IATA/都会三字码映射（`東京 · TYO`、`大阪 · OSA`、`横浜 · YOK`、`서울 · SEL`、`香港 · HKG` 等）、英文星期缩略（`SAT / SUN / MON`）与机场航站楼通用格式（`PVG T1 → HND T3`）。
    - 新增 **「年度星谱 · SoraStarScore」** 12 个月（`01`–`12`）几何星座节奏条：单场圆点、同月跨城双点不连线、`<=3` 天真连战紫菱连线、峰值顶星微金，双主题（晴空 / 星夜）自解释。
    - `SoraMedallion` 年鉴落款圆章升级为带排版撇号的 **`'26`** 年份印记。
  - **全站单色几何动作锚点与字体一致性**（[PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx)、[EventEditorModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventEditorModal.tsx)、[MemoriesScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/MemoriesScreen.tsx)、[JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx)）：
    - 首页 State 1 升级为光学居中 **`D-39`** + `2027.02.03 WED` + `[封面]`/`[场馆]`/`[航班]` 微图标锚定；修复 `360×640` 紧凑屏 `onLayout` 动态高度，彻底消除底部 Dock 压盖；State 0 主标题切至 `uiRegular` 统一中文字重，并将 `5 座城` 改为 `5 个城市`。
    - 新赴约 Composer 保留零具体示例占位符，补齐 `粘贴识别`、封面相框图标（取代容易误解为 AI 生成的 `✦`）、5 枚品类图标（`Live / 展会 / 展览 / 巡礼 / 航班` 单行无裁切）、日历/航班号/备忘/保存勾选图标。
    - 足迹页顶栏年鉴胶囊升级为 **`[♪] 14 · [📍] 5 ›`**，统一 `SAT/SUN/MON` 日期纵轨与 **`MU539 PVG T1 → HND T3`** 通用航班条。
    - 地图弹窗左下角统一为 **`[✈] SEL 1 · HKG 1`**，行尾按钮换用 `external-link` 避免与行程透镜 `navigate` 图标撞车。
  - **巡礼年鉴与单一巅峰无界海报**（[YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx)、[posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts)）：
    - 顶部 `[年鉴 | 海报]` 增加微图标；年鉴头图 KPI 锚定 `[♪] 14 / [📍] 5 / [📅] 3D` 并插入 `年度星谱`；小地图增加西北/西南跨海虚线指针 `SEL` / `HKG`；城市柱状图配三字码（`东京 TYO` 等）；`年度圣地` / `本命企划` 精简为纯 `×4`；`高光与圣地` 统一 `12.12` 点分日期并配 `[🖼] 看全部年报 ›`。
    - 海报坚持**单一张巅峰设计**（底栏仅留 `[晴空 | 星夜] + [复制] + [保存海报]`，零语言开关噪音）：刊头 `TYO · OSA · YOK · SEL · HKG` + `2026` + `14 SHOWS · 5 CITIES` + 含 `SEL/HKG` 虚线指针微图；紧随紧凑版 `SoraStarScore`；`01`–`12` 章节与 `×2`/`×3` 连战标识；`香港 · HKG / 서울 · SEL` 等本地原名配三字码；底部落款 **`東京ガーデンシアター ×4 · 3D STREAK · 5 CITIES · '26`**，同步至 `1080px` 无损 PNG 导出。
- **质量门禁与五方盲测签收**：
  - `TSC=0`、`LINT=0`、`SUITE=0`、`BUILD=0`、`ConsoleErrors=0`、`FailedRequests=0`（50/50 HTTP 200 OK），Expo Go 兼容。
  - 五方闸门全绿：
    - **`intl-blind-tester`（零简中东京乐迷盲测）**：**`9.0 / 10` PASS**（较 `v3.1.0` 基线 `5.7 / 10` 提升 **`+3.3`**；年鉴 **`9.1 / 10`**、海报 X 分享意愿 **`9.6 / 10`**）。
    - **`beta-user`（中文核心用户盲测）**：**`9.8 / 10` PASS**（历史最高分，兼顾温暖度与高级感）。
    - **`design-critic`（5 条无界器物品味铁律 + 5 秒马赛克）**：**PASS**。
    - **`qa-engineer`（`390×844` + `360×640` 双视口）**：**PASS**。
- **回滚命令**：`git checkout -b rollback-v3.1.0 v3.1.0-product-craft` 或 `git revert HEAD`。

---

## `v5.0.0-silent-craft` — 「空織 · 无言之器」真·去文本表意、日本七曜与动态东亚版图（5-Way PASS · Intl 9.6 · Poster 9.7 · Beta 9.7）
- **核心立意**：彻底回归「去语言的本质是去文本」：数据归数据（用户输入的演出名、场馆、城市原名与航站楼原样诚实呈现），界面归器物（零硬编码三字码、零 `SHOWS/CITIES/STREAK` 英文 UI 壳层、零多余中文标签与量词），以国际通用符号、日本七曜 **`月火水木金土日`** 与动态东亚海图完成跨语种无障碍表意。
- **可复用经验沉淀**：
  - 新增 [SILENT_CRAFT_PLAYBOOK.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/SILENT_CRAFT_PLAYBOOK.md)（沉淀数据≠界面、去字化分级、反神秘主义黑名单、七曜色彩语法、动态海岸线与反腐化协作规程），并在 [DESIGN_SYSTEM_V7_SORAORI.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/DESIGN_SYSTEM_V7_SORAORI.md) 与 [TEAM_FLOW.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/TEAM_FLOW.md) 建立交叉索引。
- **核心改动**：
  - **彻底移除硬编码三字码**（删除 `src/utils/cityCodes.ts`）：全站移除 `TYO/OSA/YOK/SEL/HKG`、伪造的机场码与强制航站楼改写，未来任意新增城市均无缝自适应。
  - **日本七曜 `月火水木金土日`**（[date.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/date.ts)、[InlineCalendar.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/composer/InlineCalendar.tsx)、[MemoriesScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/MemoriesScreen.tsx)、[PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx)）：无括号呈现，交互日历与足迹页施以微色分色（`土 #4A7EC0` / `日 #B85366`），主角海报与年度海报保持纯单色印刷质感。
  - **动态东亚海岸线与柔化淡出**（[japanGeo.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/japanGeo.ts)、[JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx)、[YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx)、[posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts)）：新增 `EAST_ASIA_PATHS`（含开放海岸线 `chinaCoastLine`）与 `computeDynamicMapViewBox`（纯日本自动紧凑构图、含首尔/香港自动扩展东亚全览）；以定向渐变将大陆西/北边缘柔和消融融入天色，彻底消除硬切直角边界；晴空海报升级为 `#DFEAF6` 瓷器蓝灰浮雕陆地；全局地图聚落圆泡与字号随缩放自适应，筛选胶囊去“场”与“/”统一为 `东京 ×3 · 10.10–10.12`。
  - **极简去字界面与单流年鉴体验**（[PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx)、[EventEditorModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventEditorModal.tsx)、[EventDetailModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventDetailModal.tsx)、[SoraStarScore.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/SoraStarScore.tsx)、[AppIcon.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/AppIcon.tsx)）：
    - 首页 State 1 去除水印与多余词标，锁紧 `D-39` 光学居中，`2027.02.03 水 · Zepp Haneda`，配无边框凹槽 `[✈ +]` 航班井。
    - 新建表单精简为 3 枚主图标模式 `[🎟 | ✈ | 🧭]`、静默笔图标 + `···` 输入框、去冗余圆点的七曜月历与宽黑 `[✓]` 保存键。
    - 巡礼年鉴移除顶部 `[年鉴 | 海报]` 双切栏与黑底 KPI 盒，开放晴空 `2026` + 星谱峰值 `×3` 居中微标 + 双零标题高光卡，底部重构为真实微缩演出目录海报入口卡（含 `'26` 印章、`[↗]` 跳转角标与前三场真实时间线）。
    - 无言之器长海报（星夜 / 晴空双版）及 `1080px` PNG 导出实现零中英文 UI 壳层、零硬编码三字码、单色七曜、紧凑底栏 `[☀|☾] [❐] [⤓]`。
- **质量门禁与五方盲测签收**：
  - `TSC=0`、`LINT=0`（0 errors / 0 warnings）、`SUITE=0`、`BUILD=0`、`ConsoleErrors=0`、`FailedRequests=0`，Expo Go 兼容。
  - 五方闸门全绿：
    - **`qa-engineer`**：**PASS**（零 P0/P1、隐私字段零泄漏）。
    - **`intl-blind-tester`**：**`9.6 / 10` PASS**（海报美术馆质感 **`9.7 / 10`**）。
    - **`beta-user`**：**`9.7 / 10` PASS**。
    - **`design-critic`**：**PASS**（零阻断缺陷）。
- **回滚命令**：`git checkout -b rollback-v4.0.0 v4.0.0-borderless-craft` 或 `git revert HEAD`。

---

## `v5.0.1-fix-venue-city` — 场馆自动识别城市（`Zepp Fukuoka` → `福冈`）与可点击城市修正胶囊
- **根因**：新建表单将城市默认硬编码为 `'东京'`；离线场馆索引缺少 `Zepp Fukuoka` 等主要场馆；自由输入场馆名时未做实时城市推断，且右侧城市标签为只读纯文本，导致用户无法修正。
- **修复**：
  - [japanGeo.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/japanGeo.ts)：为短英文别名（如 `hk`）补充词边界匹配，避免 `NHK Hall` 等场馆误匹配为香港。
  - [venueSearch.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/venueSearch.ts)：补充 `Zepp Fukuoka`、`Zepp Sapporo`、`KT Zepp Yokohama`、`DRUM LOGOS`、`みずほPayPayドーム福岡`、`札幌ドーム`、`仙台PIT`、`仙台GIGS`、`広島CLUB QUATTRO`、`バンテリンドーム ナゴヤ` 等 19 座常见场馆；扩展 `normalizePhotonCity` 且不再默认回退 `'东京'`；新增 `inferCityFromVenueText()`（未命中返回 `null`，绝不乱填东京）。
  - [EventEditorModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventEditorModal.tsx)：移除新建/预填/保存阶段的硬编码 `'东京'`；输入场馆名时实时自动推断城市；右侧静态文字升级为可点击的 `城市 ⌄` / `福冈 ⌄` 胶囊，轻点原地展开无边框城市输入框支持手动覆盖（正确处理 `blur` 时序避免闪烁关闭）。
- **验证**：`TSC=0 LINT=0 SUITE=0 BUILD=0`（含 `Zepp Fukuoka`/`Zepp Sapporo`/`KT Zepp Yokohama`/`仙台PIT`/`NHK Hall`/未知场馆断言），浏览器 `390×844` 实测 `ConsoleErrors=0`、`FailedRequests=0`，输入 `Zepp Fukuoka` 即刻自动显示 `福冈 ⌄` 与下拉项，点击胶囊顺利展开手动覆盖输入框。
- **回滚命令**：`git checkout -b rollback-v5.0.0 v5.0.0-silent-craft` 或 `git revert HEAD`。

---

## `v5.1.0-open-geo` — 淘汰硬编码场馆库：三层开源 OSM 检索 + 事件级 `(lat, lon)` + 全球动态落点
- **背景与目标**：彻底移除维护成本高且覆盖不全的硬编码 `CURATED_VENUES` 表，升级为基于免费开源 **OpenStreetMap（Photon + Nominatim）+ 本地 0ms 用户历史场馆池** 的三层检索体系，并为每条活动持久化真实 WGS-84 `(lat, lon)`，让任意日本地方小城与全球城市都能实时落点、删除自动撤回。
- **团队协同与关键决策**：
  - **产品经理 / 数据架构师 / 设计批评官 / QA 工程师** 联合拍板：L1 历史场馆 0ms 置顶 → L2 Photon `lang=default`（防 `ja/zh` HTTP 400）→ L3 Nominatim 节流兜底（`>= 1100ms`，Web 端不设 `User-Agent` 避开 CORS 预检失败）+ 内存 LRU 缓存 + 熔断冷却（不污染负缓存）；`EAST_ASIA_MAP_BOUNDS` + `MAX_VIEWBOX_SPAN = 680` 防跨洲坐标拉爆日本列岛；`(lat, lon)` 严格禁止进入海报/分享文案。
- **核心改动**：
  - [event.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/types/event.ts)、[real2026.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/real2026.ts)：新增可选 `lat?: number; lon?: number;`（100% 兼容存量 AsyncStorage），为 16 条真实非航班记录补齐精确坐标。
  - [venueSearch.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/venueSearch.ts)：彻底删除 `CURATED_VENUES` / `searchCuratedVenues`；实现 `searchUserVenueHistory`、`extractCleanCityName`（东京 23 区/政令市归并、已知 32 城美化、日本地方城去尾 `市`、欧美原名保留）、`searchPhotonVenues`、`searchNominatimVenues`、`searchVenuesLive`、`resolvePlaceOnce`（保存无坐标自由输入后后台静默补全）及覆盖主要县厅所在地的 `inferCityFromVenueText`。
  - [japanGeo.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/japanGeo.ts)、[yearReview.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/yearReview.ts)：新增 `isValidCoord` 与 `resolveEventGeo`，支持日本 47 都道府县与东亚城市按真实经纬度动态合成 `CityGeo`；`off_canvas` 跨洲城市归入左下角远航胶囊不破坏海图比例；`isTokyoMetroCore` / `isKansaiMetroCore` 限定密集聚落核心圈（`东京` 与 `水戸` 等外围城市拆为独立标点）。
  - [EventEditorModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventEditorModal.tsx)、[App.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/App.tsx)、[maps.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/maps.ts)、[JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx)、[UtilitySheet.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/UtilitySheet.tsx)、[AppIcon.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/AppIcon.tsx)：
    - 修复 QA 拦截的 P1 漏洞（`applyParsedText` 覆盖旧场馆/城市时同步清空旧 `lat/lon` 并重置 `skipNextQueryRef`）及 `maps.ts` 移除硬编码 `'日本'`、支持坐标兜底。
    - 响应全新零记忆盲测反馈：历史行 `✦` 改用清晰 `clock` 图标；搜索栏补 `×` 一键清空键；空城市胶囊改为折叠地图 `[map ⌄]`（消除“切语言”误读）；新增 `[✓] 原名` 选项保护用户手输场馆名（如 `水戸ライトハウス` 不被 OSM 的 `水戸ライブハウス` 强制篡改）；恢复标题 `活动名称` 占位并将校验报错紧贴标题行下方；纯日本态隐藏大陆与韩国切边轮廓；跨年列表显示 `YY.MM.DD`；`1.5px` 呼吸微光加载轨与 `UtilitySheet` 底部 OSM 致谢。
- **验证与全新零记忆盲测签收**：
  - `TSC=0`、`LINT=0`（0 errors / 0 warnings）、`SUITE=0`、`BUILD=0`、`ConsoleErrors=0`、`FailedRequests=0`；Photon & Nominatim 均 `200 OK`；实机验证 `Zepp Fukuoka → 福冈`、`水戸ライトハウス → 水戸` 独立落点茨城海岸。
  - 独立闸门：**`qa-engineer` PASS**｜**`design-critic` PASS**｜首轮全新零记忆盲测发现关键体验真问题（`6.0` / `6.4` HOLD）→ 修复后**二轮全新零记忆盲测**：`Fresh Beta User v5.1 R2` **`7.5 / 10 PASS`**、`Fresh Intl Blind Tester v5.1 R2` **`7.3 / 10`**（无中文 UI 阻塞项已明确归档至后续打磨清单：备注行弱提示、`保留原名` 微标、中简/日文地名一致性及真机 Android IME 实测）。
- **回滚命令**：`git checkout -b rollback-v5.0.1 v5.0.1-fix-venue-city` 或 `git revert HEAD`。

---

## `v5.2.0-browser-and-x` — 应用内安全外链浏览器与隐私安全 Share to X
- **背景与目标**：支持在应用内直接打开场馆地图与外部订单/票务链接（告别频繁跳出中断），并为年度海报工坊与非航班演出详情页新增克制、隐私安全的 **Share to X (`[𝕏]`)** 分享能力，同时保持 Expo Go 完全兼容。
- **依赖与兼容**：通过 `npx @expo/agent-cli install` 引入 `react-native-webview`（`14.0.1`）与 `expo-web-browser`（`~58.1.0`），均内置于 Expo Go，无裸工程破坏。
- **核心改动**：
  - **应用内安全浏览器与三端隔离**（[webLinks.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/webLinks.ts)、[InAppBrowserModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/InAppBrowserModal.tsx)、[InAppBrowserFrame.types.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/InAppBrowserFrame.types.ts)、[InAppBrowserFrame.native.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/InAppBrowserFrame.native.tsx)、[InAppBrowserFrame.web.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/InAppBrowserFrame.web.tsx)、[InAppBrowserFrame.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/InAppBrowserFrame.tsx)）：
    - `sanitizeSafeWebUrl` 严格协议白名单（仅放行 `https:` / `http:`，拦截 `javascript:/data:/file:/blob:/vbscript:/intent:/about:` 及控制字符）；原生端 `onShouldStartLoadWithRequest` 另仅放行 `geo:/comgooglemaps:/maps:`。
    - `isWebEmbeddableUrl` 仅允许 OpenStreetMap `/export/embed.html` 与 Google Maps `output=embed` 走最小权限 `sandbox` + `referrerPolicy="no-referrer"` iframe；反 iframe 域名（`m.ctrip.com` / `eplus.jp` / `x.com`）直落无技术报错腔的空織桥接卡。
    - 精简 `56pt` 纯白顶栏（`zIndex={55}` / `topBar zIndex: 2` / `showHandle={false}`）：Web 内嵌地图诚实显示 **`openstreetmap.org`**（不再误标 `google.com`），微弱 `[⧉]` 轻点复制回执为松青 `✓`；桥接卡模式隐藏无效 `[↻]`、改用 `'globe'` 主图标并实现顶栏与卡片 `0.0px` 轴心对称与垂直光学居中；6s iframe 加载兜底定时器；仅原生多页历史按需显示 `[‹] [›]`。
    - 旧版缺失 `lat/lon` 记录自动回退城市级 OpenStreetMap 嵌入（彻底消除 `PLACES_GET_PLACE` 报错），后台 `resolvePlaceOnce` 配合单调递增 `browserReqIdRef` 静默升级至精确场馆图钉。
    - 全量接线 5 处入口（[PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx) Hero 场地、[JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx) 列表 `[↗]`、[EventDetailModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventDetailModal.tsx) 场地与 `externalUrl`、[FlightStrip.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/FlightStrip.tsx) `externalUrl`），并将 `browserTarget` 置于 Android `BackHandler` 最顶层（[App.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/App.tsx)）。
  - **隐私安全 Share to X（`[𝕏]`）**（[xShare.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/xShare.ts)、[AppIcon.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/AppIcon.tsx)、[posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts)、[YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx)、[EventDetailModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/EventDetailModal.tsx)）：
    - `truncateForX` 按 CJK=2 / ASCII=1 码点加权截断（`<= 268`，终稿 `<= 280`）；严格隐私白名单剔除 `seatInfo`、`note`、`externalUrl`、`flightNo`、`departure`、`arrival`、`lat`、`lon`；`openXIntentSync` 同步 `window.open(..., 'noopener,noreferrer')` 防弹窗拦截；`preparePosterForX` 优先 `ClipboardItem` PNG 复制并静默降级为下载。
    - 新增官方几何单色 `x-logo`（无蓝鸟、无英文口号）：Poster Studio 4 控件底栏 `[☀|☾]  [❐] [𝕏] [⤓]` 实测 `390×844` 与 `360×640` 均对称无裁切；Event Detail `[𝕏]` 仅对非航班演出呈现（私人航班绝不暴露分享按钮）。
- **验证与四方门禁签收**：
  - `SUMMARY: TSC=0 LINT=0 SUITE=0 BUILD=0`（含 `test_v30_soraori.cjs` 第 5 节安全/隐私/截断断言）；浏览器 `390×844` R3 硬刷 **`ConsoleErrors=0`**、**`FailedRequests=0`**（`42` 请求全 `200 OK`），`refreshCount=0`（桥接卡），`headerCenterX = bridgeTitleCenterX = 275.5`（`0.0px` 偏移）。
  - **`qa-engineer`**：**PASS**（10 项矩阵全过，0 P0/P1；P2 `browserReqIdRef` 与 6s iframe 兜底定时器已一并落地）。
  - **`design-critic`**：**PASS**（R3 复核确认 P1 `openstreetmap.org` 来源一致及 P2 桥接卡对称居中全部闭环；Detail `[𝕏]` 与 Poster `390/360` 底栏直过）。
  - **全新零记忆盲测（按 `TEAM_FLOW.md` Gate 6 独立新实例执行）**：
    - 首轮：`Fresh Beta User v5.2` **`5.5 / 10`**、`Fresh Intl Blind Tester v5.2` **`7.4 / 10`**（海报 **`8.8 / 10`** / 年鉴 **`8.5 / 10`**）——两者独立揪出 `google.com` vs OSM 不一致与桥接卡重复图标/无效刷新键，已在 R3 全部修毕。
    - R3 复测：`Fresh Beta User v5.2 R2` 新功能 **`6.5 / 10`**（海报 Dock `8` / 地图顶栏 `7` / 外链桥接卡 `5`）、全部 6 屏 **`6.0 / 10`**——认可 `openstreetmap.org` 与 `m.ctrip.com` 可信度与绿勾反馈；其余意见已坦诚归入 **`v5.3.0` 体验攻坚清单**（非阻塞）：
      1. 既有详情页 `✓ ✦`（`D-39` 未来演出）语义歧义、`⧉+` 与空 `+` 行占位提示、详情 `[𝕏]` 与右上 `×` 轮廓区分。
      2. 外链桥接卡在“去字化”与首用理解度之间补充极简语境提示、单手触达优化与去除顶栏/卡面双份操作感。
      3. 海报工坊底部列表渐隐遮罩、`390px` 滚动暗示与中/日混排城市汉字一致性（`横滨/横浜`、`东京/東京`）及 OSM 版权栏语言。
- **回滚命令**：`git checkout -b rollback-v5.1.0 v5.1.0-open-geo` 或 `git revert HEAD`。

---

## `release/v1.0.0` — 建设正式 Release SOP 并交付首个正式签名 Android APK
- **背景与目标**：在 `v5.2.0-browser-and-x` 基线上补齐可复用的工程化发布规范（Release SOP），替换默认 Expo 图标为「空織 · Soraori」全套品牌图标，并交付经过独立证书签名与二进制权限审计的 Android 正式直装 APK。
- **Release SOP 与发布基础设施**：
  - [RELEASE_SOP.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/RELEASE_SOP.md)（已在 [TEAM_FLOW.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/TEAM_FLOW.md) 建立交叉索引）：定义版本号/构建号规范、6 阶段发布流水线与门禁、本地 CNG 与 EAS 云端双轨构建、密钥管理铁律、Android 真机 8 项冒烟清单及 Forward-Fix 热修回滚规程。
  - [withAndroidReleaseSigning.js](file:///c:/CIAPF/摸鱼/FlashGuide/plugins/withAndroidReleaseSigning.js)：幂等 Expo CNG Config Plugin，自动读取本机 `~/.gradle/gradle.properties` 中的 `FLASHGUIDE_UPLOAD_*` 属性进行正式签名，不影响 EAS 云端托管签名。（注：`@expo/agent-cli status` 仅因该本地构建期插件提示 `config-plugin`，无新增运行时原生依赖，Expo Go 扫码运行不受影响。）
  - [eas.json](file:///c:/CIAPF/摸鱼/FlashGuide/eas.json)、[app.json](file:///c:/CIAPF/摸鱼/FlashGuide/app.json)、[package.json](file:///c:/CIAPF/摸鱼/FlashGuide/package.json)、[.gitignore](file:///c:/CIAPF/摸鱼/FlashGuide/.gitignore)：统一包名 `com.flashguide.app`（`version: "1.0.0"` / `versionCode: 1` / `buildNumber: "1"`）；`expo-image-picker` 显式关闭 `cameraPermission: false` 与 `microphonePermission: false`；补齐 `*.keystore`、`credentials.json`、`releases/*.apk`、`releases/*.aab`、`releases/*.sha256` 忽略防护；新增 `npm run release:check` 与 `npm run release:android:apk` 脚本。
  - [release-check.mjs](file:///c:/CIAPF/摸鱼/FlashGuide/scripts/release-check.mjs)（12 项自动化预检）与 [build-android-apk.ps1](file:///c:/CIAPF/摸鱼/FlashGuide/scripts/build-android-apk.ps1)（Fail-Fast 密钥校验、纯 ASCII 临时目录 `C:\b` + `C:\cx` 规避 Windows 中文路径与 Ninja `MAX_PATH` 限制、`networkTimeout=120000`、环境变量代理透传、`apksigner` / `aapt2` 二进制审计、自动清理构建临时目录）。
  - **「空織 · Soraori」全套品牌图标与启动图**（`assets/` 6 个 PNG）：4×4 超采样生成并按 `design-critic` 意见精修（`28px` 杉影墨外环、`18px` 冷银刻度、实形八芒鸢尾星、满出血 `icon.png` 主体占 ~`69%`、`android-icon-monochrome.png` 纯白实形加中央镂空星孔适配 Android 13+ Material You）。
- **APK 构建与二进制审计结果**：
  - **产物**：`releases/FlashGuide-v1.0.0-b1-android-release.apk`（**`40.96 MB`**，真机 ABI `arm64-v8a,armeabi-v7a`，附 `.sha256`）
  - **SHA-256**：`2fe9e723c5cadc3610969539f9247e0221750611d3815b09a4dd787e37e5dec5`
  - **Gradle**：`BUILD SUCCESSFUL in 2m 9s`（`430 actionable tasks: 430 executed`，`compileSdk 37` / `targetSdk 36` / `minSdk 24` / `NDK 27.1.12297006`）
  - **`apksigner` 验签**：`Verifies`（APK Signature Scheme **v2**，RSA-2048，DN: `CN=FlashGuide, OU=Mobile, O=FlashGuide, L=Tokyo, ST=Tokyo, C=JP`，证书 SHA-256: `376d134e45669ec11b711c6668ffbab948cbde854446a3eadb937949c4ffa5dc`）
  - **`aapt2` 权限审计**：`com.flashguide.app` `v1.0.0 (1)`；**零 `android.permission.CAMERA`**、**零 `android.permission.RECORD_AUDIO`**（仅 `INTERNET`、`VIBRATE`、`READ/WRITE_EXTERNAL_STORAGE (maxSdkVersion=32)`、`SYSTEM_ALERT_WINDOW` 标准模板残留及 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`）。
- **质量门禁签收**：
  - `npm run release:check`：**`12 passed, 0 failed`**；`test_v30_soraori.cjs`：**ALL PASS**。
  - **`design-critic`**：**PASS**（R2 品牌图标与启动图包）。
  - **`qa-engineer`**：**PASS**（密钥卫生、签名插件、预检/构建脚本、APK 签名与权限审计、SOP 文档 7/7 全绿；另记非阻断 P2：`SYSTEM_ALERT_WINDOW` 可在未来 Google Play 上架前移除、正则健壮性、补充 `*.jks`/`*.aab` 预检断言与实体真机 8 项冒烟）。
- **回滚与热修**：Android 不支持低 `versionCode` 覆盖安装，后续修复请遵循 [RELEASE_SOP.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/RELEASE_SOP.md) 执行 Forward-Fix（`versionCode + 1`）；源码回溯：`git checkout -b rollback-v5.2.0 v5.2.0-browser-and-x`。

---

## `release/v1.1.0` — `Soraori v8.1.0` 单源 Token 体系、L0–L3 容器与多年度压测版（Android `versionCode 2`）
- **背景与目标**：完成 **`Soraori v8.1.0 · 晴空碑影`** 全站迁移（含 11 个旧组件清理与自动化 `audit:tokens` 门禁）、Team Flow v4 协作升级、L0–L3 容器与转场动效体系、7 段缓动 Hero 暗幕、`N 天后` 无歧义倒计时、足迹页滚动动态 `YYYY.MM`、多年度/多航班边界修复与 5 组一键测试场景预设，并交付与 `v1.0.0` 同签名的覆盖升级 APK。
- **核心改动**：
  - **设计体系与主题引擎**：新建 `src/theme/v8/tokens.ts` 与 `src/theme/v8/ThemeContext.tsx`（8 档封闭字号标尺 `64/52/28/20/17/14/12/11`、`400 ↔ 600` CJK 字重规则、Light/Dark 双极性与 `system` 跟随），删除 11 个废弃旧文件；新增 [audit-tokens.mjs](file:///c:/CIAPF/摸鱼/FlashGuide/scripts/audit-tokens.mjs) 并接入 [release-check.mjs](file:///c:/CIAPF/摸鱼/FlashGuide/scripts/release-check.mjs)。
  - **视觉与交互升级**：[SoraCoverFrame.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/ui/SoraCoverFrame.tsx) 升级为 7 段非线性渐隐暗幕；[PlanScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/PlanScreen.tsx) 移除纯黑分离底栏与底部跨 Tab 历史行，支持跨年分隔线与多余航班凹槽行；全站 `D-XX` 改为 `N 天后` / `今天` / `明天`；新增 [FullScreenModalHost.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/motion/FullScreenModalHost.tsx) 统一 L3 `depth` / `cover` 转场；[BottomSheet.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/motion/BottomSheet.tsx) 升级三层手势仲裁（顶栏与空白/到顶下拉关闭）。
  - **多年度与场景压测**：[MemoriesScreen.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/screens/MemoriesScreen.tsx) 新增滚动定宽 `YYYY.MM` 锚点、修复断档年份标题与跨年连战断线；[yearReview.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/yearReview.ts) 统一 `pilgrimage` 口径；[YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx) 与 [posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts) 按 `year + month` 分章并补全 `>6` 城汇总；[UtilitySheet.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/UtilitySheet.tsx) 新增 `关于` 子视图与 5 组可切换测试预设（[testScenarios.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/data/testScenarios.ts)）。
  - **协作与发版配置**：[TEAM_FLOW.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/TEAM_FLOW.md) 升级至 v4（新增 Gate 8 与 Gate 9）；[app.json](file:///c:/CIAPF/摸鱼/FlashGuide/app.json) 与 [package.json](file:///c:/CIAPF/摸鱼/FlashGuide/package.json) 同步升级至 `1.1.0`（`versionCode: 2` / `buildNumber: "2"`、`userInterfaceStyle: "automatic"`）。
- **APK 构建与二进制审计结果**：
  - **产物**：`releases/FlashGuide-v1.1.0-b2-android-release.apk`（**`40.98 MB`**，真机 ABI `arm64-v8a,armeabi-v7a`，附 `.sha256`）
  - **SHA-256**：`07d5ff57677f6dd91cf08b93d3de3b60b35ea5f9298f39071b32fe4e0672113d`
  - **Gradle**：`BUILD SUCCESSFUL in 3m 32s`（`430 actionable tasks: 430 executed`，`compileSdk 37` / `platformBuildVersionName='17'`）
  - **`apksigner` 验签**：`Verifies`（APK Signature Scheme **v2**，RSA-2048，同源上传证书 SHA-256: `376d134e45669ec11b711c6668ffbab948cbde854446a3eadb937949c4ffa5dc`，支持直接覆盖安装 `v1.0.0`）
  - **`aapt2` 权限审计**：`com.flashguide.app` `v1.1.0 (2)`；**零 `android.permission.CAMERA`**、**零 `android.permission.RECORD_AUDIO`**（仅 `INTERNET`、`VIBRATE`、`READ/WRITE_EXTERNAL_STORAGE (maxSdkVersion=32)`、`SYSTEM_ALERT_WINDOW` 及 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`）。
- **质量门禁签收**：
  - `npm run release:check`：**`13 passed, 0 failed`**（含 `audit:tokens` 7/7、`tsc --noEmit` 0、`eslint --no-cache` 0、`expo export --platform android` `931` 模块 / `2.7MB` HBC）。
  - **已知非阻断提示**：Expo prebuild 提示若要在 Android 原生层面让 `userInterfaceStyle: "automatic"` 完全跟随系统深色模式，后续可补充安装 `expo-system-ui`（当前应用内 `管理 → 外观` 手动切换 `浅色 / 暗色` 可正常生效）。
- **回滚与热修**：Android 不支持低 `versionCode` 覆盖安装，后续修复请执行 Forward-Fix（`versionCode + 1`）；源码回溯：`git checkout -b rollback-v1.0.0 release/v1.0.0`。

---

## `release/v1.2.0` — `Starlight Meridian` 单一签名海报、原生 PNG 保存相册与全高度像素 QA 版（Android `versionCode 3`）
- **背景与目标**：解决真机端海报 PNG 无法保存至相册的问题，依据用户反馈将年度海报收敛为单一高定主题 **`星夜星轨 · Starlight Meridian`**（支持按需叠加活动封面或相册照片），根除海报背景 `y=900` 横向截断与东亚地图大陆边缘/朝鲜半岛硬切问题，并在 [TEAM_FLOW.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/TEAM_FLOW.md) 中固化 **Full-Height Pixel QA Gate**，交付同签名覆盖升级 APK。
- **核心改动**：
  - **原生海报 PNG 保存至相册**：通过 `npx @expo/agent-cli install` 引入 `react-native-view-shot` (`6.1.1`) 与 `expo-media-library` (`~58.0.15`)；在 [app.json](file:///c:/CIAPF/摸鱼/FlashGuide/app.json) 配置最小化相片权限（`granularPermissions: ["photo"]`、`isAccessMediaLocationEnabled: false`）；[posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts) 接入 `captureRef` + SDK 58 `requestPermissionsAsync(true, ['photo'])` + `Asset.create(localUri)`，并给出真实保存结果提示。
  - **单一签名海报收敛（`Starlight Meridian`）**：[YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx) 与 [posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts) 移除多主题切换枚举与底部 `topVenue` 文案，收敛为唯一「星夜星轨」底图（`#0F141F → #182032 → #1E253D` + 鸢尾星云 + 左下暖柿光晕 + 5 道同心星轨弧 + 微星）配极简 **`FLASHGUIDE`** + `'26` 印章落款；底栏精简为 `[🖼]`（可选从活动封面或相册叠加顶部柔化写真）与 `[❐] [𝕏] [⤓]`。
  - **全高度像素截断修复 & 排版对齐**：动态监听海报画布 `onLayout` 绑定 `<Svg width={bgW} height={bgH}>`（实测 `heightDelta = 0`），彻底消除 `y=900` 暖光截断与照片遮罩接缝；统一东亚地图 `chinaCoast` 填充与 `chinaCoastLine` 描边径向渐隐（覆盖 [JapanMapModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/JapanMapModal.tsx)、[YearReviewModal.tsx](file:///c:/CIAPF/摸鱼/FlashGuide/src/components/YearReviewModal.tsx)、[posterExport.ts](file:///c:/CIAPF/摸鱼/FlashGuide/src/utils/posterExport.ts)）并柔化朝鲜半岛北界；海报 `DAY1/2/3` / `大阪公演` / `東京公演` 徽章移入 `posterMetaLine` 两列对齐并释放标题全宽，同场馆统一后缀，地图列表副标题放开至 2 行。
  - **流程与版本配置**：[TEAM_FLOW.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/TEAM_FLOW.md) 新增 **Full-Height Pixel QA Gate**；[app.json](file:///c:/CIAPF/摸鱼/FlashGuide/app.json)、[package.json](file:///c:/CIAPF/摸鱼/FlashGuide/package.json)、[package-lock.json](file:///c:/CIAPF/摸鱼/FlashGuide/package-lock.json) 同步升级至 `1.2.0`（`versionCode: 3` / `buildNumber: "3"`）。
- **APK 构建与二进制审计结果**：
  - **产物**：`releases/FlashGuide-v1.2.0-b3-android-release.apk`（**`41.14 MB`**，真机 ABI `arm64-v8a,armeabi-v7a`，附 `.sha256`）
  - **SHA-256**：`be0c4c63ed853f5befa17d965c2454f73d241f8bc108b5ec7a490b88ff0e5057`
  - **Gradle**：`BUILD SUCCESSFUL in 2m 15s`（`467 actionable tasks: 467 executed`，`compileSdkVersion='37'` / `platformBuildVersionName='17'`）
  - **`apksigner` 验签**：`Verifies`（APK Signature Scheme **v2**，RSA-2048，同源上传证书 SHA-256: `376d134e45669ec11b711c6668ffbab948cbde854446a3eadb937949c4ffa5dc`，支持直接覆盖安装 `v1.0.0` / `v1.1.0`）
  - **`aapt2` 权限审计**：`com.flashguide.app` `v1.2.0 (3)`；**零 `android.permission.CAMERA`**、**零 `android.permission.RECORD_AUDIO`**（含 `READ_MEDIA_IMAGES`、`READ_MEDIA_VISUAL_USER_SELECTED` 仅相片权限用于海报保存与选图，以及 `INTERNET`、`VIBRATE`、`READ/WRITE_EXTERNAL_STORAGE (maxSdkVersion=32)`、`SYSTEM_ALERT_WINDOW`、`DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`）。
- **质量门禁签收**：
  - `npm run release:check`：**`13 passed, 0 failed`**（含 `audit:tokens` 7/7、`tsc --noEmit` 0、`eslint --no-cache` 0、`expo export --platform android` `950` 模块 / `2.8MB` HBC）。
  - **全高度像素 QA**：无头 Chrome 分段实拍 `01_poster_top` / `02_poster_mid` / `03_poster_bot` / `04_map_modal`（`posterRect 350×1872` / `svgRect 350×1872`、`heightDelta = 0`、`CONSOLE_ERRORS = []`、`PAGE_ERRORS = []`）。
  - **`D8 Chief Visual Design Critic`**：Round 1 `VETO` → 全量修复后 Round 2 **`PASS`**（随后按 P2 备忘完成 `10/10–12` `posterMetaLine` 两列对齐并复核终图）。
- **已知非阻断提示**：Expo prebuild 提示如需在 Android 原生层面让 `userInterfaceStyle: "automatic"` 完整联动系统深色模式，后续可补充安装 `expo-system-ui`。
- **回滚与热修**：Android 不支持低 `versionCode` 覆盖安装，后续修复请执行 Forward-Fix（`versionCode + 1`）；源码回溯：`git checkout -b rollback-v1.1.0 release/v1.1.0`。
