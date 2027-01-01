# C Study Workbench

[简体中文](#简体中文) · [English](#english) · [Windows x64](https://github.com/ZhaoBan1124/c-study-workbench/releases/tag/v3.0.2) · [Build checks](https://github.com/ZhaoBan1124/c-study-workbench/actions/workflows/release.yml)

## 简体中文

**C 语言复习** 是一款离线 C17 学习工具。可以按章节学习，在本机编译代码、做练习、整理错题或参加计时模考。升级前建议为每个账号分别导出备份。

| 内容 | 使用方法 |
| --- | --- |
| 72 课基础学习 | 从可运行的示例入手，查看手算推演、完成自测和独立练习。 |
| 319 道理论题 | 包括 136 道判断题和 183 道单选题。可选择即时判分或统一判分。标记为讨论的题目不计入模考。 |
| 114 道编程练习 | 包括 78 道完整程序题和 36 道函数题。支持代码补全、自定义输入、样例测试和本地评测。练习与测试共用的题目只计一次。 |
| 自由编程 | 从首页或编程练习左栏进入。填写源码和输入，按 Ctrl+Enter 运行。草稿和笔记随账号保存。 |
| 模拟考试 | 按题型和范围组卷。暂离后继续计时，交卷后统一查看结果与解析。 |
| 全局搜索 | Ctrl+K 查找课程、题目或设置，支持拼音和首字母。 |

内置题目共 **433 道**，课程、自测和个人导入的题目单独计算。保留 967 组编程样例及本地测试，新增隐藏测试、换数复算和指定写法检查。结果仅供练习使用。

**如何判题**　“运行代码”用自己的输入，“测试样例”和“固定测试”只核对展示的结果。“本地判题”与模考交卷使用同一套规则，必须通过全部测试点才算答对。同题同一份代码使用相同的补充数据。“当前通过”按每题最近一次完整判题统计，历史成绩保留，可重新判题验证旧代码。

- 实验 1 的文字和图案题可以直接打印。实验 2 的前三题请把题给数写在变量初值或计算表达式里。判题器会在内存副本中换数复算，原稿不变。其他等价写法若未使用题给数，可能无法通过这项本地检查。
- 函数题应把控制权交还裁判，按接口返回结果或写回参数。隐藏测试只显示状态和提示。程序仍可用自定义输入调试。
- 个人题库使用导入文件提供的测试。离线判题不使用 PTA 私有测试点，也无法证明所有算法要求或杜绝所有针对已知数据的特判。

**v3.0.2 正式版**　[下载离线安装包](https://github.com/ZhaoBan1124/c-study-workbench/releases/download/v3.0.2/C-Study-Workbench-v3.0.2-Setup-x64.exe) · [下载便携 ZIP](https://github.com/ZhaoBan1124/c-study-workbench/releases/download/v3.0.2/C-Study-Workbench-v3.0.2-Windows-x64.zip) · [下载校验值](https://github.com/ZhaoBan1124/c-study-workbench/releases/download/v3.0.2/SHA256SUMS.txt)

**题目来源**　在内置理论题的来源窗口或编程题的描述末尾，可以复制公开题库中相应条目的链接。此操作只写入剪贴板。个人导入内容和课程作业地址不会加入公开链接。

**退出与保存**　点窗口 × 或按 Alt+F4 时可取消退出。“不再询问”按账号保存，用 Ctrl+K 搜索“退出前确认”可以重新开启。关闭程序不会退出登录，模拟考试仍会计时。导出备份时，在系统保存框点取消或按 Esc，可在当前导出窗口直接重试。关闭导出窗口会清空密码输入。

**订正与进度**　回到原章节时，已判分的题会同步最近一次答案。待批改的选择和填空仍保留。章节按题显示，统计页累计每次计分作答。例如两道题中一道首次答对，另一道答错后订正，章节显示最近答对 2/2，统计页显示累计答对 2/3（67%）。在“错题本 → 曾经出错”可回顾已订正的题。

**如何看模考成绩**　满分 100 分，每题等权。答对题数除以整卷题数，再乘以 100，最后保留一位小数。例如 32 题中答对 1 题，得 3.1 分。题库中的原题分值仅供练习参考。未答不得分，在“学习记录 → 模考未答”中单独查看，不计作答错、已练或待订正。更新后保留原有考试成绩。

### 在 Windows 上安装

1. 从[发布页](https://github.com/ZhaoBan1124/c-study-workbench/releases/tag/v3.0.2)下载 `C-Study-Workbench-v3.0.2-Setup-x64.exe`。已有 .NET Framework 4.8 和 Microsoft Edge WebView2 时，也可以将 `C-Study-Workbench-v3.0.2-Windows-x64.zip` 完整解压后打开 `CStudyWorkbench.exe`。
2. 在安装首页选择是否创建桌面快捷方式。在“选择安装目录”中输入父目录或点击“浏览”。例如选择 `D:\学习软件`，安装器会新建 `D:\学习软件\C Study Workbench`，并显示实际安装位置。也可直接选择已有安装目录。已含产品名的目录不会重复嵌套。路径支持中文、空格和本地盘符，最终长度不超过 170 个字符。程序文件位于新文件夹中的 `app` 目录，打开根目录中的 `C Study Workbench` 快捷方式即可启动。
3. 覆盖更新请先正常关闭应用，核对目标目录。首次安装或没有旧数据时，“账号和数据”页的保留选项置灰。检测到原安装和账号数据时，默认勾选“保留全部账号和数据”。返回上一步或取消清除确认均恢复默认选择。静默更新保留账号。
4. 首次启动可在登录页选择简体中文。创建本机账号后可跳过引导。以后从“设置”打开使用引导或关于软件。

**清除范围**　取消保留并输入“我确认删除全部账号和数据”后，只有在确认并完成更新时才永久移除该数据目录管理的所有账号和资料。范围包括登录信息、偏好、导入题库及解析、草稿、输入、笔记、进度、收藏、错题、考试、未交卷答案和账号内备份。没有自动回收站。原始导入文件和单独导出的备份不会被删除。

### 账号与备份

- **更换安装位置**　如果检测到旧安装和账号数据，可在“迁移旧安装数据”页核对来源目录和实际安装位置。默认勾选迁移。选中时将账号、设置、导入题库、草稿、笔记、成绩、考试与账号内备份复制到新目录。原始资料保留，两个目录之后独立保存，首次打开请重新登录。不勾选则新目录从空账号开始。目标已有资料时不会自动合并。
- 如有多个旧安装，请选对来源。其他盘上的未注册文件夹版，可以先在目录页选中原目录，让程序识别数据，再改选新位置。迁移前请正常关闭旧程序。若上次异常退出，先将旧程序打开再正常退出。安装程序不会传输数据到网络。
- 全新安装的资料保存在实际安装位置的 `学习数据` 子目录中。原有版本就地升级时保持既有资料位置。早期安装版可能继续使用原有的共用目录。请勿将“学习数据”本身选为安装目录。
- **便携版升级**　请先正常退出旧程序。正式便携版首次启动时，如本机尚无正式便携版资料目录，程序会将当前 Windows 用户的旧预览资料复制到 `%LOCALAPPDATA%\CStudyWorkbench\profiles`。首次复制后请用原账号和密码登录。原资料保留，以后分别保存。便携版与安装目录内的资料不自动合并。请用每个账号单独导出的备份转移资料。
- 若要使用已有文件夹中的学习数据，请选中包含 `CStudy.install` 和原启动程序的应用根目录。原程序文件保留，请从新建的 C Study Workbench 入口启动。
- 旧的 Workbench 账号可使用原账号名和密码登录，首次登录时在本机转换数据。相同名称的不同账号不会自动合并。
- 在“设置 → 备份与恢复”中，给当前账号导出加密的 `.cstudy` 文件。备份密码为 8–128 个字符，无法重置。文件最大 64 MiB。备份不包括登录密码、自动登录凭据和其他账号。
- 恢复前先备份目标账号并交卷。在预览中核对来源、日期和数量。确认恢复会替换**当前账号**的设置、导入题库与学习记录，登录密码保持不变。
- 退出或切换账号前保存当前任务。意外退出后，只能继续上次已经保存的内容。请勿在同一资料目录同时启动两个版本。

### 导入自己的资料

在“设置 → 题库管理”中导入或移除题库。可复制 AI 提示词并选择是否补齐缺少的解析。软件只复制模板，不会代为发送题目。请核对答案并将结果保存为 UTF-8 JSON。支持下方两种格式，导入时自动识别。没有解析时显示“无”。导入资料只对当前账号可见，移除单个导入题库不会删除内置题目。

## English

**C Study Workbench** is an offline C17 learning environment for Windows x64. Its 72 lessons include runnable examples and self-checks. The built-in library has 319 theory questions, 78 complete programs and 36 function exercises, with 967 original examples and local cases plus extra tests and method checks. Lessons and personal imports are counted separately. Local grading is for practice only.

**Grading**　Custom runs and sample checks do not count as passes. Practice submissions and exams require all checks to pass. Submitting the same code for the same problem repeats the same extra cases. “Currently passed” counts the last full grade per problem. Older results stay in History. Run all tests again to verify previous code.

- The three introductory printing tasks allow literal output. In the first three Lab 2 calculations, use the given numbers as initializers or operands. The judge substitutes other numbers in temporary copies. A solution that never uses the given number may not satisfy this local requirement.
- Functions must return to the driver and supply the required values. Hidden tests report results and hints. Use custom input to debug.
- Imported problems rely on their supplied tests. These local checks do not use private PTA data, prove every algorithmic requirement or rule out all special cases.

**v3.0.2**　[Offline installer](https://github.com/ZhaoBan1124/c-study-workbench/releases/download/v3.0.2/C-Study-Workbench-v3.0.2-Setup-x64.exe) · [Portable ZIP](https://github.com/ZhaoBan1124/c-study-workbench/releases/download/v3.0.2/C-Study-Workbench-v3.0.2-Windows-x64.zip) · [Checksums](https://github.com/ZhaoBan1124/c-study-workbench/releases/download/v3.0.2/SHA256SUMS.txt)

**Source links**　Copy a link to a built-in question from its source dialog or the end of the programming description. The link points to the versioned public catalogue. Copying works offline and excludes personal imports and private assignments.

**Closing and saving**　Use × or Alt+F4 to close the app. Press Esc to cancel. To restore the prompt for a profile, search for **Confirm before exiting** with Ctrl+K. Closing the window keeps automatic sign-in enabled if you selected it. Exam timers keep running. Cancelling a backup in the file picker lets you retry in the same export window. Closing that window clears both password fields.

**Corrections and progress**　Return to the chapter to see the latest graded answer for each question. Unsubmitted work stays in place. Stats counts attempts. If one question was correct on the first try and another took two tries, the chapter shows 2/2 correct while Stats shows 2/3 correct (67%). Choose **All past mistakes** in Mistakes to review corrected questions.

**Reading an exam score**　Each question has equal weight. Divide the number correct by the total, multiply by 100 and round the final result to one decimal place. One correct answer out of 32 gives 3.1 points. Original question values apply only to the source material. Unanswered items earn no points. Open History and choose **Unanswered on exams** to see them. They do not count as attempts or mistakes. Previous scores stay unchanged.

### Install and start

- Choose the [x64 installer](https://github.com/ZhaoBan1124/c-study-workbench/releases/tag/v3.0.2) for offline installation. The alternative portable ZIP needs .NET Framework 4.8 and WebView2. Extract it completely before starting `CStudyWorkbench.exe`.
- Choose whether to create a desktop shortcut. Select **Next**, then type a parent directory or use **Browse**. For example, selecting `D:\Apps` creates `D:\Apps\C Study Workbench`. Review the preview before installing. An existing installation or a directory already named C Study Workbench is used directly. The full local path must fit in 170 characters and may contain spaces and Chinese text. The product folder includes a shortcut to `app\CStudyWorkbench.exe`.
- Close the application before an upgrade. Review the destination. On a first installation or without previous data, the retention checkbox is disabled. With an existing installation and account database, **Keep all accounts and data** is selected by default. Going back, cancelling the confirmation or using silent setup keeps the data.
- Clearing this option requires typing **I CONFIRM DELETION OF ALL ACCOUNTS AND DATA**. A confirmed reset permanently removes all accounts, preferences, imports, explanations, activity, favorites, mistakes, drafts, notes, exam records, unfinished answers and internal backups in the indicated profile location after a successful update. Exported copies and original source files are unaffected.
- Use the language selector before signing in. Open **Settings** to revisit the tour, manage local libraries, export a backup or check for updates. **Ctrl+K** searches lessons, questions and settings. **Ctrl+Enter** runs code, including in the scratchpad.

### Profiles and recovery

When moving to another installation folder, review the source and destination. **Copy all accounts and study data** is selected by default when an eligible previous installation is found. It copies managed account databases, settings, imports, notes, drafts, exams and in-app backups. The originals stay in place. Sign in again on the first launch. Clear the box to start with no accounts. The two locations then save independently. Setup does not merge into an existing profile directory.

If more than one source appears, choose the installation you want. To identify an unregistered folder, select the old app folder first and then switch to the new parent folder. Close the old app normally before copying. A new installation keeps its data in a dedicated subfolder. An in-place upgrade keeps the previous data location, which older preview and portable copies may share. A recognized older folder installation can continue to use its own local accounts.

Sign in with your existing credentials to convert an earlier Workbench profile on this PC. Profiles with the same name are not merged automatically.

**Upgrading the portable ZIP**　Close previous copies before starting. On first launch, if there is no stable portable profile folder, the app copies the current Windows user's previous portable profiles into `%LOCALAPPDATA%\CStudyWorkbench\profiles`. Sign in with your existing credentials. The original profiles remain in place. Subsequent changes are independent. Use a separate backup for each account when moving between portable and installation-local profiles.

Export each account separately to a password-protected `.cstudy` file. Store the 8–128 character backup password apart from the file. It cannot be recovered. Backups are limited to 64 MiB and exclude sign-in credentials and other accounts. Submit any unfinished exam and export your current work first. Review the file before restoring. This replaces the selected account's preferences, imports and activity while keeping its sign-in password.

### Import formats / 导入格式

**JSON array / 理论题数组** · 1–1,000 items, up to 2 MiB. Include `type`, `stem` and `answer`. Optional fields include `explanation`, `group`, `topic` and `no`. Use `"T"` or `"F"` for `true-false`. For `single` or `multiple`, include 2–12 ordered `options` and answer with a letter or a list of letters. For `fill`, supply an array of accepted strings for each blank.

```json
[
  {"type":"single","stem":"9 % 2 = ?","options":["0","1"],"answer":"B","explanation":"9 = 4 × 2 + 1"}
]
```

**c-study/v1** · 1–2,500 items, up to 8 MiB. Give every item a unique `id`, `kind`, `group`, `title` and `prompt`. Optional `explanation` is shown as “None” when omitted. Choose the corresponding AI prompt format in the import dialog. Check the output yourself before importing it.

```json
{
  "format": "c-study/v1",
  "items": [
    {"id":"mod-1","kind":"choice","group":"Arithmetic","title":"Remainder","prompt":"9 % 2 = ?","choices":["0","1"],"answers":[1]},
    {"id":"sum-1","kind":"program","group":"Arithmetic","title":"Sum","prompt":"Read two integers and print their sum.","samples":[{"input":"2 3","output":"5"}]}
  ]
}
```

| Kind | Fields |
| --- | --- |
| `choice` / `multiple` | `choices` with 2–26 entries. Use zero-based indexes in `answers`. |
| `boolean` | `answers` is `[true]` or `[false]`. |
| `fill` | One list of accepted strings per blank in `answers`. |
| `program` / `function` | Include `samples` or `tests` with string `input` and `output`. A function needs a `driver` containing a prototype and a calling program. |
| `lesson` | Optional `example`, `input` and `steps`. |

### Privacy / 隐私

The bundled materials are separate from account libraries. The app never publishes your files or uploads your progress. Selecting **Check for updates** contacts GitHub. Feedback opens GitHub Issues in the default browser. A web search sends only the text you choose to search to Bing. No AI service is invoked by the import assistant.

内置资料与用户导入分开保存。学习过程可离线使用。手动检查更新时会查询 GitHub，意见反馈会打开 GitHub Issues，网页搜索会将所选文字交给必应。不要在公开反馈中附加密码、个人资料或自己的备份。

### Verify the release / 校验下载

Compare the installer and ZIP with `SHA256SUMS.txt`. Check the extracted application against `APP-SHA256SUMS.txt`. The release provides Sigstore bundles and a build attestation. These are separate from a Windows Authenticode publisher signature.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\C-Study-Workbench-v3.0.2-Setup-x64.exe
gh attestation verify .\C-Study-Workbench-v3.0.2-Setup-x64.exe --repo ZhaoBan1124/c-study-workbench --source-ref refs/heads/main
```

校验安装包与便携 ZIP 时，使用同一发布页的 `SHA256SUMS.txt`。解压后的 54 个文件对应 `APP-SHA256SUMS.txt`。签名与来源证明可用于核验下载件。Windows 文件属性中的发布者签名属于另一套机制。

### Build and test

Use Node.js 24, a complete checkout of `main`, and Edge or Chrome. Windows packaging uses PowerShell 7 and the pinned runtime inputs listed in `scripts/runtime-pins.json`.

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm test
npm run test:ui
node tests/course.mjs
npm run package:win
pwsh -NoProfile -File tests/desktop.ps1
```

The `test` workflow packages a reviewed build for desktop testing. After approval, the release workflow on `main` verifies the merge tree, the original build run and the accepted checksum manifest before signing those exact packages. The app shows a local snapshot of source history. In v3.0.2, `test` shows the snapshot through the preceding stable release and `main` includes the changes prepared for the stable release.

### License / 许可

© 2026 ZhaoBan · C Study Workbench

Original application code uses [Apache-2.0](LICENSE). The library, lessons, solutions, translations, tests and third-party components retain their own terms. See [NOTICE](NOTICE), [study material credits](CONTENT_NOTICE.md) and [third-party notices](THIRD_PARTY_NOTICES.md).

项目自有软件采用 Apache-2.0。课程、题库、解析、翻译、测试资料、第三方资源和用户自行导入的内容保留各自权利。
