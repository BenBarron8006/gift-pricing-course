# Installs the Gift pricing course as a desktop app on Windows.
# Run in PowerShell:  irm https://raw.githubusercontent.com/BenBarron8006/gift-pricing-course/main/install.ps1 | iex
# Safe to run again: it refreshes the files and shortcuts. Your progress lives in the app window, not here.

$ErrorActionPreference = "Stop"
$repo = "BenBarron8006/gift-pricing-course"
$dest = Join-Path $env:LOCALAPPDATA "GiftPricingCourse\app"
Write-Host "Installing the Gift pricing course to $dest"

# 1. Python (any 3.9+ works; the app uses only the standard library)
$py = $null
foreach ($name in @("python", "py")) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd -and $cmd.Source -notlike "*WindowsApps*") { $py = $cmd.Source; break }
}
if (-not $py) {
    Write-Host "Python isn't installed. Install it with:  winget install Python.Python.3.12  then run this again." -ForegroundColor Yellow
    return
}

# 2. Claude Code (the tutor answers through your Claude subscription)
$claudeExe = Join-Path $HOME ".local\bin\claude.exe"
if (-not (Get-Command claude -ErrorAction SilentlyContinue) -and -not (Test-Path $claudeExe)) {
    Write-Host "Installing Claude Code..."
    Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression
}
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
$bin = Join-Path $HOME ".local\bin"
if ($userPath -notlike "*$bin*") {
    [Environment]::SetEnvironmentVariable("Path", "$userPath;$bin", "User")
    $env:Path += ";$bin"
}

# 3. Course files
$sha = (Invoke-RestMethod "https://api.github.com/repos/$repo/commits/main" -Headers @{ Accept = "application/vnd.github.sha" }).Trim()
$zip = Join-Path $env:TEMP "gift-course.zip"
$tmp = Join-Path $env:TEMP "gift-course-unzip"
Invoke-WebRequest "https://codeload.github.com/$repo/zip/$sha" -OutFile $zip
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
Expand-Archive $zip -DestinationPath $tmp -Force
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Path (Join-Path (Get-ChildItem $tmp | Select-Object -First 1).FullName "*") -Destination $dest -Recurse -Force
Set-Content -Path (Join-Path $dest ".version") -Value $sha -NoNewline
Remove-Item $zip, $tmp -Recurse -Force

# 4. Shortcuts: run with no console window
$script = Join-Path $dest "tools\tutor_bridge.py"
$dir = Split-Path $py
$pyw = @("pythonw.exe", "pyw.exe") | ForEach-Object { Join-Path $dir $_ } | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($pyw) {
    $target = $pyw; $arguments = "`"$script`" --app"
} else {
    $target = "powershell.exe"; $arguments = "-WindowStyle Hidden -NoProfile -Command `"& '$py' '$script' --app`""
}
$shell = New-Object -ComObject WScript.Shell
$places = @([Environment]::GetFolderPath("Desktop"), (Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"))
foreach ($place in $places) {
    $lnk = $shell.CreateShortcut((Join-Path $place "Gift Pricing Course.lnk"))
    $lnk.TargetPath = $target
    $lnk.Arguments = $arguments
    $lnk.WorkingDirectory = $dest
    $lnk.IconLocation = (Join-Path $dest "icon.ico")
    $lnk.WindowStyle = 7
    $lnk.Save()
}

Write-Host "Done. Open 'Gift Pricing Course' from your desktop or Start menu." -ForegroundColor Green
if (-not (Get-Command claude -ErrorAction SilentlyContinue)) {
    Write-Host "Before using the tutor, open a new PowerShell, run 'claude' once and sign in." -ForegroundColor Yellow
}
Start-Process -FilePath $target -ArgumentList $arguments -WorkingDirectory $dest -WindowStyle Hidden
