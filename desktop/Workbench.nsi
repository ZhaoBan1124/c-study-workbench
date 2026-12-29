Unicode True
ManifestDPIAware true
ManifestDPIAwareness PerMonitorV2
RequestExecutionLevel user
SetCompressor zlib
SetCompress force
CRCCheck force
XPStyle on
SetFont "Microsoft YaHei UI" 9
!include "nsDialogs.nsh"
!include "WinMessages.nsh"
AutoCloseWindow true
!include "LogicLib.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "FileFunc.nsh"
!define PRODUCT "C Study Workbench"
!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\CStudyWorkbenchDemo"
Name "${PRODUCT}"
BrandingText "v${VERSION} · x64"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs"
Icon "${BUILD}\Workbench.ico"
UninstallIcon "${BUILD}\Workbench.ico"
VIProductVersion "3.0.0.2"
VIAddVersionKey /LANG=1033 "ProductName" "${PRODUCT}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1033 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1033 "FileDescription" "C Study Workbench offline installer"
VIAddVersionKey /LANG=1033 "LegalCopyright" "© 2026 ZhaoBan · C Study Workbench"
VIAddVersionKey /LANG=2052 "ProductName" "${PRODUCT}"
VIAddVersionKey /LANG=2052 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "FileDescription" "C Study Workbench 离线安装程序"
VIAddVersionKey /LANG=2052 "LegalCopyright" "© 2026 ZhaoBan · C Study Workbench"
VIAddVersionKey /LANG=2052 "Comments" "Apache-2.0 · 项目自有软件"
VIAddVersionKey /LANG=1033 "Comments" "Apache-2.0 · original software"
Page custom Welcome
Page custom ChooseLocation AcceptLocation
Page custom DataOptions DataLeave
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
LoadLanguageFile "${NSISDIR}\Contrib\Language files\English.nlf"
LoadLanguageFile "${NSISDIR}\Contrib\Language files\SimpChinese.nlf"
LangString intro ${LANG_ENGLISH} "Install or repair the offline app for this Windows account."
LangString intro ${LANG_SIMPCHINESE} "为当前 Windows 用户离线安装或修复，默认保留账号和数据。"
LangString content ${LANG_ENGLISH} "72 lessons, 433 questions and a local C17 compiler"
LangString content ${LANG_SIMPCHINESE} "内置 72 课、433 道题和本地 C17 编译器"
LangString shortcut ${LANG_ENGLISH} "Create a desktop shortcut"
LangString shortcut ${LANG_SIMPCHINESE} "创建桌面快捷方式"
LangString noShortcut ${LANG_ENGLISH} "Could not create a desktop shortcut. Open the app from the Start menu."
LangString noShortcut ${LANG_SIMPCHINESE} "无法创建桌面快捷方式。请从开始菜单打开应用。"
LangString leave ${LANG_ENGLISH} "Uninstall the app? Your local library, profiles and history will stay on this computer."
LangString leave ${LANG_SIMPCHINESE} "卸载程序？本机题库、账号与学习记录将保留。"
LangString failure ${LANG_ENGLISH} "Installation could not finish. Check the installation folder, close any open Workbench windows and retry."
LangString failure ${LANG_SIMPCHINESE} "安装未完成。请检查目录和可用空间，关闭正在运行的 Workbench 后重试。"
LangString reboot ${LANG_ENGLISH} "Restart Windows before opening the app."
LangString reboot ${LANG_SIMPCHINESE} "请在重启 Windows 后打开应用。"
LangString use64 ${LANG_ENGLISH} "Windows 10 or 11 x64 is required."
LangString use64 ${LANG_SIMPCHINESE} "需要 Windows 10 或 11 x64。"
LangString scope ${LANG_ENGLISH} "Original software only. Other rights reserved."
LangString scope ${LANG_SIMPCHINESE} "仅适用于自有代码，题库和第三方资源保留原有权利。"
LangString space ${LANG_ENGLISH} "Space required"
LangString space ${LANG_SIMPCHINESE} "所需空间"
UninstallText "$(leave)"
Var testOnly
Var needsNet
Var needsWeb
Var restart
Var profileDir
Var earlierShortcut
Var makeShortcut
Var createdShortcut
Var shortcutBox
Var logoHandle
Var headingFace
!macro fail msg code
  MessageBox MB_OK|MB_ICONEXCLAMATION "${msg} (${code})" /SD IDOK
  SetErrorLevel ${code}
  Quit
!macroend
Var clearData
Var keepDataBox
Var dataStatus
LangString dataNext ${LANG_SIMPCHINESE} "下一步"
LangString dataNext ${LANG_ENGLISH} "Next"
LangString dataHeading ${LANG_SIMPCHINESE} "账号和数据"
LangString dataHeading ${LANG_ENGLISH} "Accounts and data"
LangString dataKeep ${LANG_SIMPCHINESE} "保留全部账号和数据（推荐）"
LangString dataKeep ${LANG_ENGLISH} "Keep all accounts and data (recommended)"
LangString dataAction ${LANG_SIMPCHINESE} "更新并清除"
LangString dataAction ${LANG_ENGLISH} "Reset data"
LangString dataSave ${LANG_SIMPCHINESE} "更新并保留"
LangString dataSave ${LANG_ENGLISH} "Keep data"
LangString dataDetails ${LANG_SIMPCHINESE} "• 全部账号、登录信息及各账号的语言、显示、编辑和判分设置$\r$\n• 导入题库与解析、学习进度、练习记录、错题、收藏和笔记$\r$\n• 代码草稿、测试输入、考试、未交卷答案及账号内备份"
LangString dataDetails ${LANG_ENGLISH} "• All accounts, sign-ins, language, display and editor preferences$\r$\n• Imports, explanations, progress, attempts, mistakes, favorites and notes$\r$\n• Code, test input, exams, pending answers and internal backups"
LangString dataScope ${LANG_SIMPCHINESE} "仅影响当前 Windows 用户下测试通道共用的账号和数据。"
LangString dataScope ${LANG_ENGLISH} "All preview copies for this Windows user share this data."
LangString dataSeparate ${LANG_SIMPCHINESE} "原始导入文件和另存的备份不受影响。"
LangString dataSeparate ${LANG_ENGLISH} "Original files and separate backups are not affected."
LangString dataSafe ${LANG_SIMPCHINESE} "默认保留。取消勾选需要输入确认文字。"
LangString dataSafe ${LANG_ENGLISH} "Kept by default. Clearing this box requires typed confirmation."
LangString dataWarning ${LANG_SIMPCHINESE} "更新成功后永久删除以上数据。不会创建备份，操作无法撤销。"
LangString dataWarning ${LANG_ENGLISH} "Setup will permanently delete this data after updating. No backup will be made."
LangString dataBusy ${LANG_SIMPCHINESE} "暂时无法确认数据状态。已恢复勾选，请关闭应用并检查数据文件后重试。"
LangString dataBusy ${LANG_ENGLISH} "Could not check the data. Keep is selected again. Close the app and check your files before retrying."
LangString dataNotCleared ${LANG_SIMPCHINESE} "程序已更新，未清除个人数据。请关闭应用，检查文件是否被占用或发生变化，再运行安装程序。"
LangString dataNotCleared ${LANG_ENGLISH} "The app was updated. Your data was kept. Close the app, check for changes or files in use, then run setup again."
LangString dataCheck ${LANG_SIMPCHINESE} "程序已更新，但未能确认清除结果。请检查数据目录，再决定是否重试。"
LangString dataCheck ${LANG_ENGLISH} "The app was updated, but setup could not verify the reset. Check your data folder before retrying."

