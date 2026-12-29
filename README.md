# Helico（ヘリコ / へりこ）

跨端演出、展会与圣地巡礼活动足迹伴侣（原名 FlashGuide，基于 **Expo / React Native / TypeScript** 构建，Android 优先，同时适配 iOS 与 Web）。

数据完全本地存储（`AsyncStorage`），无后端服务器、无账号体系、无遥测上报。

> **升级兼容**：Android/iOS 包名保持为 `com.flashguide.app`，旧版用户可无缝覆盖升级并完整保留本地数据。

---

## Highlights / 核心特性

- **倒计时主角视图**：单场/多场智能 Hero 展示（`今天` / `明天` / `N 天后`）、跨年分隔与附加航班收纳。
- **低摩擦录入与智能粘贴**：支持粘贴日文票务邮件（如 e+ 通知）、演出信息或航班行程，自动解析日期、时间、场馆与城市；内置单层月历与选时器。
- **离线东亚足迹地图 + 在线场馆联想**：内置轻量化东亚矢量底图自动汇总轨迹与航线；编辑场馆时通过 **Photon / Nominatim（OpenStreetMap 数据）** 实时联想并回填坐标。
- **年度年鉴 & `Starlight Meridian` 星夜画册海报**：
  - 默认生成 **1–4 张 `3:4`（`1200×1600px`）高清星夜画册套卡**，严格低于 X（Twitter）默认 `2048px` 长边压缩线，避免单长图被压糊。
  - 原生端支持一键按倒序写入相册，使「最新在前」相册从左到右正好按 `01 → 04` 排序；同时保留单张长图模式切换。
  - 可按需从活动封面或系统相册叠加顶部柔化写真。
- **Soraori v8.1 双极性视觉体系**：8 档封闭字号标尺、浅色 / 暗色 / 跟随系统模式切换。

---

## Tech Stack / 技术栈

- **Expo SDK 58**（Continuous Native Generation）
- **React 19** / **React Native 0.88** / **React Native Web**
- **TypeScript 6**
- **Sora / Manrope / IBM Plex Mono**（通过 `@expo-google-fonts/*` 加载）

---

## Local Setup / 本地运行

前置环境：Node.js 20+、npm。

```bash
npm install

# 启动 Web 预览
npx expo start --web

# 启动 Android / iOS 开发服务器（Expo Go 或 Dev Build）
npx expo start --android
npx expo start --ios
```

### Static Checks / 静态校验

```bash
npm run audit:tokens     # 设计 Token 不变量检查
npx tsc --noEmit         # TypeScript 类型检查
npm run lint             # ESLint 检查
npm run release:check    # 发布预检（含 Android JS Bundle 导出）
```

### Android Release Build / Android 正式构建

项目采用 **Expo CNG（Continuous Native Generation）**，仓库不包含 `android/` 与 `ios/` 原生目录：

- **EAS Build（推荐云端构建）**：配置 `eas.json` 后运行 `npx eas-cli@latest build -p android --profile release-apk`（或 `production` 生成 Google Play AAB）。
- **本地构建**：配置本机 OpenJDK 17/21、Android SDK 及 `~/.gradle/gradle.properties` 中的 `FLASHGUIDE_UPLOAD_*` 上传签名属性（切勿将密钥库或密码提交至版本库），然后执行 `npm run release:android:apk`，输出产物为 `releases/Helico-v<version>-b<versionCode>-android-release.apk`。
- **交互式发版助手（推荐）**：执行 `npm run release`（Windows PowerShell），交互选择版本号（Patch / Minor / Major / 自定义）、发布说明、提交打标、构建签名 APK + 二进制隐私审计、推送 `master` 与发布 GitHub Release（可加 `-DryRun` 仅预览）。

---

## Privacy / 隐私说明

- 所有行程、座位、备注与封面路径仅保存在设备本地 `AsyncStorage`。
- **最小化权限**：仅按需申请相册读取/写入权限（用于选择活动封面与保存年度海报），显式禁用 `CAMERA` 与 `RECORD_AUDIO`。
- **外链与分享**：分享到 X 的文案默认剥离座位号、备注、链接与航班号等私密信息。
- 本仓库仅包含脱敏示例数据（`src/data/seed.ts` 与 `src/data/testScenarios.ts`），不含任何真实个人行程或订单信息。

---

## Open-Source Licenses & Third-Party Notices / 开源组件与数据协议声明

