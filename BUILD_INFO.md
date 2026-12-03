# BUILD INFO — GlassClass 0.1.0

- APK: GlassClass-0.1.0-debug.apk
- Package: com.glassclass.app
- Version: 0.1.0 (versionCode 1)
- minSdk 24 / targetSdk 35
- Size: 25112 bytes
- SHA-256: 03d796af6259e2820bd4c4b8b78e646ffdd84e2fe8f8af2cda0af7fd87d33134
- Signer DN: CN=GlassClass Local, OU=Personal, O=Local, L=NA, ST=NA, C=CN
- Signer cert SHA-256: 45f8901827f2accd7f97bb2d1ff16aa818192d439b27f6c802bba43a1e279dc5
- Signature scheme: v1 (JAR) + v2（apksigner 默认）
- 内容: AndroidManifest.xml, resources.arsc, classes.dex, assets/www/index.html, assets/www/glass.css
- 未包含: 任何学校域名、凭据、真实接口调用

## 构建链（本机实际执行）
SDK: %LOCALAPPDATA%\Android\Sdk  (cmdline-tools 16111833, platform-tools, platforms/android-35=r02, build-tools/35.0.0)
JDK: jdk-21.0.12.1 (javac --release 17)

1. aapt2 compile --dir res -o res.zip
2. aapt2 link -o base2.apk -I android.jar --manifest AndroidManifest.xml -R res.zip --java gen2
3. javac --release 17 -encoding UTF-8 -cp android.jar -d obj MainActivity.java R.java
4. d8 --lib android.jar --min-api 24 --output dexout *.class
5. 以正斜杠路径写入 assets/www/ + classes.dex（aapt2 -A 在 Windows 上会写成反斜杠）
6. zipalign -f -p 4
7. apksigner sign --ks %LOCALAPPDATA%\glassclass\release.keystore

注意：sdkmanager（16111833）已弃用且无法安装包（分号被解析破坏），
故直接下载平台/Build-Tools 归档；未使用 Gradle。

---

# BUILD INFO — GlassClass 0.8.2

- APK: GlassClass-0.8.2-debug.apk
- Package: com.glassclass.app
- Version: 0.8.2 (versionCode 10)
- minSdk 24 / targetSdk 35
- Size: 45721 bytes
- SHA-256: E47F8A7ADA7CDC7643BC637B5B9D588B75B35026FE7AF76A0545661F2CE1E5C1
- Signer DN: CN=GlassClass Local, OU=Personal, O=Local, L=NA, ST=NA, C=CN
- Signer cert SHA-256: 45f8901827f2accd7f97bb2d1ff16aa818192d439b27f6c802bba43a1e279dc5
- Signature: apksigner verify 通过（v2 + v3；minSdk 24 下未启用 v1）
- zipalign -c -p 4：通过
- 内容: AndroidManifest.xml, resources.arsc, classes.dex,
  assets/www/index.html, assets/www/glass.css, assets/www/bundle.js, assets/www/app.js
- APK 内 app.js / bundle.js / index.html / glass.css 的 SHA-256 与构建源文件逐一相同
- 未包含: 任何学校域名、凭据、真实接口调用

## 0.8.2 构建与验证命令（本机实际执行）

```powershell
cd tronclass-redesign; node bundle.mjs
aapt2 compile --dir res -o res.zip
aapt2 link -o base.apk -I android.jar --manifest AndroidManifest.xml -R res.zip --java gen --auto-add-overlay
javac --release 17 -encoding UTF-8 -cp android.jar -d obj <MainActivity.java, TronclassClient.java, R.java>
d8 --lib android.jar --min-api 24 --output dex <all .class>
# 以正斜杠写入 assets/www/ 与 classes.dex
zipalign -f -p 4 base.apk aligned.apk
apksigner sign --ks %LOCALAPPDATA%\glassclass\release.keystore --out release\GlassClass-0.8.2-debug.apk aligned.apk
apksigner verify --verbose --print-certs release\GlassClass-0.8.2-debug.apk
```

## 0.8.2 测试记录（完整日志见 test-logs-0.8.2/）

- app-page.test.js：23 passed / 0 failed
- network-service.test.js：23 / 0
- providers.test.js：16 / 0
- contracts.test.js：23 / 0
- store.test.js：21 / 0
- native-provider.test.js：20 / 0
- 合计：126 passed / 0 failed（页面 23 + 原有 103）
- 未执行：真机安装、真实畅课后端登录、真实课程/待办读取（无设备、无账号）

