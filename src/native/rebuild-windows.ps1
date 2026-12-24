param([switch]$Fixture, [switch]$SelfTest)
$ErrorActionPreference = 'Stop'
$utf8 = [Text.UTF8Encoding]::new($false, $true)
[Console]::OutputEncoding = $utf8
Push-Location -LiteralPath $PSScriptRoot
try {
    $html = if ($Fixture) { 'fixture.html' } else { '..\..\AI宇宙.html' }
    $inputFile = (Get-Item -LiteralPath $html).FullName
    $bytes = [IO.File]::ReadAllBytes($inputFile)
    $page = $utf8.GetString($bytes)
    if (!$page.Contains('AI 宇宙') -or $page.Contains([char]0xfffd)) { throw 'Invalid UTF-8 page or title' }
    $prefix = if ($Fixture) { 'fixture-' } else { 'build-' }
    $outDir = Join-Path $PSScriptRoot ($prefix + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '-' + [Guid]::NewGuid().ToString('N').Substring(0,6))
    $null = New-Item -ItemType Directory -Path $outDir
    foreach ($file in 'WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','NOTICE.txt','LICENSE.txt') {
        Copy-Item -LiteralPath (Join-Path "$PSScriptRoot\sdk" $file) -Destination $outDir
    }
    $binary = Join-Path $outDir 'AI宇宙.exe'
    $extra = if ($Fixture) { '/define:FIXTURE' } else { '/define:RELEASE' }
    & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /utf8output /codepage:65001 /optimize+ /target:winexe /platform:x64 $extra /win32manifest:Universe.manifest "/out:$binary" "/resource:$inputFile,universe.html" /reference:System.dll /reference:System.Web.Extensions.dll /reference:System.Core.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll "/reference:$outDir\Microsoft.Web.WebView2.Core.dll" "/reference:$outDir\Microsoft.Web.WebView2.WinForms.dll" Universe.cs
    if ($LASTEXITCODE -ne 0) { throw 'Windows build failed' }
    if ($SelfTest) {
        $process = Start-Process -FilePath $binary -WorkingDirectory $outDir -ArgumentList '--self-test' -WindowStyle Hidden -Wait -PassThru
        $log = (Get-ChildItem -LiteralPath $outDir -Filter 'self-test.log' -Recurse | Select-Object -First 1).FullName
        if (!$log) { throw "Missing self-test log at $outDir" }
        $report = $utf8.GetString([IO.File]::ReadAllBytes($log))
        if ($process.ExitCode -ne 0 -or !$report.Contains('AI 宇宙') -or !$report.Contains('PASS') -or $report.Contains([char]0xfffd)) {
            throw "Test failed at $log $report"
        }
        Write-Host $report
    }
    Write-Output $outDir
} finally { Pop-Location }