本项目在开发与运行中使用了以下开源软件、字体及开放地理数据服务，特此遵守其各自许可协议并予以署名致谢：

### Core Frameworks & Tooling / 核心框架与工具

| Package | Version | License | Source |
| :--- | :--- | :--- | :--- |
| `expo` | `~58.1.5` | MIT | https://github.com/expo/expo |
| `react` / `react-dom` | `19.3.0` | MIT | https://react.dev |
| `react-native` | `0.88.2` | MIT | https://reactnative.dev |
| `react-native-web` | `^0.21.4` | MIT | https://github.com/necolas/react-native-web |
| `typescript` | `~6.0.3` | Apache-2.0 | https://www.typescriptlang.org |
| `eslint` | `^9.0.0` | MIT | https://eslint.org |
| `eslint-config-expo` | `~58.0.4` | MIT | https://github.com/expo/expo |
| `@types/react` | `~19.3.0` | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |

### Expo & React Native Modules / 原生与社区模块（MIT）

| Package | Version | License | Source |
| :--- | :--- | :--- | :--- |
| `@expo/metro-runtime` | `~58.0.19` | MIT | https://github.com/expo/expo |
| `@expo/vector-icons` | `^15.0.2` | MIT | https://github.com/expo/vector-icons |
| `@react-native-async-storage/async-storage` | `2.2.0` | MIT | https://github.com/react-native-async-storage/async-storage |
| `expo-blur` | `~58.0.7` | MIT | https://github.com/expo/expo |
| `expo-clipboard` | `~58.0.4` | MIT | https://github.com/expo/expo |
| `expo-font` | `~58.0.12` | MIT | https://github.com/expo/expo |
| `expo-haptics` | `~58.0.8` | MIT | https://github.com/expo/expo |
| `expo-image-picker` | `~58.0.10` | MIT | https://github.com/expo/expo |
| `expo-linear-gradient` | `~58.0.4` | MIT | https://github.com/expo/expo |
| `expo-media-library` | `~58.0.15` | MIT | https://github.com/expo/expo |
| `expo-status-bar` | `~58.0.6` | MIT | https://github.com/expo/expo |
| `expo-web-browser` | `~58.1.0` | MIT | https://github.com/expo/expo |
| `react-native-safe-area-context` | `~5.11.1` | MIT | https://github.com/AppAndFlow/react-native-safe-area-context |
| `react-native-svg` | `15.16.0` | MIT | https://github.com/software-mansion/react-native-svg |
| `react-native-view-shot` | `6.1.1` | MIT | https://github.com/gre/react-native-view-shot |
| `react-native-webview` | `14.0.1` | MIT | https://github.com/react-native-webview/react-native-webview |

### Open-Source Fonts / 开源字体（SIL OFL-1.1 + MIT）

以下字体通过 `@expo-google-fonts/*` 分发（打包脚本遵循 MIT 许可，字体文件遵循 **SIL Open Font License 1.1**）：

- **Sora** — `@expo-google-fonts/sora` (`^0.4.2`) · [License](https://openfontlicense.org) · [Source](https://github.com/expo/google-fonts/tree/master/font-packages/sora)
- **Manrope** — `@expo-google-fonts/manrope` (`^0.4.3`) · [License](https://openfontlicense.org) · [Source](https://github.com/expo/google-fonts/tree/master/font-packages/manrope)
- **IBM Plex Mono** — `@expo-google-fonts/ibm-plex-mono` (`^0.4.2`, Copyright © 2017 IBM Corp.) · [License](https://openfontlicense.org) · [Source](https://github.com/expo/google-fonts/tree/master/font-packages/ibm-plex-mono)

### Open Map Data & Geocoding Services / 开放地图数据与地理编码服务

- **OpenStreetMap**：地图外链与地理检索数据 `© OpenStreetMap contributors`，依据 **[Open Database License (ODbL 1.0)](https://www.openstreetmap.org/copyright)** 授权使用。
- **Photon by Komoot**：在线场馆联想服务（[photon.komoot.io](https://photon.komoot.io)，Apache-2.0，基于 OpenStreetMap 数据）。
- **Nominatim**：备用地理编码服务（[nominatim.openstreetmap.org](https://nominatim.openstreetmap.org)，GPL-2.0 服务，基于 OpenStreetMap 数据）。

完整依赖树与精确版本请参阅 `package-lock.json` 及各依赖包内附带的 `LICENSE` 文件。

---

## License

This project is licensed under the **MIT License** — see [LICENSE](./LICENSE) for details.
