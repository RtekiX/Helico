<#
.SYNOPSIS
  Reproducible Local Expo CNG Release APK Builder for FlashGuide (Windows).

.DESCRIPTION
  1. Verifies JAVA_HOME, ANDROID_HOME, and release upload keystore config (~/.gradle/gradle.properties).
  2. Runs `npm run release:check`.
  3. Copies the project into a temporary pure-ASCII staging directory (C:\b)
     and redirects CMake/Ninja staging to C:\cx with CMAKE_OBJECT_PATH_MAX=160
     when the workspace path contains non-ASCII characters (e.g. non-ASCII folders) so AGP,
     Gradle, and CMake/Ninja avoid both non-ASCII and 260-char MAX_PATH failures.
  4. Runs `npx expo prebuild --platform android --clean` and `./gradlew :app:assembleRelease --no-daemon`.
  5. Audits the APK with `apksigner` (verifying non-debug release signature) and `aapt2`
     (verifying package, versionName, versionCode, and ZERO CAMERA/RECORD_AUDIO permissions).
  6. Archives APK + SHA-256 into releases/ and cleans up the generated android/ folder + junction.
#>

param(
  [string]$StagingPath = "C:\b",
  [string]$CxxDir = "C:\cx",
  [switch]$AllAbis,
  [switch]$SkipChecks,
  [switch]$KeepStagingDir
)

$ErrorActionPreference = "Stop"

