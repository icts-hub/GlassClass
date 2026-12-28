# GlassClass

一款面向高校畅课（TronClass）与树维教务系统（EAMS，默认适配长安大学 `bkjw.chd.edu.cn`）的 Android 原生混合客户端。采用 **Apple iOS 26 Liquid Glass 悬浮液态玻璃 × 极简排版**设计，深度适配 **魅族 21（Flyme 12.7 / mEngine 线性马达）** 与 **Android 16 Live Updates**，主打无卡顿异步原生网络层、全模式课堂签到、应用内全格式文档阅读器、教务课表/考试/成绩自动同步、原生上课实况胶囊，以及双层 OTA 热更新能力。

---

## 核心功能一览（v0.17.0）

- **Liquid Glass 悬浮态与莫奈动态配色**：遵循 Apple HIG 层级规范，悬浮胶囊 TabBar、顶部控制胶囊与弹窗使用高通透实时液态玻璃（强/中/弱三档可调），内容卡片与首页保持纯净瓷感高对比度；自定义封面仅置于首页顶部独立横幅，并自动提取莫奈动态色板，支持浅色 / 深色 / 跟随系统与三档阅读字号。
- **Flyme 12.7 实况胶囊 & Android 16 Live Updates**：课前 15 分钟、上课中（实时进度条）、考试日三阶段自动挂载系统状态栏原生实况胶囊（同时覆盖魅族 Flyme 11/12 协议与 Android 16 `ProgressStyle`）；探测到课堂活跃签到时即时推送高亮签到实况胶囊；支持一键引导加入电池优化白名单与开机 `BootReceiver` 自动恢复。
- **魅族 mEngine 触感 & 下拉磁贴秒开扫码**：原生桥接 Android `HapticFeedbackConstants` 精细振感；注册系统快捷设置磁贴 `QrQuickTileService`，下拉状态栏 0.3 秒直达二维码签到页。
- **全模式课堂签到**：数字签到（自动取码兜底）、雷达定位签到（GPS + 手动坐标）、二维码签到（相册识码 / 链接解析）、自助签到，以及设置页只读安全探针。
- **应用内全格式阅读器（懒渲染防 OOM）**：无需跳出第三方 App，直接在软件内高清打开 **PDF / PPTX / DOCX / XLSX / 图片 / 音视频**；PDF 引擎采用可视视口 ±3 页滑动窗口按需懒渲染（**取消 50 页硬截断，内存降 80%+**），内置**双指捏合缩放（1x–3x）、暖炭黑夜间护眼反色、快捷滑块跳页、原生 `.xlsx` 多工作表渲染**与外部分享；支持页码书签与首页「继续阅读」一键直达。
- **内置净化课堂直播播放器 + 原生画中画（PiP）**：`LivePlayerActivity` 独立承载课堂直播与回放，内置早期 `fetch`/`XHR` 抓流嗅探与 16:9 画面净化重排，并支持 **Android 16:9 原生画中画小窗（含小窗播放/暂停与快退 15 秒远程控制）**，切出去记随记、看课件不断流。
- **情境自适应首页 + 设置页 4 分组搜索瘦身**：首页顶部单焦点舞台按实时学业态自动切换（活跃签到 → 课前/上课中 → 72h 考试 → 24h 急交作业 → 日常概览），并支持未登录 15 秒交互沙盒演示；设置页配备实时搜索框与 4 大分类筛选胶囊，消除长列表认知过载。
- **电脑局域网扫码快传 & 超声波指纹无感续期**：
  - `LanShareServer` 内置零依赖纯本地 Wi-Fi 快传服务（4 位一次性随机 PIN，关闭即停），电脑浏览器拖拽 PDF/Word 直接送达手机作业附件提交栏；
  - `BiometricVault` 严格可选开启，基于 AndroidKeyStore 强生物识别硬件密钥（适配魅族 21 超声波指纹），401 会话过期按一下指纹 0.5 秒无感续期。
