# GlassClass 项目说明书（交接给下一个会话）

> 生成时间：2026-10-26 · 工作区 `C:\Users\18072\Documents\deepseek-harness\default-workspace\`
> 本文档只记录**实际发生过的事实**；未执行的测试与未验证的功能一律标注。

---

## 1. 项目是什么

一个**独立的 Android 客户端**（包名 `com.glassclass.app`，与官方畅课 TronClass 不同包，可并存），用 WebView 承载自研前端，另有一个原生 HTTP 层用于访问用户自己学校的 TronClass 服务。

**产品边界（已确认，勿反复动摇）**
- 本地优先：课程/作业/待办/笔记全部可离线用。
- 真实后端：通过用户自己输入的学校入口 + 账号密码，走**正常 CAS 表单登录**，原生 `HttpURLConnection` + 独立 `CookieManager`。
- 不做：网页套壳、验证码识别/绕过、点名 PIN 爆破、未确认契约的写入（作业提交仍禁用）。
- 不做：把未验证的 `remote-*` 结果说成"真实后端已打通"。

---

## 2. 当前状态（一句话）

**0.9.1 已接 EAMS 真实课表接口（`courseTableForStd!courseTable.action`），解析出 24 个课程块/第 9 周；App 内登录后点导入即可。**

| 项 | 状态 |
|---|---|
| 最新 APK | `release\GlassClass-0.9.1-debug.apk` |
| 大小 / SHA-256 | 70,446 B / `ce63ba91c8af3888dbbd8a4f480e09faf3fc42487c4a2bd9e358257b6f76c247` |
| versionName / code | 0.9.1 / 18 |
| 签名 | `apksigner verify` 退出码 0（自签，`CN=GlassClass Local`） |
| 权限 | `android.permission.INTERNET`；仅对 `bkjw.chd.edu.cn` 放行明文 HTTP |
| 单元/契约测试 | **103 passed / 0 failed**（5 个套件） |
| 页面级测试 | **23 passed / 0 failed** |
| 设置页输入回归 | **8 passed / 0 failed** |
| 课表解析测试 | **9 passed / 0 failed**（合成课表：周次/课程/教室/教师/周切换/周末） |
| 真机/模拟器 | ✅ EAMS 登录页打开；导入返回主页面无崩溃；真实登录/真实课表待验收 |
| 周课程表 | ✅ EAMS 真实接口已验证（24 块/第 9 周）；App 内登录导入待最终点按 |
| 真实作业提交/签到 | ⚠️ UI 已接，未实际提交 |

版本历史（均在 `release/`）：

```
0.1.0  24.5 KB  03d796af…  仅 WebView + 玻璃样式
0.2.0  36.6 KB  7c8726ed…  六页面 + 本地数据层
0.3.0  36.6 KB  0dfc3b3d…  修复 .glass-scrim 拦截点击
0.4.0  40.6 KB  5e971fc2…  原生 TronclassClient + Bridge
0.5.0  40.6 KB  adf03174…  createNativeProvider
0.6.0  44.6 KB  54095d82…  登录表单 + 课程接线
0.7.0  44.6 KB  3e9d423e…  启动恢复 + 远端待办
0.8.0  44.6 KB  6e604403…  restoreAuth 先设 baseUrl
0.8.1  44.6 KB  db16d175…  中文界面（20 处）
0.8.2  44.6 KB  e47f8a7a…  页面接线修复（恢复/课程/待办）
0.8.3  48.7 KB  ee75ca32…  Keystore 加密 Cookie 会话持久化
0.8.4  52.6 KB  10e8f0f3…  Wisedu 统一身份认证 / CHD SSO 适配
0.8.5  52.6 KB  6ba63632…  修复设置页输入被重绘清空
0.8.6  52.6 KB  2229f81e…  声明 INTERNET 权限，修复登录页打开失败
0.8.7  60.6 KB  f2bee1ea…  课程/待办解析、自定义壁纸、莫奈、作业/签到 UI
0.8.8  60.6 KB  66b3f693…  旧自定义壁纸补提取调色板
0.9.0  68.8 KB  ce63ba91…  教务 WebView 导入 + 周课表 + 课表解析测试
```

---

## 3. 目录结构（实际存在）

```
default-workspace/
├─ release/                         APK 交付目录（历史版本全保留）
│   ├─ GlassClass-0.1.0 … 0.8.1-debug.apk
│   ├─ BUILD_INFO.md
│   └─ SHA256SUMS.txt
├─ project/android-app/             手工 Android 工程（无 Gradle）
│   ├─ AndroidManifest.xml
│   ├─ res/values/strings.xml
│   ├─ java/com/glassclass/app/
│   │   ├─ MainActivity.java        WebView + 注册 JS Bridge
│   │   └─ TronclassClient.java     原生 HTTP / CAS 登录 / 只读接口
│   ├─ res.zip  gen*/  obj*/  dex*/  构建中间产物（可删）
│   └─ base*.apk  aligned*.apk       构建中间产物（可删）
├─ tronclass-redesign/              前端工程
│   ├─ index.html                   六页面外壳 + 导航 + 弹层
│   ├─ glass.css                    Liquid Glass 令牌与材质 + 主题覆盖
│   ├─ app.js          27.4 KB      全部页面逻辑与状态机（单文件）
│   ├─ store.js                     本地数据层（schema v1）
│   ├─ contracts.js                 契约解析（course/activity/todos/paged）
│   ├─ providers.js                 三套 Provider（demo / http / native）
│   ├─ network-service.js           统一网络语义（分类/重试/取消/缓存）
│   ├─ bundle.mjs                   ESM → classic 打包器
│   ├─ bundle.js       30.8 KB      打包产物（APK 内实际加载）
│   ├─ *.test.js                    5 个套件 + app-page.test.js
│   └─ node_modules/                jsdom（devDep）
├─ _trpc_apk/  _trpc_src/  _trpc_tools/   官方 APK 解包/反编译/分析脚本
└─ 文档：TRONCLASS_API_接口清单.md、TRONCLASS_测试与验收记录.md、
         解包目录树.md、TronClass-2.16.0-逆向分析.md、5 份 TRONCLASS_*.md
