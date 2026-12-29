<#
.SYNOPSIS
  Interactive Release Assistant for Helico (Windows PowerShell 5.1 compatible).

.DESCRIPTION
  Guides you through:
    1. Version bump (Patch / Minor / Major / Custom / Keep current) & auto-syncing
       app.json, package.json, package-lock.json, UtilitySheet.tsx, venueSearch.ts.
    2. Release notes entry (or auto-generating bullets from git log since last tag).
    3. Optional commit & annotated tag (vX.Y.Z).
    4. Signed Android release APK build (scripts/build-android-apk.ps1) + automatic
       binary privacy audit on assets/index.android.bundle (blocks publish on leaks).
    5. Push master & tag to origin (honors HTTP_PROXY / HTTPS_PROXY env vars).
    6. GitHub Release publication via gh CLI with .apk + .sha256 assets.

  Use -DryRun to preview without modifying files or running builds/pushes.
#>

param(
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $ProjectRoot

function Read-YesNo {
  param(
    [string]$Prompt,
    [bool]$Default = $true
  )
  $suffix = if ($Default) { "[Y/n]" } else { "[y/N]" }
  $ans = Read-Host "$Prompt $suffix"
  if ([string]::IsNullOrWhiteSpace($ans)) { return $Default }
  return ($ans.Trim().ToLowerInvariant() -match "^(y|yes)$")
}

function Resolve-GhCommand {
  $cmd = Get-Command gh -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $pluginGh = Join-Path $env:USERPROFILE ".gemini\config\plugins\github\skills\github\scripts\gh.cmd"
  if (Test-Path $pluginGh) { return $pluginGh }
  return $null
}

function Parse-SemVer {
  param([string]$Ver)
  if ($Ver -match "^(\d+)\.(\d+)\.(\d+)$") {
    return @{
      Major = [int]$Matches[1]
      Minor = [int]$Matches[2]
      Patch = [int]$Matches[3]
    }
  }
  throw "Invalid SemVer format: '$Ver'. Expected X.Y.Z (e.g. 1.4.2)."
}

function Update-JsonVersionFields {
  param(
    [string]$TargetVersion,
    [int]$TargetVersionCode
  )

  # 1. app.json
  $appJsonPath = Join-Path $ProjectRoot "app.json"
  $appText = [System.IO.File]::ReadAllText($appJsonPath, [System.Text.Encoding]::UTF8)
  $appText = [regex]::Replace($appText, '("version"\s*:\s*")[^"]+(")', "`${1}$TargetVersion`$2", 1)
  $appText = [regex]::Replace($appText, '("buildNumber"\s*:\s*")[^"]+(")', "`${1}$TargetVersionCode`$2", 1)
  $appText = [regex]::Replace($appText, '("versionCode"\s*:\s*)\d+', "`${1}$TargetVersionCode", 1)
  [System.IO.File]::WriteAllText($appJsonPath, $appText, (New-Object System.Text.UTF8Encoding($false)))

  # 2. package.json
  $pkgPath = Join-Path $ProjectRoot "package.json"
  $pkgText = [System.IO.File]::ReadAllText($pkgPath, [System.Text.Encoding]::UTF8)
  $pkgText = [regex]::Replace($pkgText, '("version"\s*:\s*")[^"]+(")', "`${1}$TargetVersion`$2", 1)
  [System.IO.File]::WriteAllText($pkgPath, $pkgText, (New-Object System.Text.UTF8Encoding($false)))

  # 3. package-lock.json (root & packages[""])
  $lockPath = Join-Path $ProjectRoot "package-lock.json"
  if (Test-Path $lockPath) {
    $lockText = [System.IO.File]::ReadAllText($lockPath, [System.Text.Encoding]::UTF8)
    $rxLock = New-Object System.Text.RegularExpressions.Regex('("version"\s*:\s*")[^"]+(")')
    $lockText = $rxLock.Replace($lockText, "`${1}$TargetVersion`$2", 2)
    [System.IO.File]::WriteAllText($lockPath, $lockText, (New-Object System.Text.UTF8Encoding($false)))
  }

  # 4. src/components/UtilitySheet.tsx (short X.Y & full 版本 X.Y.Z)
  $parts = Parse-SemVer $TargetVersion
  $shortVer = "$($parts.Major).$($parts.Minor)"
  $utilPath = Join-Path $ProjectRoot "src\components\UtilitySheet.tsx"
  if (Test-Path $utilPath) {
    $utilText = [System.IO.File]::ReadAllText($utilPath, [System.Text.Encoding]::UTF8)
    $utilText = [regex]::Replace($utilText, '(版本\s*)\d+\.\d+\.\d+', "`${1}$TargetVersion")
    $utilText = [regex]::Replace($utilText, '(\{ color: c\.text\.tertiary \}\}>\s*)\d+\.\d+(\s*</Text>)', "`${1}$shortVer`$2")
    [System.IO.File]::WriteAllText($utilPath, $utilText, (New-Object System.Text.UTF8Encoding($false)))
  }

  # 5. src/utils/venueSearch.ts (Helico/X.Y User-Agent)
  $venuePath = Join-Path $ProjectRoot "src\utils\venueSearch.ts"
  if (Test-Path $venuePath) {
    $venueText = [System.IO.File]::ReadAllText($venuePath, [System.Text.Encoding]::UTF8)
    $venueText = [regex]::Replace($venueText, 'Helico/\d+\.\d+', "Helico/$shortVer")
    [System.IO.File]::WriteAllText($venuePath, $venueText, (New-Object System.Text.UTF8Encoding($false)))
  }
}

function Invoke-BinaryPrivacyAudit {
  param([string]$ApkPath)
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [System.IO.Compression.ZipFile]::OpenRead($ApkPath)
  try {
    $entry = $zip.GetEntry("assets/index.android.bundle")
    if (-not $entry) {
      throw "Missing assets/index.android.bundle inside APK: $ApkPath"
    }
    $ms = New-Object System.IO.MemoryStream
    $stream = $entry.Open()
    $stream.CopyTo($ms)
    $stream.Dispose()
    $bytes = $ms.ToArray()
    $ms.Dispose()
  } finally {
    $zip.Dispose()
  }
  $txt = [System.Text.Encoding]::GetEncoding(28591).GetString($bytes)
  $forbidden = @(
    "real2026",
    "1128146106807538",
    "orderdetail",
    "flightsignature",
    "JL894",
    "MU539",
    "createReal2026Events",
    "loadReal2026Data",
    "AGENTS.md",
    "RELEASE_SOP"
  )
  $hits = @()
  foreach ($p in $forbidden) {
    if ($txt.IndexOf($p, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
      $hits += $p
    }
  }
  Write-Host "Binary Privacy Audit: bundle=$($bytes.Length) bytes, leakHits=$($hits.Count)"
  if ($hits.Count -gt 0) {
    throw "BINARY PRIVACY AUDIT FAILED! Found forbidden strings: $($hits -join ', ')"
  }
  Write-Host "[PASS] BINARY_PRIVACY_AUDIT=PASS" -ForegroundColor Green
}

function Get-RepoSlugFromRemote {
  param([string]$RemoteUrl)
  if ($RemoteUrl -match "github\.com[:/]([^/]+/[^/]+?)(?:\.git)?$") {
    return $Matches[1]
  }
  return ""
}

function Get-GitProxyArgs {
  $argsList = @()
  if ($env:HTTP_PROXY) {
    $argsList += "-c"; $argsList += "http.proxy=$env:HTTP_PROXY"
  } elseif ($env:http_proxy) {
    $argsList += "-c"; $argsList += "http.proxy=$env:http_proxy"
  }
  if ($env:HTTPS_PROXY) {
    $argsList += "-c"; $argsList += "https.proxy=$env:HTTPS_PROXY"
  } elseif ($env:https_proxy) {
    $argsList += "-c"; $argsList += "https.proxy=$env:https_proxy"
  }
  return $argsList
}

# --- 1. Status Overview ---
$appJson = Get-Content (Join-Path $ProjectRoot "app.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$curVer = [string]$appJson.expo.version
$curCode = [int]$appJson.expo.android.versionCode
$branch = (git rev-parse --abbrev-ref HEAD).Trim()
$originUrl = (git remote get-url origin 2>$null)
if ($originUrl) { $originUrl = $originUrl.Trim() }
$repoSlug = Get-RepoSlugFromRemote $originUrl
$dirtyLines = @(git status --short)
$lastTag = (git describe --tags --abbrev=0 2>$null)
if ($lastTag) { $lastTag = $lastTag.Trim() }

Write-Host ""
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "  Helico Interactive Release Assistant" -ForegroundColor Cyan
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "Repository   : $originUrl"
Write-Host "Branch       : $branch"
Write-Host "Current Ver  : v$curVer (versionCode $curCode)"
Write-Host "Last Tag     : $(if ($lastTag) { $lastTag } else { '(none)' })"
Write-Host "Working Tree : $(if ($dirtyLines.Count -eq 0) { 'Clean' } else { "$($dirtyLines.Count) modified/untracked file(s)" })"

if ($branch -ne "master") {
  Write-Host "[WARN] You are on branch '$branch', expected 'master'." -ForegroundColor Yellow
}

if ($DryRun) {
  $sv = Parse-SemVer $curVer
  $previewNext = "$($sv.Major).$($sv.Minor).$($sv.Patch + 1)"
  $ghPath = Resolve-GhCommand
  Write-Host ""
  Write-Host "[DRY-RUN] Previewing next patch version : v$previewNext (versionCode $($curCode + 1))" -ForegroundColor Green
  Write-Host "[DRY-RUN] Detected GitHub repo slug   : $(if ($repoSlug) { $repoSlug } else { '(unknown)' })"
  Write-Host "[DRY-RUN] Detected gh CLI             : $(if ($ghPath) { $ghPath } else { '(not found)' })"
  Write-Host "[DRY-RUN] Git proxy env args          : $((Get-GitProxyArgs) -join ' ')"
  Write-Host "[DRY-RUN] No files modified and no commands executed." -ForegroundColor Green
  exit 0
}

# --- 2. Version Bump Selection ---
$sv = Parse-SemVer $curVer
$vPatch = "$($sv.Major).$($sv.Minor).$($sv.Patch + 1)"
$vMinor = "$($sv.Major).$($sv.Minor + 1).0"
$vMajor = "$($sv.Major + 1).0.0"

Write-Host ""
Write-Host "Select release version:" -ForegroundColor White
Write-Host "  [1] Patch  -> v$vPatch (versionCode $($curCode + 1))"
Write-Host "  [2] Minor  -> v$vMinor (versionCode $($curCode + 1))"
Write-Host "  [3] Major  -> v$vMajor (versionCode $($curCode + 1))"
Write-Host "  [4] Custom X.Y.Z"
Write-Host "  [5] Keep current -> v$curVer (versionCode $curCode)"
$choice = (Read-Host "Choice [1-5] (default 1)").Trim()
if ([string]::IsNullOrWhiteSpace($choice)) { $choice = "1" }

$nextVer = $curVer
$nextCode = $curCode
switch ($choice) {
  "1" { $nextVer = $vPatch; $nextCode = $curCode + 1 }
  "2" { $nextVer = $vMinor; $nextCode = $curCode + 1 }
  "3" { $nextVer = $vMajor; $nextCode = $curCode + 1 }
  "4" {
    $custom = (Read-Host "Enter custom SemVer (X.Y.Z)").Trim()
    [void](Parse-SemVer $custom)
    $nextVer = $custom
    $nextCode = $curCode + 1
  }
  "5" { $nextVer = $curVer; $nextCode = $curCode }
  default { throw "Invalid choice: $choice" }
}

$tagName = "v$nextVer"

# --- 3. Release Notes ---
Write-Host ""
$notesInput = Read-Host "Release notes summary (leave blank to auto-generate from git log)"
$autoNotes = ""
if ($lastTag) {
  $commits = @(git log "$lastTag..HEAD" --pretty=format:"- %s")
} else {
  $commits = @(git log -n 10 --pretty=format:"- %s")
}
if ($commits.Count -gt 0) {
  $autoNotes = ($commits -join "`n")
} else {
  $autoNotes = "- Maintenance release $tagName"
}
$releaseNotesBody = if ([string]::IsNullOrWhiteSpace($notesInput)) { $autoNotes } else { "- $($notesInput.Trim())" }

# --- 4. Action Toggles ---
Write-Host ""
$doCommitTag = Read-YesNo "Commit version bump & create tag $tagName?" $true
$doBuildApk = Read-YesNo "Build signed Android APK + run binary privacy audit?" $true
$doPush = Read-YesNo "Push '$branch' and tag '$tagName' to origin?" $true
$doGhRelease = Read-YesNo "Publish GitHub Release '$tagName'?" $true
$isDraft = $false
$isPrerelease = $false
if ($doGhRelease) {
  $isDraft = Read-YesNo "  Mark release as Draft?" $false
  $isPrerelease = Read-YesNo "  Mark release as Prerelease?" $false
}

$ghExe = $null
if ($doGhRelease) {
  $ghExe = Resolve-GhCommand
  if (-not $ghExe) {
    throw "GitHub CLI (gh) not found in PATH or Antigravity GitHub plugin directory."
  }
  if (-not $repoSlug) {
    throw "Could not parse GitHub owner/repo from origin URL: $originUrl"
  }
}

# --- 5. Confirmation Summary ---
Write-Host ""
Write-Host "---------------- Release Plan ----------------" -ForegroundColor Cyan
Write-Host "Version       : v$curVer (b$curCode) -> v$nextVer (b$nextCode)"
Write-Host "Tag           : $tagName"
Write-Host "Branch        : $branch"
Write-Host "Commit & Tag  : $doCommitTag"
Write-Host "Build APK     : $doBuildApk"
Write-Host "Push Origin   : $doPush"
Write-Host "GH Release    : $doGhRelease$(if ($doGhRelease) { " ($repoSlug, draft=$isDraft, prerelease=$isPrerelease)" })"
Write-Host "Notes Preview :"
Write-Host $releaseNotesBody
Write-Host "----------------------------------------------" -ForegroundColor Cyan

if (-not (Read-YesNo "Proceed with this release plan?" $true)) {
  Write-Host "Release cancelled." -ForegroundColor Yellow
  exit 0
}

# --- 6. Update Version Metadata ---
if ($nextVer -ne $curVer -or $nextCode -ne $curCode) {
  Write-Host "`n==> Updating version metadata to v$nextVer (b$nextCode)..." -ForegroundColor Cyan
  Update-JsonVersionFields -TargetVersion $nextVer -TargetVersionCode $nextCode
}

# --- 7. Commit & Tag ---
if ($doCommitTag) {
  Write-Host "`n==> Staging, committing & tagging $tagName..." -ForegroundColor Cyan
  git add -A
  if ($LASTEXITCODE -ne 0) { throw "git add failed" }
  $staged = @(git diff --cached --name-only)
  if ($staged.Count -gt 0) {
    git commit -m "release: Helico $tagName (b$nextCode)"
    if ($LASTEXITCODE -ne 0) { throw "git commit failed" }
  } else {
    Write-Host "Nothing new to commit."
  }
  $existingTag = (git tag -l $tagName)
  if ($existingTag) {
    Write-Host "Tag $tagName already exists locally." -ForegroundColor Yellow
  } else {
    git tag -a $tagName -m "Helico $tagName (b$nextCode)"
    if ($LASTEXITCODE -ne 0) { throw "git tag failed" }
  }
}

# --- 8. Build Signed APK + Binary Privacy Audit ---
$apkPath = Join-Path $ProjectRoot "releases\Helico-v$nextVer-b$nextCode-android-release.apk"
$shaPath = "$apkPath.sha256"
$apkHash = ""

if ($doBuildApk) {
  Write-Host "`n==> Building signed Android release APK..." -ForegroundColor Cyan
  & powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "build-android-apk.ps1")
  if ($LASTEXITCODE -ne 0) { throw "APK build failed" }
  if (-not (Test-Path $apkPath)) { throw "Expected APK not found: $apkPath" }
  Invoke-BinaryPrivacyAudit -ApkPath $apkPath
  $apkHash = (Get-FileHash -Path $apkPath -Algorithm SHA256).Hash.ToLowerInvariant()
}

# --- 9. Push to Origin ---
if ($doPush) {
  Write-Host "`n==> Pushing '$branch' and '$tagName' to origin..." -ForegroundColor Cyan
  $proxyArgs = Get-GitProxyArgs
  $pushCmd = @() + $proxyArgs + @("push", "origin", $branch, $tagName)
  & git @pushCmd
  if ($LASTEXITCODE -ne 0) { throw "git push failed" }
}

# --- 10. Publish GitHub Release ---
$releaseUrl = ""
if ($doGhRelease) {
  Write-Host "`n==> Publishing GitHub Release $tagName on $repoSlug..." -ForegroundColor Cyan
  $fullNotes = @"
## Helico $tagName (Android Release · build $nextCode)

$releaseNotesBody
"@
  if ($apkHash) {
    $sizeMB = [math]::Round((Get-Item $apkPath).Length / 1MB, 2)
    $fullNotes += @"


### Verification
- **SHA-256**: ``$apkHash``
- **APK Size**: ``$sizeMB MB``
- **Binary Privacy Audit**: ``PASS`` (``0`` personal leak hits)
"@
  }

  $ghArgs = @("release", "create", $tagName)
  if ((Test-Path $apkPath) -and (Test-Path $shaPath)) {
    $ghArgs += $apkPath
    $ghArgs += $shaPath
  } elseif ($doBuildApk) {
    throw "APK or SHA-256 file missing before GitHub release upload."
  }
  $ghArgs += @("--repo", $repoSlug, "--target", $branch, "--title", "Helico $tagName (Android Release)", "--notes", $fullNotes)
  if ($isDraft) { $ghArgs += "--draft" }
  if ($isPrerelease) { $ghArgs += "--prerelease" }

  $releaseUrl = (& $ghExe @ghArgs | Select-Object -Last 1)
  if ($LASTEXITCODE -ne 0) { throw "gh release create failed" }
}

Write-Host ""
Write-Host "===============================================" -ForegroundColor Green
Write-Host "  RELEASE COMPLETE: Helico $tagName (b$nextCode)" -ForegroundColor Green
Write-Host "===============================================" -ForegroundColor Green
if (Test-Path $apkPath) { Write-Host "APK     : $apkPath" }
if ($apkHash)           { Write-Host "SHA-256 : $apkHash" }
if ($releaseUrl)        { Write-Host "Release : $releaseUrl" }