$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$AppJson = Get-Content (Join-Path $ProjectRoot "app.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$Version = $AppJson.expo.version
$VersionCode = $AppJson.expo.android.versionCode
$PackageName = $AppJson.expo.android.package

Write-Host "=== FlashGuide Local Android Release Build ===" -ForegroundColor Cyan
Write-Host "Project : $ProjectRoot"
Write-Host "App ID  : $PackageName (v$Version / versionCode $VersionCode)"

# 1. Toolchain resolution
if (-not $env:JAVA_HOME -or -not (Test-Path (Join-Path $env:JAVA_HOME "bin\java.exe"))) {
  $DefaultJbr = "C:\Program Files\Android\Android Studio\jbr"
  if (Test-Path (Join-Path $DefaultJbr "bin\java.exe")) {
    $env:JAVA_HOME = $DefaultJbr
  } else {
    throw "JAVA_HOME not found. Install OpenJDK 17/21 or Android Studio JBR."
  }
}

if (-not $env:ANDROID_HOME -or -not (Test-Path $env:ANDROID_HOME)) {
  $DefaultSdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
  if (Test-Path $DefaultSdk) {
    $env:ANDROID_HOME = $DefaultSdk
  } else {
    throw "ANDROID_HOME not found at $DefaultSdk. Install Android SDK cmdline-tools first."
  }
}
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"

Write-Host "JAVA_HOME    : $env:JAVA_HOME"
Write-Host "ANDROID_HOME : $env:ANDROID_HOME"

# 2. Verify release upload keystore is configured (never silently ship debug-signed release!)
$GlobalGradleProps = Join-Path $env:USERPROFILE ".gradle\gradle.properties"
if (-not (Test-Path $GlobalGradleProps)) {
  throw "Missing $GlobalGradleProps. Configure FLASHGUIDE_UPLOAD_* properties before building a release APK."
}
$PropsText = Get-Content $GlobalGradleProps -Raw -Encoding UTF8
foreach ($key in @("FLASHGUIDE_UPLOAD_STORE_FILE", "FLASHGUIDE_UPLOAD_STORE_PASSWORD", "FLASHGUIDE_UPLOAD_KEY_ALIAS", "FLASHGUIDE_UPLOAD_KEY_PASSWORD")) {
  if ($PropsText -notmatch "(?m)^$key=.+") {
    throw "Missing required property '$key' in $GlobalGradleProps"
  }
}
$StoreLine = ($PropsText -split "`r?`n" | Where-Object { $_ -match "^FLASHGUIDE_UPLOAD_STORE_FILE=" } | Select-Object -First 1)
$StorePath = ($StoreLine -replace "^FLASHGUIDE_UPLOAD_STORE_FILE=", "").Trim()
if (-not (Test-Path $StorePath)) {
  throw "Keystore file not found: $StorePath"
}
Write-Host "Keystore     : $StorePath (verified present)"

# 3. Preflight gate
if (-not $SkipChecks) {
  Write-Host "`n==> Running npm run release:check..." -ForegroundColor Cyan
  Push-Location $ProjectRoot
  try {
    npm run release:check
    if ($LASTEXITCODE -ne 0) { throw "release:check failed (exit $LASTEXITCODE)" }
  } finally {
    Pop-Location
  }
}

# 4. Temporary pure-ASCII staging copy for non-ASCII path safety (bypasses Java getCanonicalPath())
$NeedsStaging = ($ProjectRoot -match "[^\x00-\x7F]")
$BuildRoot = $ProjectRoot
$CreatedStaging = $false

if ($NeedsStaging) {
  if (Test-Path $StagingPath) {
    $Item = Get-Item $StagingPath -Force
    if ($Item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
      cmd /c rmdir "$StagingPath" | Out-Null
    } else {
      Remove-Item -Path $StagingPath -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
  Write-Host "`n==> Staging pure-ASCII build copy: $StagingPath (excluding .git/android/releases)..." -ForegroundColor Cyan
  New-Item -ItemType Directory -Force -Path $StagingPath | Out-Null
  $ExcludeDirs = @(
    (Join-Path $ProjectRoot ".git"),
    (Join-Path $ProjectRoot "android"),
    (Join-Path $ProjectRoot "ios"),
    (Join-Path $ProjectRoot "releases"),
    (Join-Path $ProjectRoot ".expo"),
    (Join-Path $ProjectRoot "dist"),
    (Join-Path $ProjectRoot ".release-bundle-check")
  )
  robocopy "$ProjectRoot" "$StagingPath" /E /MT:16 /XD $ExcludeDirs /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy staging failed (exit $LASTEXITCODE)" }
  $CreatedStaging = $true
  $BuildRoot = $StagingPath
}

try {
  # 5. Expo CNG prebuild
  Write-Host "`n==> Running Expo CNG prebuild (--platform android --clean)..." -ForegroundColor Cyan
  Push-Location $BuildRoot
  try {
    npx expo prebuild --platform android --clean --no-install
    if ($LASTEXITCODE -ne 0) { throw "expo prebuild failed (exit $LASTEXITCODE)" }

    # Ensure local.properties points to ANDROID_HOME with escaped forward slashes
    $SdkEscaped = $env:ANDROID_HOME -replace "\\", "/"
    Set-Content -Path (Join-Path $BuildRoot "android\local.properties") -Value "sdk.dir=$SdkEscaped" -Encoding ASCII

    # Bump Gradle wrapper networkTimeout (10s default is too tight on slower links)
    $WrapperProps = Join-Path $BuildRoot "android\gradle\wrapper\gradle-wrapper.properties"
    if (Test-Path $WrapperProps) {
      $WpContent = Get-Content $WrapperProps -Raw -Encoding ASCII
      $WpContent = $WpContent -replace "networkTimeout=10000", "networkTimeout=120000"
      Set-Content -Path $WrapperProps -Value $WpContent -Encoding ASCII -NoNewline
    }

    # Prepare short CMake/Ninja staging init script to stay well below Windows 260-char MAX_PATH
    $CxxDirFwd = $CxxDir -replace "\\", "/"
    if (Test-Path $CxxDir) {
      Remove-Item -Path $CxxDir -Recurse -Force -ErrorAction SilentlyContinue
    }
    New-Item -ItemType Directory -Force -Path $CxxDir | Out-Null
    $InitGradlePath = Join-Path $BuildRoot "android\short-cxx.init.gradle"
    $InitGradleContent = @"
allprojects { proj ->
  proj.pluginManager.withPlugin('com.android.application') {
    def androidExt = proj.extensions.findByName('android')
    if (androidExt != null) {
      androidExt.externalNativeBuild.cmake.buildStagingDirectory = proj.file('$CxxDirFwd')
      androidExt.defaultConfig.externalNativeBuild.cmake.arguments '-DCMAKE_OBJECT_PATH_MAX=160'
    }
  }
  proj.pluginManager.withPlugin('com.android.library') {
    def androidExt = proj.extensions.findByName('android')
    if (androidExt != null) {
      androidExt.externalNativeBuild.cmake.buildStagingDirectory = proj.file('$CxxDirFwd/' + proj.name)
      androidExt.defaultConfig.externalNativeBuild.cmake.arguments '-DCMAKE_OBJECT_PATH_MAX=160'
    }
  }
}
"@
    Set-Content -Path $InitGradlePath -Value $InitGradleContent -Encoding ASCII

    # 6. Gradle Release build (forward HTTP/HTTPS proxy env vars to JVM when present)
    $GradleArgs = @("--init-script", $InitGradlePath)
    if (-not $AllAbis) {
      $GradleArgs += "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a"
      Write-Host "Target ABIs: arm64-v8a,armeabi-v7a (use -AllAbis for x86/x86_64 emulators)."
    }
    if ($env:HTTPS_PROXY -match "^https?://([^:/]+):(\d+)") {
      $GradleArgs += "-Dhttps.proxyHost=$($Matches[1])"
      $GradleArgs += "-Dhttps.proxyPort=$($Matches[2])"
    }
    if ($env:HTTP_PROXY -match "^https?://([^:/]+):(\d+)") {
      $GradleArgs += "-Dhttp.proxyHost=$($Matches[1])"
      $GradleArgs += "-Dhttp.proxyPort=$($Matches[2])"
    }
    if ($GradleArgs.Count -gt 2) {
      Write-Host "Gradle proxy/ABI args configured."
    }

    Write-Host "`n==> Running Gradle :app:assembleRelease --no-daemon..." -ForegroundColor Cyan
    Push-Location (Join-Path $BuildRoot "android")
    try {
      & .\gradlew.bat :app:assembleRelease --no-daemon --stacktrace @GradleArgs
      if ($LASTEXITCODE -ne 0) { throw "Gradle assembleRelease failed (exit $LASTEXITCODE)" }
    } finally {
      Pop-Location
    }
  } finally {
    Pop-Location
  }

  $RawApk = Join-Path $BuildRoot "android\app\build\outputs\apk\release\app-release.apk"
  if (-not (Test-Path $RawApk)) {
    throw "Expected APK not found at $RawApk"
  }

  # 7. Locate latest Android build-tools (apksigner & aapt2)
  $BuildToolsRoot = Join-Path $env:ANDROID_HOME "build-tools"
  $LatestTools = Get-ChildItem $BuildToolsRoot -Directory | Sort-Object { [version]($_.Name -replace "[^0-9.]", "") } -Descending | Select-Object -First 1
  if (-not $LatestTools) { throw "No Android build-tools found in $BuildToolsRoot" }
  $ApkSigner = Join-Path $LatestTools.FullName "apksigner.bat"
  $Aapt2 = Join-Path $LatestTools.FullName "aapt2.exe"

  # 8. Verify signature
  Write-Host "`n==> Auditing APK signature (apksigner)..." -ForegroundColor Cyan
  $SigOut = & $ApkSigner verify --verbose --print-certs $RawApk 2>&1 | Out-String
  Write-Host $SigOut
  if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed!" }
  if ($SigOut -match "CN=Android Debug") {
    throw "APK is signed with Android Debug certificate! Expected release upload keystore."
  }

  # 9. Verify manifest metadata & minimal permissions
  Write-Host "==> Auditing APK manifest & permissions (aapt2)..." -ForegroundColor Cyan
  $Badging = & $Aapt2 dump badging $RawApk 2>&1 | Out-String
  if ($LASTEXITCODE -ne 0) { throw "aapt2 dump badging failed!" }
  $PkgLine = ($Badging -split "`r?`n" | Where-Object { $_ -match "^package:" } | Select-Object -First 1)
  Write-Host $PkgLine
  if ($PkgLine -notmatch "name='$PackageName'") { throw "Unexpected package name in APK: $PkgLine" }
  if ($PkgLine -notmatch "versionCode='$VersionCode'") { throw "Unexpected versionCode in APK: $PkgLine" }
  if ($PkgLine -notmatch "versionName='$Version'") { throw "Unexpected versionName in APK: $PkgLine" }

  $PermLines = ($Badging -split "`r?`n" | Where-Object { $_ -match "^uses-permission:" })
  Write-Host "Permissions:"
  $PermLines | ForEach-Object { Write-Host "  $_" }
  if ($Badging -match "android\.permission\.CAMERA") {
    throw "Forbidden permission detected: android.permission.CAMERA"
  }
  if ($Badging -match "android\.permission\.RECORD_AUDIO") {
    throw "Forbidden permission detected: android.permission.RECORD_AUDIO"
  }

  # 10. Archive APK + SHA-256 checksum
  $ReleaseDir = Join-Path $ProjectRoot "releases"
  New-Item -ItemType Directory -Force -Path $ReleaseDir | Out-Null
  $OutName = "FlashGuide-v$Version-b$VersionCode-android-release.apk"
  $OutApk = Join-Path $ReleaseDir $OutName
  $OutSha = "$OutApk.sha256"

  Copy-Item -Path $RawApk -Destination $OutApk -Force
  $Hash = (Get-FileHash -Path $OutApk -Algorithm SHA256).Hash.ToLowerInvariant()
  Set-Content -Path $OutSha -Value "$Hash  $OutName" -Encoding ASCII
  $SizeMB = [math]::Round((Get-Item $OutApk).Length / 1MB, 2)

  Write-Host "`n=== RELEASE BUILD SUCCEEDED ===" -ForegroundColor Green
  Write-Host "APK    : $OutApk ($SizeMB MB)"
  Write-Host "SHA256 : $Hash"
  Write-Host "Check  : $OutSha"
} finally {
  if (-not $KeepStagingDir -and (Test-Path $CxxDir)) {
    Write-Host "`n==> Removing temporary CMake staging dir: $CxxDir"
    Remove-Item -Path $CxxDir -Recurse -Force -ErrorAction SilentlyContinue
  }
  if ($CreatedStaging -and -not $KeepStagingDir -and (Test-Path $StagingPath)) {
    Write-Host "==> Removing temporary ASCII staging dir: $StagingPath"
    Remove-Item -Path $StagingPath -Recurse -Force -ErrorAction SilentlyContinue
  }
  if (-not $KeepStagingDir) {
    $GenAndroid = Join-Path $ProjectRoot "android"
    if (Test-Path $GenAndroid) {
      Write-Host "==> Cleaning generated android/ folder (preserving pure CNG)..."
      Remove-Item -Path $GenAndroid -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
}