---

# BUILD INFO — GlassClass 0.8.3

- APK: GlassClass-0.8.3-debug.apk
- Package: com.glassclass.app
- Version: 0.8.3 (versionCode 11)
- minSdk 24 / targetSdk 35
- Size: 49817 bytes
- SHA-256: EE75CA32C431B92A50821DE5071C4257AD0A8F9E48E91758BFEBA050371CCC24
- Signer DN: CN=GlassClass Local, OU=Personal, O=Local, L=NA, ST=NA, C=CN
- Signer cert SHA-256: 45f8901827f2accd7f97bb2d1ff16aa818192d439b27f6c802bba43a1e279dc5
- Signature: apksigner verify 通过（v2 + v3）
- zipalign -c -p 4：通过
- 内容: AndroidManifest.xml, resources.arsc, classes.dex,
  assets/www/index.html, assets/www/glass.css, assets/www/bundle.js, assets/www/app.js
- APK 内前端四个文件的 SHA-256 与构建源文件逐一相同
- classes.dex 含 PersistentCookieStore / glassclass.session.v1 / session.bin / AndroidKeyStore 标记

## 0.8.3 会话持久化

- 新增 `PersistentCookieStore`：CookieStore 序列化 + AndroidKeyStore AES-256-GCM 加密
- 密文文件：应用私有 `files/session.bin`（先写 .tmp 再原子 rename）
- `TronclassClient` 接收 Context；`logout()` 清空 store 并删除密文文件
- Cookie 改为按 URI 的 domain/path/secure 匹配发送，不再是“所有 Cookie 发给所有域”
- 密码仍不落盘；加密失败退回内存会话，不崩溃

## 0.8.3 测试与验证

- app-page.test.js：23 / 0
- 原有五套件：103 / 0（23 + 16 + 23 + 21 + 20）
- 完整日志：`tronclass-redesign/test-logs-0.8.3/`
- Java：`javac --release 17` 退出码 0；仅 MainActivity.onBackPressed 既有弃用警告
- **未执行**：AndroidKeyStore 运行期加解密、真机安装、真实 CAS 登录；需真机验证杀进程重启后的 `authState`

---

# BUILD INFO — GlassClass 0.8.4

- APK: GlassClass-0.8.4-debug.apk
- Package: com.glassclass.app
- Version: 0.8.4 (versionCode 12)
- minSdk 24 / targetSdk 35
- Size: 53913 bytes
- SHA-256: 10E8F0F3809FDFE0388F5D1EAF060A21B3BB7081C8F7E357D234572CFF7954B8
- Signer DN: CN=GlassClass Local, OU=Personal, O=Local, L=NA, ST=NA, C=CN
- Signer cert SHA-256: 45f8901827f2accd7f97bb2d1ff16aa818192d439b27f6c802bba43a1e279dc5
- Signature: apksigner verify 通过（v2 + v3）
- zipalign -c -p 4：通过
- APK 内 app.js / bundle.js / index.html / glass.css 的 SHA-256 与源文件逐一相同
- classes.dex 含 PersistentCookieStore / glassclass.session.v1 / pwdEncryptSalt / AES/CBC/PKCS5Padding / X-SESSION-ID

## 0.8.4 登录适配（面向 CHD 统一身份认证）

- 登录字段拆分：站点根 `baseUrl` 与登录页 `loginUrl` 分离；`#/`、`/login`、查询串会被归一化
- 手动跟随重定向（≤12 跳），每一跳先保存 Set-Cookie 再发下一跳，覆盖 course-online → identity → ids 跨域链
- 识别 Wisedu authserver `pwdFromId` 表单：解析 `pwdEncryptSalt` / `execution` / `_eventId` / `lt` / `service`
- 复现页面 `encryptPassword`：AES-CBC/PKCS7，key=pwdEncryptSalt，iv=16 位随机串，明文=64 位随机前缀+密码，Base64
- `/api/profile`、`/api/my-courses`、`/api/todos` 改为不自动跟随 3xx；401/403/3xx 统一按未认证处理
- 支持响应头 `X-SESSION-ID`（CHD 在 Access-Control-Expose-Headers 中暴露，官方 App 使用该头）

## 0.8.4 验证边界