Var pathEdit
Var pathPreview
Var inputDir
Var parentEntry
Var locationValid
LangString resolved ${LANG_SIMPCHINESE} "实际安装位置"
LangString resolved ${LANG_ENGLISH} "Install to"
Var pathInfo
Var pathHint
Var previousDir
Var pathRoot
Var localMode
Var foundAccounts
Var canManage
LangString firstUse ${LANG_SIMPCHINESE} "首次安装，没有需要保留的旧数据。"
LangString firstUse ${LANG_ENGLISH} "First installation. There is no earlier data to keep."
LangString emptyProfile ${LANG_SIMPCHINESE} "未检测到已有账号数据，此选项不可用。"
LangString emptyProfile ${LANG_ENGLISH} "No existing account data was found. This option is unavailable."
LangString sharedKeep ${LANG_SIMPCHINESE} "新目录安装将保留本机已有账号，无法在此清除。"
LangString sharedKeep ${LANG_ENGLISH} "A new installation always keeps existing accounts."
Var chosenPath
Var pathStatus
Var browseBtn
Var originalBtn
Var restoreBtn
Var pathTitle
Var selectionState
LangString choosePath ${LANG_SIMPCHINESE} "选择安装目录"
LangString choosePath ${LANG_ENGLISH} "Installation folder"
LangString pickNext ${LANG_SIMPCHINESE} "下一步可更改安装目录。"
LangString pickNext ${LANG_ENGLISH} "Change the installation folder in the next step."
LangString pathHelp ${LANG_SIMPCHINESE} "选择父目录，安装时会新建 C Study Workbench 文件夹。"
LangString pathHelp ${LANG_ENGLISH} "Choose a parent folder for C Study Workbench."
LangString browsePath ${LANG_SIMPCHINESE} "浏览…"
LangString browsePath ${LANG_ENGLISH} "Browse…"
LangString restorePath ${LANG_SIMPCHINESE} "默认目录"
LangString restorePath ${LANG_ENGLISH} "Default"
LangString previousPath ${LANG_SIMPCHINESE} "原安装目录"
LangString previousPath ${LANG_ENGLISH} "Current folder"
LangString newInstall ${LANG_SIMPCHINESE} "安装"
LangString newInstall ${LANG_ENGLISH} "Install"
LangString repairLabel ${LANG_SIMPCHINESE} "更新或修复"
LangString repairLabel ${LANG_ENGLISH} "Update or repair"
LangString dataAvailable ${LANG_SIMPCHINESE} "检测到已有账号数据。下一步可选择是否保留全部账号和数据。"
LangString dataAvailable ${LANG_ENGLISH} "An account database was found. Review data retention in the next step."
LangString dataFolder ${LANG_SIMPCHINESE} "使用所选目录下的学习数据。原程序文件保留，账号和进度默认保留。"
LangString dataFolder ${LANG_ENGLISH} "Use the study data in this folder. Original files will stay. Accounts are kept by default."
LangString dataShared ${LANG_SIMPCHINESE} "保留当前 Windows 用户已有的学习数据。更改安装目录不会移动或清除账号。"
LangString dataShared ${LANG_ENGLISH} "Local data will stay. Changing the app folder will not move or delete your accounts."
LangString noAccounts ${LANG_SIMPCHINESE} "未检测到旧数据。下一步将显示安装确认。"
LangString noAccounts ${LANG_ENGLISH} "No account data found. Review the installation in the next step."
LangString badLocation ${LANG_SIMPCHINESE} "请选择有效的本地目录，例如 D:\应用。实际安装位置最长 170 个字符，不能使用特殊设备名。"
LangString badLocation ${LANG_ENGLISH} "Choose a local directory such as D:\Apps. Avoid reserved names. The full installation path must fit in 170 characters."
LangString unrelatedFolder ${LANG_SIMPCHINESE} "实际安装位置已被其他文件占用，请选择其他父目录。"
LangString unrelatedFolder ${LANG_ENGLISH} "The destination already contains other files. Choose another parent folder."
LangString busyFolder ${LANG_SIMPCHINESE} "请先保存学习内容并正常关闭正在使用此目录的应用，然后重试。"
LangString busyFolder ${LANG_ENGLISH} "Save your work and close the app using this folder before trying again."
LangString writeFailure ${LANG_SIMPCHINESE} "无法写入此位置。请检查目录权限、可用空间或改用其他本地目录。"
LangString writeFailure ${LANG_ENGLISH} "This folder is unavailable. Check permissions and free space or choose a different local folder."
LangString localOnly ${LANG_SIMPCHINESE} "仅影响所选文件夹中的所有账号与学习数据。"
LangString localOnly ${LANG_ENGLISH} "Applies to the accounts and study data in the selected folder."

