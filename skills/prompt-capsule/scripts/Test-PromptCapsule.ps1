[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$CapsuleDirectory,

    [switch]$AsJson
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Get-FileSha256 {
    param([string]$Path)
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Get-StringSha256 {
    param([string]$Value)
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($Value)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        return ([System.BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-', '').ToLowerInvariant()
    }
    finally {
        $sha.Dispose()
    }
}

function Resolve-ContainedCapsulePath {
    param(
        [string]$BaseDirectory,
        [string]$RelativePath
    )
    if ([string]::IsNullOrWhiteSpace($RelativePath)) {
        throw 'Manifest contains an empty relative path.'
    }
    if ([System.IO.Path]::IsPathRooted($RelativePath) -or $RelativePath.Contains('..') -or $RelativePath.Contains(':')) {
        throw "Unsafe relative path in manifest: $RelativePath"
    }
    $normalizedBase = [System.IO.Path]::GetFullPath($BaseDirectory).TrimEnd('\', '/')
    $basePrefix = $normalizedBase + [System.IO.Path]::DirectorySeparatorChar
    $candidate = [System.IO.Path]::GetFullPath((Join-Path $normalizedBase $RelativePath))
    if (-not $candidate.StartsWith($basePrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Manifest path escapes capsule directory: $RelativePath"
    }
    if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) {
        throw "Missing capsule file: $RelativePath"
    }
    $current = $candidate
    while ($current.Length -gt $normalizedBase.Length) {
        $attrs = [System.IO.File]::GetAttributes($current)
        if (($attrs -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw "Reparse point not allowed in capsule: $RelativePath"
        }
        $parent = [System.IO.Path]::GetDirectoryName($current)
        if ([string]::IsNullOrEmpty($parent) -or $parent -eq $current) { break }
        $current = $parent
    }
    return $candidate
}

$resolvedDirectory = (Resolve-Path -LiteralPath $CapsuleDirectory).Path
$manifestPath = Join-Path $resolvedDirectory 'capsule.json'
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
    throw "Missing capsule manifest: $manifestPath"
}

$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if ($manifest.schema_version -ne 1) {
    throw "Unsupported capsule schema version: $($manifest.schema_version)"
}
if ([string]::IsNullOrWhiteSpace([string]$manifest.capsule_id)) {
    throw 'Manifest capsule_id is missing.'
}
if ([string]::IsNullOrWhiteSpace([string]$manifest.source_sha256)) {
    throw 'Manifest source_sha256 is missing.'
}
if ([string]::IsNullOrWhiteSpace([string]$manifest.integrity_root_sha256)) {
    throw 'Manifest integrity_root_sha256 is missing.'
}

$verified = [System.Collections.Generic.List[object]]::new()
$verifiedByFullPath = [System.Collections.Generic.Dictionary[string, string]]::new([System.StringComparer]::OrdinalIgnoreCase)
foreach ($entry in @($manifest.integrity_entries)) {
    $relativePath = [string]$entry.path
    $filePath = Resolve-ContainedCapsulePath -BaseDirectory $resolvedDirectory -RelativePath $relativePath
    if ($verifiedByFullPath.ContainsKey($filePath)) {
        throw "Duplicate integrity entry in manifest: $relativePath"
    }
    $expected = ([string]$entry.sha256).ToLowerInvariant()
    if ([string]::IsNullOrWhiteSpace($expected)) {
        throw "Missing sha256 for integrity entry: $relativePath"
    }
    $actual = Get-FileSha256 -Path $filePath
    if ($actual -ne $expected) {
        throw "Hash mismatch for $relativePath. Expected $expected, got $actual."
    }
    $verifiedByFullPath[$filePath] = $actual
    $verified.Add([ordered]@{ path = $relativePath; sha256 = $actual })
}

$rootMaterial = (($verified | ForEach-Object { '{0}:{1}' -f $_.path, $_.sha256 }) -join "`n") + "`n"
$actualRoot = Get-StringSha256 -Value $rootMaterial
if ($actualRoot -ne ([string]$manifest.integrity_root_sha256).ToLowerInvariant()) {
    throw 'Capsule integrity root mismatch.'
}

$promptPath = Resolve-ContainedCapsulePath -BaseDirectory $resolvedDirectory -RelativePath 'prompt.md'
if (-not $verifiedByFullPath.ContainsKey($promptPath)) {
    throw 'Manifest integrity_entries must include prompt.md.'
}
if ($verifiedByFullPath[$promptPath] -ne ([string]$manifest.source_sha256).ToLowerInvariant()) {
    throw 'Manifest source_sha256 does not match verified prompt.md.'
}

$images = @($manifest.images)
if ($images.Count -lt 1) {
    throw 'Manifest contains no prompt card images.'
}

$expectedFullPaths = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
[void]$expectedFullPaths.Add($promptPath)

Add-Type -AssemblyName System.Drawing
$visualTokenTotal = 0
foreach ($imageEntry in $images) {
    $imageRelPath = [string]$imageEntry.path
    $imagePath = Resolve-ContainedCapsulePath -BaseDirectory $resolvedDirectory -RelativePath $imageRelPath
    if (-not $expectedFullPaths.Add($imagePath)) {
        throw "Duplicate image path in manifest: $imageRelPath"
    }
    if (-not $verifiedByFullPath.ContainsKey($imagePath)) {
        throw "Manifest integrity_entries is missing image: $imageRelPath"
    }
    $expectedImageSha = ([string]$imageEntry.sha256).ToLowerInvariant()
    if ([string]::IsNullOrWhiteSpace($expectedImageSha) -or $verifiedByFullPath[$imagePath] -ne $expectedImageSha) {
        throw "Image sha256 does not match verified integrity entry: $imageRelPath"
    }
    $image = [System.Drawing.Image]::FromFile($imagePath)
    try {
        if ($image.Width -ne [int]$imageEntry.width -or $image.Height -ne [int]$imageEntry.height) {
            throw "Image dimensions do not match manifest: $($imageEntry.path)"
        }
        $tokens = [int]([Math]::Ceiling($image.Width / 28.0) * [Math]::Ceiling($image.Height / 28.0))
        if ($tokens -ne [int]$imageEntry.visual_tokens) {
            throw "Visual-token count does not match manifest: $($imageEntry.path)"
        }
        $visualTokenTotal += $tokens
    }
    finally {
        $image.Dispose()
    }
}
if ($verifiedByFullPath.Count -ne $expectedFullPaths.Count) {
    throw 'Manifest integrity_entries must cover exactly prompt.md and manifest images.'
}
if ($visualTokenTotal -ne [int]$manifest.visual_tokens_total) {
    throw 'Total visual-token count does not match manifest.'
}

$result = [pscustomobject]@{
    valid = $true
    capsule_id = [string]$manifest.capsule_id
    directory = $resolvedDirectory
    files_verified = $verified.Count
    pages = @($manifest.images).Count
    visual_tokens = $visualTokenTotal
    integrity_root_sha256 = $actualRoot
}

if ($AsJson) {
    $result | ConvertTo-Json -Depth 4
}
else {
    $result
}