- 已在 CHD 公共登录页验证：`/login` → `identity.chd.edu.cn` → `ids.chd.edu.cn/authserver/login`；表单字段解析、service 提取、Java AES 输出与 Node/CryptoJS 参考实现逐字节一致
- 已用 `java.net.HttpCookie` 解析实际 Set-Cookie（session / AUTH_SESSION_ID / KC_RESTART / JSESSIONID / route 等 8 条）
- **未验证**：真实账号 POST、CAS 回调、登录后 `/api/profile`、`/api/my-courses`、`/api/todos`；无设备、无账号
- 页面测试 23 / 0；原有五套件 103 / 0；日志 `tronclass-redesign/test-logs-0.8.4/`

---

# BUILD INFO — GlassClass 0.8.5

- APK: GlassClass-0.8.5-debug.apk
- Package: com.glassclass.app
- Version: 0.8.5 (versionCode 13)
- minSdk 24 / targetSdk 35
- Size: 53913 bytes
- SHA-256: 6BA6363241195DC1FD456E8DEFCC406EED495AFA3086354F490D1F2E8A4F16F3
- Signer DN: CN=GlassClass Local, OU=Personal, O=Local, L=NA, ST=NA, C=CN
- Signer cert SHA-256: 45F8901827F2ACCD7F97BB2D1FF16AA818192D439B27F6C802BBAA43A1E279DC5
- Signature: apksigner verify 通过（v2 + v3）
- zipalign -c -p 4：通过
- APK 内 app.js / bundle.js / index.html / glass.css 的 SHA-256 与源文件逐一相同

## 0.8.5 修复：设置页输入被重绘清空

- 根因：`#ssoUrl` / `#ssoUser` / `#ssoPass` 只在点“登录”时读取，`render()` 每次都用 `db` 重建设置页；密码从未保存，所以任何一次重绘都会清空三个输入框。
- 修复：
  - `ssoUrl` / `ssoUser` 在 `input`/`change` 时即写入 `db.settings` 并 `persist()`；
  - 密码只保存在内存变量 `draftPass`，`bindSettings()` 在每次 `render()` 后回填，登录/退出/清空/导入时清除；
  - 点击当前页的底部标签不再触发无意义的重绘；
  - 密码仍然不进入 `localStorage`。
- 新增回归套件 `settings-draft.test.js`：8 passed / 0 failed（重绘、主题切换、切页、密码不落盘）。

## 0.8.5 测试

- app-page.test.js：23 / 0
- settings-draft.test.js：8 / 0
- 原有五套件：103 / 0（23 + 16 + 23 + 21 + 20）
- 合计：134 / 0
- 日志：`tronclass-redesign/test-logs-0.8.5/`

---

# BUILD INFO — GlassClass 0.8.6

- APK: GlassClass-0.8.6-debug.apk
- Package: com.glassclass.app
- Version: 0.8.6 (versionCode 14)
- minSdk 24 / targetSdk 35
- Size: 53913 bytes
- SHA-256: 2229F81EC96E99CF42E36117B82EF22D89B08F8C3B93091835B64CFF342F29C7
- Signer DN: CN=GlassClass Local, OU=Personal, O=Local, L=NA, ST=NA, C=CN
- Signer cert SHA-256: 45f8901827f2accd7f97bb2d1ff16aa818192d439b27f6c802bba43a1e279dc5
- Signature: apksigner verify 通过（v2 + v3）
- zipalign -c -p 4：通过
- APK 内 app.js / bundle.js / index.html / glass.css 的 SHA-256 与源文件逐一相同
- `aapt2 dump permissions`：`android.permission.INTERNET`

## 0.8.6 修复：登录页打开失败（缺少 INTERNET 权限）

- 根因：`AndroidManifest.xml` 从未声明 `android.permission.INTERNET`。`HttpURLConnection` 第一次请求就被系统拒绝，`requestOnce` 返回 code -1，`login()` 返回 `login_page_failed`，页面显示“登录页打开失败”。
- 修复：
  - Manifest 增加 `<uses-permission android:name="android.permission.INTERNET" />`；
  - 网络异常时 `login()` 返回“网络错误：<异常类/消息>”，不再只说“登录页返回 -1”；
  - `errText()` 在中文错误后附加 Java 侧 detail，例如“登录页打开失败（网络错误：SecurityException...）”。