; Read the installation marker, never a learner's records. Changing the path
; invalidates a previous reset decision, even if the user navigates back.
Var moveMode
Var copyOld
Var oldApp
Var moveChoice
Var sourceList
Var moveHint
Var moveCount
Var legacyRegistration
Var lastKnown
Var movePreview
LangString moveTitle ${LANG_SIMPCHINESE} "迁移旧安装数据"
LangString moveTitle ${LANG_ENGLISH} "Move your data"
LangString moveSource ${LANG_SIMPCHINESE} "原安装目录"
LangString moveSource ${LANG_ENGLISH} "Previous installation"
LangString moveCheck ${LANG_SIMPCHINESE} "迁移全部账号和学习数据（推荐）"
LangString moveCheck ${LANG_ENGLISH} "Copy all accounts and study data (recommended)"
LangString moveDetails ${LANG_SIMPCHINESE} "复制账号、设置、导入题库、笔记、代码、学习和考试记录。旧资料会保留，首次打开需重新登录。"
LangString moveDetails ${LANG_ENGLISH} "Copy profiles, settings, imports, notes, code, progress and exams. Originals stay in place. Sign in again after setup."
LangString moveSkip ${LANG_SIMPCHINESE} "新安装将从空账号开始。原目录和旧账号数据不变。"
LangString moveSkip ${LANG_ENGLISH} "Start with no accounts. Your previous installation and data will stay intact."
LangString moveGo ${LANG_SIMPCHINESE} "迁移并安装"
LangString moveGo ${LANG_ENGLISH} "Copy and install"
LangString moveFresh ${LANG_SIMPCHINESE} "全新安装"
LangString moveFresh ${LANG_ENGLISH} "Install fresh"
LangString moveOffer ${LANG_SIMPCHINESE} "下一步可从已有安装迁移账号和学习数据。"
LangString moveOffer ${LANG_ENGLISH} "You can copy data from an existing installation in the next step."
LangString moveFailed ${LANG_SIMPCHINESE} "未能迁移。请保存并关闭旧程序，确认原账号数据正常、目标目录为空且可写。源数据未删除。"
LangString moveFailed ${LANG_ENGLISH} "Cannot copy the data. Close the old app and check the source, free space and destination. No original data was deleted."

; Check only previous product locations. Never search the computer for databases.
Function OfferSource
  Pop $5
  ${If} $5 == ""
  ${OrIf} $5 == $chosenPath
    Return
  ${EndIf}
  StrCpy $6 ""
  ${If} ${FileExists} "$5\CStudy.install"
  ${AndIf} ${FileExists} "$5\C语言复习.exe"
  ${AndIf} ${FileExists} "$5\程序\."
     ClearErrors
     FileOpen $7 "$5\CStudy.install" r
     ${IfNot} ${Errors}
       FileRead $7 $8
       FileClose $7
       ${If} $8 == "CStudy.Demo.Desktop.x64"
          StrCpy $6 "$5\学习数据"
       ${EndIf}
     ${EndIf}
  ${EndIf}
  ${If} $6 == ""
  ${AndIf} ${FileExists} "$5\Workbench.install"
     ClearErrors
     FileOpen $7 "$5\Workbench.install" r
     ${IfNot} ${Errors}
       FileRead $7 $8
       FileClose $7
       ${If} $8 == "CStudyWorkbench-Demo-x64-v1"
          StrCpy $6 $pathRoot
          ${If} ${FileExists} "$5\Workbench.profile"
             StrCpy $6 "$5\学习数据"
          ${EndIf}
       ${EndIf}
     ${EndIf}
  ${EndIf}
  ${If} $6 == ""
    Return
  ${EndIf}
  ${IfNot} ${FileExists} "$6\账号.sqlite3"
  ${AndIfNot} ${FileExists} "$6\workbench.sqlite3"
    Return
  ${EndIf}
  ${If} $sourceList != ""
    SendMessage $sourceList ${CB_FINDSTRINGEXACT} -1 "STR:$5" $7
    ${If} $7 != -1
      Return
    ${EndIf}
    ${NSD_CB_AddString} $sourceList "$5"
  ${EndIf}
  IntOp $moveCount $moveCount + 1
FunctionEnd
Function FindSources
  StrCpy $moveCount 0
  Push "$previousDir"
  Call OfferSource
  Push "$lastKnown"
  Call OfferSource
  Push "$legacyRegistration"
  Call OfferSource
  Push "$EXEDIR"
  Call OfferSource
  Push "$DESKTOP\C语言复习"
  Call OfferSource
FunctionEnd
Function MoveSummary
  ${NSD_GetText} $sourceList $oldApp
  ${NSD_GetState} $moveChoice $copyOld
  GetDlgItem $0 $HWNDPARENT 1
  ${If} $copyOld == 1
    EnableWindow $sourceList 1
    ${NSD_SetText} $moveHint "$(moveDetails)"
    SendMessage $0 ${WM_SETTEXT} 0 "STR:$(moveGo)"
  ${Else}
    EnableWindow $sourceList 0
    ${NSD_SetText} $moveHint "$(moveSkip)"
    SendMessage $0 ${WM_SETTEXT} 0 "STR:$(moveFresh)"
  ${EndIf}
FunctionEnd
Function ChangeMove
  Pop $0
  Call MoveSummary
FunctionEnd
LangString compareFolders ${LANG_SIMPCHINESE} "查看完整路径"
LangString compareFolders ${LANG_ENGLISH} "Show full paths"
Function ShowFolders
  Pop $0
  Call MoveSummary
  MessageBox MB_OK|MB_ICONINFORMATION "$(moveSource)$\r$\n$oldApp$\r$\n$\r$\n$(resolved)$\r$\n$INSTDIR"
FunctionEnd
Function MovePage
  StrCpy $moveMode 1
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    !insertmacro fail "$(failure)" 13
  ${EndIf}
  ${NSD_CreateLabel} 2% 1u 60% 17u "$(moveTitle)"
  Pop $1
  CreateFont $2 "Microsoft YaHei UI" 13 700
  SendMessage $1 ${WM_SETFONT} $2 1
  SetCtlColors $1 0x1C52CD transparent
  ${NSD_CreateButton} 64% 1u 34% 16u "$(compareFolders)"
  Pop $1
  ${NSD_OnClick} $1 ShowFolders
  ${NSD_CreateLabel} 2% 20u 96% 11u "$(moveSource)"
  Pop $1
  ${NSD_CreateDropList} 2% 31u 96% 70u ""
  Pop $sourceList
  Call FindSources
  SendMessage $sourceList ${CB_SETCURSEL} 0 0
  ${NSD_CreateLabel} 2% 48u 96% 11u "$(resolved)"
  Pop $1
  nsDialogs::CreateControl EDIT "${DEFAULT_STYLES}|${WS_TABSTOP}|${ES_MULTILINE}|${ES_AUTOVSCROLL}|${ES_READONLY}|${WS_VSCROLL}" 0 2% 60u 96% 26u ""
  Pop $movePreview
  ${NSD_SetText} $movePreview "$INSTDIR"
  StrLen $2 $INSTDIR
  SendMessage $movePreview ${EM_SETSEL} $2 $2
  SendMessage $movePreview ${EM_SCROLLCARET} 0 0
  ${NSD_CreateCheckbox} 2% 88u 96% 13u "$(moveCheck)"
  Pop $moveChoice
  ${NSD_Check} $moveChoice
  ${NSD_OnClick} $moveChoice ChangeMove
  ${NSD_OnChange} $sourceList ChangeMove
  ${NSD_CreateLabel} 2% 103u 96% 26u ""
  Pop $moveHint
  SetCtlColors $moveHint 0x48566D transparent
  Call MoveSummary
  nsDialogs::Show
