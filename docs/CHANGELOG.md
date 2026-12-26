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
