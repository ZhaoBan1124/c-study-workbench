#Requires -Version 7.2
[CmdletBinding()]
param([string]$Inputs,[switch]$PrepareOnly)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Set-StrictMode -Version Latest
$Root = (Get-Item -LiteralPath $PSScriptRoot).Parent.FullName
Set-Location -LiteralPath $Root
if (-not $IsWindows -or -not [Environment]::Is64BitOperatingSystem) { throw 'Windows x64 is required.' }
$version = (Get-Content -LiteralPath 'package.json' -Raw | ConvertFrom-Json).version
if ($version -cne '3.0.2') { throw 'Expected the reviewed stable version.' }
if (!(Select-String -LiteralPath 'engine/companion.mjs' -SimpleMatch "releaseVersion='$version'")){throw 'Check the release version.'}
$Build = Join-Path $Root 'build'
$App = Join-Path $Build 'payload'
$Release = Join-Path $Root 'release'
if (!$Inputs) { $Inputs = Join-Path $Build 'inputs' }
$Inputs = [IO.Path]::GetFullPath($Inputs,$Root)
$utf8 = [Text.UTF8Encoding]::new($false)
function New-BuildFolder([string]$Path) {
    if ((Test-Path -LiteralPath $Path) -and (Get-Item -LiteralPath $Path -Force).Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) { throw 'Linked folders are not supported.' }
    [void][IO.Directory]::CreateDirectory($Path)
}
function Get-Sha([string]$File) {
    (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash.ToLowerInvariant()
}
function Copy-Checked([string]$From,[string]$To) {
    if ((Get-Item -LiteralPath $From -Force).Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) { throw 'Unexpected link.' }
    New-BuildFolder (Split-Path -Parent $To)
    if ((Test-Path -LiteralPath $To) -and (Get-Item -LiteralPath $To -Force).Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) { throw 'Unexpected link.' }
    [IO.File]::Copy([IO.Path]::GetFullPath($From,$Root),$To,$true)
    if ((Get-Sha $From) -cne (Get-Sha $To)) { throw 'File copy did not verify.' }
}
New-BuildFolder $Build
New-BuildFolder $Inputs
New-BuildFolder $Release
New-BuildFolder $App
$expected = Get-Content -LiteralPath 'scripts/runtime-pins.json' -Raw | ConvertFrom-Json -AsHashtable
foreach ($name in $expected.Keys) {
    if ($name -cnotmatch '^[a-z0-9-]+\.(exe|txt|zip)$') { throw 'Bad runtime file name.' }
    $file = Join-Path $Inputs $name
    $record = $expected[$name]
    if (!(Test-Path -LiteralPath $file)) {
        $tmp = Join-Path $Inputs ([guid]::NewGuid().ToString('N') + '.download')
        $urls = @($record.url)
        if ($name -eq 'nsis.zip') {
            $urls += $record.url.Replace('downloads.sourceforge.net','pilotfiber.dl.sourceforge.net')
            $urls += $record.url.Replace('downloads.sourceforge.net','netix.dl.sourceforge.net')
        }
        foreach ($url in $urls) {
            & curl.exe --proto '=https' --proto-redir '=https' --fail --silent --show-error --location --retry 2 --connect-timeout 20 --max-time 360 --output $tmp $url
            if ($LASTEXITCODE -eq 0 -and (Get-Sha $tmp) -ceq $record.sha256) {
                [IO.File]::Move($tmp,$file)
                break
            }
        }
    }
    if (!(Test-Path -LiteralPath $file) -or (Get-Sha $file) -cne $record.sha256) { throw "Could not verify $name. Check the pinned source before rebuilding." }
    if ($name.EndsWith('.exe')) {
        $sig = Get-AuthenticodeSignature -FilePath $file
        $publisher = if ($name -eq 'node.exe') { 'OpenJS Foundation' } else { 'Microsoft Corporation' }
        if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.GetNameInfo([Security.Cryptography.X509Certificates.X509NameType]::SimpleName,$false) -cne $publisher) {
            throw "Unexpected runtime publisher for $name."
        }
    }
}
Write-Output 'Runtime pins and upstream executable signatures verified.'
$Tools = Join-Path $Build 'vendor'
New-BuildFolder $Tools
# Only extract archives that have passed the checks above.
foreach ($name in @('nsis','webview2')) {
    $folder=Join-Path $Tools $name
    New-BuildFolder $folder
    [IO.Compression.ZipFile]::ExtractToDirectory((Join-Path $Inputs ($name+'.zip')),$folder,$true)
}
$Sdk=Join-Path $Tools 'webview2'
$nsis=Join-Path $Tools 'nsis\nsis-3.13\makensis.exe'
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
function Invoke-Compile([string]$Path,[string[]]$Options) {
    & $csc /nologo /codepage:65001 /platform:x64 /warnaserror+ /optimize+ /debug- "/out:$Path" @Options
    if ($LASTEXITCODE) { throw 'C# build failed.' }
}
& node scripts/bundle.mjs
if ($LASTEXITCODE) { throw 'UI build failed.' }
foreach ($name in @('library','store','server','judge','checkpoints','lesson-points','requirements','compiler','runner','companion','accounts','storage','course-data','course','exam-pool','transition')) {
    Copy-Checked "engine/$name.mjs" (Join-Path $App "engine/$name.mjs")
}
foreach ($name in @('problems.json','theory.json')) {
    Copy-Checked "engine/$name" (Join-Path $App "engine/$name")
}
foreach ($name in @('app.js','index.html','style.css','english.js','english.html','mark.svg','mono.woff2','member-a.jpg','member-b.png','member-card.png','member-frames.png')) {
    Copy-Checked "web/$name" (Join-Path $App "web/$name")
}
# Keep the three project documents separate from unmodified upstream licensing
# texts. Related WASI / LLVM notices share a single indexed file in the image.
foreach ($name in @('LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','CONTENT_NOTICE.md')) {
    Copy-Checked $name (Join-Path $App $name)
}
$NoticeFolder=Join-Path $App 'notices'
New-BuildFolder $NoticeFolder
$sourceNotices=@('llvm.txt','node.txt','yowasp.txt','yowasp-runtime.txt')
foreach ($name in $sourceNotices) {
    Copy-Checked (Join-Path $Inputs $name) (Join-Path $NoticeFolder $name)
}
$combined=foreach ($name in ($expected.Keys | Sort-Object)) {
    if ($name.EndsWith('.txt') -and $name -notin $sourceNotices) {
        $name+"`n"+[IO.File]::ReadAllText((Join-Path $Inputs $name),$utf8)
    }
}
[IO.File]::WriteAllText((Join-Path $NoticeFolder 'toolchain.txt'),($combined -join "`n`n")+"`n",$utf8)
$frontend=[IO.File]::ReadAllText((Join-Path $Root 'web/NOTICES.txt'),$utf8)
$nsisText=[IO.File]::ReadAllText((Join-Path $Tools 'nsis/nsis-3.13/COPYING'),$utf8)
[IO.File]::WriteAllText((Join-Path $NoticeFolder 'frontend.txt'),$frontend+"`nNSIS 3.13 / zlib`n"+$nsisText,$utf8)
Copy-Checked (Join-Path $Inputs 'node.exe') (Join-Path $App 'node.exe')
Copy-Checked (Join-Path $Sdk 'LICENSE.txt') (Join-Path $App 'notices/WebView2-License.txt')
Copy-Checked (Join-Path $Sdk 'NOTICE.txt') (Join-Path $App 'notices/WebView2-Notice.txt')
foreach ($name in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')) {
    Copy-Checked (Join-Path $Sdk "lib/net462/$name") (Join-Path $App $name)
}
Copy-Checked (Join-Path $Sdk 'runtimes/win-x64/native/WebView2Loader.dll') (Join-Path $App 'WebView2Loader.dll')
$clang = 'node_modules/@yowasp/clang'
foreach ($name in @('bundle.js','llvm-resources.tar','llvm.core.wasm','llvm.core2.wasm','llvm.core3.wasm','llvm.core4.wasm')) {
    Copy-Checked "$clang/gen/$name" (Join-Path $App "$clang/gen/$name")
}
$metadata=Get-Content -LiteralPath "$clang/package.json" -Raw | ConvertFrom-Json
$metadata=$metadata | Select-Object name,version,license,type,exports
[IO.File]::WriteAllText((Join-Path $App "$clang/package.json"),($metadata | ConvertTo-Json -Depth 8),$utf8)
$icon=Join-Path $Build 'Workbench.ico'
$iconTool=Join-Path $Build 'IconBuild.exe'
Invoke-Compile $iconTool @('/target:exe','/r:System.Drawing.dll','desktop\IconBuild.cs')
$iconTemp=Join-Path $Build ([guid]::NewGuid().ToString('N')+'.ico')
& $iconTool $iconTemp
if ($LASTEXITCODE) { throw 'Icon generation failed.' }
[IO.File]::Move($iconTemp,$icon,$true)
$main=Join-Path $App 'CStudyWorkbench.exe'
$exeArgs=@('/target:winexe','/r:System.Drawing.dll','/r:System.Windows.Forms.dll',"/win32icon:$icon",'/win32manifest:desktop\Desktop.manifest',
    "/r:$App\Microsoft.Web.WebView2.Core.dll","/r:$App\Microsoft.Web.WebView2.WinForms.dll",
    'desktop\Host.cs','desktop\StudyWindow.cs','desktop\WindowFit.cs','desktop\MonitorTiming.cs')