FunctionEnd
Function DataLeave
  ${If} $moveMode == 1
     Call MoveSummary
     ${If} $copyOld == 1
       nsExec::ExecToStack '"$PLUGINSDIR\Install.exe" --check-move "$oldApp" "$INSTDIR"'
       Pop $0
       Pop $1
       ${If} $0 != "0"
         MessageBox MB_OK|MB_ICONEXCLAMATION "$(moveFailed)"
         Abort
       ${EndIf}
     ${EndIf}
  ${EndIf}
FunctionEnd

Function DetectProfile
  StrCpy $localMode 0
  StrCpy $foundAccounts 0
  StrCpy $selectionState 0
  StrCpy $profileDir $pathRoot
  ${If} ${FileExists} "$chosenPath\Workbench.install"
    StrCpy $selectionState 1
  ${EndIf}
  ${If} ${FileExists} "$chosenPath\CStudy.install"
  ${AndIf} ${FileExists} "$chosenPath\C语言复习.exe"
  ${AndIf} ${FileExists} "$chosenPath\程序\."
    ClearErrors
    FileOpen $3 "$chosenPath\CStudy.install" r
    ${IfNot} ${Errors}
      FileRead $3 $4
      FileClose $3
      ${If} $4 == "CStudy.Demo.Desktop.x64"
        StrCpy $localMode 1
        StrCpy $selectionState 1
        StrCpy $profileDir "$chosenPath\学习数据"
      ${EndIf}
    ${EndIf}
  ${EndIf}
  ${If} ${FileExists} "$chosenPath\Workbench.profile"
  ${OrIf} $selectionState = 0
    StrCpy $localMode 1
    StrCpy $profileDir "$chosenPath\学习数据"
  ${EndIf}
  ${If} ${FileExists} "$profileDir\账号.sqlite3"
    StrCpy $foundAccounts 1
  ${ElseIf} ${FileExists} "$profileDir\workbench.sqlite3"
    StrCpy $foundAccounts 1
  ${EndIf}
FunctionEnd
Function ResolveDestination
  StrCpy $locationValid 0
  StrCpy $chosenPath ""
  StrCpy $2 $inputDir 2 1
  StrCpy $3 $inputDir 3
  ${If} $2 != ":\"
    Return
  ${EndIf}
  System::Call 'kernel32::GetDriveTypeW(w r3) i.r4'
  ${If} $4 != 2
  ${AndIf} $4 != 3
  ${AndIf} $4 != 6
    Return
  ${EndIf}
  StrCpy $chosenPath $inputDir
  trim_backslash:
    StrCpy $3 $chosenPath 1 -1
    ${If} $3 == "\"
      StrCpy $chosenPath $chosenPath -1
      Goto trim_backslash
    ${EndIf}
  StrLen $3 $chosenPath
  ${If} $3 == 2
    StrCpy $chosenPath "$chosenPath\${PRODUCT}"
  ${Else}
    ${GetFileName} "$chosenPath" $2
    ${If} $2 != "${PRODUCT}"
    ${AndIfNot} ${FileExists} "$chosenPath\Workbench.install"
    ${AndIfNot} ${FileExists} "$chosenPath\CStudy.install"
      StrCpy $chosenPath "$chosenPath\${PRODUCT}"
    ${EndIf}
  ${EndIf}
  StrCpy $locationValid 1
FunctionEnd
Function PathInfo
  StrCpy $clearData 0
  StrCpy $canManage 0
  ${NSD_GetText} $pathEdit $inputDir
  Call ResolveDestination
  ${NSD_SetText} $pathPreview $chosenPath
  StrLen $2 $chosenPath
  SendMessage $pathPreview ${EM_SETSEL} $2 $2
  SendMessage $pathPreview ${EM_SCROLLCARET} 0 0
  StrCpy $pathStatus "$(noAccounts)"
  StrCpy $1 "$(dataNext)"
  ${If} $locationValid = 0
    StrCpy $pathStatus "$(pathHelp)"
  ${Else}
    Call DetectProfile
    ${If} $foundAccounts = 1
      ${If} $selectionState = 1
        StrCpy $1 "$(dataNext)"
        StrCpy $pathStatus "$(dataAvailable)"
        StrCpy $lastKnown $chosenPath
        StrCpy $moveCount 1
        ${If} $localMode = 1
          StrCpy $pathStatus "$(dataFolder)"
        ${EndIf}
      ${Else}
        StrCpy $pathStatus "$(dataShared)"
      ${EndIf}
    ${EndIf}
  ${EndIf}
  ${If} $locationValid = 1
  ${AndIf} $selectionState = 0
  ${AndIf} $foundAccounts = 0
  ${AndIf} $moveCount > 0
     StrCpy $pathStatus "$(moveOffer)"
  ${EndIf}
  ${NSD_SetText} $pathInfo $pathStatus
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:$1"
FunctionEnd
Function ChangedPath
  Pop $0
  Call PathInfo
FunctionEnd
Function SetLocation
  ${NSD_SetText} $pathEdit $inputDir
  StrLen $2 $inputDir
  SendMessage $pathEdit ${EM_SETSEL} $2 $2
  SendMessage $pathEdit ${EM_SCROLLCARET} 0 0
  Call PathInfo
FunctionEnd
Function BrowseLocation
  Pop $0
  ${NSD_GetText} $pathEdit $inputDir
  nsDialogs::SelectFolderDialog "$(choosePath)" "$inputDir"
  Pop $0
  ${If} $0 != error
  ${AndIf} $0 != ""
    StrCpy $inputDir $0
    Call SetLocation
  ${EndIf}
