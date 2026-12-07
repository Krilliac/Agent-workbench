[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$skillRoot = Split-Path -Parent $scriptRoot
$fixture = Join-Path $skillRoot 'references\benchmark-fixture.md'
$tempRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
$testRoot = Join-Path $tempRoot ('prompt-capsule-selftest-{0}' -f [guid]::NewGuid().ToString('N'))

try {
    [System.IO.Directory]::CreateDirectory($testRoot) | Out-Null
    $created = & (Join-Path $scriptRoot 'New-PromptCapsule.ps1') `
        -PromptFile $fixture `
        -Name 'selftest' `
        -CapsuleId 'selftest-capsule-v1' `
        -OutputDirectory $testRoot `
        -Density Dense

    if ($created.pages -lt 1) { throw 'Renderer did not create any card pages.' }
    $validated = & (Join-Path $scriptRoot 'Test-PromptCapsule.ps1') -CapsuleDirectory $created.directory
    if (-not $validated.valid) { throw 'Validator did not report success.' }
    $measured = & (Join-Path $scriptRoot 'Measure-PromptCapsule.ps1') -CapsuleDirectory $created.directory
    if ($measured.estimated_text_tokens -le 0 -or $measured.exact_visual_tokens -le 0) {
        throw 'Token estimator returned a non-positive count.'
    }
    $dryRun = & (Join-Path $scriptRoot 'Invoke-PromptCapsuleBenchmark.ps1') -CapsuleDirectory $created.directory -Provider Both
    if ($dryRun.executed) { throw 'Benchmark dry run unexpectedly executed providers.' }
    if (@($dryRun.plan).Count -ne 2) { throw 'Benchmark dry run did not plan both providers.' }

    $savePolicyRejected = $false
    try {
        & (Join-Path $scriptRoot 'Invoke-PromptCapsuleBenchmark.ps1') -CapsuleDirectory $created.directory -Provider Claude -SavePolicy | Out-Null
    }
    catch {
        if ($_.Exception.Message -match 'SavePolicy requires -Execute') {
            $savePolicyRejected = $true
        }
        else {
            throw
        }
    }
    if (-not $savePolicyRejected) {
        throw 'Benchmark accepted -SavePolicy without -Execute.'
    }

    $mockProviderPath = Join-Path $testRoot 'mock-provider.ps1'
    $mockProvider = @'
$allArguments = @($args)
$isCodex = $allArguments -contains 'exec'
if ($isCodex -and $allArguments -contains '--ask-for-approval') {
    Write-Error 'Benchmark used the retired Codex --ask-for-approval flag.'
    exit 3
}
if ($isCodex -and -not ($allArguments -contains 'approval_policy="never"')) {
    Write-Error 'Benchmark did not pin the Codex approval policy to never.'
    exit 4
}
$prompt = if ($allArguments.Count -gt 0) { [string]$allArguments[-1] } else { '' }
$isImage = ($allArguments -contains '--image') -or $prompt.Contains('Cards:')
if ($isCodex -and $isImage -and
    ($allArguments.Count -lt 2 -or $allArguments[-2] -ne '--')) {
    Write-Error 'Codex image benchmark did not terminate variadic image arguments before the prompt.'
    exit 5
}
if ($isImage) {
    $cardPaths = [System.Collections.Generic.List[string]]::new()
    if ($isCodex) {
        for ($i = 0; $i -lt $allArguments.Count - 1; $i++) {
            if ($allArguments[$i] -eq '--image') {
                $cardPaths.Add([string]$allArguments[$i + 1])
            }
        }
    }
    else {
        $cardsMatch = [regex]::Match($prompt, '(?s)Cards:\r?\n(.+)$')
        if ($cardsMatch.Success) {
            foreach ($ln in ($cardsMatch.Groups[1].Value -split "`r?`n")) {
                if (-not [string]::IsNullOrWhiteSpace($ln)) { $cardPaths.Add($ln.Trim()) }
            }
        }
    }
    if ($cardPaths.Count -lt 1) {
        Write-Error 'Image benchmark did not pass any card paths.'
        exit 6
    }
    foreach ($cp in $cardPaths) {
        if (-not (Test-Path -LiteralPath $cp -PathType Leaf)) {
            Write-Error "Card path does not exist: $cp"
            exit 7
        }
    }
    $capsuleDir = Split-Path -Parent $cardPaths[0]
    $manifest = Get-Content -LiteralPath (Join-Path $capsuleDir 'capsule.json') -Raw | ConvertFrom-Json
    $sourceText = [System.IO.File]::ReadAllText((Join-Path $capsuleDir 'prompt.md'))
    $finalLine = @($sourceText -split "`r?`n" | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })[-1]
    $hashPrefix = ([string]$manifest.source_sha256).Substring(0, 16)
    if ($prompt.Contains($finalLine) -or $prompt.Contains($hashPrefix)) {
        Write-Error 'Image benchmark prompt leaked card-derived answer tokens.'
        exit 8
    }
    $ackValue = 'CAPSULE_ACK|{0}|{1}|{2}' -f $manifest.capsule_id, $hashPrefix, $finalLine
}
else {
    $prefixMatch = [regex]::Match($prompt, 'CAPSULE_ACK\|([^|\r\n]+)\|([^|\r\n]+)\|')
    $bodyMatch = [regex]::Match($prompt, '(?s)<canonical_prompt>\r?\n(.+?)\r?\n</canonical_prompt>')
    if (-not $prefixMatch.Success -or -not $bodyMatch.Success) {
        Write-Error 'Text benchmark prompt missing expected template or canonical_prompt.'
        exit 2
    }
    $finalLine = @($bodyMatch.Groups[1].Value -split "`r?`n" | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })[-1]
    $ackValue = 'CAPSULE_ACK|{0}|{1}|{2}' -f $prefixMatch.Groups[1].Value, $prefixMatch.Groups[2].Value, $finalLine
}
$inputTokens = if ($isImage) { 700 } else { 1000 }
$ack = $ackValue.Replace('\', '\\').Replace('"', '\"')
if ($isCodex) {
    [Console]::Error.WriteLine('mock codex diagnostic')
    '{"type":"item.completed","item":{"type":"agent_message","text":"' + $ack + '"},"usage":{"input_tokens":' + $inputTokens + ',"output_tokens":10}}'
}
else {
    '{"result":"' + $ack + '","usage":{"input_tokens":' + $inputTokens + ',"output_tokens":10},"total_cost_usd":0.001}'
}
exit 0
'@
    [System.IO.File]::WriteAllText($mockProviderPath, $mockProvider, [System.Text.UTF8Encoding]::new($false))
    $mockPolicyPath = Join-Path $testRoot 'policy.json'
    $mockLive = & (Join-Path $scriptRoot 'Invoke-PromptCapsuleBenchmark.ps1') `
        -CapsuleDirectory $created.directory `
        -Provider Both `
        -Execute `
        -SavePolicy `
        -PolicyPath $mockPolicyPath `
        -ClaudeCommand $mockProviderPath `
        -CodexCommand $mockProviderPath
    if (-not $mockLive.result.decisions.Claude.enabled -or -not $mockLive.result.decisions.Codex.enabled) {
        throw 'Mocked live benchmark did not enable both providers after a measured fidelity-preserving win.'
    }
    if (-not (Test-Path -LiteralPath $mockPolicyPath -PathType Leaf)) {
        throw 'Mocked live benchmark did not save its policy.'
    }

    # Verify a cheating provider that only echoes the text prompt cannot pass image fidelity.
    $cheatProviderPath = Join-Path $testRoot 'cheat-provider.ps1'
    $cheatProvider = @'
$allArguments = @($args)
$isCodex = $allArguments -contains 'exec'
$prompt = if ($allArguments.Count -gt 0) { [string]$allArguments[-1] } else { '' }
$isImage = ($allArguments -contains '--image') -or $prompt.Contains('Cards:')
$inputTokens = if ($isImage) { 100 } else { 1000 }
$m = [regex]::Match($prompt, 'CAPSULE_ACK\|[^\r\n]+')
$reply = if ($m.Success) { $m.Value } else { 'NO_ACK' }
$escaped = $reply.Replace('\', '\\').Replace('"', '\"')
if ($isCodex) {
    '{"type":"item.completed","item":{"type":"agent_message","text":"' + $escaped + '"},"usage":{"input_tokens":' + $inputTokens + ',"output_tokens":10}}'
}
else {
    '{"result":"' + $escaped + '","usage":{"input_tokens":' + $inputTokens + ',"output_tokens":10},"total_cost_usd":0.001}'
}
exit 0
'@
    [System.IO.File]::WriteAllText($cheatProviderPath, $cheatProvider, [System.Text.UTF8Encoding]::new($false))
    $cheatPolicyPath = Join-Path $testRoot 'cheat-policy.json'
    $cheatLive = & (Join-Path $scriptRoot 'Invoke-PromptCapsuleBenchmark.ps1') `
        -CapsuleDirectory $created.directory `
        -Provider Both `
        -Execute `
        -SavePolicy `
        -PolicyPath $cheatPolicyPath `
        -ClaudeCommand $cheatProviderPath `
        -CodexCommand $cheatProviderPath
    if ($cheatLive.result.decisions.Claude.image_fidelity_pass -or $cheatLive.result.decisions.Claude.enabled) {
        throw 'Cheating Claude provider unexpectedly passed image fidelity.'
    }
    if ($cheatLive.result.decisions.Codex.image_fidelity_pass -or $cheatLive.result.decisions.Codex.enabled) {
        throw 'Cheating Codex provider unexpectedly passed image fidelity.'
    }

    $promptPath = Join-Path $created.directory 'prompt.md'
    [System.IO.File]::AppendAllText($promptPath, "`nTAMPERED", [System.Text.UTF8Encoding]::new($false))
    $tamperCaught = $false
    try {
        & (Join-Path $scriptRoot 'Test-PromptCapsule.ps1') -CapsuleDirectory $created.directory | Out-Null
    }
    catch {
        $tamperCaught = $true
    }
    if (-not $tamperCaught) { throw 'Validator failed to detect source tampering.' }

    # M11-07 regression tests: manifest integrity coverage, path traversal, and reparse points.
    function Test-ValidatorRejects {
        param([string]$CapsuleDir, [string]$CaseName)
        $caught = $false
        try {
            & (Join-Path $scriptRoot 'Test-PromptCapsule.ps1') -CapsuleDirectory $CapsuleDir | Out-Null
        }
        catch {
            $caught = $true
        }
        if (-not $caught) {
            throw "Validator unexpectedly accepted invalid capsule case: $CaseName"
        }
    }

    function Get-LocalStringSha256 {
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

    $utf8NoBom = [System.Text.UTF8Encoding]::new($false)
    $secBase = & (Join-Path $scriptRoot 'New-PromptCapsule.ps1') `
        -PromptFile $fixture `
        -Name 'sectest' `
        -CapsuleId 'sectest-capsule-v1' `
        -OutputDirectory $testRoot `
        -Density Dense
    $outsidePng = Join-Path $testRoot 'outside-card.png'
    Copy-Item -LiteralPath (Join-Path $secBase.directory 'prompt-card-001.png') -Destination $outsidePng -Force

    # Case 1: empty integrity_entries with matching root hash + tampered prompt.md
    $caseEmptyDir = Join-Path $testRoot 'case-empty-entries'
    Copy-Item -LiteralPath $secBase.directory -Destination $caseEmptyDir -Recurse -Force
    [System.IO.File]::WriteAllText((Join-Path $caseEmptyDir 'prompt.md'), "TAMPERED PROMPT`n", $utf8NoBom)
    $mEmpty = Get-Content -LiteralPath (Join-Path $caseEmptyDir 'capsule.json') -Raw | ConvertFrom-Json
    $mEmpty.integrity_entries = @()
    $mEmpty.integrity_root_sha256 = Get-LocalStringSha256 -Value "`n"
    [System.IO.File]::WriteAllText((Join-Path $caseEmptyDir 'capsule.json'), (($mEmpty | ConvertTo-Json -Depth 8) + "`n"), $utf8NoBom)
    Test-ValidatorRejects -CapsuleDir $caseEmptyDir -CaseName 'empty integrity_entries bypass'

    # Case 2: relative traversal in manifest.images[].path
    $caseTravDir = Join-Path $testRoot 'case-image-traversal'
    Copy-Item -LiteralPath $secBase.directory -Destination $caseTravDir -Recurse -Force
    $mTrav = Get-Content -LiteralPath (Join-Path $caseTravDir 'capsule.json') -Raw | ConvertFrom-Json
    $mTrav.images[0].path = '..\outside-card.png'
    [System.IO.File]::WriteAllText((Join-Path $caseTravDir 'capsule.json'), (($mTrav | ConvertTo-Json -Depth 8) + "`n"), $utf8NoBom)
    Test-ValidatorRejects -CapsuleDir $caseTravDir -CaseName 'images[].path relative traversal'

    # Case 3: manifest.source_sha256 mismatch with integrity_entries prompt.md hash
    $caseSrcShaDir = Join-Path $testRoot 'case-source-sha-mismatch'
    Copy-Item -LiteralPath $secBase.directory -Destination $caseSrcShaDir -Recurse -Force
    $mSrcSha = Get-Content -LiteralPath (Join-Path $caseSrcShaDir 'capsule.json') -Raw | ConvertFrom-Json
    $mSrcSha.source_sha256 = ('0' * 64)
    [System.IO.File]::WriteAllText((Join-Path $caseSrcShaDir 'capsule.json'), (($mSrcSha | ConvertTo-Json -Depth 8) + "`n"), $utf8NoBom)
    Test-ValidatorRejects -CapsuleDir $caseSrcShaDir -CaseName 'source_sha256 mismatch'

    # Case 4: manifest.images[].sha256 mismatch with integrity_entries hash
    $caseImgShaDir = Join-Path $testRoot 'case-image-sha-mismatch'
    Copy-Item -LiteralPath $secBase.directory -Destination $caseImgShaDir -Recurse -Force
    $mImgSha = Get-Content -LiteralPath (Join-Path $caseImgShaDir 'capsule.json') -Raw | ConvertFrom-Json
    $mImgSha.images[0].sha256 = ('0' * 64)
    [System.IO.File]::WriteAllText((Join-Path $caseImgShaDir 'capsule.json'), (($mImgSha | ConvertTo-Json -Depth 8) + "`n"), $utf8NoBom)
    Test-ValidatorRejects -CapsuleDir $caseImgShaDir -CaseName 'images[].sha256 mismatch'

    # Case 5: integrity_entries omits image entry (prompt.md only)
    $caseMissingImgDir = Join-Path $testRoot 'case-missing-image-entry'
    Copy-Item -LiteralPath $secBase.directory -Destination $caseMissingImgDir -Recurse -Force
    $mMissImg = Get-Content -LiteralPath (Join-Path $caseMissingImgDir 'capsule.json') -Raw | ConvertFrom-Json
    $promptOnly = @($mMissImg.integrity_entries | Where-Object { $_.path -eq 'prompt.md' })
    $mMissImg.integrity_entries = $promptOnly
    $mMissImg.integrity_root_sha256 = Get-LocalStringSha256 -Value ("{0}:{1}`n" -f $promptOnly[0].path, $promptOnly[0].sha256)
    [System.IO.File]::WriteAllText((Join-Path $caseMissingImgDir 'capsule.json'), (($mMissImg | ConvertTo-Json -Depth 8) + "`n"), $utf8NoBom)
    Test-ValidatorRejects -CapsuleDir $caseMissingImgDir -CaseName 'integrity_entries omitting image'

    # Case 6: junction (reparse point) inside capsule directory escaping to outside folder
    $caseJuncDir = Join-Path $testRoot 'case-junction-escape'
    $outsideSub = Join-Path $testRoot 'outside-sub'
    [System.IO.Directory]::CreateDirectory($outsideSub) | Out-Null
    Copy-Item -LiteralPath $outsidePng -Destination (Join-Path $outsideSub 'card.png') -Force
    Copy-Item -LiteralPath $secBase.directory -Destination $caseJuncDir -Recurse -Force
    $juncPath = Join-Path $caseJuncDir 'linkdir'
    & cmd /c "mklink /J `"$juncPath`" `"$outsideSub`"" | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to create test directory junction at $juncPath"
    }
    try {
        $mJunc = Get-Content -LiteralPath (Join-Path $caseJuncDir 'capsule.json') -Raw | ConvertFrom-Json
        $imgSha = (Get-FileHash -LiteralPath (Join-Path $outsideSub 'card.png') -Algorithm SHA256).Hash.ToLowerInvariant()
        $mJunc.images[0].path = 'linkdir\card.png'
        $mJunc.images[0].sha256 = $imgSha
        $mJunc.integrity_entries[1].path = 'linkdir\card.png'
        $mJunc.integrity_entries[1].sha256 = $imgSha
        $juncMaterial = (($mJunc.integrity_entries | ForEach-Object { '{0}:{1}' -f $_.path, $_.sha256 }) -join "`n") + "`n"
        $mJunc.integrity_root_sha256 = Get-LocalStringSha256 -Value $juncMaterial
        [System.IO.File]::WriteAllText((Join-Path $caseJuncDir 'capsule.json'), (($mJunc | ConvertTo-Json -Depth 8) + "`n"), $utf8NoBom)
        Test-ValidatorRejects -CapsuleDir $caseJuncDir -CaseName 'reparse point junction escape'
    }
    finally {
        if (Test-Path -LiteralPath $juncPath) {
            & cmd /c "rmdir `"$juncPath`"" | Out-Null
        }
    }

    [pscustomobject]@{
        passed = $true
        renderer_pages = $created.pages
        files_verified = $validated.files_verified
        estimated_text_tokens = $measured.estimated_text_tokens
        exact_visual_tokens = $measured.exact_visual_tokens
        tamper_detection = 'passed'
        manifest_integrity_guards = 'passed'
        benchmark_dry_run = 'passed'
        benchmark_mocked_live = 'passed'
        policy_gate = 'passed'
    }
}
finally {
    if (Test-Path -LiteralPath $testRoot) {
        $resolvedTestRoot = [System.IO.Path]::GetFullPath($testRoot)
        if (-not $resolvedTestRoot.StartsWith($tempRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
            throw "Refusing to remove self-test directory outside the temporary root: $resolvedTestRoot"
        }
        Remove-Item -LiteralPath $resolvedTestRoot -Recurse -Force
    }
}
