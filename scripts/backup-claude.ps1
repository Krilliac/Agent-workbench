# backup-claude.ps1 - mirror ~/.claude (memory, settings, scripts, projects, plugins...)
# to a secondary fixed drive, resolved at runtime - NOT hardcoded:
#   preferred = non-system fixed drive with the most free space (>5 GB free)
#   fallback  = the system drive (protects against ~/.claude corruption/deletion only)
# Mirrors with robocopy /MIR into <Drive>:\ClaudeBackup\claude.
# Exclusions:
#   directories: cache, paste-cache, shell-snapshots, downloads, telemetry, daemon,
#                session-env, sessions, backups (regenerable ephemera)
#   files:       *.lock, .credentials.json, .env*, *.key, *.pem, *token*, *secret*
#   junctions/symlinked dirs are never followed (robocopy /XJ).
# ACL hardening: before copying, each destination directory is restricted to SYSTEM,
# Administrators and the current user (inheritance removed). A destination that is a
# reparse point, or whose ACL cannot be restricted (e.g. pre-existing folder owned by
# another SID), is SKIPPED loudly: message on console + stderr with a remediation hint.
# Later destinations are still tried so that some backup exists.
# Parameters:
#   -IfDue           only run if the last successful backup is older than -MaxAgeHours
#   -MaxAgeHours <n> freshness threshold for -IfDue (default 24)
#   -SourceDir <p>   directory to back up (default ~/.claude)
#   -DestinationPaths <p[]>  explicit destination directories, tried in order
#                    (default: auto-resolved drives as described above)
# Exit codes:
#   0  mirrored to a destination and no destination was skipped
#   1  total failure: no destination received a mirror
#   2  at least one destination was skipped because its ACL could not be restricted
#      (even if a later destination succeeded); the summary line names each one; the .last-backup stamp
#      is not refreshed, so -IfDue retries next time
[CmdletBinding()]
param(
  [switch]$IfDue,
  [int]$MaxAgeHours = 24,
  [string]$SourceDir = (Join-Path $env:USERPROFILE '.claude'),
  [string[]]$DestinationPaths = @()
)

$ErrorActionPreference = 'Continue'
$src   = $SourceDir
$stamp = Join-Path $src '.last-backup'
$log   = Join-Path $src 'backup.log'

if ($IfDue -and (Test-Path $stamp)) {
  $age = (Get-Date) - (Get-Item $stamp).LastWriteTime
  if ($age.TotalHours -lt $MaxAgeHours) { return }
}

function Set-RestrictedDirectoryAcl {
  param([Parameter(Mandatory = $true)][string]$Path)
  if (Test-Path -LiteralPath $Path) {
    $attrs = [System.IO.File]::GetAttributes($Path)
    if (($attrs -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
      throw "Refusing to back up into reparse point: $Path"
    }
  } else {
    [System.IO.Directory]::CreateDirectory($Path) | Out-Null
  }
  $acl = Get-Acl -LiteralPath $Path -ErrorAction Stop
  $acl.SetAccessRuleProtection($true, $false)
  foreach ($existingRule in @($acl.Access)) {
    [void]$acl.RemoveAccessRule($existingRule)
  }
  $inherit = [System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor `
             [System.Security.AccessControl.InheritanceFlags]::ObjectInherit
  $prop = [System.Security.AccessControl.PropagationFlags]::None
  $allow = [System.Security.AccessControl.AccessControlType]::Allow
  $full = [System.Security.AccessControl.FileSystemRights]::FullControl
  $identities = @(
    [System.Security.Principal.SecurityIdentifier]::new([System.Security.Principal.WellKnownSidType]::LocalSystemSid, $null),
    [System.Security.Principal.SecurityIdentifier]::new([System.Security.Principal.WellKnownSidType]::BuiltinAdministratorsSid, $null),
    [System.Security.Principal.WindowsIdentity]::GetCurrent().User
  )
  foreach ($sid in $identities) {
    $rule = [System.Security.AccessControl.FileSystemAccessRule]::new($sid, $full, $inherit, $prop, $allow)
    $acl.AddAccessRule($rule)
  }
  Set-Acl -LiteralPath $Path -AclObject $acl -ErrorAction Stop
}

# Resolve target destinations: explicit paths if supplied, otherwise every local
# fixed disk, non-system first (most free space wins), system drive last as fallback.
if ($DestinationPaths.Count -gt 0) {
  $destinations = @($DestinationPaths)
} else {
  $sysDrive = $env:SystemDrive   # e.g. "C:"
  $fixed = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' -ErrorAction SilentlyContinue)
  $candidates = @($fixed |
    Where-Object { $_.DeviceID -ne $sysDrive -and $_.FreeSpace -gt 5GB } |
    Sort-Object FreeSpace -Descending |
    ForEach-Object { $_.DeviceID })
  $candidates += $sysDrive
  $destinations = @($candidates | ForEach-Object { Join-Path "$_\" 'ClaudeBackup\claude' })
}

$exDirs = @('cache','paste-cache','shell-snapshots','downloads','telemetry','daemon','session-env','sessions','backups') |
  ForEach-Object { Join-Path $src $_ }
$exFiles = @('*.lock', '.credentials.json', '.env*', '*.key', '*.pem', '*token*', '*secret*')

$started = Get-Date
$target = $null
$aclSkipped = @()
foreach ($dest in $destinations) {
  try {
    Set-RestrictedDirectoryAcl -Path $dest
  } catch {
    $reason = $_.Exception.Message
    "$((Get-Date).ToString('o')) FAILED (acl: $reason) -> $dest" | Out-File $log -Append -Encoding utf8
    $aclSkipped += $dest
    $msg = "claude backup: SKIPPED destination '$dest': could not restrict its ACL ($reason). " +
           "Fix: run once elevated 'takeown /f ""$dest"" /r /d y' then 'icacls ""$dest"" /reset /t', " +
           "or delete the folder so this script recreates it."
    Write-Host $msg
    [Console]::Error.WriteLine($msg)
    continue
  }
  $rcArgs = @($src, $dest, '/MIR', '/XJ', '/R:1', '/W:1', '/NFL', '/NDL', '/NP', '/NJH',
              '/XF') + $exFiles + @('/XD') + $exDirs
  & robocopy @rcArgs | Out-Null
  $code = $LASTEXITCODE   # robocopy: 0-7 = success flavors, >=8 = failure
  if ($code -lt 8) { $target = $dest; break }
  "$((Get-Date).ToString('o')) FAILED (rc=$code) -> $dest" | Out-File $log -Append -Encoding utf8
}

$secs = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
$skipNote = if ($aclSkipped.Count -gt 0) { " [SKIPPED (acl): $($aclSkipped -join ', ')]" } else { '' }
if ($target) {
  if ($aclSkipped.Count -eq 0) { "$((Get-Date).ToString('o')) OK (${secs}s) -> $target$skipNote" | Out-File $stamp -Encoding utf8 }
  "$((Get-Date).ToString('o')) OK (${secs}s) -> $target$skipNote" | Out-File $log -Append -Encoding utf8
  Write-Host "claude backup: mirrored ~/.claude -> $target (${secs}s)$skipNote"
  if ($aclSkipped.Count -gt 0) { exit 2 }
} else {
  Write-Host "claude backup FAILED on all targets: $($destinations -join ', ') - see $log$skipNote"
  exit 1
}
