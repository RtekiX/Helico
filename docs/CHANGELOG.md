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