FunctionEnd
Function DefaultLocation
  Pop $0
  StrCpy $inputDir "$LOCALAPPDATA\Programs"
  Call SetLocation
FunctionEnd
Function CurrentLocation
  Pop $0
  StrCpy $inputDir $previousDir
  Call SetLocation
FunctionEnd
Function ChooseLocation
  StrCpy $clearData 0
  StrCpy $copyOld 0
  StrCpy $moveMode 0
  StrCpy $canManage 0
  StrCpy $sourceList ""
  StrCpy $chosenPath ""
  Call FindSources
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File "/oname=Install.exe" "${BUILD}\Install.exe"
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    !insertmacro fail "$(failure)" 13
  ${EndIf}
  ${NSD_CreateLabel} 2% 1u 43% 17u "$(choosePath)"
  Pop $pathTitle
  CreateFont $headingFace "Microsoft YaHei UI" 13 700
  SendMessage $pathTitle ${WM_SETFONT} $headingFace 1
  SetCtlColors $pathTitle 0x1C52CD transparent
  ${NSD_CreateLabel} 2% 20u 96% 14u "$(pathHelp)"
  Pop $pathHint
  SetCtlColors $pathHint 0x48566D transparent
  nsDialogs::CreateControl EDIT "${DEFAULT_STYLES}|${WS_TABSTOP}|${ES_MULTILINE}|${ES_AUTOVSCROLL}|${WS_VSCROLL}" "${WS_EX_CLIENTEDGE}" 2% 36u 74% 27u ""
  Pop $pathEdit
  SendMessage $pathEdit ${EM_SETLIMITTEXT} 512 0
  ${NSD_CreateButton} 78% 39u 20% 20u "$(browsePath)"
  Pop $browseBtn
  ${NSD_OnClick} $browseBtn BrowseLocation
  ${If} $previousDir == ""
    ${NSD_CreateButton} 75% 1u 23% 16u "$(restorePath)"
  ${Else}
    ${NSD_CreateButton} 45% 1u 21% 16u "$(restorePath)"
  ${EndIf}
  Pop $restoreBtn
  ${NSD_OnClick} $restoreBtn DefaultLocation
  ${If} $previousDir != ""
    ${NSD_CreateButton} 68% 1u 30% 16u "$(previousPath)"
    Pop $originalBtn
    ${NSD_OnClick} $originalBtn CurrentLocation
  ${EndIf}
  ${NSD_CreateLabel} 2% 64u 96% 12u "$(resolved)"
  Pop $0
  SetCtlColors $0 0x263A62 transparent
  nsDialogs::CreateControl EDIT "${DEFAULT_STYLES}|${WS_TABSTOP}|${ES_MULTILINE}|${ES_AUTOVSCROLL}|${ES_READONLY}|${WS_VSCROLL}" 0 2% 77u 96% 26u ""
  Pop $pathPreview
  ${NSD_CreateLabel} 2% 105u 96% 24u ""
  Pop $pathInfo
  SetCtlColors $pathInfo 0x2855AF transparent
  StrCpy $inputDir $parentEntry
  Call SetLocation
  ${NSD_OnChange} $pathEdit ChangedPath
  ; Multiline edit boxes may not notify Windows when a path is pasted by a tool.
  GetFunctionAddress $0 CheckEdit
  nsDialogs::CreateTimer $0 180
  nsDialogs::Show
FunctionEnd
Function CheckEdit
  ${NSD_GetText} $pathEdit $9
  ${If} $9 != $inputDir
    Call PathInfo
  ${EndIf}
FunctionEnd
Function AcceptLocation
  ${NSD_GetText} $pathEdit $inputDir
  Call ResolveDestination
  StrCmp $locationValid 1 0 invalid
  StrCpy $clearData 0
  StrCpy $2 0
  validate_char:
    StrCpy $3 $chosenPath 1 $2
    StrCmp $3 "" end_check
    StrCmp $3 "$\r" invalid
    StrCmp $3 "$\n" invalid
    StrCmp $3 '"' invalid
    IntOp $2 $2 + 1
    Goto validate_char
  end_check:
    StrCpy $3 $chosenPath 1 -1
    ${If} $3 == "\"
      StrCpy $chosenPath $chosenPath -1
      Goto end_check
    ${EndIf}
    StrLen $2 $chosenPath
    IntCmp $2 4 check_location invalid check_location
  check_location:
    nsExec::ExecToStack '"$PLUGINSDIR\Install.exe" --check "$chosenPath"'
    Pop $0
    Pop $1
    ${If} $0 == "0"
      StrCpy $INSTDIR "$chosenPath"
      StrCpy $parentEntry $inputDir
      Call DetectProfile
      Return
    ${ElseIf} $0 == "23"
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(unrelatedFolder)"
    ${ElseIf} $0 == "22"
      Goto invalid
    ${ElseIf} $0 == "24"
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(busyFolder)"
    ${Else}
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(writeFailure)"
    ${EndIf}
    Abort
  invalid:
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(badLocation)"
    Abort
FunctionEnd

Function DataStatusText
    GetDlgItem $0 $HWNDPARENT 1
    ${If} $canManage != 1
        StrCpy $clearData 0
        StrCpy $2 "$(newInstall)"
        StrCpy $3 "$(firstUse)"
        ${If} $selectionState == 1
            StrCpy $2 "$(repairLabel)"
            StrCpy $3 "$(emptyProfile)"
        ${ElseIf} $foundAccounts == 1
            StrCpy $3 "$(sharedKeep)"
        ${EndIf}
        SetCtlColors $dataStatus 0x48566D transparent
        ${NSD_SetText} $dataStatus $3
        SendMessage $0 ${WM_SETTEXT} 0 "STR:$2"
        Return
    ${EndIf}
    ${If} $clearData == 1
        SetCtlColors $dataStatus 0xA82C2C transparent
        ${NSD_SetText} $dataStatus "$(dataWarning)"
        SendMessage $0 ${WM_SETTEXT} 0 "STR:$(dataAction)"
    ${Else}
        SetCtlColors $dataStatus 0x48566D transparent
        ${NSD_SetText} $dataStatus "$(dataSafe)"
        SendMessage $0 ${WM_SETTEXT} 0 "STR:$(dataSave)"
    ${EndIf}