- **全链路局部零闪烁刷新、草稿防丢与加密备份**：课表切周、课程置顶/搜索、作业筛选/勾选、成绩排序与随记筛选全部走 `patchPartial` 局部 DOM 更新；随记与作业正文实时自动保存草稿；支持 **PBKDF2 + AES-256-GCM 口令加密备份**、电子回执 PNG 卡片生成、5.5 秒删除撤销条、**IndexedDB 媒体分层存储（防 5MB 配额溢出）**与多校教务插件化适配。
- **教务课表/考试自动同步与 4×6 实时微件**：一键导入教务课表与已排期考试，自动识别调课/教室变更/新出分 diff 徽标；复用 `AlarmManager` 在每节上下课边界与每日 `00:01` 自动静默刷新 3 个桌面微件。
- **双层安全 OTA、WebView 崩溃自愈与单飞网络层**：
  - **Web 热更新 + 离线 RSA-2048 公钥验签**：支持对 `ota-manifest.json` 校验 `SHA256withRSA` 签名防恶意镜像篡改，启动失败自动回滚防变砖；
  - **韧性底层**：`MainActivity` 支持 Chromium 渲染进程崩溃自动重建（`onRenderProcessGone`）与 Android 13+ 预测性返回（`OnBackInvokedCallback`）；`TronclassClient` 内置 Single-Flight 并发 GET 去重与 3 秒微缓存；`CrashGuard` 自动脱敏落盘原生异常。

---

## 重点说明：签到与跳过现场限制的实现机制

GlassClass 对畅课（TronClass）的 4 种课堂签到协议做了完整逆向与原生实现（核心代码见 [`TronclassClient.java`](project/android-app/java/com/glassclass/app/TronclassClient.java) 与 [`app.js`](tronclass-redesign/app.js)），其核心工作流与绕过现场限制的机制如下：

### 1. 数字签到（Number Rollcall）—— 双链路自动取码机制

老师发起 4 位数字签到时，正常流程要求学生在教室看到大屏上的数字码后手动输入。GlassClass 实现了两级只读取码链路：

1. **主链路：`GET /api/radar/rollcalls`**
   - 登录后前端定时静默轮询进行中的签到列表。部分学校的畅课部署会直接在该接口返回的 JSON 对象中附带明文 `numberCode` / `number_code` 字段，客户端读取后自动补齐 4 位前导零并填入输入框。
2. **兜底链路（核心绕过机制）：`GET /api/rollcall/{id}` → `GET /api/timetable_rollcalls`**
   - 部分学校部署已在 `/api/radar/rollcalls` 中屏蔽了 `numberCode`，但**课表签到查询接口仍会下发对应签到的明文数字码**。
   - 具体执行步骤（见 `TronclassClient.getNumberCode(rollcallId)`）：
     1. 先请求 `GET /api/rollcall/{rollcallId}`，提取该次签到的 `course_id` 与 `rollcall_time`（ISO 时间戳）。
     2. 通过 `toUtcDate(rollcall_time)` 将北京时间（或带时区偏移的时间）精确换算为 **UTC 日期** `YYYY-MM-DD`（服务端按 UTC 日期过滤，直接传本地日期会跨天漏查）。
     3. 请求 `GET /api/timetable_rollcalls?course_ids={courseId}&rollcall_date={utcDate}`。
     4. 遍历返回的 `rollcalls[]`，找到与当前 `rollcallId` 一致的记录，直接读取其 `number_code` / `numberCode` 字段返回前端。
3. **提交签到**：
   - `PUT /api/rollcall/{id}/answer_number_rollcall`
   - Body：`{ "deviceId": "<sha256>", "numberCode": "0123" }`

> 仅在服务端未修复上述接口信息暴露的部署上生效；如学校已彻底在两个接口移除 `number_code`，可退回手动输入 4 位码提交。

### 2. 雷达 / 定位签到（Radar / GPS Rollcall）—— 坐标自定义提交机制