- 这是 0.4.0 起就存在、直到真机首次联网才暴露的缺口；此前所有版本都没有真正发起过网络请求。

## 0.8.6 测试

- app-page.test.js：23 / 0
- settings-draft.test.js：8 / 0
- 原有五套件：103 / 0
- 合计：134 / 0
- 日志：`tronclass-redesign/test-logs-0.8.6/`
- 仍未验证：真实账号登录、CAS 回调、登录后 API、真机安装

---

# BUILD INFO — GlassClass 0.8.7

- APK: GlassClass-0.8.7-debug.apk
- Package: com.glassclass.app
- Version: 0.8.7 (versionCode 15)
- minSdk 24 / targetSdk 35
- Size: 62105 bytes
- SHA-256: F2BEE1EA4FE78D3754028012E501D276170A583036E3FC7FD3C4F7DFD47E5A2E
- Signer DN: CN=GlassClass Local, OU=Personal, O=Local, L=NA, ST=NA, C=CN
- Signer cert SHA-256: 45f8901827f2accd7f97bb2d1ff16aa818192d439b27f6c802bba43a1e279dc5
- Signature: apksigner verify 通过（v2 + v3）
- zipalign / permissions：通过；`android.permission.INTERNET`
- APK 内 app.js / bundle.js / index.html / glass.css 与源文件哈希一致

## 0.8.7 真机/模拟器实测修复与功能

- 课程接口：`/api/my-courses` 实际返回 `{courses:[...]}`，旧 `readJson` 又包一层导致 0 条；已改为直接取字段。
- 待办接口：实际字段是 `todo_list`，旧代码只找 `todos`；已做别名映射。MuMu 实测：56 门课程、7 条待办正常显示。
- 课程 `semester` / `academic_year` 是对象；已提取名称，不再显示 `[object Object]`。
- 首页课堂签到区提前到课程列表上方；课程列表首页只显示 6 门，其余去课程页。
- 自定义壁纸：WebView 文件选择器（MainActivity `onShowFileChooser`）→ 画布压缩到最长边 1600 JPEG 0.82 → 存 `localStorage`，不写入导出 JSON。
- 莫奈取色：从自定义壁纸 64×64 降采样提取主色相，生成 `--brand/--brand-2/--brand-soft/--brand-ink/--hero-1/--hero-2`，浅色/深色分别计算；预设壁纸用固定色相。设置页可开关。
- 作业提交：远端待办出现“提交”按钮 → 正文输入 → 二次确认 → `POST /api/course/activities/{id}/submissions`，目前仅正文，附件未支持。
- 签到：`GET /api/radar/rollcalls` 列表；数字签到 `PUT /api/rollcall/{id}/answer_number_rollcall`（用户输入老师给的 4 位码），自助签到 `PUT .../answer_self_registration_rollcall`；二维码/雷达/定位签到暂不支持（会提示需官方 App）。
- 新增 `deviceId`（SharedPreferences，UUID），用于签到请求；不含账号信息。

## 0.8.7 已知未完成

- **周课程表尚未实现**：`/api/courses/{id}/timetables` 与 `?current_date=...` 对 CHD 均返回 **500 text**（只读实测）；官方 Timetable 页的数据源未能确认为该接口。没有真实课表数据前不伪造网格。
- 作业附件上传（三段式 `/api/uploads`）未实现。
- 二维码/雷达签到未实现。
- 未做真实作业提交/真实签到（避免改动你的课程记录）；仅验证了界面与只读接口。
- 测试：23 + 8 + 103 = 134 passed / 0 failed；日志 `test-logs-0.8.7/`

---

# BUILD INFO — GlassClass 0.8.8

- APK: GlassClass-0.8.8-debug.apk
- Package: com.glassclass.app
- Version: 0.8.8 (versionCode 16)
- minSdk 24 / targetSdk 35
- Size: 62105 bytes
- SHA-256: 66B3F69303A4909D0BA0E734BCADCB58BEAD2AC2FDFAFFABA86F4121E43894A5
- Signer DN: CN=GlassClass Local, OU=Personal, O=Local, L=NA, ST=NA, C=CN
- Signer cert SHA-256: 45f8901827f2accd7f97bb2d1ff16aa818192d439b27f6c802bba43a1e279dc5
- Signature: apksigner verify 通过（v2 + v3）
- `android.permission.INTERNET`；APK 内前端哈希与源文件一致