FunctionEnd
Function DataChanged
    Pop $0
    StrCpy $clearData 0
    StrCmp $canManage "1" 0 blockedChange
    ${NSD_GetState} $keepDataBox $1
    ${If} $1 == 0
        StrCpy $2 2
        ClearErrors
        ExecWait '"$PLUGINSDIR\ProfileData.exe" review "$INSTDIR" "$LANGUAGE" "$HWNDPARENT"' $2
        ${If} $2 == 0
        ${AndIfNot} ${Errors}
            StrCpy $clearData 1
        ${Else}
            ${NSD_Check} $keepDataBox
            ${If} $2 != 1
                MessageBox MB_OK|MB_ICONEXCLAMATION "$(dataBusy)" /SD IDOK
            ${EndIf}
        ${EndIf}
    ${EndIf}
    blockedChange:
    Call DataStatusText
FunctionEnd
Function DataOptions
    StrCpy $clearData 0
    StrCpy $copyOld 0
    StrCpy $moveMode 0
    StrCpy $sourceList ""
    IfSilent nodata
    StrCpy $chosenPath $INSTDIR
    Call DetectProfile
    StrCpy $canManage 0
    ${If} $selectionState = 0
    ${AndIf} $foundAccounts = 0
       Call FindSources
       ${If} $moveCount > 0
         Call MovePage
         Return
       ${EndIf}
    ${EndIf}
    ${If} $selectionState == 1
    ${AndIf} $foundAccounts == 1
        StrCpy $canManage 1
    ${EndIf}
    InitPluginsDir
    SetOutPath "$PLUGINSDIR"
    File "/oname=ProfileData.exe" "${BUILD}\ProfileData.exe"
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
        Abort
    ${EndIf}
    ${NSD_CreateLabel} 2% 1u 96% 18u "$(dataHeading)"
    Pop $1
    CreateFont $2 "Microsoft YaHei UI" 13 700
    SendMessage $1 ${WM_SETFONT} $2 1
    SetCtlColors $1 0x1C52CD transparent
    StrCpy $2 "$(dataScope)"
    ${If} $localMode = 1
      StrCpy $2 "$(localOnly)"
    ${EndIf}
    ${NSD_CreateLabel} 2% 21u 96% 13u "$2"
    Pop $1
    ${NSD_CreateLabel} 2% 39u 96% 36u "$(dataDetails)"
    Pop $1
    ${NSD_CreateLabel} 2% 76u 96% 13u "$(dataSeparate)"
    Pop $1
    SetCtlColors $1 0x48566D transparent
    ${NSD_CreateCheckbox} 2% 91u 96% 14u "$(dataKeep)"
    Pop $keepDataBox
    ${If} $foundAccounts == 1
        ${NSD_Check} $keepDataBox
    ${Else}
        ${NSD_Uncheck} $keepDataBox
    ${EndIf}
    ${If} $canManage != 1
        EnableWindow $keepDataBox 0
    ${EndIf}
    ${NSD_OnClick} $keepDataBox DataChanged
    ${NSD_CreateLabel} 2% 106u 96% 22u ""
    Pop $dataStatus
    Call DataStatusText
    nsDialogs::Show
    Return
  nodata:
    Abort
FunctionEnd
Function FinishData
    IfSilent keep
    StrCmp $canManage "1" 0 keep
    ${If} $clearData == 1
        StrCpy $2 2
        ClearErrors
        ExecWait '"$PLUGINSDIR\ProfileData.exe" finish "$INSTDIR" "$LANGUAGE" "$HWNDPARENT"' $2
        ${If} $2 == 3
            !insertmacro fail "$(dataCheck)" 33
        ${ElseIf} $2 != 0
        ${OrIf} ${Errors}
            !insertmacro fail "$(dataNotCleared)" 32
        ${EndIf}
    ${EndIf}
  keep:
FunctionEnd

Function .onInit
  StrCpy $clearData 0
  ${IfNot} ${RunningX64}
    !insertmacro fail "$(use64)" 12
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    !insertmacro fail "$(use64)" 12
  ${EndIf}
  SetRegView 64
  SetShellVarContext current
  StrCpy $profileDir "$LOCALAPPDATA\CStudyWorkbenchPreview\profiles"
  ${IfNot} ${FileExists} "$profileDir\."
    ${If} ${FileExists} "$LOCALAPPDATA\CStudyWorkbenchDemo\profiles\workbench.sqlite3"
    ${OrIf} ${FileExists} "$LOCALAPPDATA\CStudyWorkbenchDemo\profiles\账号.sqlite3"
      StrCpy $profileDir "$LOCALAPPDATA\CStudyWorkbenchDemo\profiles"
    ${EndIf}
  ${EndIf}
  StrCpy $pathRoot $profileDir
  StrCpy $copyOld 0
  StrCpy $canManage 0
  ReadRegStr $legacyRegistration HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CStudy.Demo.Desktop.x64" "InstallLocation"
  StrCpy $previousDir ""
  StrCpy $earlierShortcut "${PRODUCT}"
  StrCpy $makeShortcut 1
  StrCpy $testOnly 0
  StrCpy $restart 0
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/ENGLISH" $R1
  ${IfNot} ${Errors}
    StrCpy $LANGUAGE ${LANG_ENGLISH}
  ${EndIf}
  ClearErrors
  ${GetOptions} $R0 "/CHINESE" $R1
  ${IfNot} ${Errors}
    StrCpy $LANGUAGE ${LANG_SIMPCHINESE}
  ${EndIf}
  ClearErrors
  ${GetOptions} $R0 "/CHECKONLY" $R1
  ${IfNot} ${Errors}
    IfSilent +2
      Quit
    StrCpy $testOnly 1
    StrCpy $INSTDIR "$PLUGINSDIR"
  ${EndIf}
  ClearErrors
  StrCpy $createdShortcut 0
  ${If} $testOnly = 0
    ReadRegStr $1 HKCU "${REGKEY}" "InstallLocation"
    ; Discover a custom location from the owned installation on this Windows account.
    ${If} $1 != ""
    ${AndIf} ${FileExists} "$1\Workbench.install"
      FileOpen $7 "$1\Workbench.install" r
      FileRead $7 $8
      FileClose $7
      ${If} $8 == "CStudyWorkbench-Demo-x64-v1"
        StrCpy $previousDir $1
        ${If} $INSTDIR == "$LOCALAPPDATA\Programs"
          ${GetOptions} $CMDLINE "/D=" $8
          ${If} ${Errors}
            StrCpy $INSTDIR $previousDir
          ${EndIf}
          ClearErrors
        ${EndIf}
      ${EndIf}
    ${EndIf}
    ${If} $previousDir != ""
      StrCpy $makeShortcut 0
      ReadRegStr $2 HKCU "${REGKEY}" "DisplayName"
      ${If} $2 == "C Study Workbench Demo"
        StrCpy $earlierShortcut "C Study Workbench Demo"
      ${EndIf}
      ${If} ${FileExists} "$DESKTOP\$earlierShortcut.lnk"
        ClearErrors
        ReadRegDWORD $2 HKCU "${REGKEY}" "DesktopShortcutCreated"
        ${If} ${Errors}
        ${OrIf} $2 = 1
          StrCpy $createdShortcut 1
        ${EndIf}
        ClearErrors
        ReadRegDWORD $2 HKCU "${REGKEY}" "DesktopShortcut"
        ${If} ${Errors}
        ${OrIf} $2 = 1
          StrCpy $makeShortcut $createdShortcut
        ${EndIf}
      ${EndIf}
    ${EndIf}
    ClearErrors
    ${GetOptions} $R0 "/NODESKTOP" $R1
    ${IfNot} ${Errors}
      StrCpy $makeShortcut 0
    ${EndIf}
    ClearErrors
  ${EndIf}
  StrCpy $parentEntry $INSTDIR
  ${If} $testOnly = 0
    IfSilent resolveSilent readyToShow
    resolveSilent:
      StrCpy $inputDir $parentEntry
      Call ResolveDestination
      ${If} $locationValid != 1
        !insertmacro fail "$(badLocation)" 22
      ${EndIf}
      StrCpy $INSTDIR $chosenPath
    readyToShow:
  ${EndIf}