- 畅课雷达签到由客户端主动上报经纬度，服务端仅校验客户端提交的 JSON 坐标与教师端设定坐标的距离差，不在传输层绑定硬件传感器签名。
- 接口：`PUT /api/rollcall/{id}/answer`
- Body：
  ```json
  {
    "deviceId": "<device_id>",
    "latitude": 34.371234,
    "longitude": 108.905678,
    "speed": 0,
    "accuracy": 18,
    "altitude": 0,
    "altitudeAccuracy": 0,
    "heading": 0
  }
  ```
- **实现方式**：在雷达签到页中，既可一键调用系统定位获取真实 GPS，也可直接手动填写目标教学楼的经纬度坐标发起提交，从而在不在现场时完成定位签到。

### 3. 二维码签到（QR Rollcall）—— 异地图片/链接解析机制

- 畅课二维码本质上是一段包含签到 ID 与动态凭据（`data` / `token`）的 URL 或 JSON 字符串。
- **实现方式**：
  - 同学在现场拍下二维码发到群里后，无需面对面扫码：直接在 GlassClass 二维码签到页选择**相册图片识码**，或直接粘贴解码后的链接/JSON/凭据字符串。
  - 前端 `parseQrPayload()` 自动提取 `rollcallId` 与凭据，原生层依次以 `PUT /api/rollcall/{id}/answer_qr_rollcall` 提交（自动兼容 `data` / `qr_code` / `token` 字段名）。

### 4. 自助签到（Self-Registration Rollcall）

- 直接向 `PUT /api/rollcall/{id}/answer_self_registration_rollcall` 提交 `{ "deviceId": "..." }` 即可完成登记。

### 5. 只读安全探针与负责任披露

- 设置页保留了**只读安全检查**（`securityProbeRollcalls`）：仅执行 `GET /api/radar/rollcalls`，只输出字段结构、长度、掩码 `****` 与 `numberCodeSha256`，**不提交任何签到**，可用于向学校信网处反馈接口明文泄露问题。
- 修复建议（面向服务端）：学生端所有列表/课表接口一律移除 `number_code` 字段，改为仅在服务端比对提交值；二维码缩短有效期并绑定一次性随机盐；雷达签到结合校园 Wi-Fi BSSID 或蓝牙信标做辅助校验。

---

## 目录结构

```text
├── version.json                          # 全局版本真相源（Native versionCode + Web webVersion + OTA Feed）
├── build-apk.ps1                         # 一键同步模块、编译打包、Release/Debug 签名与生成 OTA 产物
├── scripts/
│   ├── build-bundle.mjs                  # 零构建前端模块同步器（modules/*.js -> bundle.js）
│   ├── init-release-keystore.ps1         # 正式发布签名密钥库初始化脚本（库外保存）
│   └── init-ota-signing-key.ps1          # RSA-2048 OTA 清单离线验签密钥对生成脚本
├── .github/workflows/
│   └── release.yml                       # GitHub Actions 自动测试、签名编译并发布 GitHub Releases OTA
├── project/android-app/
│   ├── AndroidManifest.xml               # 清单、实况权限、电池白名单、画中画、预测返回与快捷磁贴
│   ├── java/com/glassclass/app/
│   │   ├── MainActivity.java             # 主宿主、渲染崩溃自愈、预测性返回、4 线程桥接与 mEngine 触感
│   │   ├── TronclassClient.java          # 畅课全链路网络层（Single-Flight 去重 / 3s 微缓存 / 签到 / 传输）
│   │   ├── ClassLiveCapsuleReceiver.java # Flyme 12.7 实况胶囊 + Android 16 Live Updates + 微件跨课/零点刷新
│   │   ├── LanShareServer.java           # 零依赖局域网 4 位 PIN 快传服务端（电脑直传作业附件）
│   │   ├── BiometricVault.java           # AndroidKeyStore 强生物识别凭据保险库（魅族超声波指纹无感续期）
│   │   ├── QrQuickTileService.java       # Android 下拉快捷磁贴（0.3s 直达扫码签到）
│   │   ├── CrashGuard.java               # 全局原生异常脱敏落盘与诊断包对接
│   │   ├── BootReceiver.java             # 开机恢复上课提醒、静音、实况胶囊与零点微件刷新
│   │   ├── OtaUpdater.java               # 双层 OTA（RSA-2048 离线验签 + Web 热更回滚保护 + APK 校验安装）
│   │   ├── EamsActivity.java             # 教务独立 WebView（严格隔离主应用 Bridge）
│   │   ├── FilePreviewActivity.java      # 应用内懒渲染阅读器（滑动窗口 PDF / 缩放 / 护眼反色 / XLSX / 分享）
│   │   ├── LivePlayerActivity.java       # 课堂直播内置播放器（早期抓流 + 16:9 净化 + 原生画中画 PiP）
│   │   └── TimetableWidgetProvider.java  # 4×6 上下双层壁纸莫奈色桌面微件
│   └── res/                              # 图标、纯白矢量实况图标、OTA 公钥配置、微件布局、主题资源
└── tronclass-redesign/
    ├── index.html / glass.css            # Apple iOS 26 Liquid Glass 悬浮态与极简瓷感样式
    ├── modules/                          # 6 大独立模块（storage-manager / error-boundary / school-adapters / crypto-backup / ota-semver / sync-diff）
    ├── app.js / bundle.js                # 情境自适应首页、设置搜索分组、全页面局部刷新与草稿箱
    ├── eams-query.js / eams-exam-extract.js # 教务课表与考试精准抓取解析
    └── *.test.js                         # 23 套自动化单元测试套件
```

