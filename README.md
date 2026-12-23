# GlassClass

一款面向高校畅课（TronClass）与树维教务系统（EAMS，默认适配长安大学 `bkjw.chd.edu.cn`）的 Android 原生混合客户端。采用瑞士国际主义 × 极简排版设计，主打**无卡顿异步原生网络层、全模式课堂签到、应用内全格式文档预览、教务课表与考试自动同步，以及桌面壁纸莫奈取色 4×6 双层微件**。

---

## 核心功能一览（v0.16.12）

- **全模式课堂签到**：数字签到（自动取码兜底）、雷达定位签到（GPS + 手动坐标）、二维码签到（相册识码 / 链接解析）、自助签到，以及设置页只读安全探针。
- **应用内全格式预览与下载**：无需跳出第三方 App，直接在软件内高清打开 **PPT / PPTX / Word / Excel / PDF / 图片 / 视频 / 音频**（优先畅课 WPS/阿里云/服务端转码 PDF + Android 原生 `PdfRenderer` + 内置 OpenXML 排版兜底）；课件、作业附件与云端资源库均支持原子下载至 `下载/GlassClass/`。
- **作业详情与多附件提交**：查看老师布置的作业要求与下发附件（支持直接预览/下载），支持本地文件（单文件上限 64MB）与云端资源库多附件直传提交。
- **教务课表与考试自动同步**：一键导入树维教务课表与已排期考试（自动过滤「时间未安排」），考试直接以朱红卡片排入七日星图并按高校作息精准对齐节次；支持免登录 Cookie 后台静默更新与自动定位当前教学周。
- **4×6 上下双层桌面微件（桌面壁纸莫奈取色）**：
  - 上层 `4×4`：完整 7 日周课程表网格 + 高亮考试块（点击直达课程表）
  - 下层 `4×2`：临近待办与未交作业清单（点击直达作业与待办）
  - 桌面微件独立提取 Android 系统/壁纸莫奈动态色板（Android 12+ Material You / Android 8.1–11 `WallpaperColors`），不影响软件内部主题配色。
- **极速零卡顿架构**：原生 60fps 开屏动画层消除冷启动黑屏；4 线程后台异步原生桥接（`callTronclassAsync`）彻底消除 WebView 主线程阻塞。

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
├── build-apk.ps1                   # Windows 一键编译打包脚本（aapt2 + javac + d8 + zipalign + apksigner）
├── project/android-app/
│   ├── AndroidManifest.xml         # 清单与 4×6 桌面微件注册
│   ├── java/com/glassclass/app/
│   │   ├── MainActivity.java       # 主宿主、原生 60fps 开屏层、4 线程异步桥接、免登录教务后台同步
│   │   ├── TronclassClient.java    # 畅课全链路网络层（登录/签到/取码/上传/下载/预览解析）
│   │   ├── EamsActivity.java       # 树维教务独立 WebView（不注入主应用 Bridge）
│   │   ├── FilePreviewActivity.java# 应用内全格式预览器（PdfRenderer + OpenXML + 音视频/图片）
│   │   ├── LivePlayerActivity.java # 课堂直播内置播放器
│   │   └── TimetableWidgetProvider.java # 4×6 上下双层莫奈取色桌面微件
│   └── res/                        # 图标、微件布局、主题资源
└── tronclass-redesign/
    ├── index.html / glass.css      # 瑞士极简风格界面与样式
    ├── app.js / bundle.js          # 前端状态机、七日星图、作业/课件/资源库/讨论区/通知
    ├── eams-query.js               # 教务课表抓取（1-based validWeeks 精确解析）
    ├── eams-exam-extract.js        # 教务考试抓取（过滤未排期 + 课程名称防误判）
    └── *.test.js                   # 11 套自动化单元测试（196 用例）
```

---

## 本地测试与构建

### 运行自动化测试（Node.js 20+）

```powershell
cd tronclass-redesign
npm install
Get-ChildItem -Filter '*.test.js' | ForEach-Object { node $_.FullName }
```

### 编译 Android APK（Windows + Android SDK 35 + JDK 17）

```powershell
powershell -ExecutionPolicy Bypass -File .\build-apk.ps1
```

产物默认输出至 `release\GlassClass-0.16.12-debug.apk`（v2 + v3 签名校验）。

---

## 免责声明

本项目仅供学习交流、客户端体验优化与高校教务/教学平台接口安全研究使用。请遵守所在学校的考勤与信息系统管理规定，不得将本项目用于任何未授权的第三方攻击或违规用途；因使用本项目产生的一切后果由使用者自行承担。

---

## 许可协议

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

本项目采用 **[MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)**（`SPDX-License-Identifier: LicenseRef-MITNC-1.0`）：对 Anthropic, PBC 及其关联方与系统以外的任何个人和实体授予宽松的 MIT 风格许可，并明确排除 Anthropic, PBC 及相关模型/爬虫的所有权利。该协议属于自定义源码可用（source-available）协议，非 OSI 认证开源协议。