FunctionEnd

Function ShortcutChanged
  Pop $0
  ${NSD_GetState} $shortcutBox $makeShortcut
FunctionEnd

; Keep the full attribution inside the page. The narrow NSIS branding strip
; only accommodates a short release identifier under localized Windows fonts.
Function Welcome
  StrCpy $clearData 0
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}
  ${NSD_CreateIcon} 5u 5u 26u 26u ""
  Pop $1
  ${NSD_SetIconFromInstaller} $1 $logoHandle
  ${NSD_CreateLabel} 13% 2u 85% 17u "C Study Workbench"
  Pop $1
  CreateFont $headingFace "Microsoft YaHei UI" 14 700
  SendMessage $1 ${WM_SETFONT} $headingFace 1
  SetCtlColors $1 0x1C52CD transparent
  ${NSD_CreateLabel} 13% 20u 85% 11u "© 2026 ZhaoBan · C Study Workbench  |  Apache-2.0"
  Pop $1
  SetCtlColors $1 0x48566D transparent
  ${NSD_CreateLabel} 13% 31u 85% 12u "$(scope)"
  Pop $1
  SetCtlColors $1 0x48566D transparent
  ${NSD_CreateHLine} 2% 45u 96% 1u ""
  Pop $1
  ${NSD_CreateLabel} 2% 50u 96% 12u "$(intro)"
  Pop $1
  ${NSD_CreateLabel} 2% 64u 96% 12u "$(content)"
  Pop $1
  SetCtlColors $1 0x48566D transparent
  SectionGetSize 0 $2
  IntOp $2 $2 + 1023
  IntOp $2 $2 / 1024
  ${NSD_CreateLabel} 2% 77u 96% 12u "$(space)  $2 MiB"
  Pop $1
  ${NSD_CreateLabel} 2% 90u 96% 17u "$(pickNext)"
  Pop $1
  SetCtlColors $1 0x48566D transparent
  ${NSD_CreateCheckbox} 2% 111u 96% 13u "$(shortcut)"
  Pop $shortcutBox
  ${NSD_SetState} $shortcutBox $makeShortcut
  ${NSD_OnClick} $shortcutBox ShortcutChanged
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:$(dataNext)"
  nsDialogs::Show
  ${NSD_FreeIcon} $logoHandle
FunctionEnd

!macro Runtime kind
  ${If} $testOnly = 1
    nsExec::ExecToStack '"$PLUGINSDIR\RuntimeInstall.exe" verify-${kind}'
  ${Else}
    nsExec::ExecToStack '"$PLUGINSDIR\RuntimeInstall.exe" ${kind}'
  ${EndIf}
  Pop $0
  Pop $1
  ${If} $0 == "3010"
    StrCpy $restart 1
  ${ElseIf} $0 != "0"
    !insertmacro fail "$(failure)" 15
  ${EndIf}