---

## 本地测试、签名与 OTA 发版

### 1. 同步模块并运行全套自动化测试（Node.js 20+）

```powershell
node scripts/build-bundle.mjs
cd tronclass-redesign
npm install
Get-ChildItem -Filter '*.test.js' | ForEach-Object { node $_.FullName }
```

### 2. 本地编译 Debug / Release APK（Windows + Android SDK 35 + JDK 17）

```powershell
# Debug 构建（默认输出 release\GlassClass-0.17.0-debug.apk + Web OTA ZIP + ota-manifest.json）
powershell -ExecutionPolicy Bypass -File .\build-apk.ps1

# 初始化正式 Release Keystore（仅首次执行，保存在 %LOCALAPPDATA%\glassclass\release.keystore）
powershell -ExecutionPolicy Bypass -File .\scripts\init-release-keystore.ps1

# 正式 Release 签名构建（也可通过环境变量 GLASSCLASS_KEYSTORE_* 传入）
powershell -ExecutionPolicy Bypass -File .\build-apk.ps1 `
  -KeystorePath "$env:LOCALAPPDATA\glassclass\release.keystore" `
  -KeyAlias "glassclass" `
  -KsPass "<你的密钥库密码>"
```

### 3. GitHub Actions 自动发版（OTA 闭环）

1. 在仓库 `Settings → Secrets and variables → Actions` 配置 3 个 Secret：
   - `ANDROID_KEYSTORE_BASE64`（正式 `.keystore` 文件的 Base64 编码）
   - `ANDROID_KEYSTORE_PASS`
   - `ANDROID_KEY_ALIAS`（如 `glassclass`，可选 `ANDROID_KEY_PASS`）
2. 更新 [`version.json`](version.json) 中的 `versionName` / `versionCode` / `webVersion` / `releaseNotes`。
3. 推送与 `versionName` 一致的 tag（如 `git tag v0.17.0 && git push origin v0.17.0`），CI 将自动跑完 21 套测试、编译正式签名 APK、生成 Web 热更新包与 `ota-manifest.json`，并发布至 GitHub Releases 供客户端内直接检查更新。

---

## 免责声明

本项目仅供学习交流、客户端体验优化与高校教务/教学平台接口安全研究使用。请遵守所在学校的考勤与信息系统管理规定，不得将本项目用于任何未授权的第三方攻击或违规用途；因使用本项目产生的一切后果由使用者自行承担。
