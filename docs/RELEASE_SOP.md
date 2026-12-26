# FlashGuide 发布标准作业程序（Release SOP v1.0）

> 适用范围：FlashGuide（Expo SDK 58 / CNG 持续原生生成）Android 正式签名 APK、Google Play AAB 与后续 iOS 发布。  
> 关联规范：[TEAM_FLOW.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/TEAM_FLOW.md) · [CHANGELOG.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/CHANGELOG.md) · [SILENT_CRAFT_PLAYBOOK.md](file:///c:/CIAPF/摸鱼/FlashGuide/docs/SILENT_CRAFT_PLAYBOOK.md)

---

## 一、版本号与标签规范

| 维度 | 规范 | 示例 |
| :--- | :--- | :--- |
| **应用显示版本** (`app.json` `expo.version` & `package.json` `version`) | 严格保持两处一致，遵循 **SemVer** (`MAJOR.MINOR.PATCH`) | `1.0.0` |
| **Android 内部构建号** (`expo.android.versionCode`) | 正整数，**每次发包必须单调递增 `+1`**（同签名覆盖安装硬性要求） | `1` → `2` → `3` |
| **iOS 内部构建号** (`expo.ios.buildNumber`) | 与构建周期对应的递增数字字符串 | `"1"` → `"2"` |
| **Git 标签** | 里程碑迭代沿用 `vX.Y.Z-<slug>`；正式二进制发版使用 Annotated Tag **`release/vX.Y.Z`** | `release/v1.0.0` |
| **归档产物命名** | `releases/FlashGuide-v<version>-b<versionCode>-android-release.apk`（附 `.sha256` 校验文件，均已在 `.gitignore` 中忽略） | `FlashGuide-v1.0.0-b1-android-release.apk` |

- **唯一包名**：`com.flashguide.app`（Android `package` 与 iOS `bundleIdentifier` 统一），正式发布后严禁变更。

---

## 二、6 阶段发布流水线与硬性门禁

> **任一阶段未通过即停止发包，严禁带病交付或跳过签名校验。**

```text
[1. Code Freeze & 版本同步]
        │
        ▼
[2. 自动化预检 npm run release:check]
   • 版本/包名/buildNumber 校验   • 最小权限策略 (禁 CAMERA/RECORD_AUDIO)
   • 6 项品牌图标资源完整性        • .gitignore 密钥防护
   • tsc --noEmit (0)             • eslint --no-cache (0)
   • Android JS Bundle 导出 (0)
        │
        ▼
[3. 团队与独立闸门验收]
   • design-critic 审美与图标评审 PASS
   • qa-engineer 源码/安全/隐私矩阵 PASS
   • 全新零记忆盲测（按 TEAM_FLOW.md Gate 6 独立新实例）
        │
        ▼
[4. CNG 正式签名构建]
   • Track A（本地）：npm run release:android:apk
   • Track B（云端）：npx eas-cli@latest build -p android --profile release-apk
        │
        ▼
[5. 二进制与清单审计]
   • apksigner verify --verbose --print-certs（必须 Verifies 且非 Android Debug）
   • aapt2 dump badging（核对 package/versionName/versionCode & 无 CAMERA/RECORD_AUDIO）
   • 生成 SHA-256 校验和文件 & 真机冒烟清单
        │
        ▼
[6. 归档、变更日志与打标交付]
   • 更新 docs/CHANGELOG.md（记录 APK 大小、SHA-256、证书摘要、门禁结论）
   • 确认 git status 无 *.keystore / android/ / *.apk
   • git commit + git tag -a release/vX.Y.Z
```

---

## 三、双轨构建指南

### 轨道 A：本地 Expo CNG 正式签名 APK（Windows 一键脚本）

前置环境（一次性准备）：
- OpenJDK 17/21（默认复用 Android Studio JBR：`C:\Program Files\Android\Android Studio\jbr`）
- Android SDK 命令行工具：`%LOCALAPPDATA%\Android\Sdk`（含与当前 Expo SDK 匹配的 `platforms`、`build-tools`、`platform-tools`、`ndk`、`cmake`）
- 永久上传签名与全局 Gradle 属性（见第四节）

执行构建：
```powershell
npm run release:android:apk
```
说明：
1. 脚本自动检测项目路径是否包含中文字符（如 `摸鱼`）；若包含，自动将工程镜像复制至短纯 ASCII 临时目录 **`C:\b`**（含 `node_modules/`），并通过临时 `short-cxx.init.gradle` 将 CMake/Ninja 中间产物重定向至 **`C:\cx`**（附加 `-DCMAKE_OBJECT_PATH_MAX=160`，默认编译真机 ABI `arm64-v8a,armeabi-v7a`），彻底规避 Windows 中文路径与 260 字符 `MAX_PATH` 限制；结束时在 `finally` 块自动清理 `C:\cx` 与 `C:\b`。
2. 构建通过后自动执行 `apksigner` + `aapt2` 审计，将 APK 与 `.sha256` 归档至 `releases/`，并保持仓库纯 CNG 洁净。
3. 常用参数：`-AllAbis`（额外包含 `x86`/`x86_64` 模拟器架构）、`-SkipChecks`（预检刚跑过时跳过重复检查）、`-KeepStagingDir`（调试原生编译时保留临时构建目录）。

### 轨道 B：Expo Build (EAS) 云端构建

配置文件：[eas.json](file:///c:/CIAPF/摸鱼/FlashGuide/eas.json)

```powershell
# 登录 Expo 账号（仅首次）
npx eas-cli@latest login

# 生成可直装测试/分发的正式签名 APK
npx eas-cli@latest build -p android --profile release-apk

# 生成 Google Play 上架用 AAB（自动递增构建号）
npx eas-cli@latest build -p android --profile production
```

> 签名插件 [withAndroidReleaseSigning.js](file:///c:/CIAPF/摸鱼/FlashGuide/plugins/withAndroidReleaseSigning.js) 仅在存在 `FLASHGUIDE_UPLOAD_STORE_FILE` Gradle 属性时启用本地 `release` 签名；EAS 云端构建由 Expo 托管密钥自动接管，两者互不冲突。

---

## 四、签名密钥与敏感信息管理（关键！）

| 文件 | 路径 | 是否入库 |
| :--- | :--- | :--- |
| **Android 永久上传密钥库** | `C:\Users\743wl\.flashguide\flashguide-release.keystore` | **严禁入库** |
| **全局 Gradle 签名属性** | `C:\Users\743wl\.gradle\gradle.properties`（含 `FLASHGUIDE_UPLOAD_STORE_FILE` / `STORE_PASSWORD` / `KEY_ALIAS` / `KEY_PASSWORD`） | **严禁入库** |
| **本地归档包与校验文件** | `releases/*.apk`、`releases/*.aab`、`releases/*.sha256` | **已忽略（不入库）** |

**备份铁律**：
1. 请务必将 `flashguide-release.keystore` 与 `gradle.properties` 备份到**密码管理器或离线加密 U 盘**（至少异地 1 份）。
2. 一旦丢失签名私钥，后续新版 APK **无法覆盖安装**到旧版用户手机上（系统会报签名不一致，只能卸载重装并丢失本地 AsyncStorage 数据）。
3. 严禁将密钥密码明文写入 `app.json`、`docs/`、脚本源码或任何 Git 提交记录中。

---

## 五、Android 真机安装与冒烟验证清单

### 安装方式
- **直接安装**：将 `releases/FlashGuide-vX.Y.Z-bN-android-release.apk` 传至手机并点击安装（首次需允许该来源安装未知应用）。
- **USB `adb` 安装**：
  ```powershell
  adb install -r releases\FlashGuide-v1.0.0-b1-android-release.apk
  ```
- **完整性核验（可选）**：
  ```powershell
  Get-FileHash releases\FlashGuide-v1.0.0-b1-android-release.apk -Algorithm SHA256
  ```

### 真机 8 项必测冒烟清单
1. **图标与启动屏**：桌面图标显示「空織 · Soraori」八芒星（非默认 Expo 图标）；Android 13+ 主题图标显示正常；启动屏背景 `#F4F7FB` 无闪烁。
2. **冷启动与数据持久化**：首次加载真实 2026–2027 数据完整；强杀重开后本地新增/修改不丢失。
3. **软键盘与弹层**：新建/编辑页输入法拉起与收起流畅无闪烁、保存键不遮挡。
4. **地点实时联想**：输入未录过的日文/英文场馆名（如 `Zepp Fukuoka`、`水戸ライトハウス`）正常联想并自动回填城市与坐标；断网时不崩溃并可手填保存。
5. **足迹地图与动态重绘**：新增新城市活动后地图自动出现标点；删除活动后自动撤回。
6. **内置外链浏览器**：点场地打开内置 OpenStreetMap（零白屏、顶栏显示 `openstreetmap.org`）；点航班/票务外链可正常打开或外跳；Android 物理返回键按层级逐层退场。
7. **隐私与 Share to X**：海报工坊 `[𝕏]` 与非航班详情 `[𝕏]` 正常唤起发布页且不含座位号/备注/链接/航班号；航班详情页不显示 `[𝕏]`。
8. **权限最小化检查**：系统设置 → 应用权限确认仅请求必要相册访问，**无相机与麦克风权限**。

---

## 六、回滚与紧急热修（Forward-Fix）规程

- **原则**：Android 市场与直装环境**不支持低 `versionCode` 覆盖高 `versionCode`**，线上问题一律采用 **Forward-Fix（向前修复）**。
- **操作步骤**：
  1. 基于上一个稳定 Release Tag 拉取热修分支：`git checkout -b hotfix/v1.0.1 release/v1.0.0`。
  2. 合入最小修复补丁。
  3. 同步递增 `app.json` 与 `package.json` 的 `version`（如 `1.0.1`），并将 `expo.android.versionCode` **`+1`**（如 `1 → 2`）。
  4. 完整重跑 `npm run release:check` → 最小范围回归 → `npm run release:android:apk` → `apksigner` / `aapt2` 校验。
  5. 记录 `docs/CHANGELOG.md` 并打标 `release/v1.0.1`，保留旧版 APK 归档以备对照排查。
- **源码级只读回溯**：`git checkout -b rollback-check release/v1.0.0` 或 `git revert <commit-sha>`。