!macroend
Section "$(content)"
  SectionIn RO
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File "/oname=RuntimeInstall.exe" "${BUILD}\RuntimeInstall.exe"
  File "/oname=WebView2Loader.dll" "${APP}\WebView2Loader.dll"
  nsExec::ExecToStack '"$PLUGINSDIR\RuntimeInstall.exe" detect'
  Pop $0
  Pop $1
  ${If} $testOnly = 1
    StrCpy $0 3
  ${EndIf}
  ${If} $0 != "0"
  ${AndIf} $0 != "1"
  ${AndIf} $0 != "2"
  ${AndIf} $0 != "3"
    !insertmacro fail "$(failure)" 13
  ${EndIf}
  IntOp $needsNet $0 & 1
  IntOp $needsWeb $0 & 2
  SetCompress off
  ${If} $needsNet != 0
    File "/oname=NDP48-x86-x64-AllOS-ENU.exe" "${INPUTS}\net48.exe"
    !insertmacro Runtime "framework"
  ${EndIf}
  ${If} $needsWeb != 0
    File "/oname=MicrosoftEdgeWebView2RuntimeInstallerX64.exe" "${INPUTS}\webview2.exe"
    !insertmacro Runtime "webview"
  ${EndIf}
  SetCompress auto
  File "/oname=Install.exe" "${BUILD}\Install.exe"
  !include "${BUILD}\files.nsh"
  SetOutPath "$PLUGINSDIR"
  ${If} $testOnly = 1
    StrCpy $INSTDIR "$PLUGINSDIR\verify"
  ${EndIf}
  ${If} $copyOld == 1
    nsExec::ExecToStack '"$PLUGINSDIR\Install.exe" "$INSTDIR" --migrate "$oldApp"'
  ${Else}
    nsExec::ExecToStack '"$PLUGINSDIR\Install.exe" "$INSTDIR"'
  ${EndIf}
  Pop $0
  Pop $1
  ${If} $0 == "30"
  ${OrIf} $0 == "31"
    !insertmacro fail "$(moveFailed)" 30
  ${ElseIf} $0 != "0"
    !insertmacro fail "$(failure)" 20
  ${EndIf}
  ${If} $testOnly = 0
    SetOutPath "$INSTDIR"
    WriteUninstaller "$INSTDIR\Uninstall.exe"
    ; Provide a direct launch entry in the selected product folder.
    ${IfNot} ${FileExists} "$INSTDIR\${PRODUCT}.lnk"
      ClearErrors
      CreateShortCut "$INSTDIR\${PRODUCT}.lnk" "$INSTDIR\app\CStudyWorkbench.exe"
      ${IfNot} ${Errors}
        WriteRegStr HKCU "${REGKEY}" "AppLink" "$INSTDIR\${PRODUCT}.lnk"
      ${EndIf}
    ${EndIf}
    ${If} $earlierShortcut != "${PRODUCT}"
      ${If} $createdShortcut = 1
      ${AndIf} ${FileExists} "$DESKTOP\$earlierShortcut.lnk"
      ${AndIfNot} ${FileExists} "$DESKTOP\${PRODUCT}.lnk"
        Rename "$DESKTOP\$earlierShortcut.lnk" "$DESKTOP\${PRODUCT}.lnk"
      ${ElseIf} ${FileExists} "$DESKTOP\${PRODUCT}.lnk"
        StrCpy $createdShortcut 0
      ${EndIf}
      ${If} ${FileExists} "$SMPROGRAMS\$earlierShortcut.lnk"
      ${AndIfNot} ${FileExists} "$SMPROGRAMS\${PRODUCT}.lnk"
        Rename "$SMPROGRAMS\$earlierShortcut.lnk" "$SMPROGRAMS\${PRODUCT}.lnk"
      ${EndIf}
    ${EndIf}
    WriteRegStr HKCU "${REGKEY}" "DisplayName" "${PRODUCT}"
    WriteRegStr HKCU "${REGKEY}" "DisplayIcon" "$INSTDIR\app\CStudyWorkbench.exe"
    WriteRegStr HKCU "${REGKEY}" "DisplayVersion" "${VERSION}"
    WriteRegStr HKCU "${REGKEY}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${REGKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegDWORD HKCU "${REGKEY}" "NoModify" 1
    WriteRegDWORD HKCU "${REGKEY}" "NoRepair" 1
    CreateShortCut "$SMPROGRAMS\${PRODUCT}.lnk" "$INSTDIR\app\CStudyWorkbench.exe"
    ${If} $restart = 1
      MessageBox MB_OK|MB_ICONINFORMATION "$(reboot)" /SD IDOK
      SetErrorLevel 3010
    ${EndIf}
  ${EndIf}
SectionEnd
Section "$(shortcut)"
  ${If} $testOnly = 0
    ${If} $createdShortcut = 1
    ${AndIf} $previousDir != ""
      ${If} $makeShortcut = 0
        Delete "$DESKTOP\${PRODUCT}.lnk"
        StrCpy $createdShortcut 0
      ${ElseIf} $previousDir != $INSTDIR
        ClearErrors
        CreateShortCut "$DESKTOP\${PRODUCT}.lnk" "$INSTDIR\app\CStudyWorkbench.exe"
        ${If} ${Errors}
          MessageBox MB_OK|MB_ICONEXCLAMATION "$(noShortcut)" /SD IDOK
        ${EndIf}
      ${EndIf}
    ${EndIf}
    ${If} $makeShortcut = 1
    ${AndIfNot} ${FileExists} "$DESKTOP\${PRODUCT}.lnk"
      ClearErrors
      CreateShortCut "$DESKTOP\${PRODUCT}.lnk" "$INSTDIR\app\CStudyWorkbench.exe"
      ${IfNot} ${Errors}
        StrCpy $createdShortcut 1
      ${Else}
        MessageBox MB_OK|MB_ICONEXCLAMATION "$(noShortcut)" /SD IDOK
      ${EndIf}
    ${EndIf}
    WriteRegDWORD HKCU "${REGKEY}" "DesktopShortcut" $makeShortcut
    WriteRegDWORD HKCU "${REGKEY}" "DesktopShortcutCreated" $createdShortcut
    Call FinishData
  ${EndIf}
SectionEnd
Section "Uninstall"
  SetShellVarContext current
  SetRegView 64
  ReadRegStr $0 HKCU "${REGKEY}" "InstallLocation"
  ${If} $0 != "$INSTDIR"
    !insertmacro fail "$(failure)" 41
  ${EndIf}
  FileOpen $1 "$INSTDIR\Workbench.install" r
  IfErrors unknown
  FileRead $1 $0
  FileClose $1
  StrCmp $0 "CStudyWorkbench-Demo-x64-v1" owned
  unknown:
    !insertmacro fail "$(failure)" 42
  owned:
  ${If} ${FileExists} "$INSTDIR\app\CStudyWorkbench.exe"
    System::Call 'kernel32::CreateFileW(w "$INSTDIR\app\CStudyWorkbench.exe", i 0x40000000, i 0, p 0, i 3, i 0, p 0)p.r0'
    ${If} $0 = -1
      !insertmacro fail "$(failure)" 43
    ${EndIf}
    System::Call 'kernel32::CloseHandle(p r0)'
  ${EndIf}
  !include "${BUILD}\remove.nsh"
  ReadRegDWORD $0 HKCU "${REGKEY}" "DesktopShortcutCreated"
  ${If} $0 == 1
    Delete "$DESKTOP\${PRODUCT}.lnk"
  ${EndIf}
  Delete "$SMPROGRAMS\${PRODUCT}.lnk"
  ${IfNot} ${FileExists} "$INSTDIR\学习数据\."
    Delete "$INSTDIR\Workbench.profile"
  ${EndIf}
  Delete "$INSTDIR\Workbench.install"
  Delete "$INSTDIR\Uninstall.exe"
  ReadRegStr $1 HKCU "${REGKEY}" "AppLink"
  ${If} $1 == "$INSTDIR\${PRODUCT}.lnk"
    Delete "$INSTDIR\${PRODUCT}.lnk"
  ${EndIf}
  DeleteRegKey HKCU "${REGKEY}"
  RMDir "$INSTDIR"
SectionEnd