## 0.8.8 修复：旧自定义壁纸没有莫奈调色板

- 根因：调色板是 0.8.7 才加入的；旧自定义壁纸只存了图片 `glassclass.wallpaper.v1`，没有 `glassclass.palette.v1`，`applyMonet` 读到空值直接回退默认青绿。
- 修复：
  - `extractPaletteFromStoredWallpaper()` 在启动/开启莫奈时从当前壁纸补提取 64×64 主色；
  - 设置页新增“重新取色”按钮；
  - 取色后立即更新 `--brand` / `--brand-2` / `--brand-soft` / `--brand-ink` / `--hero-1` / `--hero-2`，不重绘、不丢输入。
- MuMu 实测：壁纸从默认青绿变为该图片提取的暖棕色，chip/hero/导航指示色同步变化。

## 0.8.8 测试

- 23 + 8 + 103 = 134 passed / 0 failed
- 日志：`tronclass-redesign/test-logs-0.8.8/`

## 仍未完成（明确）

- **周课程表**：`/api/courses/{id}/timetables`（含 `current_date`）对 CHD 返回 500，未确认官方 Timetable 页的数据源；在拿到真实课表数据前不做假网格。可选下一步：本地手动课表编辑器，或按你提供的教务系统 URL/HTML 做导入。
- 作业附件、二维码/雷达签到、真实提交/真实签到验收。

---

# BUILD INFO — GlassClass 0.9.0

- APK: GlassClass-0.9.0-debug.apk
- Package: com.glassclass.app
- Version: 0.9.0 (versionCode 17)
- minSdk 24 / targetSdk 35
- Size: 70446 bytes
- SHA-256: CE63BA91C8AF3888DBBD8A4F480E09FAF3FC42487C4A2BD9E358257B6F76C247
- Signer DN: CN=GlassClass Local, OU=Personal, O=Local, L=NA, ST=NA, C=CN
- Signature: apksigner verify 通过（v2 + v3）
- `android.permission.INTERNET`；APK 内含 `assets/eams-extract.js`；前端哈希与源文件一致

## 0.9.0 新增：教务课表导入 + 周课表

- 新增 `EamsActivity`：独立 WebView 打开 `http://bkjw.chd.edu.cn/eams/home.action`，**不注入任何 JS Bridge**；用户自己登录 EAMS，打开“我的课表”后点“导入当前课表”。
- `eams-extract.js`：扫描当前页（含同源 iframe）所有 `table`，按“是否含星期/节次”评分选最像课表的表格，返回 `{cells, rows, cols, title, url, text}`；Java 只把 JSON 回传主 WebView。
- 主页面新增 `课程表` 页：周次切换、周一到周日/节次网格、周末折叠、课程块（课程名/教室/教师）、莫奈色 `--brand` 系列。
- 解析：支持 `星期一/周一` 表头、数字节次行、`rowSpan` 连堂、`1-16周`/`单周`/`双周`、`第9周 / 19周` 或 `共19周`；无表头时按第 1 列节次 + 第 2–8 列星期回退。
- 本地存储：`glassclass.timetable.v1`，不写入导出 JSON；清空数据会一起清除。
- 登录页可读性：仅对 EAMS 页面注入输入框白底/描边 CSS，不触碰表单逻辑。
- 实测：EAMS 登录页在 MuMu 上正常打开；导入按钮返回主页面无崩溃；合成课表解析/周切换/周末 9 项测试通过。
- **未实测**：真实登录后的 EAMS 课表 HTML（需要你在 App 内登录一次）；如果表格不是 `<table>` 结构，提取器会返回 `no-table`，需要按真实页面补选择器。

## 0.9.0 测试

- 23 + 8 + 103 + 9 = **143 passed / 0 failed**
- 日志：`tronclass-redesign/test-logs-0.9.0/`

## 0.9.0 仍未完成

- 真实课表导入验收（登录后页面结构未知）；QR/雷达签到；作业附件；课程详情/公告/资源/讨论/考试等（见 `FEATURE_MATRIX.md`）。

---

# BUILD INFO — GlassClass 0.9.1