Invoke-Compile $main $exeArgs
$config=@'
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <startup><supportedRuntime version="v4.0" sku=".NETFramework,Version=v4.8" /></startup>
  <System.Windows.Forms.ApplicationConfigurationSection><add key="DpiAwareness" value="PerMonitorV2" /></System.Windows.Forms.ApplicationConfigurationSection>
</configuration>
'@
[IO.File]::WriteAllText($main+'.config',$config,$utf8)
& node scripts/payload.mjs $Inputs
if ($LASTEXITCODE) { throw 'Payload audit failed.' }
Invoke-Compile (Join-Path $Build 'ProfileData.exe') @('/target:winexe','/r:System.Drawing.dll','/r:System.Windows.Forms.dll','/win32manifest:desktop\Desktop.manifest','desktop\ProfileData.cs')
Invoke-Compile (Join-Path $Build 'Install.exe') @('/target:exe',"/resource:$Build\payload.txt,payload.txt",'desktop\Install.cs')
Invoke-Compile (Join-Path $Build 'RuntimeInstall.exe') @('/target:exe','desktop\RuntimeInstall.cs')
Copy-Checked (Join-Path $App 'WebView2Loader.dll') (Join-Path $Build 'WebView2Loader.dll')
function Test-Product([string]$exe) {
    $info=(Get-Item -LiteralPath $exe).VersionInfo
    if ($info.ProductVersion -cne $version -or $info.LegalCopyright -cne '© 2026 ZhaoBan · C Study Workbench' -or $info.ProductName -cne 'C Study Workbench') { throw 'Incorrect version or product information.' }
}
Test-Product $main
if ($PrepareOnly) { Write-Output 'Application image ready.'; return }
$baseName="C-Study-Workbench-v$version"
$installer=Join-Path $Release "$baseName-Setup-x64.exe"
$portable=Join-Path $Release "$baseName-Windows-x64.zip"
& $nsis '/V2' '/WX' '/INPUTCHARSET' 'UTF8' "/DVERSION=$version" "/DOUTPUT=$installer" "/DBUILD=$Build" "/DAPP=$App" "/DINPUTS=$Inputs" (Join-Path $Root 'desktop\Workbench.nsi')
if ($LASTEXITCODE) { throw 'Installer build failed.' }
Test-Product $installer
$tempZip=Join-Path $Build ([guid]::NewGuid().ToString('N')+'.zip')
[IO.Compression.ZipFile]::CreateFromDirectory($App,$tempZip,[IO.Compression.CompressionLevel]::Optimal,$false)
[IO.File]::Move($tempZip,$portable,$true)
$manifest=Join-Path $Release 'APP-SHA256SUMS.txt'
Copy-Checked (Join-Path $Build 'payload.txt') $manifest
$sums=foreach ($p in @($installer,$portable,$manifest)) { (Get-Sha $p)+'  '+[IO.Path]::GetFileName($p) }
# Use a canonical byte representation on Windows and the Linux signing runner.
$checksums=Join-Path $Release 'SHA256SUMS.txt'
[IO.File]::WriteAllText($checksums,([string[]]$sums -join "`n")+"`n",$utf8)
foreach($path in @($checksums,$manifest)){
    $contents=[IO.File]::ReadAllText($path,$utf8)
    if($contents.Contains("`r") -or !$contents.EndsWith("`n")){throw 'Manifests must use LF line endings.'}
}
foreach($p in @($installer,$portable,$manifest)){
    $line=(Get-Sha $p)+'  '+[IO.Path]::GetFileName($p)
    if([IO.File]::ReadAllText($checksums,$utf8).Split("`n") -cnotcontains $line){throw 'Checksum round trip failed.'}
}
Write-Output "Built C Study Workbench v$version for Windows x64."
