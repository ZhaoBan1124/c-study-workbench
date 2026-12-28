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
!define PRODUCT "C Study Workbench Demo"
!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\CStudyWorkbenchDemo"
Name "${PRODUCT}"
BrandingText "v${VERSION} · x64"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\CStudyWorkbenchDemo"
Icon "${BUILD}\Workbench.ico"
UninstallIcon "${BUILD}\Workbench.ico"
VIProductVersion "2.9.2.0"
VIAddVersionKey /LANG=1033 "ProductName" "${PRODUCT}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1033 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1033 "FileDescription" "C Study Workbench Demo offline installer"
VIAddVersionKey /LANG=1033 "LegalCopyright" "© 2026 ZhaoBan · C Study Workbench"
VIAddVersionKey /LANG=2052 "ProductName" "${PRODUCT}"
VIAddVersionKey /LANG=2052 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "FileDescription" "C Study Workbench Demo 离线安装程序"
VIAddVersionKey /LANG=2052 "LegalCopyright" "© 2026 ZhaoBan · C Study Workbench"
VIAddVersionKey /LANG=2052 "Comments" "Apache-2.0 · 项目自有软件"
VIAddVersionKey /LANG=1033 "Comments" "Apache-2.0 · original software"
Page custom Welcome
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
LoadLanguageFile "${NSISDIR}\Contrib\Language files\English.nlf"
LoadLanguageFile "${NSISDIR}\Contrib\Language files\SimpChinese.nlf"
LangString intro ${LANG_ENGLISH} "Install or repair the offline app for this Windows account."
LangString intro ${LANG_SIMPCHINESE} "为当前 Windows 用户离线安装或修复，保留本机学习数据。"
LangString content ${LANG_ENGLISH} "C17 editor, offline compiler and runtime"
LangString content ${LANG_SIMPCHINESE} "C17 编辑器、离线编译器和运行组件"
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
LangString scope ${LANG_ENGLISH} "Original code only. Third-party components keep their terms."
LangString scope ${LANG_SIMPCHINESE} "仅适用于自有代码，第三方组件按各自条款使用。"
LangString space ${LANG_ENGLISH} "Space required"
LangString space ${LANG_SIMPCHINESE} "所需空间"
UninstallText "$(leave)"
Var testOnly
Var needsNet
Var needsWeb
Var restart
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
Function .onInit
  ${IfNot} ${RunningX64}
    !insertmacro fail "$(use64)" 12
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    !insertmacro fail "$(use64)" 12
  ${EndIf}
  SetRegView 64
  SetShellVarContext current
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
    ${If} $1 == "$INSTDIR"
    ${AndIf} ${FileExists} "$INSTDIR\Workbench.install"
      StrCpy $makeShortcut 0
      ${If} ${FileExists} "$DESKTOP\${PRODUCT}.lnk"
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
FunctionEnd

Function ShortcutChanged
  Pop $0
  ${NSD_GetState} $shortcutBox $makeShortcut
FunctionEnd

; Keep the full attribution inside the page. The narrow NSIS branding strip
; only accommodates a short release identifier under localized Windows fonts.
Function Welcome
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}
  ${NSD_CreateIcon} 5u 5u 26u 26u ""
  Pop $1
  ${NSD_SetIconFromInstaller} $1 $logoHandle
  ${NSD_CreateLabel} 34u 2u 256u 17u "C Study Workbench Demo"
  Pop $1
  CreateFont $headingFace "Microsoft YaHei UI" 14 700
  SendMessage $1 ${WM_SETFONT} $headingFace 1
  SetCtlColors $1 0x1C52CD transparent
  ${NSD_CreateLabel} 35u 20u 258u 11u "© 2026 ZhaoBan · C Study Workbench  |  Apache-2.0"
  Pop $1
  SetCtlColors $1 0x48566D transparent
  ${NSD_CreateLabel} 35u 31u 258u 12u "$(scope)"
  Pop $1
  SetCtlColors $1 0x48566D transparent
  ${NSD_CreateHLine} 4u 45u 291u 1u ""
  Pop $1
  ${NSD_CreateLabel} 6u 50u 286u 12u "$(intro)"
  Pop $1
  ${NSD_CreateLabel} 6u 64u 286u 12u "$(content)"
  Pop $1
  SetCtlColors $1 0x48566D transparent
  SectionGetSize 0 $2
  IntOp $2 $2 + 1023
  IntOp $2 $2 / 1024
  ${NSD_CreateLabel} 6u 77u 286u 12u "$(space)  $2 MiB"
  Pop $1
  ${NSD_CreateLabel} 6u 89u 286u 20u "$INSTDIR"
  Pop $1
  SetCtlColors $1 0x48566D transparent
  ${NSD_CreateCheckbox} 6u 111u 286u 13u "$(shortcut)"
  Pop $shortcutBox
  ${NSD_SetState} $shortcutBox $makeShortcut
  ${NSD_OnClick} $shortcutBox ShortcutChanged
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
  nsExec::ExecToStack '"$PLUGINSDIR\Install.exe" "$INSTDIR"'
  Pop $0
  Pop $1
  ${If} $0 != "0"
    !insertmacro fail "$(failure)" 20
  ${EndIf}
  ${If} $testOnly = 0
    SetOutPath "$INSTDIR"
    WriteUninstaller "$INSTDIR\Uninstall.exe"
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
  Delete "$INSTDIR\Workbench.install"
  Delete "$INSTDIR\Uninstall.exe"
  DeleteRegKey HKCU "${REGKEY}"
  RMDir "$INSTDIR"
SectionEnd