- APK: GlassClass-0.9.1-debug.apk
- Package: com.glassclass.app
- Version: 0.9.1 (versionCode 18)
- minSdk 24 / targetSdk 35
- Size: 74673 bytes
- SHA-256: F21E6397C42D9B29F68BAAE01F9FAD1483B7E4757A64747F13D957B886690AE3
- Signer DN: CN=GlassClass Local, OU=Personal, O=Local, L=NA, ST=NA, C=CN
- Signature: apksigner verify 通过（v2 + v3）
- `android.permission.INTERNET`；APK 内含 `assets/eams-query.js` / `eams-find.js` / `eams-extract.js`

## 0.9.1 修复：EAMS 首页菜单空白，改走真实课表接口

- 根因：EAMS 的 `home.action` 是内容页/片段，依赖外层框架加载的 jQuery 与 `bg`；直接打开时 `jQuery is not defined`，`menu_panel` 为空，只剩“我的账户/返回首页/退出”。不是登录失败。
- 真实数据源：
  - GET `/eams/courseTableForStd.action` 拿表单页，正则提取 `ids`（学生内部 id）与 `semester.id`（当前学期 id）。
  - POST `/eams/courseTableForStd!courseTable.action`，参数 `ignoreHead=1`、`setting.kind=std`、`startWeek=`、`semester.id`、`ids`。
  - 返回 53 KB 课表 HTML；课程不在表格里，而在 `TaskActivity` JS 数据中：
    - `var unitCount = 11`（每天 11 节）；
    - `index = <weekdayIndex> * unitCount + <periodIndex>`；
    - `TaskActivity` 第 8 个参数是 53 位周次串（1=上课）；
    - 课程名/教室/教师从 `courseName`、房号与 `var teachers` 解析。
- 已用你的真实登录会话通过 Chrome DevTools 验证：解析出 **24 个课程块**，当前第 **9** 教学周；示例：复变函数周二/周四 1-2 节 b201、机械设计周一 7-8 节 b472、有限元周四 5-6 节 b248。
- 新增 `EamsHost.onResult` 单向回调：`eams-query.js` 异步 fetch 完成后把 JSON 回传 Java，解决 `evaluateJavascript` 不等待 Promise 的问题；该接口只接收课表 JSON，不暴露 App 数据。
- “找课表”按钮保留，但导入不依赖菜单：登录后直接点“导入当前课表”。

## 0.9.1 测试

- 23 + 8 + 103 + 9 = **143 passed / 0 failed**
- 日志：`tronclass-redesign/test-logs-0.9.1/`

## 0.9.1 未实测

- 安装 0.9.1 后 EAMS 会话已过期，未在 App 内完成一次“重新登录 → 导入”的端到端验收；接口与解析已在同一会话中通过 CDP 验证。需要你登录一次后点导入。

---

# BUILD INFO — GlassClass 0.9.4

- APK: GlassClass-0.9.4-debug.apk
- Version: 0.9.4 (versionCode 21)
- Size: 78769 bytes
- SHA-256: 962A6C3B225FBA9F81DE82B75FB87517E712D33B0D93C6669C480AC01C0D3065
- Source zip: GlassClass-0.9.4-source.zip
- Source SHA-256: AD0E56695BE57B1FEA4DBF72C0F9101B86A65C44A7729276AA95EBCB2B231311

## 0.9.4 变更

- 课表默认改为**完整周一至周日**的周列表：每天全宽卡片，课程名 14px、教室/教师 12px，解决 7 列挤在 412px 里字太小的问题。
- 新增“表格”视图：完整 7 列总览；点课程块弹出详情（时间、教室、教师、周次）。
- 当前周数修复：`home!welcome.action` 返回 `第<font>9</font>教学周`，旧正则直接匹配原始 HTML 失败并回退第 1 周；现已先剥 HTML 标签，再匹配“第 N 教学周”。
- 新增只读安全测试：设置页“安全测试 → 只读检查签到码”。只 GET `/api/radar/rollcalls`，不调用 `answer_*`，只显示 `numberCodePresent/Type/Length/Masked/SHA-256`，不显示完整码。
- 源码包不含账号、密码、Cookie、`jsessionid`、EAMS 会话或测试日志。

## 0.9.4 测试

- 23 + 8 + 103 + 9 = **143 passed / 0 failed**
- 日志：`tronclass-redesign/test-logs-0.9.4/`

## 0.9.4 未实测

- 0.9.4 安装后 EAMS 会话已过期，真实课表导入/当前周显示需你重新登录后点一次“导入当前课表”验收。



。




