#Requires -Version 7.2
[CmdletBinding()]
param([switch]$Native)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=(Get-Item -LiteralPath $PSScriptRoot).Parent.FullName
Set-Location -LiteralPath $root
$app=Join-Path $root 'build/payload'
$exe=Join-Path $app 'CStudyWorkbench.exe'
$version=(Get-Content -LiteralPath package.json -Raw|ConvertFrom-Json).version
$name="C-Study-Workbench-v$version"
$release=Join-Path $root 'release'
$installer=Join-Path $release "$name-Setup-x64.exe"
$zip=Join-Path $release "$name-Windows-x64.zip"
function Read-FileList([string]$file){
    $entries=@{}
    foreach($line in [IO.File]::ReadAllLines($file)){
        if ($line -cnotmatch '^([a-f0-9]{64})  ([a-zA-Z0-9_.@/-]+)$') { throw 'Malformed manifest.' }
        $path=$Matches[2]
        $sha=$Matches[1]
        if ($path.Contains('..') -or $path.StartsWith('/') -or $entries.ContainsKey($path)) { throw 'Invalid file name.' }
        $entries[$path]=$sha
    }
    return $entries
}
function Test-Manifest([string]$folder,[hashtable]$files){
    foreach ($key in $files.Keys) {
        if ((Get-FileHash -LiteralPath (Join-Path $folder $key)).Hash.ToLowerInvariant() -cne $files[$key]) { throw 'File digest mismatch.' }
    }
}
$outer=Read-FileList (Join-Path $release 'SHA256SUMS.txt')
$inner=Read-FileList (Join-Path $release 'APP-SHA256SUMS.txt')
if($outer.Count -ne 3 -or $inner.Count -ne 51){throw 'Release inventory changed.'}
Test-Manifest $release $outer
Test-Manifest $app $inner
foreach ($required in @('LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','CONTENT_NOTICE.md','notices/toolchain.txt','notices/frontend.txt')) {
    if (!$inner.ContainsKey($required)) { throw 'Missing license acknowledgement.' }
}
$actual=@(Get-ChildItem -LiteralPath $release -Force)
if ($actual.Count -ne 4 -or @($actual | Where-Object {$_.Name -ne 'SHA256SUMS.txt' -and !$outer.ContainsKey($_.Name)}).Count) { throw 'Unexpected release files.' }
$archive=[IO.Compression.ZipFile]::OpenRead($zip)
try{
    $seen=@{}
    foreach ($entry in $archive.Entries) {
        $key=$entry.FullName.Replace('\','/')
        if($seen.ContainsKey($key) -or !$inner.ContainsKey($key)){throw 'Unexpected archive entry.'}
        $seen[$key]=$true
        $stream=$entry.Open()
        try{$hash=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($stream)).ToLowerInvariant()}finally{$stream.Dispose()}
        if($inner[$key] -cne $hash){throw 'Archive mismatch.'}
    }
    if ($seen.Count -ne $inner.Count) { throw 'Missing archive entries.' }
}finally{$archive.Dispose()}
Write-Output 'Release and portable file digests verified.'
$parent=(Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).Path.TrimEnd('\')
$tmp=Join-Path $parent ('cw-check-'+[guid]::NewGuid().ToString('N'))
if(Test-Path -LiteralPath $tmp){throw 'Temporary directory collision.'}
[void][IO.Directory]::CreateDirectory($tmp)
$prior=$env:CW_TEST_ROOT
$env:CW_TEST_ROOT=$tmp
function Invoke-Component([string]$component,[string]$options,[int]$expect=0){
    $p=Start-Process -FilePath $component -ArgumentList $options -WindowStyle Hidden -PassThru
    if(!$p.WaitForExit(160000)){throw 'Package check timed out.'}
    if($p.ExitCode -ne $expect){throw ("Unexpected result from "+[IO.Path]::GetFileName($component)+" ("+$p.ExitCode+").")}
}
try{
    # CHECKONLY verifies all embedded packages and extracts into the installer's
    # private temporary directory. It does not install prerequisites or register an app.
    Invoke-Component $installer '/S /CHECKONLY'
    Write-Output 'Offline installer passed self-check.'
    # Windows sometimes supplies an 8.3 alias as TEMP. Exercise the installer
    # through such an alias without changing user or machine configuration.
    $longTemp=Join-Path $tmp 'Temporary workspace'
    [void][IO.Directory]::CreateDirectory($longTemp)
    $shortTemp=(New-Object -ComObject Scripting.FileSystemObject).GetFolder($longTemp).ShortPath
    if($shortTemp -and $shortTemp.Contains('~') -and $longTemp.Length -lt 134){
        $beforeTemp=$env:TEMP
        $beforeTmp=$env:TMP
        try{
            $env:TEMP=$shortTemp
            $env:TMP=$shortTemp
            Invoke-Component $installer '/S /CHECKONLY'
            Write-Output 'Installer passed Windows short path check.'
        }finally{
            $env:TEMP=$beforeTemp
            $env:TMP=$beforeTmp
        }
    }
    $apply=Join-Path $root 'build/Install.exe'
    $installed=Join-Path $tmp 'Study Book 中文 candidate'
    $quoted='"'+$installed+'"'
    Invoke-Component $apply ('--check '+$quoted)
    if(Test-Path -LiteralPath $installed){throw 'Checking the path must not create the destination.'}
    Invoke-Component $apply '--check C:\' 22
    Invoke-Component $apply '--check relative-path' 22
    Invoke-Component $apply ('--check "'+(Join-Path $tmp 'NUL')+'"') 22
    Invoke-Component $apply $quoted
    $folder=Join-Path $installed 'app'
    Test-Manifest $folder $inner
    $extra=Join-Path $installed 'keep.txt'
    [IO.File]::WriteAllText($extra,'local-only')
    $testAsset=Join-Path $folder 'web/style.css'
    [IO.File]::AppendAllText($testAsset,'/* QA marker */')
    $lock=[IO.File]::Open((Join-Path $folder 'node.exe'),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::None)
    try{Invoke-Component $apply $quoted 24}finally{$lock.Dispose()}
    Invoke-Component $apply $quoted
    Test-Manifest $folder $inner
    if([IO.File]::ReadAllText($extra) -ne 'local-only'){throw 'Repair altered unrelated data.'}
    $unrelated=Join-Path $tmp 'unrelated'
    [void][IO.Directory]::CreateDirectory($unrelated)
    [IO.File]::WriteAllText((Join-Path $unrelated 'keep.txt'),'unrelated')
    Invoke-Component $apply ('"'+$unrelated+'"') 23
    if([IO.File]::ReadAllText((Join-Path $unrelated 'keep.txt')) -ne 'unrelated'){throw 'Unrelated folder changed.'}
    Invoke-Component (Join-Path $folder 'CStudyWorkbench.exe') '--self-test'
    Write-Output 'New install, repair, in-use block, unrelated folder and launcher passed.'
    $options=@()
    if($Native){
        $out=Join-Path $root 'build'
        foreach($dll in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')){
            Copy-Item -LiteralPath (Join-Path $app $dll) -Destination $out -Force
        }
        Copy-Item -LiteralPath ($exe+'.config') -Destination (Join-Path $out 'WindowCheck.exe.config') -Force
        $compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
        & $compiler /nologo /platform:x64 /codepage:65001 /warnaserror+ /optimize+ /target:exe "/out:$out\WindowCheck.exe" /r:System.Windows.Forms.dll /r:System.Drawing.dll "/r:$app\Microsoft.Web.WebView2.Core.dll" "/r:$app\Microsoft.Web.WebView2.WinForms.dll" /win32manifest:desktop\Desktop.manifest tests\WindowCheck.cs
        if ($LASTEXITCODE){throw 'Window integration build failed.'}
        $options+='--native'
    }
    & (Join-Path $app 'node.exe') --no-warnings tests/packaged.mjs @options
    if ($LASTEXITCODE){throw 'Packaged engine test failed.'}
    Test-Manifest $app $inner
foreach ($required in @('LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','CONTENT_NOTICE.md','notices/toolchain.txt','notices/frontend.txt')) {
    if (!$inner.ContainsKey($required)) { throw 'Missing license acknowledgement.' }
}
}finally{
    $env:CW_TEST_ROOT=$prior
    $safe=(Resolve-Path -LiteralPath $tmp).Path
    if ($safe -cne $tmp -or (Split-Path -Parent $safe) -cne $parent -or (Split-Path -Leaf $safe) -cnotmatch '^cw-check-[a-f0-9]{32}$' -or (Get-Item -LiteralPath $tmp -Force).Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) { throw 'Temporary directory changed.' }
    for($n=0;$n -lt 10;$n++){
        try{
            if(Test-Path -LiteralPath $safe){Remove-Item -LiteralPath $safe -Recurse -Force -ErrorAction Stop}
            break
        }catch{
            if($n -eq 9){throw}
            Start-Sleep -Milliseconds 300
        }
    }
}
