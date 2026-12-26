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
- **已知待修**：移动设备上输入键盘拉起/落下存在卡顿与闪烁位移（将在 `v0.5.1-fix-keyboard` 专项修复）。
