# C Study Workbench

**v3.0.0-rc.1** · Release candidate · Windows 10 / 11 x64 · English and 简体中文

Write C17, run tests and keep a personal study notebook on one PC. The public build opens with an empty library. The scratchpad works immediately. No account with an online service is required.

[简体中文](#简体中文) · [Candidate checks](https://github.com/ZhaoBan1124/c-study-workbench/actions/workflows/release.yml) · [Previous downloads](https://github.com/ZhaoBan1124/c-study-workbench/releases)

This is the test branch for the first 3.0 release candidate. The build checks do not publish a GitHub Release or create a tag. Previously published downloads are earlier builds.

### First steps in RC 1

| Goal | Open |
| --- | --- |
| Get started | Select **Take the tour** on first use. Choose **Skip** to go straight to practice. Replay it in **Settings → Quick tour**. |
| Move your work | In **Settings → Backup and restore**, choose **Export encrypted backup**. Save the `.cstudy` file separately and keep its 8–128 character password safe. |
| Restore data | Sign in to the destination account in the same edition. Choose **Restore from a backup**, select your file, enter its password and review the item counts. Confirm replacement only after exporting any current data you need. |
| Resume after an interruption | Choose **Resume** to reopen the last saved activity. An exam keeps its original deadline, including time spent away. |
| Get help | **Settings → About** shows the version, release notes, license, project and feedback links. Choose **Check for updates** to query GitHub. Nothing is sent automatically. |

Backups contain the current account’s preferences, imports, notes, drafts, input, activity and exams. They exclude sign-in passwords, automatic sign-in tokens and other accounts. A forgotten backup password cannot be reset. Restore replaces data in the signed-in account only. It does not merge records or change the account password. Submit any unfinished exam before restoring. Open only your own trusted backups. Encrypted files can be up to 64 MiB.

After an upgrade, each existing account sees the release notes once. The feedback button opens GitHub in the default browser. Check what you write before posting publicly and leave out private files and account details.

### Data choices during an update

During an update, setup detects existing profiles and selects “Keep all accounts and data” by default. The language of the sign-in screen is independent. Each account retains its own language, theme, zoom, frame rate, editor and grading preferences.

Clearing the box opens a confirmation dialog. Type “I CONFIRM DELETION OF ALL ACCOUNTS AND DATA” exactly. After confirming, you can still recheck the box or cancel setup. Choosing “Reset data” permanently removes the accounts shared by preview copies for this Windows user after a successful update. This includes sign-in information, settings, imported libraries and explanations, progress, mistakes, favorites, code, input, notes, exercises, exam history and unsubmitted answers. No backup is created. Source files and separate backups are unaffected. Silent updates keep all data.


## Practice features

- The installer lets you choose **Create a desktop shortcut**. It starts checked for a new installation. Setup remembers the choice when you update or repair the app. Clearing it leaves any existing link in place. You can always launch the installed app from the Start menu.
- Contributors shows the current release stage, the latest three versions and the five most recent commits. Choose All releases for the full timeline or All commits to inspect individual changes. Use the main and test buttons in either the preview or All commits. Both views show the same selection. A branch with no bundled history has an empty list. These controls only change the offline view.

- Press Ctrl+K, choose a category and expand the results with the button next to Close. Use ↑ and ↓ to navigate and Enter to open a result. Restore the window without losing your query.
- Right-click an editor and choose **Save all** to save the current workspace. Right-click an empty area to refresh the current view. **Print** opens a print dialog for the selection or current material.
- Local search works offline. **Search the web** appears only for selected text. It opens Bing in your default browser. Check the text before sending it. Keep personal data out of searches.
- To delete the current local account, open **Profile**, choose **Delete account**, verify the account name, enter the current password and choose **Delete permanently**. This removes the profile and its imported library, settings, drafts, notes, saved items and learning records. You cannot undo deletion. Other accounts and files saved outside the app are unaffected.

Search now recognizes Chinese phrases, pinyin initials, and common typos. Try `zidonghuanhang` or `zdhh` for Word wrap and `caogaoben` for the Notebook. Exact matches take priority over guesses. The installer displays the license scope in the main panel. Display preferences only affect this app.

- Use Ctrl+K to open pages, settings and local material. Search understands pinyin. In the editor, near matches help you navigate, while replacements always require exact text.
- Choose instant feedback for single selections, or grade the answered items in your current set together. Only theory enters Review. Select a ring in Stats to see the day’s lessons and graded attempts.
- Build a mock exam from theory, coding or both. Each section has its own filters and count. All tasks have equal weight. Code is checked against every local case when the whole paper is submitted. Your normal work stays separate. Leave for now keeps the timer running. Select Resume exam when ready.
- Open Coding plans in Learn to edit the notes in a task’s Notes tab. Ctrl+S saves the active field. Word wrap is in the editor toolbar.

## Start on Windows

1. Choose **C-Study-Workbench-v3.0.0-rc.1-Setup-x64.exe** for offline installation. It includes Node.js, the C compiler, the [WebView2 standalone installer](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution) and [.NET Framework 4.8](https://dotnet.microsoft.com/download/dotnet-framework/net48). Windows may request administrator approval or a restart for a missing runtime.
2. Alternatively, if both Windows runtimes are already installed, extract the entire **Windows-x64.zip** to a clean folder and run `CStudyWorkbench.exe`. Keep the files together.
3. Create a local profile. Choose **Open scratchpad** to write a program or **Import library** to add a JSON file. Select the gear to change the language, theme, window size and animation rate. Frame pacing is limited to this app and leaves Windows display settings alone.

In the editor, **Ctrl+Enter** runs your code and **Ctrl+S** saves a draft. Each field has its own undo history. Use **Ctrl+Z** to undo and **Ctrl+Y** or **Ctrl+Shift+Z** to redo. The assist button cycles through completion, completion with usage hints, and off. Enter accepts a suggestion. Tab inserts call syntax when a usage hint appears.

With the cursor in code, notes or test input, press Ctrl+F to find, Ctrl+H to replace, or Ctrl+G to go to a line or a line and column such as 8:4. In the search box, Enter moves forward and Shift+Enter moves back. Esc returns to the field. Undo a bulk replacement in one step.

In code, Ctrl+D duplicates a selection or line. Alt+Shift+Up or Down moves lines. Ctrl+/ toggles line comments and Ctrl+Shift+/ toggles block comments. Shift+Enter inserts a line below, Ctrl+Alt+Enter inserts one above, Ctrl+Alt+I reindents and Ctrl+Shift+K deletes lines. Ctrl+Shift+U changes letter case. Ctrl+R also opens Replace. In notes and test input, Shift+F3 cycles through letter cases. Ctrl+Y always means redo. These shortcuts stay inside the focused editor.

The program uses a loopback service and local SQLite databases. New preview installations store profiles and study data in `%LOCALAPPDATA%\CStudyWorkbenchPreview\profiles`. An existing Demo profile in `%LOCALAPPDATA%\CStudyWorkbenchDemo\profiles` is reused in place if no preview profile exists. The stable directory is separate. The imported content for each account is in `libraries\<profile-id>\library.sqlite3` under that folder. The app uses a separate ID for each account. Existing imports are copied, verified and then removed from the earlier shared table. Deleting a profile also removes its own library. Files chosen for import are never deleted. Exit the app before backing up the entire profiles folder. Repairs keep profiles by default. Uninstalling the program leaves profiles in place. Profile passwords protect access in the app. The local database files are not encrypted. Exported .cstudy files use a separate password. Enable automatic sign-in only on a PC you control.

## Switch profiles

Leave the exam or submit it before signing out or switching profiles. The timer keeps running while you are away. Sign back in before the deadline to continue. Submit your exam before deleting the profile. Let any active run or grading finish. If saving fails, keep the window open and retry. Signing out turns off automatic sign-in. You can review and cancel the action before you leave.

## Manage libraries

Open **Manage libraries** from Home or Profile, or search for it with Ctrl+K. Filter by filename or group and select a name to preview the contents.

Importing the same file with the same items twice does not create a second library. Files with the same name but different items remain separate. Older imports without filenames or dates appear by saved batch, or by group when batch records are unavailable.

The confirmation shows how many items will be removed. Deletion is permanent and clears items unique to the library, including their practice records, favorites and drafts. Shared items, other libraries, other profiles and original files are unaffected. Completed exams keep their scores. Finish any open exam that uses these items first.

## Import local material

Explanations are optional. Before copying the prompt, check **Ask AI to add missing explanations** to request them. Leave it unchecked to keep original explanations and omit missing ones. The app displays “None” when no explanation is provided. This box changes the copied instructions only. Importing stays offline.

Choose Copy AI prompt in the import dialog. Paste it into your AI chat and attach the worksheets, images or answer keys. The prompt asks the AI to solve unanswered questions, check the text against the scans, combine files, remove duplicates and create questions.json. Remove personal information first and share only material you have permission to use. Check the answers, especially those marked “AI-derived, please verify”, before importing the JSON file. The app does not upload your material.

Choose a UTF-8 JSON file up to 8 MiB. This minimal file illustrates the format.

```json
{
  "format": "c-study/v1",
  "items": [
    {
      "id": "palette-01",
      "kind": "choice",
      "group": "Studio",
      "title": "Color labels",
      "prompt": "Which label names a shade of blue?",
      "choices": ["Amber", "Navy", "Coral"],
      "answers": [1],
      "explanation": "Navy is a dark shade of blue."
    }
  ]
}
```

Use a unique `id` of up to 64 ASCII letters, digits, full stops, underscores or hyphens, starting with a letter or digit. All items need `kind`, `group`, `title` and `prompt`. Optional `explanation` and `hints` (an array of strings) are shown as plain text. An import accepts 1 to 2,500 items. Reimporting identical items preserves existing work. If only the explanation was missing, reimporting the same item with that field fills it in without resetting progress. Other ID conflicts cancel the entire batch. Use `explanation` for solution notes. The importer also accepts `analysis`, `解析` or `题目解析`. Use one string per item.

| Kind | Additional fields |
| --- | --- |
| `choice` | `choices` contains 2–26 strings. `answers` holds one zero-based index. |
| `multiple` | Same choices. Use an array of distinct correct indices. Order is ignored. |
| `boolean` | `answers` is `[true]` or `[false]`. |
| `fill` | One array of accepted spellings per blank, for example `[["navy","Navy"],["ink"]]`. Outer spaces are trimmed. Case matters. |
| `lesson` | Optional `example` with a complete C program, `input` and an array of `steps` for a walkthrough. |
| `program` | Include at least one case in `samples` or `tests`. Optional `starter` and `solution` contain C source. |
| `function` | Same case format. Include a `driver` with headers, declarations and `main`. The learner’s function definition follows the driver. |

Each case has an `output` string. Optional fields are `name`, `input` and `alternatives`, an array of other accepted outputs. For instance, `{"input":"2\n","output":"blue\n"}`. Each array can hold up to 48 cases. **Samples** runs the examples. **Run all tests** also runs the separate local cases and updates progress. A missing final newline in nonempty test input is supplied automatically. In custom runs, input is passed as typed. Output comparison normalizes line endings, ignores a single final newline and preserves other whitespace. Set `strictEnd` to `true` to require a terminating newline for nonempty expected output.

The engine compiles C17 with Clang in memory and runs WebAssembly in a child process. It provides standard streams and a small set of runtime calls. Native binaries, host files, networking and subprocesses are unavailable to the C program. The current limits include 16 KiB of submitted source, 64 KiB of input, 64 MiB of WebAssembly linear memory, 128 KiB of combined standard output and error per case, 15 seconds for compilation and 1.2 seconds per case, subject to an overall run budget. This environment is intended for personal exercises. Do not treat it as a general-purpose security boundary.

## Verify a candidate

If you received a candidate package, check its SHA-256 against the supplied manifest before running it. A local RC has no public release tag. Do not use signatures from an earlier release for this package.

~~~powershell
Get-FileHash -LiteralPath '.\C-Study-Workbench-v3.0.0-rc.1-Setup-x64.exe' -Algorithm SHA256
Get-Content -LiteralPath '.\SHA256SUMS.txt'
~~~

[Archived public releases](https://github.com/ZhaoBan1124/c-study-workbench/releases) retain their original verification files. Use the signing identity of the exact workflow and ref for the release you downloaded.

## Build and test

Use a clean Windows x64 checkout, PowerShell 7.2 or later, Node.js 24.22.3, .NET Framework 4.8 with the inbox C# compiler and Microsoft Edge. The first build retrieves public dependencies pinned in the lockfile and `scripts/runtime-pins.json`. The desktop app runs offline after installation.

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm test
npm run test:ui
./scripts/build.ps1
./tests/desktop.ps1 -Native
```

Use `npm start` to try the browser interface with a separate development profile. The test fixtures are synthetic and are excluded from the installer. The source review command checks the project’s approved file list, commit identities and review branch. The read-only workflow checks this candidate on a GitHub-hosted Windows runner. No publication job runs on this branch. The app includes third-party notices in `notices`.

## 简体中文

**C Study Workbench v3.0.0-rc.1** 面向 Windows 10 / 11 x64。当前为候选版，公开仓库仅运行测试检查，不创建正式发布或标签。下载页上的历史版本可按各自清单核验。

公开版默认空题库。已有候选安装包的用户可校验 SHA-256，运行 `C-Study-Workbench-v3.0.0-rc.1-Setup-x64.exe`。便携包需完整解压，在有 .NET Framework 4.8 和 WebView2 的电脑上打开 `CStudyWorkbench.exe`。可先进行自由编程，再导入个人资料。

### RC 1 快速上手

| 想做什么 | 在哪里操作 |
| --- | --- |
| 开始学习 | 首次使用可点“开始引导”或“跳过”。之后随时可从设置中的“使用引导”重新打开。 |
| 导出学习资料 | 在“设置 → 备份与恢复”中选择“导出加密备份”，设置独立的 8 至 128 个字符密码，将 `.cstudy` 文件另存到安全位置。 |
| 恢复到另一台电脑 | 在相同产品中登录目标账号，选择“从备份恢复”，输入备份密码。预览来源和数量，核对将被替换的账号，再勾选确认。 |
| 异常退出后继续 | 选择“继续学习”回到上次保存的位置。未交卷的考试按原截止时间计时。 |
| 查看软件信息 | 在“设置 → 关于软件”中查看版本、更新日志、许可和项目链接。点“检查更新”才会连接 GitHub 查询版本。 |

备份包含当前账号的偏好、导入题库、笔记、草稿、输入、进度与考试，不含账号密码、自动登录凭据或其他账号。备份最大 64 MiB，遗忘备份密码后无法恢复。只打开可信的备份。恢复会替换当前账号的数据，不合并记录，不更改登录密码。恢复前请先交卷，并导出需要保留的数据。

已有账号升级后首次进入显示一次更新说明。反馈按钮只会用默认浏览器打开 GitHub，提交前请核对内容，不要附上账号、备份或私人资料。

### 覆盖安装的数据选择

覆盖安装检测到已有账号和数据时，会显示“账号和数据”。默认勾选“保留全部账号和数据”。语言、主题、缩放、刷新率、编辑器和判分设置按账号保存。登录页的语言独立，切换登录页语言不会改写已有账号的设置。

取消勾选时，必须在弹窗中完整输入“我确认删除全部账号和数据”。点“确认清除”后，仍可重新勾选保留或取消安装。只有选择“更新并清除”并成功更新后，才会永久删除当前 Windows 用户下测试通道共用的所有账号、登录信息、各账号的配置和设置、导入题库与解析、进度、错题、收藏、代码、输入、笔记、练习与考试记录和未交卷答案。不会自动创建备份。原始导入文件和另存的备份不受影响。静默更新保留数据。

题目解析是可选项。勾选“缺少解析时让 AI 补充”再复制提示词，会要求 AI 只补写缺失的解析。不勾选时，缺少解析的题目直接导入并显示“无”。两种模式都保留已有解析。此选项只影响提示词，不会在导入时联网或自动生成内容。
导入文件可使用字符串字段 `explanation`。相同题目可补充原先没有的解析，不重置作答和收藏。导入的数据保存在当前账号的独立题库目录中，其他账号看不到。删除账号会清理它的题库文件，不触碰原始 JSON 或其他账号。迁移时复制整个 `profiles` 文件夹。

- 首次安装时默认勾选“创建桌面快捷方式”。取消勾选仍可从开始菜单打开。修复或更新时会记住选择，已有快捷方式不会因取消勾选而被删除。
- “开发者”页显示版本阶段、最近三个版本和五次提交。点“全部版本”查看完整路线，点“全部提交”查看文件变化。预览和全部提交均可在 main、test 之间切换。两处同步选择。未收录该分支记录时显示空列表，切换仅改变离线展示。

答题时，先暂离考试或交卷。暂离后可以退出或切换账号，计时仍会继续。请在截止前重新登录原账号继续答题。未交卷时不能删除账号。运行、交卷或评测期间，请先等待操作完成。保存失败时，先保留窗口并重试。 退出或切换后会关闭自动登录。确认前可以取消。

在首页或个人中心打开“题库管理”，也可以按 Ctrl+K 搜“题库管理”。按名称或分组筛选，点题库名展开内容。

同一文件再次导入相同题目不会建立重复题库。同名但题目不同的文件分开列出。早期版本未记录的文件名和时间无法还原，按原批次列出。更早没有批次记录的资料按原分组显示。

删除前会提示受影响的数量。仅属于该题库的题目、练习记录、收藏和草稿会一起删除。共用题目、其他题库、其他账号和原始文件保留。已交卷的考试保留分数。如果未交卷的考试还需要这些题目，请先交卷。删除后无法撤销。

在导入窗口点“复制 AI 提示词”，粘贴到 AI 对话中，附上试卷、截图或答案表即可发送。提示词会要求 AI 先解答缺少答案的题目，再校对、合并去重并生成 questions.json。请先去掉个人信息，只分享有权使用的资料。核对结果，尤其是标有“AI 推导，待核对”的答案，再选择生成的 JSON 文件导入。应用不会替你上传资料。

- 按 Ctrl+K 打开全局搜索，按分类筛选。点击关闭按钮旁的图标放大或还原，保留当前关键词和分类。按 ↑ 或 ↓ 选择，Enter 打开。
- 在编辑区右键选择“保存全部”，可一起保存当前工作区的修改。Ctrl+S 保存当前编辑区。右键点空白处可刷新当前页面。选择“打印”会先打开打印窗口。
- 应用内搜索可离线使用。选中文字后才显示“网页搜索”。点击后通过系统默认浏览器将选中的文字发给必应。请勿发送隐私信息。
- 在个人中心点击“删除账号”，核对账号名，输入当前密码，再点“永久删除账号”。该账号及其导入的题库、设置、学习记录、收藏、草稿和笔记都会一并删除，无法撤销。其他账号和另存到应用外的文件不受影响。

按 Ctrl+K，试试输入 `zidonghuanhang` 或 `zdhh` 直接定位到自动换行，输入 `caogaoben` 打开草稿本。搜索会优先显示直接匹配的内容，也能容忍常见拼写错误。安装首页完整显示署名和许可范围。项目自有代码采用 Apache-2.0，第三方组件继续遵循各自的许可。

先把光标放入代码区、笔记或测试输入。Ctrl+F 查找，Ctrl+H 替换，Ctrl+G 跳到行号或行号:列号。查找框中按 Enter 或 Shift+Enter 查找下一处或上一处，Esc 返回。全部替换可以一步撤销。

编写代码时，Ctrl+D 复制当前行或所选文字，Alt+Shift+↑/↓ 移动代码行，Ctrl+/ 切换行注释，Ctrl+Shift+/ 切换块注释。Shift+Enter 在下方另起一行，Ctrl+Alt+Enter 在上方插行。Ctrl+Alt+I 调整缩进，Ctrl+Shift+K 删除行，Ctrl+Shift+U 切换大小写。也可用 Ctrl+R 替换。输入区和笔记中，Shift+F3 切换英文大小写。Ctrl+Y 始终用于重做。

公开版默认空题库。无网络安装请选择带 `Setup-x64.exe` 的离线安装包。已有 WebView2 和 .NET Framework 4.8 的电脑也可完整解压 ZIP，再运行 `CStudyWorkbench.exe`。首次使用时可选择简体中文并创建本机账号。

- 点击“自由编程”即可从空白编辑器开始。按 Ctrl+Enter 运行，Ctrl+Z 撤销，Ctrl+Y 或 Ctrl+Shift+Z 重做。代码、测试输入和笔记分开记录。
- 点击“导入题库”选择符合上方格式的 UTF-8 JSON 文件。每份资料最多 8 MiB，最多 2,500 条。选项编号从 0 开始，`samples` 存放样例，`tests` 存放本地用例。导入只在本机进行。
- 模考可分别勾选理论和编程范围，提交试卷或到时统一判分。暂离不暂停计时，返回后选择继续考试。程序试错不会进入错题本。
- 练习可即时或统一判分。点统计页的环图查看每日明细。基础学习的编程构思和对应草稿本同步，换行按钮位于编辑器中。按 Ctrl+K 可搜索题目、设置、页面和课程，也支持拼音。
- 新装候选版资料位于 `%LOCALAPPDATA%\CStudyWorkbenchPreview\profiles`。若没有该目录且本机已有 Demo 账号，则继续使用 `%LOCALAPPDATA%\CStudyWorkbenchDemo\profiles`。请关闭程序后再备份完整目录。本地数据库没有加密，导出的 .cstudy 文件另有密码保护，不要在共用电脑上启用自动登录。
- 下载核验方法见上方说明。签名用于核实发布来源和文件完整性，不能代替安全检查，也不表示 Windows 已验证发布者。

## License

© 2026 ZhaoBan · C Study Workbench

Original project software is licensed under [Apache-2.0](LICENSE). See [NOTICE](NOTICE) and [third-party notices](THIRD_PARTY_NOTICES.md) for attribution, license boundaries and Windows distribution details. This license does not change the terms of third-party components, imported study materials, personal data or trademarks.

项目自有软件采用 Apache-2.0。第三方组件、标识、用户导入的资料和个人内容保留原有权利与使用条件。