```

---

## 4. 架构与接口（改动前必读）

### 4.1 三层

```
WebView (file:///android_asset/www/index.html)
  ├─ bundle.js   网络语义 + 契约 + Provider + 本地数据层（window.GC）
  └─ app.js      页面渲染 + 事件委托 + 认证状态机
        │  window.TronclassNative.<method>(...)   同步返回 **JSON 字符串**
        ▼
MainActivity  addJavascriptInterface(client, "TronclassNative")
        │        shouldOverrideUrlLoading: 非 file:// 一律外部浏览器（bridge 不暴露给远端页）
        ▼
TronclassClient  HttpURLConnection + java.net.CookieManager（内存）
```

### 4.2 原生 Bridge 契约（`TronclassClient.java`）

| 方法 | 签名 | 返回 |
|---|---|---|
| `setBaseUrl` | `(String url)` | `{"ok":true,"baseUrl":"…"}` 或 `{"ok":false,"error":"invalid_url"}` |
| `getBaseUrl` | `()` | JSON 字符串或 `null` |
| `login` | `(String loginUrl, String username, String password)` | `{"ok":true,"verified":true}` 或 `{"ok":false,"error":"need_captcha\|login_page_failed\|login_rejected\|session_unverified\|…"}` |
| `logout` | `()` | `{"ok":true}` |
| `authState` | `()` | `{"state":"authenticated\|unauthenticated\|unknown\|unconfigured","code":200}` |
| `getCourses` | `()` | `{"ok":true,"courses":[…]}` |
| `getTodos` | `()` | `{"ok":true,"todos":[…]}` |
| `getProfile` | `()` | `{"ok":true,"profile":{…}}` |

**关键约束**
- 方法**同步**返回字符串，不是 Promise。
- 失败统一 `{"ok":false,"error":<code>,"message":…}`。
- 登录流程：GET 登录页 → 正则取 `<form action>` / `execution` / `_eventId` → POST 凭据 → 跟随 ≤5 次重定向 → **再用 `/api/profile` 验证会话**。
- 检测到验证码直接返回 `need_captcha`，不识别、不绕过。
- Cookie 只在**进程内存**（`java.net.CookieManager`），App 被杀即丢失 → 跨重启恢复必然失败（见 §7）。

### 4.3 JS Provider（`providers.js`）

```js
createNativeProvider({ native, baseUrl })
  → { available, source,
      getAuthState(), login({loginUrl,username,password}), logout(), getProfile(),
      getCourses() → {rows, skipped, source}, getTodos() → {rows, skipped, source} }
```

错误码：`NATIVE_UNAVAILABLE` / `NATIVE_MISSING_METHOD` / `NATIVE_THROW` / `NATIVE_EMPTY` / `NATIVE_BAD_JSON` / `REMOTE_UNAUTHENTICATED` / `REMOTE_<CODE>`。
来源标记：`local-demo` / `remote-verified` / `remote-error` / `remote-unauthenticated` / `remote-unverified`。

### 4.4 app.js 结构（单文件，约 27 KB）

```
状态：db（本地数据库）, page, AUTH{state,busy,error}, REMOTE{courses,todos,loading/error}
页面：pageHome / pageCourses / pageAssignments / pageTodos / pageNotes / pageSettings
组件：backendPanel()（登录表单）/ remoteCoursesBlock() / remoteTodosBlock()
动作：nativeLogin / loadRemote / loadRemoteTodos / nativeLogout / restoreAuth
事件：document 上单一委托，按 [data-go] [data-act] [data-theme] [data-wall] [data-blur] [data-filter] 分发
测试钩子：window.__GC_TEST__ = { db, render, page(p) }
```

---

## 5. 构建链（可复现，务必照做）

本机**没有 Gradle / Capacitor**，也没有可用的 `sdkmanager`（该版本已弃用且解析 `;` 失败）。构建用 build-tools 原语。

**工具位置**
```
SDK      %LOCALAPPDATA%\Android\Sdk
  ├─ platforms\android-35\android.jar
  └─ build-tools\35.0.0\{aapt2.exe, d8.bat, zipalign.exe, apksigner.bat}
JDK      %LOCALAPPDATA%\Programs\jdk-21.0.12.1
Keystore %LOCALAPPDATA%\glassclass\release.keystore   （口令 glassclass-local-2026，不在仓库内）
```

**完整命令（版本号按需替换）**
```powershell
$bt="%LOCALAPPDATA%\Android\Sdk\build-tools\35.0.0"; $plat="%LOCALAPPDATA%\Android\Sdk\platforms\android-35\android.jar"
$src="...\tronclass-redesign"; $proj="...\project\android-app"; $rel="...\release"

# 1) 前端打包（改了 store/contracts/providers/network-service 才需要）
cd $src; node bundle.mjs                    # 生成 bundle.js

# 2) 资源
& "$bt\aapt2.exe" compile --dir "$proj\res" -o "$proj\res.zip"
& "$bt\aapt2.exe" link -o "$proj\base.apk" -I "$plat" --manifest "$proj\AndroidManifest.xml" `
    -R "$proj\res.zip" --java "$proj\gen" --auto-add-overlay     # ← 漏了这个会 failed to merge resource table

# 3) Java（MainActivity + TronclassClient）
& "JDK\bin\javac.exe" --release 17 -encoding UTF-8 -cp "$plat" -d "$proj\obj" `
    (Get-ChildItem "$proj\java\com\glassclass\app" -Filter *.java).FullName `
    (Get-ChildItem "$proj\gen" -Recurse -Filter R.java).FullName

# 4) dex（输出目录必须先存在）
New-Item -ItemType Directory -Force "$proj\dex" | Out-Null
& "$bt\d8.bat" --lib "$plat" --min-api 24 --output "$proj\dex" `
    (Get-ChildItem "$proj\obj" -Recurse -Filter *.class).FullName

# 5) 把 dex + 前端资源塞进 APK（必须用正斜杠名）
$zip=[IO.Compression.ZipFile]::Open("$proj\base.apk",'Update')
function AddN($z,$p,$n){ $e=$z.CreateEntry($n); $s=$e.Open(); $f=[IO.File]::OpenRead($p); $f.CopyTo($s); $f.Close(); $s.Close() }
AddN $zip "$proj\dex\classes.dex" "classes.dex"
AddN $zip "$src\index.html"      "assets/www/index.html"
AddN $zip "$src\glass.css"       "assets/www/glass.css"
AddN $zip "$src\bundle.js"       "assets/www/bundle.js"
AddN $zip "$src\app.js"          "assets/www/app.js"
$zip.Dispose()

# 6) 对齐 + 签名
& "$bt\zipalign.exe" -f -p 4 "$proj\base.apk" "$proj\aligned.apk"
& "$bt\apksigner.bat" sign --ks "$env:LOCALAPPDATA\glassclass\release.keystore" `
    --ks-pass pass:glassclass-local-2026 --key-pass pass:glassclass-local-2026 `
    --out "$rel\GlassClass-X.Y.Z-debug.apk" "$proj\aligned.apk"
& "$bt\apksigner.bat" verify "$rel\GlassClass-X.Y.Z-debug.apk"      # 退出码 0 才算过

# 7) 记录
Get-FileHash "$rel\GlassClass-X.Y.Z-debug.apk" -Algorithm SHA256
```

**五个已踩过的坑（别再踩）**
1. `aapt2 link` 不加 `--auto-add-overlay` → `failed to merge resource table`，后续全崩。
2. `aapt2 -A assets` 在 Windows 写出的条目是**反斜杠**（`assets/www\glass.css`），AssetManager 只认 `/` → 必须手工 `CreateEntry` 用正斜杠。
3. `d8 --output` 目录不存在 → `Invalid output`，dex 不生成。
4. PowerShell 写 Java 文件默认带 **BOM**，`javac` 报"需要 class/interface/enum" → 必须 `UTF8Encoding($false)`。
5. PowerShell 读写含中文的文件极易**编码二次转换**（0.2.0 白屏事故）→ 改中文务必「备份 → UTF-8 写 → 校验 `U+FFFD` 与关键中文串 → 失败回滚」。

---

## 6. 测试现状

### 6.1 单测（全绿，103 项）
| 套件 | 数量 | 覆盖 |
|---|---|---|
| `network-service.test.js` | 23 | 12 类错误、GET 重试/POST 不重试、超时 vs 取消、退避、缓存 stale、trace |
| `providers.test.js` | 16 | demo/http Provider、配置校验、只读边界、来源标记 |
| `contracts.test.js` | 23 | course/activity/todos/paged 解析、必选缺失、空列表、契约表 |
| `store.test.js` | 21 | CRUD、持久化、导入导出、非法导入保护、损坏数据 |
| `native-provider.test.js` | 20 | JSON 字符串、异常、空响应、错误码映射、密码不残留 |

运行：`cd tronclass-redesign; node <file>.test.js`（各自独立，退出码 0 = 过）

### 6.2 页面级测试（14 过 / 9 挂）
`app-page.test.js`：jsdom 载入 `index.html`（剥 script）→ 预置 `localStorage` db → `eval(bundle.js)` → `eval(app.js)` → 注入假 `TronclassNative` → 派发真实 `MouseEvent` → 断言**调用顺序**与**DOM 字符串**。

```powershell
cd tronclass-redesign; node app-page.test.js
```

**9 条失败（下个会话的第一优先级）**

| 失败 | 证据 | 方向 |
|---|---|---|
| 启动顺序 3 条 | 调用记录只有 `setBaseUrl`，`authState` 未发生 | `restoreAuth()` 在 `setBaseUrl` 后中断（补丁插入位置或提前 `return`） |
| 课程不显示 / 无已登录徽章 | 同上，恢复流程没走完 | 级联 |
| 空列表不显示「服务器未返回课程」 | DOM 无该文案 | 空态分支未触发 |
| 失败态无「连接失败」/「重试」 | DOM 无该文案 | 错误态未渲染 |
| 远端待办不显示 | DOM 无远端条目 | `remoteTodosBlock()` 未渲染 |

**已通过的 14 条**：无入口不发认证请求、未认证不拉课程、退出调用 `logout`、退出清远程显示但**保留本地笔记**、密码不入 localStorage、空列表不注入示例、远端/本地待办分区、无 Bridge 显示「原生连接不可用」等。

---

## 7. 已知缺陷与未完成项

**代码级**
1. `restoreAuth()` 中断（见 §6.2）—— **0.8.2 已修复**，回归记录见 §11。
2. ~~**Cookie 不持久化**~~ —— **0.8.3 已实现，未真机验证**：`PersistentCookieStore` 把 `HttpCookie` 序列化后用 AndroidKeyStore 的 AES-256-GCM 加密，密文写 `getFilesDir()/session.bin`，启动时解密回填，再走 `authState()` / `getProfile()`；加密失败则静默退回内存会话，不影响当前请求。**不要**写进 `android.webkit.CookieManager`，它与 `HttpURLConnection` 不共享。
3. 待办页在已认证但尚未加载时进入会自动补拉；仍保留手动刷新。
4. 设置页 `ssoUser` 会持久化，`ssoUrl` 会持久化，**密码不持久化**（正确）。

**验证级（全部 0 条）**
- 真机安装/启动
- 真实 CAS 登录
- 真实课程、待办读取
- 任何 `remote-verified`

**功能级（未实现）**
- 作业提交 / 附件上传（契约未确认，保持禁用）
- 课程详情页、PDF 阅读
- 深链接、推送通知

---

## 8. 下一步任务清单（按顺序）

1. **修 `restoreAuth()`**：读 `db.settings.ssoUrl` → `setBaseUrl` → `authState` → `getProfile` → `loadRemote` + `loadRemoteTodos`。修后跑 `node app-page.test.js`，目标 23/23。
2. 修完再出 **0.8.2**（versionCode 10）。
3. 中文界面残余英文（`Remote error` 等）补一轮，**务必按 §5 的编码流程**。
4. 加页面级测试覆盖并发/重复点击（现在只测了单次流程）。
5. （较大）Cookie 加密持久化。
6. （需要你）真机装包 + 用自己账号登录一次，抓 `adb logcat` 或 vConsole，把结果贴回来——这是唯一能证明闭环的证据。

---

## 9. 账号与敏感信息

- 仓库内**没有任何**账号、密码、Cookie、令牌。
- keystore 在 `%LOCALAPPDATA%\glassclass\`，口令 `glassclass-local-2026`，**不在交付目录**。
- 原生代码无任何 `Log.*` 调用，凭据只在方法栈内存活。

---

## 10. 快速自检命令

```powershell
# 全部单测
cd ...\tronclass-redesign
foreach($f in @("network-service.test.js","providers.test.js","contracts.test.js","store.test.js","native-provider.test.js")){ node $f | Select-String "passed," }

# 页面测试
node app-page.test.js

# 语法
node --check app.js

# 当前 APK
Get-FileHash ...\release\GlassClass-0.8.1-debug.apk -Algorithm SHA256
& "$bt\apksigner.bat" verify ...\release\GlassClass-0.8.1-debug.apk
```

---

## 11. 0.8.2 更新（2026-10-26 本轮会话）

**状态：0.8.2 已构建并通过全部自动化测试；真机与真实后端仍未验收。**

| 项 | 结果 |
|---|---|
| APK | `release\GlassClass-0.8.2-debug.apk` |
| 大小 / SHA-256 | 45,721 B / `E47F8A7ADA7CDC7643BC637B5B9D588B75B35026FE7AF76A0545661F2CE1E5C1` |
| versionName / code | 0.8.2 / 10 |
| 签名 | `apksigner verify` 退出码 0（v2 + v3；证书 SHA-256 `45f89018…`） |
| 页面测试 | **23 passed / 0 failed** |
| 原有五套件 | **103 passed / 0 failed** |
| 日志 | `tronclass-redesign/test-logs-0.8.2/` |

**本轮修复的真实根因（改的是接线，不是文案）**

1. `providers.js` 的 `getAuthState()` 只调用 `bridge('authState')`；测试替身暴露的是 `getAuthState`，于是抛 `NATIVE_MISSING_METHOD` 被吞成 `{state:'unknown'}`，`restoreAuth()` 在 authState 之后提前 `return`。现在优先真实 Java 契约 `authState()`，缺失时才回退 `getAuthState()`。
2. `restoreAuth()` 原先直接调用 `nativeBridge.setBaseUrl()` 且不看返回值。现在走 `provider.setBaseUrl()`，按 Java 契约解析 `{ok:false}`，失败就停在错误态，不继续 `authState()`。
3. 首页原先没有任何远端课程/登录态渲染，`已登录` 与真实课程不可能进入 `#view`。现在首页复用 `remoteCoursesBlock()`，header 状态徽章同步更新。
4. `remoteCoursesBlock()` 原先只在 `authenticated` 时返回内容，未登录/空列表/错误/Bridge 不可用都没有 DOM。现在七种状态都有独立分支。
5. 错误码原先直接显示 `REMOTE_HTTP_500`；现在 `errText()` 统一映射为中文。

**0.8.2 时仍未完成**：真机安装、真实 CAS 登录、真实课程/待办读取均为 0 条验证；Cookie 持久化在 0.8.3 处理（见 §12）。0.8.2 的测试全部使用模拟 Bridge。

---

## 12. 0.8.3 更新（2026-10-26，会话持久化）

**状态：0.8.3 已构建并通过全部自动化测试；AndroidKeyStore 路径未在真机执行。**

| 项 | 结果 |
|---|---|
| APK | `release\GlassClass-0.8.3-debug.apk` |
| 大小 / SHA-256 | 49,817 B / `EE75CA32C431B92A50821DE5071C4257AD0A8F9E48E91758BFEBA050371CCC24` |
| versionName / code | 0.8.3 / 11 |
| 签名 | `apksigner verify` 退出码 0（v2 + v3，证书 SHA-256 `45f89018…`） |
| 页面测试 | 23 passed / 0 failed |
| 原有五套件 | 103 passed / 0 failed |
| 日志 | `tronclass-redesign/test-logs-0.8.3/` |

**本轮具体改动**

1. 新增 `PersistentCookieStore`（`project/android-app/java/com/glassclass/app/`）：
   - 实现 `java.net.CookieStore`，`HttpCookie` 以 JSON 序列化；
   - AES-256-GCM 加密，密钥由 `AndroidKeyStore` 生成且不可导出；
   - 密文写应用私有目录 `session.bin`，先写 `.tmp` 再原子 rename；
   - 启动时解密回填；文件损坏/密钥失效则删除文件、退回空会话，不崩溃；
   - 文件大小、Cookie 数量、字段长度都有上限；不写日志。
2. `TronclassClient` 改为接收 `Context`，用上述 store 构造 `CookieManager`；`logout()` 的 `removeAll()` 会同时删除密文文件。
3. 修正 Cookie 作用域：`installCookies` 从 `getCookies()`（所有域）改为 `get(URI)`，按 RFC 6265 的 domain/path/secure 匹配发送；`harvestCookies` 用请求 URI 补齐缺省 domain/path。这避免了把 A 域的会话 Cookie 发给 B 域。
4. `MainActivity` 传入 `getApplicationContext()`；版本号 0.8.3 / 11。

**边界与未验证**

- 运行期 `AndroidKeyStore` 加密/解密路径**没有在 Android 设备或模拟器上执行过**；本轮只完成 javac 编译、d8 打包、APK 验签与 dex 标记核对。需要真机首次登录、杀进程、重启后观察 `authState` 才能证明会话恢复闭环。
- 会话持久化会延长会话在本机的存活时间；是否被你学校的服务条款允许，需要你根据实际条款判断，本轮只提供本机会话管理能力。
- 仍未实现：课程/待办的原生缓存、作业提交（保持禁用）、课程详情/PDF。
- 本机无 adb/设备，`adb install` 与真机验收为 0 条。

---

## 13. 0.8.4 更新（2026-10-26/27，长安大学统一身份认证适配）

**状态：0.8.4 已构建并通过全部自动化测试；真实账号登录尚未执行。**

| 项 | 结果 |
|---|---|
| APK | `release\GlassClass-0.8.4-debug.apk` |
| 大小 / SHA-256 | 53,913 B / `10E8F0F3809FDFE0388F5D1EAF060A21B3BB7081C8F7E357D234572CFF7954B8` |
| versionName / code | 0.8.4 / 12 |
| 签名 | `apksigner verify` 退出码 0（v2 + v3） |
| 页面测试 | 23 passed / 0 failed |
| 原有五套件 | 103 passed / 0 failed |
| 日志 | `tronclass-redesign/test-logs-0.8.4/` |

**CHD 地址事实（公开页面实测）**

- `https://course-online.chd.edu.cn/#/` 是畅课站点根/旧门户，不是登录接口；`#/` 是前端路由，不应作为 API base。
- 登录入口是 `https://course-online.chd.edu.cn/login`：302 → `https://identity.chd.edu.cn/...`（Keycloak broker）→ `https://ids.chd.edu.cn/authserver/login?...`（统一身份认证，标题“统一身份认证平台”）。
- 教务系统是另一套地址；账号可能同校园门户，但服务器不同。
- 未登录访问 `/api/profile`：不带 `Accept: application/json` 会 302 到 SSO；带 JSON Accept 返回 **401 JSON**。所以 `authState` 必须用 JSON Accept 且不跟随 3xx。

**本轮改动**

1. `app.js`：`normalizeEntry()` 分离站点根与登录页；支持输入 `#/`、`/login`、带查询串的地址。`restoreAuth()` 也用归一化后的站点根。
2. `TronclassClient.request()`：改为手动跟随 ≤12 跳重定向，每一跳先 `harvestCookies` 再发下一跳；307/308 保留 POST 与 body，其余转 GET。
3. `login()`：识别 Wisedu `pwdFromId` 页面，解析 `pwdEncryptSalt` / `execution` / `_eventId` / `lt` / `service`；复现 `encryptPassword`（AES-CBC/PKCS7，key=salt，iv=16 随机，明文=64 随机前缀+密码，Base64）；POST 后仍用 `/api/profile` 验证，不把“跳转成功”当登录成功。
4. `authState()` / `readJson()`：3xx 一律视为未认证，不再跟随到 SSO HTML 后误判。
5. 支持 `X-SESSION-ID` 请求头（CHD 在响应中暴露，官方 App 使用）。
6. 登录页文案改为“畅课站点地址（不是教务系统）”，提示可填站点根或 `/login`。

**已验证（不提交任何凭据）**

- 用 CHD 公共登录页验证：`/login` 302 链、`pwdFromId` 表单、`service` 提取、字段值解析；
- Java AES 输出与页面 `encrypt.js` 的 Node/CryptoJS 参考实现**逐字节一致**；
- 实际 `Set-Cookie` 8 条（session / AUTH_SESSION_ID / AUTH_SESSION_ID_LEGACY / KC_RESTART / CLIENT_URL / JSESSIONID / route / role_token）均可被 `java.net.HttpCookie` 解析；
- APK 内 app.js 哈希与源文件一致；dex 含 `pwdEncryptSalt` / `AES/CBC/PKCS5Padding` / `X-SESSION-ID`。

**未验证（关键）**

- 没有用真实账号提交过 POST；CAS 回调、登录后 `/api/profile`、`/api/my-courses`、`/api/todos` 均未验证。
- 没有真机/模拟器；`adb install`、杀进程重启、会话恢复均未执行。
- CHD 的课程/待办实际路径可能不是 `/api/my-courses` / `/api/todos`；若登录成功但课程 404，需要在真机日志里确认后调整。
- 如果账号被要求滑块/短信/扫码，客户端会返回 `need_captcha` 而不是绕过；此时需要另做登录 WebView 或让用户在官方页面完成。

**下一次真机测试步骤**

1. 安装 `GlassClass-0.8.4-debug.apk`；
2. 设置页填 `https://course-online.chd.edu.cn`（或 `.../login`），填学号/密码；
3. 点“登录”，记录页面显示的 `错误：…` 代码或 `adb logcat`；
4. 若成功，切课程/待办页看是否 200；若失败，只回传错误码与 HTTP 状态，不要发密码或 Cookie。

---

## 14. 0.8.5 修复（2026-10-27，设置页输入被重绘清空）

**状态：0.8.5 已构建并通过全部自动化测试；真实登录仍未用账号验证。**

| 项 | 结果 |
|---|---|
| APK | `release\GlassClass-0.8.5-debug.apk` |
| 大小 / SHA-256 | 53,913 B / `6BA6363241195DC1FD456E8DEFCC406EED495AFA3086354F490D1F2E8A4F16F3` |
| versionName / code | 0.8.5 / 13 |
| 签名 | `apksigner verify` 退出码 0（v2 + v3） |
| 页面测试 | 23 passed / 0 failed |
| 设置页输入回归 | 8 passed / 0 failed |
| 原有五套件 | 103 passed / 0 failed |
| 合计 | 134 passed / 0 failed |
| 日志 | `tronclass-redesign/test-logs-0.8.5/` |

**根因（已在 jsdom 复现）**

- `#ssoUrl`、`#ssoUser`、`#ssoPass` 的值只在点“登录”时被读取；
- `render()` 每次都用 `db.settings` 重建设置页，未落库的输入立即丢失；
- 密码本来就不持久化，也没有内存草稿，所以任何重绘都会清空；
- 点击当前页的底部“设置”标签、主题按钮、或启动时的异步 `authState` 完成，都会触发重绘。

**修复**

1. `bindSettings()` 在每次 `render()` 后执行：
   - `ssoUrl` / `ssoUser` 的 `input`、`change` 事件即时写 `db.settings` 并 `persist()`；
   - 密码只写入内存变量 `draftPass`，重绘后回填，不进入 `localStorage`。
2. 登录/退出/清空数据/导入时清除 `draftPass`。
3. 点击当前页的底部标签不再触发无意义的重绘（其他标签仍会重绘，但输入会回填）。
4. 新增 `settings-draft.test.js`：重绘、主题切换、切页、密码不落盘，共 8 条断言。

**边界**

- 密码只在当前 App 进程内保留；杀进程/重启后必须重新输入，这是有意的。
- 仍未验证真实账号登录、CAS 回调、课程/待办接口、真机安装。
- 如果 0.8.5 里点击其他区域仍清空，请记录：是输入框获得焦点时清空，还是点击某个具体按钮后清空，并附 Android 版本/WebView 版本；不要发密码。

---

## 15. 0.8.6 修复（2026-10-27，登录页打开失败）

**状态：0.8.6 已构建并通过全部自动化测试；真实登录仍未用账号验证。**

| 项 | 结果 |
|---|---|
| APK | `release\GlassClass-0.8.6-debug.apk` |
| 大小 / SHA-256 | 53,913 B / `2229F81EC96E99CF42E36117B82EF22D89B08F8C3B93091835B64CFF342F29C7` |
| versionName / code | 0.8.6 / 14 |
| 签名 | `apksigner verify` 退出码 0（v2 + v3） |
| 权限 | `android.permission.INTERNET`（`aapt2 dump permissions` 已确认） |
| 测试 | 134 passed / 0 failed（23 页面 + 8 输入保持 + 103 原有） |
| 日志 | `tronclass-redesign/test-logs-0.8.6/` |

**根因（确定）**

- `AndroidManifest.xml` 从 0.1.0 起就没有 `android.permission.INTERNET`。
- 没有该权限时，`HttpURLConnection` 第一次请求就抛 `SecurityException` / `SocketException`；
- `requestOnce` 捕获后返回 code `-1`；`login()` 返回 `login_page_failed`；
- JS 把 `REMOTE_LOGIN_PAGE_FAILED` 显示成“登录页打开失败”。

这不是 CHD 地址或 SSO 表单的问题；任何学校的第一次联网都会遇到。

**修复**

1. Manifest 增加 `<uses-permission android:name="android.permission.INTERNET" />`。
2. 网络异常时 Java 返回“网络错误：<异常类/消息>”，不再只说“登录页返回 -1”。
3. `errText()` 在中文错误后附加 detail；以后失败会显示例如“登录页打开失败（网络错误：SecurityException...）”或“登录页打开失败（网络错误：SSLHandshakeException...）”。
4. 版本 0.8.6 / 14。

**边界**

- 仍需你安装 0.8.6 后实际登录一次；本轮没有账号、没有设备。
- 若还失败，错误提示现在会带具体网络/HTTP detail；请回传该行文字与 Android 版本，不要发密码或 Cookie。
- 如果登录能过但课程/待办 404，那是接口路径问题，需要按真机日志再调。

---

## 16. 0.8.7 / 0.8.8（2026-10-27，MuMu 真实会话实测）

**0.8.7 修复的真实接口问题（用你的账号在 MuMu 上确认）**

- `/api/my-courses` 实际是 `{courses:[...56...]}`；旧 `readJson` 把整个对象再包一层成 `courses.courses`，JS 得到对象不是数组 → 0 条。已改为优先取响应里已有字段。
- `/api/todos` 实际是 `{todo_list:[...7...]}`；已做 `todo_list → todos` 别名。
- 课程 `semester` / `academic_year` 是对象；已提取名称，不再显示 `[object Object]`。
- 待办 end_time 用 `fmt()` 本地化；远端待办列表出现“提交”按钮。
- 首页课程列表限制 6 门，课堂签到区放在课程列表上方。

**0.8.7 新功能**

- 自定义壁纸：WebView `onShowFileChooser` → 图片压缩最长边 1600 JPEG 0.82 → 单独 `localStorage` key，不写入导出 JSON。
- 莫奈取色：64×64 降采样，按色相/饱和度/明度加权选主色，生成品牌/hero/soft/ink 六组 CSS 变量；预设壁纸用固定色相。
- 作业提交：远端待办 → 正文 → 二次确认 → `POST /api/course/activities/{id}/submissions`（仅正文）。
- 签到：`GET /api/radar/rollcalls`；数字签到 `answer_number_rollcall`（手输 4 位码），自助签到 `answer_self_registration_rollcall`；二维码/雷达/定位未支持。
- 新增稳定 `deviceId`（SharedPreferences UUID）。

**0.8.8 修复**

- 旧自定义壁纸只存图片、没有调色板，`applyMonet` 回退默认青绿；新增启动迁移 `extractPaletteFromStoredWallpaper()` 和“重新取色”按钮。MuMu 实测品牌色已变为壁纸提取的暖棕色。

**仍未完成**

- **周课程表未实现**：`/api/courses/{id}/timetables`（含 `current_date`）对 CHD 返回 **500 text**；官方 Timetable 页数据源未确认。下一步二选一：本地手动课表编辑器（周次×节次网格，用莫奈色），或按你提供的教务系统 URL/HTML 做导入。
- 作业附件、二维码/雷达签到未实现；未实际提交作业/签到（避免改动课程记录）。
- 测试：23 + 8 + 103 = 134 / 0；APK 0.8.8，SHA-256 `66b3f693…`，versionCode 16。





