#requires -Version 5.1
[CmdletBinding()]
param(
    [string]$Solver = 'C:\PioSOLVER\PioSOLVER3-edge.exe',
    [string]$Output,
    [switch]$NoBrowser, [switch]$SelfTest,
    [string]$Library, [switch]$LibraryTest, [object]$Background43
)
$ErrorActionPreference = 'Stop'
if ($LibraryTest -and ($SelfTest -or !$Output -or !$Library)) { throw 'Use -LibraryTest with separate temporary -Output and -Library paths only.' }
if (!$Output) { $Output = Join-Path $PSScriptRoot 'PioResults23' }
Set-StrictMode -Version Latest
$utf8 = [Text.UTF8Encoding]::new($false,$true)
$ascii = [Text.Encoding]::ASCII
$Output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
$documents = [Environment]::GetFolderPath('MyDocuments')
if (!$Library) { $Library = Join-Path $documents 'Pyramid\HeadsUp100bb\Pilot' }
$Library = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Library)
if ($LibraryTest) {
    $tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
    if (!$Library.StartsWith($tempRoot,[StringComparison]::OrdinalIgnoreCase) -or
        !$Output.StartsWith($tempRoot,[StringComparison]::OrdinalIgnoreCase) -or
        !(Test-Path -LiteralPath $Output -PathType Container) -or
        ((Test-Path -LiteralPath $Library) -and (Get-ChildItem -LiteralPath $Library -Force))) {
        throw 'Use a fresh temporary library and a temporary fixture folder under %TEMP%.'
    }
} else {
    [void][IO.Directory]::CreateDirectory($Output)
}
$prefix = 'HU50_pilot_BTN250_BBcall_'
$files = @{
    '/'='Live28.html'; '/Live28.html'='Live28.html'; '/localQueue30.js'='localQueue30.js'; '/queueUI30.js'='queueUI30.js'; '/liveApp28.js'='liveApp28.js'; '/streetDisplay28.js'='streetDisplay28.js'; '/tree28.js'='tree28.js'; '/input28.js'='input28.js'; '/HeadsUp.html'='HeadsUp.html'
    '/hu21-data.js'='hu21-data.js'; '/hu21.js'='hu21.js'; '/live23.js'='live23.js'
    '/bricks42.js'='bricks42.js'; '/transfer42.js'='transfer42.js'
    '/legacyInput41.js'='legacyInput41.js'; '/sizing42.js'='sizing42.js'; '/chartTree42.js'='chartTree42.js'
    '/ranges43.js'='ranges43.js'; '/Ranges.html'='Ranges.html'
    '/Library.html'='Library.html'; '/paired24.js'='paired24.js'; '/limp24.js'='limp24.js'
    '/Open.html'='Open.html'; '/Pio.html'='Pio.html'; '/import19.js'='import19.js'
    '/pilot25.js'='pilot25.js'; '/boards.js'='boards.js'
}
# Only exact, pre-existing library board filenames. Never join a request path.
$data42 = Join-Path $PSScriptRoot 'data'
if ([IO.Directory]::Exists($data42) -and !([IO.File]::GetAttributes($data42) -band [IO.FileAttributes]::ReparsePoint)) {
    foreach ($entry42 in [IO.Directory]::GetFiles($data42,'*.js')) {
        $url42 = '/data/' + [IO.Path]::GetFileName($entry42)
        if ($url42 -cmatch '\A/data/(?:srp|3bp|4bp)_(?:[2-9TJQKA][cdhs]){3}\.js\z' -and
            !([IO.File]::GetAttributes($entry42) -band [IO.FileAttributes]::ReparsePoint)) {
            $files[$url42] = $url42.Substring(1)
        }
    }
}
$transfer42Path = Join-Path $PSScriptRoot 'Transfer42.ps1'
if ([IO.File]::Exists($transfer42Path)) {
    if ([IO.File]::GetAttributes($transfer42Path) -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected transfer script link' }
    . (Join-Path $PSScriptRoot 'Transfer42.ps1')
}
function Reply([int]$code,[string]$mime,[byte[]]$payload) {
    $reason = if ($code -eq 200) { 'OK' } else { 'Error' }
    $lines = @(
        "HTTP/1.1 $code $reason"
        "Content-Type: $mime; charset=utf-8"
        "Content-Length: $($payload.Length)"
        "Cache-Control: no-store"
        "Connection: close"
        "X-Frame-Options: DENY"
        "X-Content-Type-Options: nosniff"
        "Cross-Origin-Resource-Policy: same-origin"
        "Referrer-Policy: no-referrer"
        "Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
        ''; ''
    )
    $head = $ascii.GetBytes(($lines -join "`r`n"))
    $stream.Write($head,0,$head.Length)
    $stream.Write($payload,0,$payload.Length)
}
function Fail([int]$code,[string]$message) { Reply $code 'text/plain' ($utf8.GetBytes($message)) }
function Expand-PilotResult([byte[]]$payload) {
    if ($payload.Length -lt 18 -or $payload.Length -gt 2MB -or
        $payload[0] -ne 31 -or $payload[1] -ne 139 -or $payload[2] -ne 8) { throw 'Invalid pilot gzip' }
    $expected = [BitConverter]::ToUInt32($payload,($payload.Length - 4))
    if ($expected -eq 0 -or $expected -gt 2MB) { throw 'Invalid pilot length' }
    $src = [IO.MemoryStream]::new($payload)
    $dest = [IO.MemoryStream]::new()
    try {
        $gz = [IO.Compression.GZipStream]::new($src,[IO.Compression.CompressionMode]::Decompress)
        try {
            $buf = [byte[]]::new(16384)
            while (($n = $gz.Read($buf,0,$buf.Length)) -gt 0) {
                if ($dest.Length + $n -gt $expected) { throw 'Pilot length exceeded' }
                $dest.Write($buf,0,$n)
            }
            if ($dest.Length -ne $expected) { throw 'Incomplete pilot gzip' }
            return ,$dest.ToArray()
        } finally { $gz.Dispose() }
    } finally { $dest.Dispose(); $src.Dispose() }
}
function Assert-PilotReceipt($receiptDoc,$packedDoc,$expectedSig) {
    if ($receiptDoc.signature -isnot [string] -or $packedDoc.signature -isnot [string] -or
        $receiptDoc.signature -cne $expectedSig -or $packedDoc.signature -cne $expectedSig) { throw 'Signature mismatch' }
    $left = $receiptDoc.stats
    $right = $packedDoc.stats
    foreach ($key in 'iterations','exploitChips','exploitPct','setupSeconds','solveSeconds','peakMB') {
        foreach ($recordStats in @($left,$right)) {
            $v = $recordStats.$key
            if (($v -isnot [int] -and $v -isnot [long] -and $v -isnot [double] -and $v -isnot [decimal]) -or
                [double]::IsNaN($v) -or [double]::IsInfinity($v) -or $v -lt 0) { throw 'Invalid numeric result' }
        }
        if ($key -eq 'peakMB') {
            # The receipt is sampled again after compression.
            if ($right.peakMB -le 0 -or [double]$left.peakMB -lt [double]$right.peakMB) { throw 'Inconsistent peak memory' }
        } elseif ([double]$left.$key -ne [double]$right.$key) { throw "Receipt disagrees with result: $key" }
    }
    if ($right.iterations -le 0 -or [double]$right.iterations -ne [math]::Truncate([double]$right.iterations) -or
        $packedDoc.model.pot -ne 500 -or [decimal]$right.exploitChips -gt 0.5 -or
        [decimal]$right.exploitPct * 5 -ne [decimal]$right.exploitChips) { throw 'Invalid pilot accuracy' }
    $reported = @($packedDoc.results -cmatch '^Exploitable for:')
    if ($reported.Count -ne 1) { throw 'Missing or duplicate accuracy' }
    $observed = [decimal]::Parse($reported[0].Substring(16),[Globalization.NumberStyles]::Float,[Globalization.CultureInfo]::InvariantCulture)
    if ($observed -ne [decimal]$right.exploitChips) { throw 'Solver accuracy mismatch' }
}

function Is-Board([string]$board) {
    return ($board -cmatch '\A(?:[2-9TJQKA][cdhs]){3}\z' -and
        @([regex]::Matches($board,'..') | ForEach-Object Value | Sort-Object -Unique).Count -eq 3)
}
function Read-Pilot([string]$folder,[string]$board) {
    if (!(Is-Board $board)) { throw 'Invalid board' }
    $base = Join-Path $folder ($prefix + $board)
    foreach ($path in @($folder,"$base.done.json","$base.json.gz")) {
        if ([IO.File]::GetAttributes($path) -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected link' }
    }
    if ([IO.FileInfo]::new("$base.done.json").Length -gt 64KB -or [IO.FileInfo]::new("$base.json.gz").Length -gt 2MB) { throw 'Oversized result' }
    $mark = [IO.File]::ReadAllBytes("$base.done.json")
    $receipt = $utf8.GetString($mark) | ConvertFrom-Json
    $data = [IO.File]::ReadAllBytes("$base.json.gz")
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $hash = [BitConverter]::ToString($sha.ComputeHash($data)).Replace('-','')
        if ($receipt.resultHash -isnot [string] -or $receipt.resultHash -cne $hash -or
            $receipt.signature -isnot [string] -or $receipt.signature -cnotmatch '\A[A-F0-9]{64}\z') { throw 'Bad checkpoint' }
        $bytes = Expand-PilotResult $data
        $json = $utf8.GetString($bytes)
        $r = $json | ConvertFrom-Json
        # Rebuild Runner23's signed model without loading or starting the solver.
        $raw = [IO.File]::ReadAllBytes((Join-Path $PSScriptRoot 'HU50-spot21.json'))
        if ([BitConverter]::ToString($sha.ComputeHash($raw)).Replace('-','') -cne 'EBE0CEC7420EEE2A7F04B7C80B5AA020ED87B7F6E01D91952FE304F3E265DD50') { throw 'Wrong pilot manifest' }
        $cfg = $utf8.GetString($raw) | ConvertFrom-Json
        $solverHash = $r.model.settings.solverHash
        if ($solverHash -isnot [string] -or $solverHash -cnotmatch '\A[A-F0-9]{64}\z') { throw 'Missing solver identity' }
        $settings = [ordered]@{schema=1; solverHash=$solverHash; threads=10; algorithm='auto'; rakeFraction=[decimal]0.05; rakeCap=240; saveTree=$false; accuracyPct=0.1; smallStrats='off'}
        $model = [ordered]@{settings=$settings; spot=$cfg.spot; board=$board; pot=$cfg.pot; stack=$cfg.stack; oop=$cfg.oop; ip=$cfg.ip; lines=$cfg.lines}
        $canonical = $model | ConvertTo-Json -Compress -Depth 8
        $sig = [BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($canonical))).Replace('-','')
        if ($receipt.signature -cne $sig -or $r.signature -cne $sig -or !$json.StartsWith(('{"model":' + $canonical + ',"signature":'),[StringComparison]::Ordinal)) { throw 'Wrong model or signature' }
    } finally { $sha.Dispose() }
    Assert-PilotReceipt $receipt $r $sig
    if ($r.model.board -cne $board -or $r.root[0] -cne 'r:0' -or $r.root[1] -cne 'OOP_DEC' -or
        ($r.root[2] -replace '\s','') -cne $board -or $r.root[3] -notmatch '^0\s+0\s+500$' -or
        $r.stats.iterations -le 0 -or $null -eq $r.stats.exploitPct -or $r.stats.exploitPct -lt 0 -or $r.stats.exploitPct -gt 0.1 -or
        $null -eq $r.stats.exploitChips -or $r.stats.exploitChips -lt 0 -or $r.stats.exploitChips -gt 0.5 -or
        [math]::Abs($r.stats.exploitChips / 5 - $r.stats.exploitPct) -gt 0.0000001 -or
        $receipt.stats.iterations -ne $r.stats.iterations -or $receipt.stats.exploitPct -ne $r.stats.exploitPct -or
        $r.handOrder.Count -ne 1326 -or $r.nodes.Count -ne 3 -or ($r.nodes.id -join ',') -cne 'r:0,r:0:c,r:0:c:b250' -or
        ($r.nodes.actor -join ',') -cne 'OOP,IP,OOP') { throw 'Pilot result failed validation' }
    return @{bytes=$bytes; data=$data; mark=$mark; hash=$hash; signature=$sig}
}
function Save-Pilot([string]$board) {
    $item = Read-Pilot $Output $board
    $target = Join-Path $Library $board
    if ([IO.Directory]::Exists($target)) {
        $prior = Read-Pilot $target $board
        if ($prior.hash -cne $item.hash -or $prior.signature -cne $item.signature) { throw 'Different result already saved' }
        return
    }
    [void][IO.Directory]::CreateDirectory($Library)
    $stage = Join-Path $Library ('.pending-' + [guid]::NewGuid().ToString('N'))
    [void][IO.Directory]::CreateDirectory($stage)
    $base = Join-Path $stage ($prefix + $board)
    try {
        [IO.File]::WriteAllBytes("$base.json.gz",$item.data)
        [IO.File]::WriteAllBytes("$base.done.json",$item.mark)
        [IO.Directory]::Move($stage,$target)
    } finally {
        if ([IO.Directory]::Exists($stage)) {
            [IO.File]::Delete("$base.json.gz")
            [IO.File]::Delete("$base.done.json")
            [IO.Directory]::Delete($stage)
        }
    }
}
function List-Pilots {
    if (![IO.Directory]::Exists($Library)) { return }
    foreach ($dir in [IO.Directory]::EnumerateDirectories($Library)) {
        $board = [IO.Path]::GetFileName($dir)
        if (!(Is-Board $board) -or ([IO.File]::GetAttributes($dir) -band [IO.FileAttributes]::ReparsePoint)) { continue }
        $base = Join-Path $dir ($prefix + $board)
        if ([IO.File]::Exists("$base.done.json") -and [IO.File]::Exists("$base.json.gz")) { $board }
    }
}
# Live28: only the loopback bridge may dispatch the two packaged scripts.
# Caller data cannot select files, scripts, switches, arguments or the solver.
$live28IdPattern = '\ALIVE28_[A-F0-9]{24}_(?:[2-9TJQKA][cdhs]){3}\z'
$live28Settings = @('key','board','rakeFraction','rakeCap','accuracyPct','threads','maxMemoryMB','reserveMB','maxSeconds','algorithm','lines')
function Live28-Fields($obj,[string[]]$names) {
    if ($obj -isnot [pscustomobject] -or @($obj.PSObject.Properties).Count -ne $names.Length) { throw 'Unexpected fields' }
    foreach ($p in $obj.PSObject.Properties) {
        if ($p.Name -cnotin $names) { throw 'Unexpected field' }
    }
}
function Live28-Number($v,[double]$min,[double]$max,[bool]$whole=$false) {
    if ($null -eq $v -or $v.GetType().Name -notin 'Int32','Int64','Double','Decimal' -or
        [double]::IsNaN($v) -or [double]$v -lt $min -or [double]$v -gt $max -or
        ($whole -and [math]::Truncate([double]$v) -ne [double]$v)) { throw 'Number out of bounds' }
}
function Live44-RangeKey([string]$key44) {
    return ($key44 -cmatch '\Ar43_(?:srp|3bp|4bp|limp_check|limp_iso350|limp_3bp|limp_4bp)\z')
}
function Live44-StudyKey([string]$key44) {
    return ((Live44-RangeKey $key44) -or $key44 -cmatch '\A(?:sr_|3b_)')
}
function Live45-Default($range45,[string]$key45) {
    # The packager pins the bytes of the final bundled files. Only the closed
    # mapping below can supply a path, never the caller's id or display text.
    $pins45 = @{'srp'='437c238fe0e9a96a45d218eb219ffe6e8608b3bae8601b1444f4f4672e9f22a3';'3bp'='8352f89a2007cb7c96b40f7e9dd5fd27b40b09adc093617fbab9718992d24d75';'4bp'='c626d96bd42c02a043f11ddc74ab945a8959306fa98988e7da650ce8f4938697';'limp_check'='28928054017c7daa0de12e1d7a507a7323d082b75005c5b289c5afba8fface51';'limp_5'='2765f39e546b926b29f51716b397c7d8a8a389267bc90992cd5e4b32e04ffea9';'limp_5_15'='59452e44974329fe2ad8249a542b90b8c4539ecb90839816d8f163f44fb9cefa';'limp_5_15_30'='89d2f1eab153e619c185a570131b167b9fc763702fabb224d3955ad2f5d981b1'}
    $files45 = @{srp='srp';'3bp'='3bp';'4bp'='4bp';limp_check='limp_check';
        limp_iso350='limp_5';limp_3bp='limp_5_15';limp_4bp='limp_5_15_30'}
    $stem45 = $files45[$range45.start]
    if (!$stem45 -or $range45.origin -cne 'imported' -or $null -ne $range45.PSObject.Properties['edited'] -or
        !$pins45.ContainsKey($stem45) -or $pins45[$stem45] -cnotmatch '\A[a-f0-9]{64}\z') {
        throw 'Live28: the default label is reserved for unchanged bundled imports.'
    }
    try {
        $folder45 = Join-Path $PSScriptRoot 'Starting ranges - imported'
        Live28-Local $folder45
        $file45 = Join-Path $folder45 ('start_' + $stem45 + '.json')
        Live28-Local $file45
        if ([IO.FileInfo]::new($file45).Length -gt 256KB) { throw 'Unexpected size' }
        $bytes45 = [IO.File]::ReadAllBytes($file45)
        $sha45 = [Security.Cryptography.SHA256]::Create()
        try { $digest45 = [BitConverter]::ToString($sha45.ComputeHash($bytes45)).Replace('-','').ToLowerInvariant() }
        finally { $sha45.Dispose() }
        if ($digest45 -cne $pins45[$stem45]) { throw 'Wrong packaged file' }
        $bundle45 = Live44-ParseJson ($utf8.GetString($bytes45))
    } catch { throw 'Live28: the packaged default range is unavailable or changed.' }
    $trusted45 = $bundle45.range43
    if ($key45 -cne $bundle45.key -or $range45.start -cne $trusted45.start -or $range45.id -cne $trusted45.id -or
        $range45.pot -ne $trusted45.pot -or $range45.stack -ne $trusted45.stack -or $range45.stackBB -ne $trusted45.stackBB) {
        throw 'Live28: default range identity or funding mismatch.'
    }
    foreach ($field45 in 'sizes','ip','oop') {
        $actual45=$range45.$field45; $original45=$trusted45.$field45
        if ($actual45.Count -ne $original45.Count) { throw 'Live28: default range length mismatch.' }
        for ($i45=0;$i45 -lt $actual45.Count;$i45++) {
            if ([BitConverter]::DoubleToInt64Bits([double]$actual45[$i45]) -ne
                [BitConverter]::DoubleToInt64Bits([double]$original45[$i45])) {
                throw 'Live28: edited sizes or weights cannot use the default range label.'
            }
        }
    }
}
function Live44-Custom($v44,[string]$key44) {
    $fields44 = @('v','id','start','sizes','stackBB','pot','stack','origin','sourceName','ip','oop')
    if ($null -ne $v44.PSObject.Properties['name']) {
        $fields44 += 'name'
        if ($v44.name -isnot [string] -or $v44.name -cnotmatch '\A[\x20-\x7e]{0,120}\z') { throw 'Live28: invalid range name.' }
    }
    if ($null -ne $v44.PSObject.Properties['edited']) {
        $fields44 += 'edited'
        if ($v44.edited -isnot [bool] -or !$v44.edited) { throw 'Live28: invalid edited range marker.' }
    }
    Live28-Fields $v44 $fields44
    Live28-Number $v44.v 1 1 $true
    Live28-Number $v44.stackBB 100 100 $true
    if ($v44.id -isnot [string] -or $v44.id -cnotmatch '\A[0-9a-f]{64}\z' -or
        $v44.start -isnot [string] -or $v44.start -cne $key44.Substring(4) -or
        $v44.origin -isnot [string] -or $v44.origin -cnotin 'own','imported') { throw 'Live28: invalid HU range identity or origin.' }
    if ($v44.sourceName -isnot [string] -or $v44.sourceName -cnotmatch '\A[\x20-\x7e]{1,120}\z' -or
        [string]::IsNullOrWhiteSpace($v44.sourceName)) { throw 'Live28: range source must be 1-120 printable ASCII characters.' }
    $default45 = $v44.sourceName.Equals('Pyramids Default Ranges',[StringComparison]::Ordinal)
    if ($v44.sourceName -match 'h[\W_]*u[\W_]*27|heads?[\W_]*up[\W_]*27|lucid' -or
        (!$default45 -and ($v44.sourceName.Trim() -ieq 'Pyramids Default Ranges' -or
            ($v44.origin -ceq 'imported' -and $v44.sourceName -match 'pyramid')))) {
        throw 'Live28: name the actual source. HU27 and imports attributed to Pyramids are not accepted.'
    }
    $counts44 = @{srp=1;'3bp'=2;'4bp'=3;limp_check=0;limp_iso350=1;limp_3bp=2;limp_4bp=3}
    if ($v44.sizes -isnot [array] -or $v44.sizes.Count -ne $counts44[$v44.start]) { throw 'Live28: wrong number of raise-to sizes for this starting line.' }
    $last44=100; $minRaise44=100
    foreach ($size44 in $v44.sizes) {
        try { Live28-Number $size44 2 99.99 } catch { throw 'Live28: raise-to amounts must be 2 to 99.99 bb.' }
        $chips44=[int][math]::Round(([double]$size44 * 100))
        if ([double]$size44 -ne ($chips44 / 100.0) -or $chips44 - $last44 -lt $minRaise44) {
            throw 'Live28: enter legal raise-to sizes in whole chips (0.01 bb).'
        }
        $minRaise44=$chips44-$last44
        $last44=$chips44
    }
    try {
        Live28-Number $v44.pot 200 19998 $true
        Live28-Number $v44.stack 1 9900 $true
    } catch { throw 'Live28: invalid pot or remaining stack in chips for 100 bb HU.' }
    if ($v44.pot -ne (2*$last44) -or $v44.stack -ne (10000-$last44)) {
        throw 'Live28: range pot and remaining stack must match the final raise-to size and 100 bb per player.'
    }
    foreach ($side44 in 'ip','oop') {
        $a44 = $v44.$side44
        if ($a44 -isnot [array] -or $a44.Count -ne 1326) { throw 'Live28: custom ranges need exactly 1326 weights each.' }
        $positive44 = $false
        foreach ($n44 in $a44) {
            if ($null -eq $n44 -or $n44.GetType().Name -notin 'Int32','Int64','Double','Decimal' -or
                [double]::IsNaN($n44) -or $n44 -lt 0 -or $n44 -gt 1) { throw 'Live28: custom weights must be numbers from zero to one.' }
            if ($n44 -gt 0) { $positive44=$true }
        }
        if (!$positive44) { throw 'Live28: both custom ranges must be nonempty.' }
    }
    if ($default45) { Live45-Default $v44 $key44 }
}
function Live44-ParseJson([string]$json44) {
    # PowerShell 7.5+ otherwise coerces ISO-looking source labels into dates.
    if ($PSVersionTable.PSVersion -ge [version]'7.5') {
        return (ConvertFrom-Json -InputObject $json44 -DateKind String -ErrorAction Stop)
    }
    return (ConvertFrom-Json -InputObject $json44 -ErrorAction Stop)
}
function Live44-Shape([string]$text44) {
    # Permit JSON quoting and punctuation only in the two range labels.
    # Mask them solely for shape checks; always parse the untouched original.
    $label44 = '"(sourceName|name)"\s*:\s*"(?:[\x20-\x21\x23-\x5b\x5d-\x7e]|\\(?:["\\/]|u00[2-7][0-9a-fA-F])){0,120}"'
    return [regex]::Replace($text44,$label44,'"$1":"label"')
}
function Live44-ParseRequest([string]$body44) {
    $shape44 = $body44
    $arrays44 = 1
    if ($body44 -cmatch '"range43"\s*:') {
        $shape44 = Live44-Shape $body44
        $arrays44 = 4
    }
    if ($shape44 -cnotmatch '\A\s*\{[a-zA-Z0-9_ .,:+"\[\]{}\r\n\t-]*\}\s*\z' -or
        [regex]::Matches($shape44,'\{').Count -gt 3 -or [regex]::Matches($shape44,'\[').Count -gt $arrays44 -or
        $shape44 -match ',\s*[\]}]') { throw 'Invalid request' }
    $keys44 = @{}
    foreach ($field44 in [regex]::Matches($shape44,'"([a-zA-Z0-9_]+)"\s*:')) {
        $keys44.Add($field44.Groups[1].Value,1)
    }
    return (Live44-ParseJson $body44)
}
function Live28-CheckConfig($c) {
    if (Live44-RangeKey $c.key) {
        Live28-Fields $c ($live28Settings + @('range43'))
        Live44-Custom $c.range43 $c.key
    } elseif ($null -ne $c.PSObject.Properties['fills']) {
        Live28-Fields $c ($live28Settings + @('fills'))
        if ($null -eq $c.fills -or $c.fills.GetType().FullName -cne 'System.Management.Automation.PSCustomObject') {
            throw 'Expected a class-to-weight object'
        }
        foreach ($p in $c.fills.PSObject.Properties) {
            if ($p.Name -cnotmatch '\A(?:ip|oop)_(?:([2-9TJQKA])\1|[2-9TJQKA]{2}[so])\z') { throw 'Invalid class spelling' }
            Live28-Number $p.Value 0 1
        }
    } else {
        Live28-Fields $c $live28Settings
    }
    if ($c.key -isnot [string] -or $c.key -cnotmatch '\A[A-Za-z0-9_]{1,64}\z' -or
        $c.board -isnot [string] -or !(Is-Board $c.board) -or
        $c.algorithm -isnot [string] -or $c.algorithm -cnotin 'auto','original_pio','pio_cfr') { throw 'Invalid model' }
    Live28-Number $c.rakeFraction 0 1
    Live28-Number $c.rakeCap 0 2147483647 $true
    if (($c.rakeFraction -eq 0) -ne ($c.rakeCap -eq 0)) { throw 'Invalid rake' }
    Live28-Number $c.accuracyPct 0 100
    Live28-Number $c.threads 1 256 $true
    Live28-Number $c.maxMemoryMB 256 1048576 $true
    Live28-Number $c.reserveMB 1024 65536 $true
    Live28-Number $c.maxSeconds 1 86400 $true
    if ($c.lines -isnot [array] -or !$c.lines.Count -or $c.lines.Count -gt 65536) { throw 'Invalid lines' }
    $seen = @{}
    foreach ($line in $c.lines) {
        if ($line -isnot [string] -or $line.Length -gt 256 -or $seen.ContainsKey($line) -or
            $line -cnotmatch '\A(?:0|[1-9][0-9]{0,8})(?: (?:0|[1-9][0-9]{0,8})){0,127}\z') { throw 'Invalid line' }
        $seen[$line] = $true
    }
}
function Live28-CheckRequest($req) {
    if ($req.action -isnot [string]) { throw 'Invalid action' }
    switch -CaseSensitive ($req.action) {
        'readQueue' { Live28-Fields $req @('action'); return }
        'saveQueue' {
            Live28-Fields $req @('action','revision','items')
            if ($req.revision -isnot [string] -or $req.revision -cnotmatch '\A[A-F0-9]{64}\z' -or
                $req.items -isnot [array] -or $req.items.Count -gt 50) { throw 'Invalid queue draft envelope' }
            return
        }
        'list' { Live28-Fields $req @('action'); return }
        'resources42' { Live28-Fields $req @('action'); return }
        'import42' { Live28-Fields $req @('action'); return }
        'export42' { Live28-Fields $req @('action','ids'); Transfer42-Ids $req.ids; return }
        'validate' { Live28-Fields $req @('action','config'); Live28-CheckConfig $req.config; return }
        'preflight' { Live28-Fields $req @('action','config'); Live28-CheckConfig $req.config; return }
        'estimate42' { Live28-Fields $req @('action','config'); Live28-CheckConfig $req.config; return }
        'solve' {
            Live28-Fields $req @('action','config','estimateToken')
            Live28-CheckConfig $req.config
            Live42-CheckEstimateToken $req
            return
        }
        'stop' { Live28-Fields $req @('action','id','controlToken','confirm') }
        'decide' {
            Live28-Fields $req @('action','id','controlToken','choice','confirm')
            if ($req.choice -isnot [string] -or $req.choice -cnotin 'keep','below','discard') { throw 'Invalid choice' }
        }
        'retry' {
            Live28-Fields $req @('action','id','hash','retryToken','confirm','estimateToken')
            Live42-CheckEstimateToken $req
            if ($req.confirm -isnot [bool] -or !$req.confirm -or
                $req.hash -isnot [string] -or $req.hash -cnotmatch '\A[A-F0-9]{64}\z' -or
                $req.retryToken -isnot [string] -or $req.retryToken -cnotmatch '\A[A-F0-9]{64}\z') {
                throw 'Confirm this failed attempt first'
            }
        }
        'status' { Live28-Fields $req @('action','id') }
        'position43' {
            Live28-Fields $req @('action','id','node','h','role')
            if ($req.node -isnot [string] -or $req.node.Length -gt 256 -or $req.node -cnotmatch '\Ar:0(?::(?:c|b[1-9][0-9]{0,8}|[2-9TJQKA][cdhs])){0,32}\z' -or
                $req.h -isnot [string] -or $req.h -cnotmatch '\A(?:|[2-9TJQKA]{2}[so]?|(?:[2-9TJQKA][cdhs]){2})\z' -or
                $req.role -isnot [string] -or $req.role -cnotin '','IP','OOP') { throw 'Invalid saved position' }
        }
        'open' {
            Live28-Fields $req @('action','id','node')
            if ($req.node -isnot [string] -or $req.node.Length -gt 400 -or $req.node -cnotmatch '\Ar:0(?::(?:c|b[1-9][0-9]{0,8}|[2-9TJQKA][cdhs])){0,132}\z') { throw 'Invalid node' }
        }
        default { throw 'Invalid action' }
    }
    if ($req.id -isnot [string] -or $req.id -cnotmatch $live28IdPattern -or !(Is-Board $req.id.Substring(32))) { throw 'Invalid id' }
    if ($req.action -cin 'stop','decide') {
        if ($req.confirm -isnot [bool] -or !$req.confirm -or $req.controlToken -isnot [string] -or
            $req.controlToken -cnotmatch '\A[A-F0-9]{64}\z') { throw 'Confirm this worker action first' }
    }
}
function Live28-Local([string]$path) {
    if (([IO.File]::GetAttributes($path) -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Unexpected link' }
}
function Live28-Read([string]$path,[long]$limit=20MB) {
    Live28-Local $path
    if ([IO.FileInfo]::new($path).Length -gt $limit) { throw 'Unexpected file size' }
    return [IO.File]::ReadAllText($path,$utf8)
}
function Live28-WriteNew([string]$path,[string]$data) {
    $bytes = $utf8.GetBytes($data)
    $f = [IO.File]::Open($path,'CreateNew','Write','None')
    try { $f.Write($bytes,0,$bytes.Length) } finally { $f.Dispose() }
}
function Live28-Hash([string]$s) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($s))).Replace('-','') }
    finally { $sha.Dispose() }
}
function Live28-Plan($c,$models) {
    if (Live44-RangeKey $c.key) {
        # Only borrow the common physical combo order. Never borrow a range,
        # stack, pot or betting line from any catalog entry, even on error.
        Live28-CheckConfig $c
        $v44 = $c.range43
        $m = [pscustomobject]@{key=$c.key;pot=$v44.pot;stack=$v44.stack;handOrder=$models[0].handOrder
            ip=$v44.ip;oop=$v44.oop}
    } else {
        $found = @($models | Where-Object { $_.key -ceq $c.key })
        if ($found.Length -ne 1) { throw 'Live28: unknown or ambiguous preflop model.' }
        $m = $found[0]
    }
    Live28-Number $m.pot 1 700000000 $true
    Live28-Number $m.stack 1 700000000 $true
    if ([decimal]$m.pot * [decimal]$c.accuracyPct / 100 -lt [decimal]0.000001) { throw 'Live28: target is too small.' }
    $deck = foreach ($rank in '23456789TJQKA'.ToCharArray()) { foreach ($suit in 'cdhs'.ToCharArray()) { [string]$rank + $suit } }
    $hands = foreach ($a in 1..51) { for ($b=0;$b -lt $a;$b++) { $deck[$a] + $deck[$b] } }
    if ($m.handOrder -isnot [array] -or $m.handOrder.Count -ne 1326 -or
        ($hands -join ' ') -cne ($m.handOrder -join ' ')) { throw 'Invalid hand order' }
    if (Live44-RangeKey $c.key) {
        # Verify there is at least one legal matchup without modifying any
        # supplied weight, including blocked combos in the preflop source.
        $liveIp44 = [Collections.Generic.List[string]]::new()
        $liveOop44 = [Collections.Generic.List[string]]::new()
        $board44 = @($c.board.Substring(0,2),$c.board.Substring(2,2),$c.board.Substring(4,2))
        for ($j44=0;$j44 -lt 1326;$j44++) {
            $hand44 = $hands[$j44]
            if ($board44 -ccontains $hand44.Substring(0,2) -or $board44 -ccontains $hand44.Substring(2)) { continue }
            if ($m.ip[$j44] -gt 0) { $liveIp44.Add($hand44) }
            if ($m.oop[$j44] -gt 0) { $liveOop44.Add($hand44) }
        }
        $possible44 = $false
        foreach ($a44 in $liveOop44) {
            foreach ($b44 in $liveIp44) {
                if (!$b44.Contains($a44.Substring(0,2)) -and !$b44.Contains($a44.Substring(2))) { $possible44=$true; break }
            }
            if ($possible44) { break }
        }
        if (!$possible44) { throw 'Live28: no compatible custom hands on this flop.' }
    }
    if ($null -ne $c.PSObject.Properties['fills']) {
        # The validated hand order is high rank first. Infer unknowns from physical
        # null slots, not caller metadata or a potentially stale 'missing' summary.
        $entered = [Collections.Generic.Dictionary[string,double]]::new([StringComparer]::Ordinal)
        foreach ($p in $c.fills.PSObject.Properties) { $entered.Add($p.Name,[double]$p.Value) }
        if ($entered.Count -gt 0) {
            if ($m.key -cnotmatch '\A(?:sr_|3b_)') { throw 'Live28: fills are for unresolved six-max ranges only.' }
            $counts = @{}
            # Copy both arrays: multiple saved solves can share a template in one /list request.
            $m = [pscustomobject]@{key=$m.key; pot=$m.pot; stack=$m.stack; handOrder=$m.handOrder
                ip=$m.ip.Clone(); oop=$m.oop.Clone()}
            foreach ($seat in 'ip','oop') {
                $range = $m.$seat
                if ($range -isnot [array] -or $range.Count -ne 1326) { throw 'Live28: missing combo range.' }
                for ($index = 0; $index -lt 1326; $index++) {
                    if ($null -ne $range[$index]) { continue }
                    $h = $hands[$index]
                    $key28 = $seat + '_' + $h.Substring(0,1) + $h.Substring(2,1)
                    if ($h[0] -cne $h[2]) {
                        if ($h[1] -ceq $h[3]) { $key28 += 's' } else { $key28 += 'o' }
                    }
                    if (!$entered.ContainsKey($key28)) { throw "Live28: missing weight for $key28." }
                    $range[$index] = $entered[$key28]
                    if (!$counts.ContainsKey($key28)) { $counts[$key28] = 0 }
                    $counts[$key28]++
                }
            }
            if ($counts.Count -ne $entered.Count) { throw 'Live28: unexpected class weight or attempt to change a known range.' }
            foreach ($k28 in $counts.Keys) {
                $size28 = if ($k28.EndsWith('s')) { 4 } elseif ($k28.EndsWith('o')) { 12 } else { 6 }
                if ($counts[$k28] -ne $size28) { throw 'Live28: template has a partially unresolved class.' }
            }
        }
    }
    # Empty/missing fills preserve the old path, which rejects all residual nulls.
    # Only final physical weights enter the existing canonical digest and flat manifest.
    foreach ($side in 'oop','ip') {
        $weights = $m.$side
        if ($weights -isnot [array] -or $weights.Count -ne 1326) { throw 'Live28: missing combo range.' }
        $positive = $false
        foreach ($v in $weights) {
            if ($null -eq $v -or $v.GetType().Name -notin 'Int32','Int64','Double','Decimal' -or
                [double]::IsNaN($v) -or $v -lt 0 -or $v -gt 1) { throw 'Live28: invalid or unknown combo weight.' }
            if ($v -gt 0) { $positive = $true }
        }
        if (!$positive) { throw 'Live28: empty range.' }
    }
    foreach ($line in $c.lines) {
        $high = 0; $street = 0; $first = $true
        foreach ($word in $line.Split(' ')) {
            $amount = [int]$word
            if ($high -eq $m.stack -or $amount -lt $high -or $amount -gt $m.stack -or $street -gt 2) {
                throw 'Live28: illegal cumulative line for stack.'
            }
            if (!$first -and $high -eq $amount) { $street++; $first = $true } else { $first = $false }
            $high = $amount
        }
    }
    # Fixed property order and numeric types. Line and combo order are significant.
    $flat = [ordered]@{
        board=$c.board; pot=[int]$m.pot; stack=[int]$m.stack; oop=$m.oop; ip=$m.ip; lines=$c.lines
        rakeFraction=[double]$c.rakeFraction; rakeCap=[int]$c.rakeCap; accuracyPct=[double]$c.accuracyPct
        threads=[int]$c.threads; maxMemoryMB=[int]$c.maxMemoryMB; reserveMB=[int]$c.reserveMB
        maxSeconds=[int]$c.maxSeconds; algorithm=$c.algorithm
    }
    $canonical = [ordered]@{key=$c.key; handOrder=$m.handOrder; manifest=$flat}
    # Source is part of the identity (and thus the generated spot) but never
    # solver input. The complete config is retained in request.json on retry.
    if (Live44-RangeKey $c.key) {
        # The client verifies its own range id. Independently bind both that
        # label and the actual weights (in $flat), not just a client digest.
        $meta44=[ordered]@{v=$v44.v;id=$v44.id;start=$v44.start;sizes=$v44.sizes;stackBB=$v44.stackBB;
            origin=$v44.origin;sourceName=$v44.sourceName}
        if ($null -ne $v44.PSObject.Properties['name']) { $meta44['name']=$v44.name }
        if ($null -ne $v44.PSObject.Properties['edited']) { $meta44['edited']=$v44.edited }
        $canonical['range43']=$meta44
    }
    $digest = Live28-Hash (ConvertTo-Json -InputObject $canonical -Compress -Depth 8)
    $spot = 'LIVE28_' + $digest.Substring(0,24)
    $flat.Insert(0,'spot',$spot)
    return @{ id=($spot + '_' + $c.board); hash=$digest; config=$c; model=$m
        manifest=(ConvertTo-Json -InputObject $flat -Compress -Depth 8) }
}
function Live28-Running([string]$folder) {
    $path = Join-Path $folder 'process.json'
    if (![IO.File]::Exists($path)) { return $false }
    $record = ConvertFrom-Json -InputObject (Live28-Read $path 1024)
    try { $proc = [Diagnostics.Process]::GetProcessById([int]$record.number) } catch { return $false }
    try { return (!$proc.HasExited -and $proc.StartTime.ToUniversalTime().Ticks.ToString() -ceq $record.started) }
    finally { $proc.Dispose() }
}
function Live28-Progress([string]$folder,[string]$id,[string]$fallback) {
    $path = Join-Path $folder 'events.jsonl'
    if (![IO.File]::Exists($path)) { return $fallback }
    try {
        Live28-Local $path
        $last = Get-Content -LiteralPath $path -Encoding UTF8 -Tail 1
        $evt = ConvertFrom-Json -InputObject $last
        if ($evt.id -ceq $id -and $evt.status -cin 'estimate','solver','progress','measured','saving','failed') {
            $note = ($evt.status + ': ' + $evt.detail) -replace '[\x00-\x1f<>]',' '
            return $note.Substring(0,[math]::Min(512,$note.Length))
        }
    } catch { return $fallback }
    return $fallback
}
function Live42-ReadPlan($config,[string]$id,$models) {
    # Same HU keys, different ranges and stacks. Only match by the original
    # identity, never by key or board alone. No legacy config reaches launch.
    try {
        $current42 = Live28-Plan $config $models
        if ($current42.id -ceq $id) { return $current42 }
    } catch {
        if ($config.key -cnotin 'srp','3bp','4bp','limp_check','limp_iso350') { throw }
    }
    if ($config.key -cin 'srp','3bp','4bp','limp_check','limp_iso350') {
        $path41 = Join-Path $PSScriptRoot 'legacyModels41.json'
        if ([IO.File]::Exists($path41)) {
            $text41 = Live28-Read $path41 16MB
            if ((Live28-Hash $text41) -cne 'A44253647FD80CF69B09F730746C9008F6EB27B7ADB896E8F578AAFB50912ABB') {
                throw 'Live28: legacy model catalog changed. Restore the packaged V41 catalog.'
            }
            $old41 = Live28-Plan $config (ConvertFrom-Json -InputObject $text41)
            if ($old41.id -ceq $id) {
                $old41['legacy'] = $true
                return $old41
            }
        }
    }
    throw 'Live28: inputs do not match the original model identity. Nothing replaced.'
}
function Live28-Saved([string]$folder,[string]$id,$models) {
    Live28-Local $folder
    $input44 = Live28-Read (Join-Path $folder 'request.json')
    $meta = Live44-ParseJson $input44
    if (Live44-RangeKey $meta.config.key) {
        # Apply the same source and duplicate-field rules to transferred input.
        $meta = Live44-ParseRequest $input44
        Live28-Fields $meta @('config','hash')
        if ($meta.hash -isnot [string]) { throw 'Invalid custom identity' }
    }
    Live28-CheckConfig $meta.config
    $plan = Live42-ReadPlan $meta.config $id $models
    if ($plan.id -cne $id -or $meta.hash -cne $plan.hash -or
        (Live28-Read (Join-Path $folder 'manifest.json')) -cne $plan.manifest) {
        throw 'Live28: saved inputs do not match. Nothing replaced.'
    }
    return $plan
}
function Live42-Worker([string]$folder,$plan) {
    # A worker can outlive its original UI. Match both the local launch record and
    # process start time; a reused PID or an old status file cannot claim this job.
    $path42 = Join-Path $folder 'worker42.json'
    if (![IO.File]::Exists($path42)) { return $null }
    $w42 = ConvertFrom-Json -InputObject (Live28-Read $path42 65536)
    $p42 = ConvertFrom-Json -InputObject (Live28-Read (Join-Path $folder 'process.json') 1024)
    Live28-Fields $p42 @('number','started')
    Live28-Number $p42.number 1 2147483647 $true
    Live28-Number $w42.workerPid 1 2147483647 $true
    if ($w42.id -isnot [string] -or $w42.id -cne $plan.id -or
        $w42.workerPid -ne $p42.number -or $p42.started -isnot [string] -or
        $w42.workerStarted -isnot [string] -or $w42.workerStarted -cne $p42.started -or
        $w42.token -isnot [string] -or $w42.token -cnotmatch '\A[a-f0-9]{32}\z' -or
        $w42.state -isnot [string] -or $w42.state -cnotin 'running','waiting','saving','stopped','discarded','failed','done') {
        throw 'Live28: worker identity or phase changed. Refresh this job.'
    }
    return $w42
}
function Live42-Token($plan,$w42) {
    return (Live28-Hash (@('CONTROL42',$plan.hash,$w42.workerPid,$w42.workerStarted,$w42.state,$w42.token) -join '|'))
}
function Live42-Control([string]$root,$req,$models) {
    $folder = Join-Path $root $req.id
    $lockPath42 = Join-Path $root 'dispatch.lock'
    if ([IO.File]::Exists($lockPath42)) { Live28-Local $lockPath42 }
    $lock42 = [IO.File]::Open($lockPath42,'OpenOrCreate','ReadWrite','None')
    try {
        $plan = Live28-Saved $folder $req.id $models
        if ($req.action -ceq 'decide' -and !(Live44-StudyKey $plan.config.key)) { throw 'Live28: Archived. Not for study.' }
        $w42 = Live42-Worker $folder $plan
        $receipt42 = Join-Path $folder ($plan.id + '.done.json')
        if (!$w42 -or $w42.state -cnotin 'running','waiting' -or
            ($req.action -ceq 'decide' -and $w42.state -cne 'waiting') -or
            (Live42-Token $plan $w42) -cne $req.controlToken -or
            !(Live28-Running $folder) -or [IO.File]::Exists($receipt42)) {
            throw 'Live28: that worker or decision is no longer active. Refresh status.'
        }
        $command42 = if ($req.action -ceq 'stop') { 'stop' }
            elseif ($req.choice -ceq 'below') { 'open' }
            elseif ($req.choice -ceq 'keep') { 'keep' }
            elseif ($req.choice -ceq 'discard') { 'discard' }
            else { throw 'Invalid decision' }
        $marker42 = Join-Path $folder ('control42_' + $w42.token + '.txt')
        $temp42 = Join-Path $folder ('control-' + [guid]::NewGuid().ToString('N') + '.tmp')
        Live28-WriteNew $temp42 $command42
        try {
            $latest42 = Live42-Worker $folder $plan
            if (!$latest42 -or (Live42-Token $plan $latest42) -cne $req.controlToken -or
                !(Live28-Running $folder) -or [IO.File]::Exists($receipt42)) { throw 'Phase closed' }
            # One atomic winner: the worker claims this same name when it closes a phase.
            [IO.File]::Move($temp42,$marker42)
        } catch { throw 'Live28: decision closed or already submitted. Refresh status.' }
        finally { if ([IO.File]::Exists($temp42)) { [IO.File]::Delete($temp42) } }
        return (ConvertTo-Json -InputObject ([ordered]@{id=$plan.id;key=$plan.config.key;board=$plan.config.board;
            config=$plan.config;state='running';stats=$w42.stats;message='Request sent. Waiting for the local worker.'}) -Compress -Depth 10)
    } finally { $lock42.Dispose() }
}
function Live42-Below($s) {
    if ($null -eq $s.PSObject.Properties['belowTarget']) { return $false }
    if ($s.belowTarget -isnot [bool]) { throw 'Invalid target marker' }
    return $s.belowTarget
}
# Process-only successful checks, never strategies or status. Scope by full path
# so a staged import cannot borrow a library verdict for the same job id.
$script:packetChecks42 = [hashtable]::Synchronized(@{})
function Live28-State([string]$folder,$plan) {
    $id = $plan.id
    $state = [ordered]@{id=$id; key=$plan.config.key; board=$plan.config.board; config=$plan.config
        state='running'; stats=$null; message='Starting local worker.'}
    $state['legacy'] = $plan.ContainsKey('legacy') -and $plan.legacy
    $state['pot'] = $plan.model.pot
    $state['stack'] = $plan.model.stack
    $base = Join-Path $folder $id
    if (Live28-Running $folder) {
        $state.message = Live28-Progress $folder $id 'Starting local worker.'
        if (![IO.File]::Exists("$base.done.json")) {
            $w42 = Live42-Worker $folder $plan
            if ($w42 -and $w42.state -cin 'running','waiting') {
                $marker42 = Join-Path $folder ('control42_' + $w42.token + '.txt')
                if ([IO.File]::Exists($marker42)) {
                    $state.message = 'Worker is processing the current phase.'
                } else {
                    $state['controlToken'] = Live42-Token $plan $w42
                    if ($w42.state -ceq 'waiting') {
                        $state.state = 'awaiting'
                        $state.stats = $w42.stats
                        $state.message = "Target missed: $($w42.stats.exploitPct)% of pot. Keep solving, open below target, or discard."
                    }
                }
            } elseif ($w42 -and $w42.state -ceq 'saving') { $state.message = 'Writing and verifying the saved tree.' }
        }
        return $state
    }
    if (![IO.File]::Exists("$base.done.json")) {
        $state.state = 'failed'
        $state['hash'] = $plan.hash
        $state['retryToken'] = Live29-Attempt $folder $plan
        $state.message = 'No completed receipt. ' + (Live28-Progress $folder $id 'Check local files and Windows policy.')
        if ([IO.File]::Exists((Join-Path $folder 'process.json'))) {
            $w42 = Live42-Worker $folder $plan
            if ($w42 -and $w42.state -ceq 'failed') {
                $state.stats = $w42.stats
                if ($state.stats -and $state.stats.PSObject.Properties['oversized'] -and $state.stats.oversized -eq $true) {
                    $state.message = "Tree too large. Estimated $($state.stats.estimateMB) MB; usable budget $($state.stats.budgetMB) MB (limit $($plan.config.maxMemoryMB) MB, free $($state.stats.freeMB) MB, reserve $($plan.config.reserveMB) MB). Reduce sizes or raises."
                }
            }
            if ($w42 -and $w42.state -cin 'stopped','discarded') {
                $state.state = $w42.state
                $state.message = if ($w42.state -ceq 'stopped') { 'Stopped. A fresh solve requires confirmation.' }
                    else { 'Uncommitted result discarded. A fresh solve requires confirmation.' }
            }
        }
        return $state
    }
    $receiptText42 = Live28-Read "$base.done.json" 256KB
    $receipt = ConvertFrom-Json -InputObject $receiptText42
    foreach ($hash in @($receipt.signature,$receipt.resultHash,$receipt.treeHash,$receipt.smallHash)) {
        if ($hash -isnot [string] -or $hash -cnotmatch '\A[A-F0-9]{64}\z') { throw 'Invalid receipt' }
    }
    $stamp45 = {
        $parts45 = foreach ($path in @("$base.full.cfr","$base.no_rivers.cfr","$base.json.gz")) {
            Live28-Local $path
            $info45 = [IO.FileInfo]::new($path)
            if ($info45.Length -lt 1) { throw 'Empty output' }
            $info45.Length
            $info45.LastWriteTimeUtc.Ticks
        }
        return ($parts45 -join '|')
    }
    $slot45 = [IO.Path]::GetFullPath($base)
    $before45 = & $stamp45
    $check42 = $slot45 + '|' + $plan.hash + '|' + (Live28-Hash $receiptText42) + '|' + $before45
    $miss45 = $script:packetChecks42[$slot45] -cne $check42
    if ($miss45) { $script:packetChecks42.Remove($slot45) }
    $s = $receipt.stats
    if ($miss45 -and ((Get-FileHash -LiteralPath "$base.full.cfr" -Algorithm SHA256).Hash -cne $receipt.treeHash -or
        (Get-FileHash -LiteralPath "$base.no_rivers.cfr" -Algorithm SHA256).Hash -cne $receipt.smallHash)) {
        throw 'Live28: damaged tree. This result cannot be opened.'
    }
    $below42 = Live42-Below $s
    if ($receipt.manifestHash -cne (Live28-Hash $plan.manifest) -or
        $s.accuracyReached -isnot [bool] -or $s.accuracyReached -eq $below42 -or
        [math]::Abs(100*$s.exploitChips/$plan.model.pot-$s.exploitPct) -gt 0.0000001 -or
        ($miss45 -and (Get-FileHash -LiteralPath "$base.json.gz" -Algorithm SHA256).Hash -cne $receipt.resultHash)) {
        throw 'Live28: invalid completed receipt or compressed result.'
    }
    Live28-Number $s.iterations 1 2147483647 $true
    Live28-Number $s.exploitPct 0 1000000000
    Live28-Number $s.exploitChips 0 ($plan.model.pot + 2*$plan.model.stack)
    if (($s.exploitPct -gt $plan.config.accuracyPct) -ne $below42) { throw 'Live28: target and measured accuracy disagree.' }
    # Check both directions: a rewritten receipt must not promote an accepted miss
    # to a "ready" exact hit, nor turn an accurate solve into a below-target one.
    if ($miss45) {
        $null = Live28-Flop $folder $plan 'r:0'
        if (!(Live28-Read "$base.done.json" 256KB).Equals($receiptText42)) { throw 'Live28: receipt changed during verification.' }
        if ((& $stamp45) -cne $before45) { throw 'Live28: outputs changed during verification.' }
        if ($script:packetChecks42.Count -ge 512) { $script:packetChecks42.Clear() }
        $script:packetChecks42[$slot45] = $check42
    }
    $state.state = 'ready'
    $state.stats = $s
    $state.message = "Saved. $($s.iterations) iterations, $($s.exploitPct)% of pot."
    if ($below42) {
        $state.state = 'below'
        $state['belowTarget'] = $true
        $state.message = "Below target: $($s.exploitPct)% of pot, requested $($plan.config.accuracyPct)%. $($s.iterations) iterations."
    }
    return $state
}
function Live42-AvailableMB {
    Add-Type -AssemblyName Microsoft.VisualBasic
    return [long][math]::Floor([Microsoft.VisualBasic.Devices.ComputerInfo]::new().AvailablePhysicalMemory / 1MB)
}
function Live42-Resources {
    # Advisory only. Never replace a saved job's hashed limits or bypass the
    # worker's fresh physical-memory and schematic checks at actual launch.
    try { $free42 = Live42-AvailableMB } catch { $free42 = 0 }
    if ($free42 -le 0) { throw 'Live28: available physical memory could not be verified.' }
    $budget42 = [math]::Min([long]1048576, [long]($free42 - 4096))
    if ($budget42 -lt 256) { $budget42 = 0 }
    return (ConvertTo-Json -InputObject @{freeMB=$free42;maxMemoryMB=$budget42} -Compress)
}
$script:estimates42 = @{}
function Live42-CheckEstimateToken($req) {
    if ($req.estimateToken -isnot [string] -or $req.estimateToken -cnotmatch '\A[a-f0-9]{32}\z') { throw 'Invalid estimate token' }
}
function Live42-LaunchPolicy($plan) {
    if ($plan.ContainsKey('legacy') -and $plan.legacy) { throw 'Live28: earlier models are read-only. Review a new plan.' }
    if ($plan.config.reserveMB -lt 4096 -or $plan.config.maxSeconds -gt 5400) {
        throw 'Live28: review a new plan with at least 4096 MB reserved and at most 90 minutes.'
    }
}
function Live42-EstimateResult($plan,[string]$report42) {
    $e42 = ConvertFrom-Json -InputObject $report42 -ErrorAction Stop
    Live28-Fields $e42 @('id','estimateMB','freeMB','reserveMB','budgetMB','oversized')
    Live28-Number $e42.estimateMB 1 2147483647 $true
    Live28-Number $e42.freeMB 1 2147483647 $true
    Live28-Number $e42.reserveMB 4096 65536 $true
    Live28-Number $e42.budgetMB 0 1048576 $true
    $budget42 = [math]::Max(0.0,[math]::Min([double]$plan.config.maxMemoryMB, [double]$e42.freeMB - $e42.reserveMB))
    if ($e42.id -isnot [string] -or $e42.id -cne $plan.id -or $e42.reserveMB -ne $plan.config.reserveMB -or
        $e42.budgetMB -ne $budget42 -or $e42.oversized -isnot [bool] -or $e42.oversized -ne ($e42.estimateMB -gt $budget42)) {
        throw 'Live28: inconsistent memory estimate. Nothing started.'
    }
    $e42 | Add-Member -NotePropertyName hash -NotePropertyValue $plan.hash
    if (!$e42.oversized) {
        # Authorization is local to this bridge, single-use and bound to the
        # entire original config, resolved model, ordered tree and board.
        if ($script:estimates42.Count -ge 512) {
            $oldest42 = $script:estimates42.Keys | Sort-Object { $script:estimates42[$_].created } | Select-Object -First 1
            $script:estimates42.Remove($oldest42)
        }
        $token42 = [guid]::NewGuid().ToString('N')
        $script:estimates42[$token42] = @{hash=$plan.hash;need=$e42.estimateMB;created=[datetime]::UtcNow.Ticks}
        $e42 | Add-Member -NotePropertyName estimateToken -NotePropertyValue $token42
    }
    return (ConvertTo-Json -InputObject $e42 -Compress)
}
function Live42-ConsumeEstimate($plan,$req) {
    Live42-LaunchPolicy $plan
    Live42-CheckEstimateToken $req
    $proof42 = $script:estimates42[$req.estimateToken]
    if (!$proof42 -or $proof42.hash -cne $plan.hash) { throw 'Live28: review a fresh estimate for this exact plan before starting.' }
    $script:estimates42.Remove($req.estimateToken)
    try { $free42 = Live42-AvailableMB } catch { $free42 = 0 }
    if ($proof42.need -gt $plan.config.maxMemoryMB -or $proof42.need + $plan.config.reserveMB -gt $free42) {
        throw 'Live28: insufficient available memory for the reviewed estimate. Check RAM and review again.'
    }
}
function Live42-Estimate($plan,$worker,$tmp) {
    Live42-LaunchPolicy $plan
    $exe42 = (Get-Item -LiteralPath $Solver).FullName
    if ([IO.Path]::GetFileName($exe42) -ine 'PioSOLVER3-edge.exe') { throw 'Live28: PioSOLVER3-edge.exe required.' }
    Live28-Local $exe42
    if (@(Get-Process | Where-Object { $_.ProcessName -like 'PioSOLVER*' }).Count) { throw 'Live28: The engine is already running.' }
    try { $result42 = & $worker -Manifest $tmp -Solver $exe42 -EstimateOnly }
    catch { throw 'Live28: The engine could not estimate this tree. Check The engine is idle, licensed and available. No solve started.' }
    if ($result42 -isnot [string]) { throw 'Live28: could not confirm the memory estimate.' }
    return (Live42-EstimateResult $plan $result42)
}
function Live42-Disk([string]$folder,$plan,[switch]$BeforeLaunch) {
    # Pre-solve warning uses the configured RAM ceiling, not a measured tree size.
    # The worker separately enforces its actual schematic forecast before building.
    $required42 = 2 * [long]$plan.config.maxMemoryMB + 512
    try {
        $drive42 = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($folder))
        $free42 = [long][math]::Floor($drive42.AvailableFreeSpace / 1048576)
    } catch { $free42 = -1 }
    if ($BeforeLaunch -and $free42 -le 512) { throw 'Live28: output disk space unavailable or under the 512 MB safety reserve.' }
    return @{freeMB=$free42;requiredMB=$required42;lowDisk=($free42 -lt $required42)}
}
function Live42-Preflight($plan,$models) {
    $root42 = $documents
    foreach ($part42 in 'Perplexity','Pyramid','Live28') {
        $root42 = Join-Path $root42 $part42
        if ([IO.Directory]::Exists($root42)) { Live28-Local $root42 }
        elseif ([IO.File]::Exists($root42)) { throw 'Live28: output folder unavailable.' }
    }
    $folder42 = Join-Path $root42 $plan.id
    $exists42 = [IO.Directory]::Exists($folder42)
    if ($exists42) {
        Live28-Local $folder42
        $saved42 = Live28-Saved $folder42 $plan.id $models
        if ($saved42.hash -cne $plan.hash -or $saved42.manifest -cne $plan.manifest) {
            throw 'Live28: conflicting saved inputs. Nothing replaced.'
        }
        $answer42 = Live28-State $folder42 $saved42
    } else {
        if ([IO.File]::Exists($folder42)) { throw 'Live28: output path already occupied.' }
        $answer42 = [ordered]@{id=$plan.id;key=$plan.config.key;board=$plan.config.board;config=$plan.config;
            state='new';stats=$null;message='No exact saved result. A new solve requires approval.'}
    }
    $disk42 = Live42-Disk $folder42 $plan
    $answer42['existing'] = $exists42
    $answer42['hash'] = $plan.hash
    $answer42['freeMB'] = $disk42.freeMB
    $answer42['requiredMB'] = $disk42.requiredMB
    $answer42['lowDisk'] = ($disk42.lowDisk -and $answer42.state -cin 'new','failed','stopped','discarded')
    if ($answer42.lowDisk) {
        if ($disk42.freeMB -lt 0) { $answer42.message += ' Output disk space could not be verified.' }
        else { $answer42.message += " Low disk: $($disk42.freeMB) MB free, $($disk42.requiredMB) MB conservative estimate." }
    }
    return (ConvertTo-Json -InputObject $answer42 -Compress -Depth 10)
}
function Live28-Launch([string]$folder,$plan) {
    if (!(Live44-StudyKey $plan.config.key)) { throw 'Archived. Not for study.' }
    $null = Live42-Disk $folder $plan -BeforeLaunch
    $manifestPath = Join-Path $folder 'manifest.json'
    $worker = Join-Path $PSScriptRoot 'Live28.ps1'
    $exe = (Get-Item -LiteralPath $Solver).FullName
    if ([IO.Path]::GetFileName($exe) -ine 'PioSOLVER3-edge.exe') { throw 'Live28: PioSOLVER3-edge.exe required.' }
    Live28-Local $worker
    Live28-Local $exe
    if ($folder -cnotmatch '\A[A-Za-z]:\\[ -~]*\z' -or $folder.Substring(3) -match '[:;"|<>?*]' -or
        (Join-Path $folder $plan.id).Length -gt 218) { throw 'Live28: use a short local ASCII Documents path.' }
    if (@(Get-Process | Where-Object { $_.ProcessName -like 'PioSOLVER*' }).Count) { throw 'Live28: The engine is already running.' }
    $info = [Diagnostics.ProcessStartInfo]::new()
    $info.FileName = Join-Path $PSHOME 'powershell.exe'
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.Arguments = '-NoProfile -NonInteractive -File "{0}" -Manifest "{1}" -Output "{2}" -Solver "{3}"' -f $worker,$manifestPath,$folder,$exe
    [void][IO.Directory]::CreateDirectory($folder)
    Live28-Local $folder
    if ([IO.Directory]::GetFileSystemEntries($folder).Length) { throw 'Live28: not a fresh output folder.' }
    Live28-WriteNew $manifestPath $plan.manifest
    Live28-WriteNew (Join-Path $folder 'request.json') (ConvertTo-Json -InputObject @{config=$plan.config;hash=$plan.hash} -Compress -Depth 6)
    $proc = [Diagnostics.Process]::Start($info)
    try {
        $record = @{ number=$proc.Id; started=$proc.StartTime.ToUniversalTime().Ticks.ToString() }
        Live28-WriteNew (Join-Path $folder 'process.json') (ConvertTo-Json -InputObject $record -Compress)
    } finally { $proc.Dispose() }
}
function Live28-Flop([string]$folder,$plan,[string]$node) {
    # Fast, read-only flop path. Later streets separately verify the full tree in Streets28.
    $base = Join-Path $folder $plan.id
    $d = ConvertFrom-Json -InputObject (Live28-Read "$base.done.json" 256KB)
    $file = [IO.File]::OpenRead("$base.json.gz")
    $dst = [IO.MemoryStream]::new()
    try {
        if ($file.Length -gt 32MB) { throw 'Unexpected compressed result length' }
        $sha = [Security.Cryptography.SHA256]::Create()
        try { $sum = [BitConverter]::ToString($sha.ComputeHash($file)).Replace('-','') }
        finally { $sha.Dispose() }
        if ($sum -cne $d.resultHash) { throw 'Compressed result changed' }
        $file.Position = 0
        $gz = [IO.Compression.GZipStream]::new($file,[IO.Compression.CompressionMode]::Decompress)
        try {
            $buf = [byte[]]::new(65536)
            while (($n = $gz.Read($buf,0,$buf.Length)) -gt 0) {
                if ($dst.Length + $n -gt 64MB) { throw 'Oversize result' }
                $dst.Write($buf,0,$n)
            }
            $text = $utf8.GetString($dst.ToArray())
        } finally { $gz.Dispose() }
    } finally { $file.Dispose(); $dst.Dispose() }
    $cut = $text.IndexOf(',"signature":',[StringComparison]::Ordinal)
    if (!$text.StartsWith('{"model":',[StringComparison]::Ordinal) -or $cut -le 9 -or
        (Live28-Hash ($text.Substring(9,$cut-9))) -cne $d.signature) { throw 'Invalid model hash' }
    $x = ConvertFrom-Json -InputObject $text
    $m = $x.model
    $expected = ConvertFrom-Json -InputObject $plan.manifest
    if ($m.settings.solverHash -isnot [string] -or $m.settings.solverHash -cnotmatch '\A[A-F0-9]{64}\z' -or
        $x.stats.accuracyReached -isnot [bool] -or $d.stats.accuracyReached -isnot [bool] -or
        (Live42-Below $x.stats) -ne (Live42-Below $d.stats)) { throw 'Live28: solver identity or target marker mismatch.' }
    Live28-Number $x.stats.iterations 1 2147483647 $true
    Live28-Number $x.stats.exploitPct 0 1000000000
    Live28-Number $x.stats.exploitChips 0 ($plan.model.pot + 2*$plan.model.stack)
    if ($x.signature -cne $d.signature -or $x.manifestHash -cne $d.manifestHash -or
        $x.manifestHash -cne (Live28-Hash $plan.manifest) -or $x.treeHash -cne $d.treeHash -or
        $x.smallHash -cne $d.smallHash -or $x.handOrder.Count -ne 1326 -or
        ($x.handOrder -join ' ') -cne ($plan.model.handOrder -join ' ') -or
        $x.root[0] -cne 'r:0' -or $x.root[1] -cne 'OOP_DEC' -or ($x.root[2] -replace '\s','') -cne $expected.board -or
        $x.root[3] -cne "0 0 $($expected.pot)" -or $m.settings.saveTree -isnot [bool] -or !$m.settings.saveTree) {
        throw 'Live28: result does not match the saved model.'
    }
    foreach ($field in 'spot','board','pot','stack','ip','oop','lines') {
        if ((ConvertTo-Json -InputObject $m.$field -Compress) -cne (ConvertTo-Json -InputObject $expected.$field -Compress)) {
            throw 'Live28: saved model mismatch.'
        }
    }
    foreach ($field in 'rakeFraction','rakeCap','accuracyPct','threads','maxMemoryMB','reserveMB','maxSeconds','algorithm') {
        if ($m.settings.$field -cne $expected.$field) { throw 'Live28: saved settings mismatch.' }
    }
    foreach ($field in 'accuracyReached','exploitChips','exploitPct','iterations') {
        if ($x.stats.$field -cne $d.stats.$field) { throw 'Live28: receipt statistics mismatch.' }
    }
    $path = 'r:0'
    $parts = $node.Split(':')
    for ($i=2;$i -le $parts.Length;$i++) {
        $matches28 = @($x.nodes | Where-Object { $_.id -ceq $path })
        if ($matches28.Count -ne 1) { throw 'Live28: flop decision not in this tree.' }
        $decision = $matches28[0]
        if ($i -eq $parts.Length) { break }
        $path += ':' + $parts[$i]
        if (@($decision.actions | Where-Object { $_.id -ceq $path }).Count -ne 1) { throw 'Live28: invalid flop path.' }
    }
    $decision | Add-Member -NotePropertyName board -NotePropertyValue $expected.board -Force
    return $decision
}
function Live28-Street([string]$folder,$plan,[string]$node) {
    $tmp = Join-Path $folder ([guid]::NewGuid().ToString('N') + '.json')
    $reader = Join-Path $PSScriptRoot 'Streets28.ps1'
    Live28-Local $reader
    try {
        $null = & $reader -Folder $folder -Id $plan.id -Node $node -OutputPath $tmp -Solver $Solver
        $packet = ConvertFrom-Json -InputObject (Live28-Read $tmp 8MB)
        if ($packet.id -cne $plan.id -or $packet.board -cne $plan.config.board -or
            $packet.node.id -cne $node -or ($packet.handOrder -join ' ') -cne ($plan.model.handOrder -join ' ')) { throw 'Invalid response' }
        return $packet.node
    } catch { throw 'Live28: could not read this saved decision. Check The engine is idle, the save is complete and the path exists.' }
    finally { if ([IO.File]::Exists($tmp)) { [IO.File]::Delete($tmp) } }
}
function Live29-Attempt([string]$folder,$plan) {
    # Unlike the deterministic plan hash, this value must change on every retry,
    # including when a process dies before writing process.json. Never create it on GET.
    $parts29 = @('RETRY29',$plan.id,$plan.hash,[IO.Directory]::GetCreationTimeUtc($folder).Ticks.ToString())
    foreach ($leaf29 in 'request.json','manifest.json','process.json','attempt29.txt') {
        $path29 = Join-Path $folder $leaf29
        if ([IO.File]::Exists($path29)) {
            Live28-Local $path29
            $limit29 = if ($leaf29 -cin 'request.json','manifest.json') { 20MB } else { 2MB }
            if ([IO.FileInfo]::new($path29).Length -gt $limit29) { throw 'Unexpected attempt file' }
            $parts29 += (Get-FileHash -LiteralPath $path29 -Algorithm SHA256).Hash
        } else { $parts29 += '-' }
    }
    return (Live28-Hash ($parts29 -join '|'))
}
function Live29-Idle([string]$root) {
    # A stale PID without matching metadata is not proof of idleness. A new PID with
    # the same number is conservatively busy until it exits. Invalid metadata fails closed.
    $processes29 = @(Get-Process -ErrorAction Stop)
    if (!$processes29.Count -or @($processes29 | Where-Object { $_.ProcessName -like 'PioSOLVER*' }).Count) {
        throw 'Live28: The engine is active or process status is unavailable.'
    }
    foreach ($dir29 in [IO.Directory]::GetDirectories($root,'LIVE28_*')) {
        Live28-Local $dir29
        $procPath29 = Join-Path $dir29 'process.json'
        if ([IO.File]::Exists($procPath29)) {
            $record29 = ConvertFrom-Json -InputObject (Live28-Read $procPath29 1024)
            Live28-Fields $record29 @('number','started')
            Live28-Number $record29.number 1 2147483647 $true
            if ($record29.started -isnot [string] -or $record29.started -cnotmatch '\A[1-9][0-9]{16,18}\z' -or
                [long]$record29.started -gt [datetime]::UtcNow.Ticks) { throw 'Live28: invalid worker identity.' }
            if ($record29.number -in $processes29.Id) { throw 'Live28: active or ambiguous worker PID. Retry later.' }
        }
    }
    # A crash can precede process.json or the worker acquiring its mutex. Ask CIM
    # only for matching process IDs; never import or log process command lines.
    $filter29 = "ProcessId=$PID OR ((Name='powershell.exe' OR Name='pwsh.exe') AND (CommandLine LIKE '%Live28.ps1%' OR CommandLine IS NULL))"
    try {
        $workers29 = @(Get-CimInstance -ClassName Win32_Process -Filter $filter29 -Property ProcessId -ErrorAction Stop)
    } catch { throw 'Live28: cannot verify worker status. No retry started.' }
    if ($workers29.Count -ne 1 -or $workers29[0].ProcessId -ne $PID) {
        throw 'Live28: a live worker may still be active. Retry later.'
    }
}
function Live29-Incomplete([string]$folder) {
    Live28-Local $folder
    foreach ($entry29 in [IO.Directory]::GetFileSystemEntries($folder)) {
        Live28-Local $entry29
        if ([IO.Directory]::Exists($entry29)) { throw 'Live28: unexpected subfolder in job.' }
        if ($entry29.EndsWith('.done.json',[StringComparison]::OrdinalIgnoreCase)) {
            throw 'Live28: a receipt already exists. Retry refused.'
        }
    }
    $runner29 = Join-Path $folder 'runner.lock'
    if ([IO.File]::Exists($runner29)) {
        try { $probe29 = [IO.File]::Open($runner29,'Open','ReadWrite','None') }
        catch { throw 'Live28: worker lock is in use or inaccessible.' }
        $probe29.Dispose()
    }
}
function Live29-Retry([string]$root,$req) {
    $folder = Join-Path $root $req.id
    $lockPath29 = Join-Path $root 'dispatch.lock'
    if ([IO.File]::Exists($lockPath29)) { Live28-Local $lockPath29 }
    $lock29 = [IO.File]::Open($lockPath29,'OpenOrCreate','ReadWrite','None')
    try {
        $gate29 = [Threading.Mutex]::new($false,'Global\PyramidPio28')
        $owned29 = $false
        try {
            try { $owned29 = $gate29.WaitOne(0) }
            catch [Threading.AbandonedMutexException] { $owned29 = $true }
            if (!$owned29) { throw 'Live28: another calculation holds the worker lock.' }
            Live29-Incomplete $folder
            $models29 = ConvertFrom-Json -InputObject (Live28-Read (Join-Path $PSScriptRoot 'models28.json') 16777216)
            $plan = Live28-Saved $folder $req.id $models29
            if (!(Live44-StudyKey $plan.config.key)) { throw 'Archived. Not for study.' }
            Live42-LaunchPolicy $plan
            $meta29 = Live44-ParseJson (Live28-Read (Join-Path $folder 'request.json'))
            Live28-Fields $meta29 @('config','hash')
            $oldManifest29 = Join-Path $folder 'manifest.json'
            $manifestHash29 = Live28-Hash $plan.manifest
            if ($plan.hash -cne $req.hash -or $meta29.hash -isnot [string] -or $meta29.hash -cne $req.hash -or
                (Get-FileHash -LiteralPath $oldManifest29 -Algorithm SHA256).Hash -cne $manifestHash29 -or
                (Live29-Attempt $folder $plan) -cne $req.retryToken) {
                throw 'Live28: inputs or attempt changed. Review this job again.'
            }
            # Reuse the exact packaged launcher preflight, before touching the old folder.
            $null = Live42-Disk $folder $plan -BeforeLaunch
            $manifestPath = Join-Path $folder 'manifest.json'
            $worker = Join-Path $PSScriptRoot 'Live28.ps1'
            $exe = (Get-Item -LiteralPath $Solver).FullName
            if ([IO.Path]::GetFileName($exe) -ine 'PioSOLVER3-edge.exe') { throw 'Live28: PioSOLVER3-edge.exe required.' }
            Live28-Local $worker
            Live28-Local $exe
            if ($folder -cnotmatch '\A[A-Za-z]:\\[ -~]*\z' -or $folder.Substring(3) -match '[:;"|<>?*]' -or
                (Join-Path $folder $plan.id).Length -gt 218) { throw 'Live28: use a short local ASCII Documents path.' }
            if (@(Get-Process | Where-Object { $_.ProcessName -like 'PioSOLVER*' }).Count) { throw 'Live28: The engine is already running.' }
            $info = [Diagnostics.ProcessStartInfo]::new()
            $info.FileName = Join-Path $PSHOME 'powershell.exe'
            $info.UseShellExecute = $false
            $info.CreateNoWindow = $true
            $info.Arguments = '-NoProfile -NonInteractive -File "{0}" -Manifest "{1}" -Output "{2}" -Solver "{3}"' -f $worker,$manifestPath,$folder,$exe
            Live29-Idle $root
            $validated29 = & $worker -Manifest $oldManifest29 -ValidateOnly
            if ($validated29 -isnot [string] -or $validated29 -cne "Validated $($plan.id) $manifestHash29") {
                throw 'Live28: the original manifest failed validation.'
            }
            Live42-ConsumeEstimate $plan $req
            $attempt29 = [guid]::NewGuid().ToString('N')
            $archivedAs29 = 'failed-' + $attempt29
            $archive29 = Join-Path $root $archivedAs29
            $stage29 = Join-Path $root ('stage-' + $attempt29)
            if ((Test-Path -LiteralPath $stage29) -or (Test-Path -LiteralPath $archive29)) { throw 'Retry name collision' }
            [void][IO.Directory]::CreateDirectory($stage29)
            Live28-Local $stage29
            Live28-WriteNew (Join-Path $stage29 'manifest.json') $plan.manifest
            Live28-WriteNew (Join-Path $stage29 'request.json') (ConvertTo-Json -InputObject @{config=$plan.config;hash=$plan.hash} -Compress -Depth 6)
            Live28-WriteNew (Join-Path $stage29 'attempt29.txt') $attempt29
            $staged29 = Live28-Saved $stage29 $req.id $models29
            if ($staged29.hash -cne $plan.hash -or $staged29.manifest -cne $plan.manifest) { throw 'Retry staging mismatch' }
            Live29-Idle $root
            Live29-Incomplete $folder
            if ((Live29-Attempt $folder $plan) -cne $req.retryToken) { throw 'Live28: attempt changed before retry.' }
            [IO.Directory]::Move($folder,$archive29)
            try {
                Live29-Incomplete $archive29
                if ((Live29-Attempt $archive29 $plan) -cne $req.retryToken) { throw 'Archive changed' }
                [IO.Directory]::Move($stage29,$folder)
            } catch {
                if (![IO.Directory]::Exists($folder)) { [IO.Directory]::Move($archive29,$folder) }
                throw 'Live28: retry staging failed. No replacement worker launched.'
            }
        } finally {
            if ($owned29) { $gate29.ReleaseMutex() }
            $gate29.Dispose()
        }
        # Release the Pio mutex for the child. The dispatch lock remains held until
        # its identity is recorded. A failed launch leaves all prior evidence intact.
        try {
            $proc = [Diagnostics.Process]::Start($info)
            try {
                $record = @{ number=$proc.Id; started=$proc.StartTime.ToUniversalTime().Ticks.ToString() }
                Live28-WriteNew (Join-Path $folder 'process.json') (ConvertTo-Json -InputObject $record -Compress)
            } finally { $proc.Dispose() }
        } catch {
            throw "Live28: worker launch not confirmed. Prior files archived as $archivedAs29. Check status before retrying."
        }
        $state29 = Live28-State $folder $plan
        $state29['archivedAs'] = $archivedAs29
        return (ConvertTo-Json -InputObject $state29 -Compress -Depth 12)
    } finally { $lock29.Dispose() }
}
function Live30-DraftShape([string]$text30) {
    if ($text30 -cmatch '"range43"\s*:') { $text30 = Live44-Shape $text30 }
    # The normal route forbids repeated field names globally. Draft fields may recur
    # on different items, never within one object. The accepted data needs no escapes,
    # colons inside strings, nested arrays of configs, comments or quoted punctuation.
    if ($text30 -cnotmatch '\A\s*\{[a-zA-Z0-9_ .,:+"\[\]{}\r\n\t-]*\}\s*\z' -or
        $text30 -match ',\s*[\]}]' -or [regex]::Matches($text30,'\{').Count -gt 151 -or
        [regex]::Matches($text30,'\[').Count -gt 201) { throw 'Invalid draft JSON' }
    $frames30 = [Collections.Stack]::new()
    foreach ($tk30 in [regex]::Matches($text30,'"([a-zA-Z0-9_]+)"\s*:|[{}\[\]:]')) {
        if ($tk30.Value -ceq '{') { $frames30.Push(@{}) }
        elseif ($tk30.Value -ceq '[') { $frames30.Push('array') }
        elseif ($tk30.Value -ceq '}') { if ($frames30.Pop() -isnot [hashtable]) { throw 'Unexpected object' } }
        elseif ($tk30.Value -ceq ']') { if ($frames30.Pop() -isnot [string]) { throw 'Unexpected array' } }
        elseif ($tk30.Value -ceq ':' -or $frames30.Peek() -isnot [hashtable]) { throw 'Invalid property' }
        else { $frames30.Peek().Add($tk30.Groups[1].Value,1) }
        if ($frames30.Count -gt 6) { throw 'Excess draft nesting' }
    }
    if ($frames30.Count) { throw 'Unterminated draft' }
}
function Live30-CheckItems($items30,$models30,[switch]$Reading,$prior30=@()) {
    if ($items30 -isnot [array] -or $items30.Count -gt 50) { throw 'Live28: queue limit is 50 jobs.' }
    $seen30 = @{}
    foreach ($row30 in $items30) {
        Live28-Fields $row30 @('id','config')
        if (!(Live44-StudyKey $row30.config.key)) { throw 'Live28: archived input cannot be queued.' }
        if ($row30.id -isnot [string] -or $row30.id -cnotmatch $live28IdPattern -or
            $seen30.ContainsKey($row30.id)) { throw 'Live28: invalid or duplicate queued identity.' }
        Live28-CheckConfig $row30.config
        # Keep previously recorded draft identities when deleting stale items.
        # New entries, validation and estimates always use the current model.
        $plan30 = if ($Reading -or ($prior30.Count -and $prior30.id -ccontains $row30.id)) { Live42-ReadPlan $row30.config $row30.id $models30 }
            else { Live28-Plan $row30.config $models30 }
        if ($plan30.id -cne $row30.id) { throw 'Live28: queue inputs do not match their saved identity. Review the draft.' }
        $seen30[$row30.id] = 1
    }
}
function Live30-Snapshot([string]$revision30,$items30) {
    return (ConvertTo-Json -InputObject ([ordered]@{revision=$revision30;items=$items30}) -Compress -Depth 10)
}
function Live30-Queue($req,$models30) {
    $empty30 = '0' * 64
    $write30 = $req.action -ceq 'saveQueue'
    if (!$write30 -and $req.action -cne 'readQueue') { throw 'Unexpected queue request' }
    $base30 = $documents
    foreach ($component30 in 'Perplexity','Pyramid','Live28') {
        $base30 = Join-Path $base30 $component30
        if (![IO.Directory]::Exists($base30)) {
            if ([IO.File]::Exists($base30)) { throw 'Live28: draft path unavailable.' }
            if (!$write30) { return (Live30-Snapshot $empty30 @()) }
            if ($req.revision -cne $empty30) { throw 'Live28: draft changed. Reload and review before editing.' }
            [void][IO.Directory]::CreateDirectory($base30)
        }
        Live28-Local $base30
    }
    $file30 = Join-Path $base30 'queue30.json'
    $repair43 = Join-Path $base30 'queue43.json'
    $warning43 = ''
    $guard30 = Join-Path $base30 'queue30.lock'
    if ([IO.File]::Exists($guard30)) { Live28-Local $guard30 }
    try { $lock30 = [IO.File]::Open($guard30,'OpenOrCreate','ReadWrite','None') }
    catch { throw 'Live28: queue is busy or inaccessible. Reload and review.' }
    try {
        $revision30 = $empty30
        $current30 = @()
        if ([IO.File]::Exists($repair43)) { $file30=$repair43 }
        $exists30 = [IO.File]::Exists($file30)
        if ([IO.Directory]::Exists($file30)) { throw 'Live28: queue file unavailable.' }
        if ($exists30) {
            try {
                $raw30 = Live28-Read $file30 32MB
                Live30-DraftShape $raw30
                $saved30 = Live44-ParseJson $raw30
                Live28-Fields $saved30 @('stamp','items')
                if ($saved30.stamp -isnot [string] -or $saved30.stamp -cnotmatch '\A[a-f0-9]{32}\z') { throw 'Invalid draft stamp' }
                $revision30 = Live28-Hash $raw30
                if ($revision30 -cne (Get-FileHash -LiteralPath $file30 -Algorithm SHA256).Hash) { throw 'Draft changed' }
                if ($saved30.items -isnot [array] -or $saved30.items.Count -gt 50) { throw 'Invalid draft' }
                foreach ($item43 in $saved30.items) {
                    try {
                        if (!(Live44-StudyKey $item43.config.key)) { throw 'Archived' }
                        Live30-CheckItems @($item43) $models30 -Reading
                        if ($current30.Count -and $current30.id -ccontains $item43.id) { throw 'Duplicate' }
                        $current30 += $item43
                    } catch { $warning43='Archived or invalid plans excluded. The original draft is retained.' }
                }
            } catch {
                Live28-Local $file30
                $revision30=(Get-FileHash -LiteralPath $file30 -Algorithm SHA256).Hash
                $warning43='Unreadable draft retained. A new queue can be created; no previous jobs will start.'
                $current30=@()
            }
        }
        if (!$write30) {
            if ($warning43) { return (ConvertTo-Json -InputObject @{items=$current30;revision=$revision30;warning43=$warning43} -Compress -Depth 10) }
            return (Live30-Snapshot $revision30 $current30)
        }
        if ($req.revision -cne $revision30) { throw 'Live28: draft changed. Reload and review before editing.' }
        Live30-CheckItems $req.items $models30 -prior30 $current30
        if ($warning43 -and $file30 -ne $repair43) {
            if ((Get-FileHash -LiteralPath $file30 -Algorithm SHA256).Hash -cne $revision30) { throw 'Draft changed' }
            $file30=$repair43; $exists30=$false
        }
        # Renew the stamp even on clear or a same-content save (prevents stale A/B/A writes).
        $stamp30 = [guid]::NewGuid().ToString('N')
        $payload30 = ConvertTo-Json -InputObject ([ordered]@{stamp=$stamp30;items=$req.items}) -Compress -Depth 10
        if ($utf8.GetByteCount($payload30) -gt 32MB) { throw 'Live28: queue draft exceeds 32 MiB.' }
        $next30 = Live28-Hash $payload30
        $temp30 = Join-Path $base30 ('draft-' + $stamp30 + '.tmp')
        $backup30 = Join-Path $base30 ('draft-' + $stamp30 + '.bak')
        if (Test-Path -LiteralPath $backup30) { throw 'Draft name collision' }
        Live28-WriteNew $temp30 $payload30
        try {
            if ((Get-FileHash -LiteralPath $temp30 -Algorithm SHA256).Hash -cne $next30) { throw 'Staged draft mismatch' }
            if ($exists30) {
                Live28-Local $file30
                if ((Get-FileHash -LiteralPath $file30 -Algorithm SHA256).Hash -cne $revision30) {
                    throw 'Live28: draft changed. Reload and review before editing.'
                }
                [IO.File]::Replace($temp30,$file30,$backup30)
                if (!$warning43) { try { [IO.File]::Delete($backup30) } catch { Write-Warning 'Could not remove prior queue draft backup.' } }
            } else { [IO.File]::Move($temp30,$file30) }
        } finally {
            if ([IO.File]::Exists($temp30)) { [IO.File]::Delete($temp30) }
        }
        return (Live30-Snapshot $next30 $req.items)
    } finally { $lock30.Dispose() }
}
function Live28-Dispatch($req) {
    if (!$documents -or $LibraryTest -or $SelfTest) { throw 'Live28: live dispatch unavailable.' }
    if ($req.action -ceq 'resources42') { return (Live42-Resources) }
    if ($req.action -cin 'validate','preflight','estimate42','solve' -and !(Live44-StudyKey $req.config.key)) { throw 'Live28: Archived. Not for study.' }
    $models = ConvertFrom-Json -InputObject (Live28-Read (Join-Path $PSScriptRoot 'models28.json') 16MB)
    if ($req.action -cin 'readQueue','saveQueue') { return (Live30-Queue $req $models) }
    if ($req.action -cin 'validate','preflight','estimate42') {
        $plan = Live28-Plan $req.config $models
        $worker = Join-Path $PSScriptRoot 'Live28.ps1'
        Live28-Local $worker
        $tmp = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString('N') + '.json')
        Live28-WriteNew $tmp $plan.manifest
        try {
            $report = & $worker -Manifest $tmp -ValidateOnly
            $manifestHash = Live28-Hash $plan.manifest
            if ($report -isnot [string] -or $report -cne "Validated $($plan.id) $manifestHash") {
                throw 'Live28: could not confirm manifest validation.'
            }
            if ($req.action -ceq 'preflight') { return (Live42-Preflight $plan $models) }
            if ($req.action -ceq 'estimate42') { return (Live42-Estimate $plan $worker $tmp) }
            return (ConvertTo-Json -InputObject @{id=$plan.id;key=$plan.config.key;board=$plan.config.board;state='validated';hash=$plan.hash;manifestHash=$manifestHash} -Compress)
        } finally { [IO.File]::Delete($tmp) }
    }
    $workspace42 = Join-Path $documents 'Perplexity'
    $parent = Join-Path $workspace42 'Pyramid'
    $root = Join-Path $parent 'Live28'
    foreach ($dir in $workspace42,$parent,$root) {
        if (![IO.Directory]::Exists($dir)) {
            if ($req.action -ceq 'list') { return '[]' }
            if ($req.action -cnotin 'solve','import42') { throw 'Live28: job not found.' }
            [void][IO.Directory]::CreateDirectory($dir)
        }
        Live28-Local $dir
    }
    if ($req.action -cin 'import42','export42') { return (Transfer42-Dispatch $root $req $models) }
    if ($req.action -ceq 'position43') {
        $dir43 = Join-Path $root $req.id
        Live28-Local $dir43
        $posFile43 = Join-Path $dir43 'position43.json'
        $temp43 = Join-Path $dir43 ([guid]::NewGuid().ToString('N')+'.pos')
        Live28-WriteNew $temp43 (ConvertTo-Json -InputObject ($req | Select-Object id,node,h,role) -Compress)
        if ([IO.File]::Exists($posFile43)) {
            Live28-Local $posFile43
            $previous43=Join-Path $dir43 'position43.previous'
            if ([IO.File]::Exists($previous43)) { Live28-Local $previous43 }
            [IO.File]::Replace($temp43,$posFile43,$previous43)
        } else { [IO.File]::Move($temp43,$posFile43) }
        return '{}'
    }
    if ($req.action -cin 'stop','decide') { return (Live42-Control $root $req $models) }
    if ($req.action -ceq 'list') {
        $rows = @(foreach ($dir in [IO.Directory]::GetDirectories($root,'LIVE28_*')) {
            $id = [IO.Path]::GetFileName($dir)
            try {
                if ($id -cnotmatch $live28IdPattern) { throw 'Invalid saved identifier.' }
                $saved43 = Live28-Saved $dir $id $models
                if (!(Live44-StudyKey $saved43.config.key)) {
                    [ordered]@{id=$id;key=$saved43.config.key;board=$saved43.config.board;state='archived';config=$saved43.config;message='Archived. Not for study.'}
                    continue
                }
                $record43 = Live28-State $dir $saved43
                $pos43 = Join-Path $dir 'position43.json'
                if ([IO.File]::Exists($pos43)) {
                    try { $record43['position43'] = ConvertFrom-Json -InputObject (Live28-Read $pos43 1024) }
                    catch { $record43['position43'] = @{invalid=$true} }
                }
                $record43
            } catch {
                [ordered]@{id=$id;key='Unreadable';board=$id;state='unreadable';message='Saved files failed verification. Originals preserved.'}
            }
        })
        return (ConvertTo-Json -InputObject $rows -Compress -Depth 8)
    }
    if ($req.action -ceq 'retry') { return (Live29-Retry $root $req) }
    if ($req.action -ceq 'solve') {
        $plan = Live28-Plan $req.config $models
        $folder = Join-Path $root $plan.id
        $lock = [IO.File]::Open((Join-Path $root 'dispatch.lock'),'OpenOrCreate','ReadWrite','None')
        try {
            if ([IO.Directory]::Exists($folder)) {
                $saved = Live28-Saved $folder $plan.id $models
                if ($saved.hash -cne $plan.hash -or $saved.manifest -cne $plan.manifest) { throw 'Live28: conflicting saved inputs.' }
            } else {
                foreach ($dir in [IO.Directory]::GetDirectories($root,'LIVE28_*')) {
                    Live28-Local $dir
                    if (Live28-Running $dir) { throw 'Live28: wait for the current job to finish.' }
                }
                Live42-ConsumeEstimate $plan $req
                Live28-Launch $folder $plan
            }
        } finally { $lock.Dispose() }
    } else {
        $folder = Join-Path $root $req.id
        $plan = Live28-Saved $folder $req.id $models
    }
    $state = Live28-State $folder $plan
    if ($req.action -ceq 'open') {
        if (!(Live44-StudyKey $plan.config.key)) { throw 'Archived. Not for study.' }
        if ($state.state -cnotin 'ready','below') { throw 'Live28: no completed result for this job.' }
        if ($req.node -cmatch ':[2-9TJQKA][cdhs](?=:|\z)') {
            $decision = Live28-Street $folder $plan $req.node
        } else {
            $decision = Live28-Flop $folder $plan $req.node
        }
        $state['handOrder'] = $plan.model.handOrder
        $state['node'] = $decision
    }
    return (ConvertTo-Json -InputObject $state -Compress -Depth 12)
}

function Serve {
    $header = [Text.StringBuilder]::new()
    $watch = [Diagnostics.Stopwatch]::StartNew()
    while ($true) {
        $v = $stream.ReadByte()
        if ($v -lt 0) { return }
        if (($v -notin 10,13 -and ($v -lt 32 -or $v -gt 126)) -or $header.Length -ge 16384 -or $watch.Elapsed.TotalSeconds -gt 5) {
            Fail 400 'Invalid header'; return
        }
        [void]$header.Append([char]$v)
        if ($v -eq 10 -and $header.ToString().EndsWith("`r`n`r`n")) { break }
    }
    $lines = $header.ToString() -split "`r`n"
    if ($lines[0] -cnotmatch '\A(GET|POST) (/[^ ]*) HTTP/1\.1\z') { Fail 400 'Invalid request'; return }
    $method = $Matches[1]; $route = $Matches[2]
    $close45.pending = $method -ceq 'POST'
    $h = @{}
    foreach ($line in $lines[1..($lines.Length-3)]) {
        if ($line -cnotmatch '\A([A-Za-z0-9_-]+): *([^\r\n]*)\z' -or $h.ContainsKey($Matches[1])) { Fail 400 'Invalid headers'; return }
        $h[$Matches[1]] = $Matches[2]
    }
    if ($h['Host'] -cne $authority -or ($h.ContainsKey('Origin') -and $h['Origin'] -cne $origin) -or
        ($h.ContainsKey('Sec-Fetch-Site') -and $h['Sec-Fetch-Site'] -cnotin 'same-origin','none')) { Fail 403 'Local requests only'; return }
    if ($h.ContainsKey('Transfer-Encoding')) { Fail 400 'No transfer encoding'; return }
    # Inside the existing loopback host / origin guard.
    # Inside the existing loopback host / origin guard.
    # Already behind Serve's exact Host, Fetch-Site and transfer-encoding checks.
    if ($route -cin '/library','/save','/open','/queue','/resume','/hu21-data.js','/hu21.js','/live23.js','/limp24.js','/pilot25.js','/paired24.js') { Fail 404 'Archived. Not for study.'; return }
    if ($route -ceq '/live28') {
        if ($method -cne 'POST' -or $h['Origin'] -cne $origin -or $h['X-Pyramid'] -cne $nonce) {
            Fail 403 'Refresh the local page'; return
        }
        if ($h['Content-Type'] -notmatch '\Atext/plain(?:; *charset=utf-8)?\z' -or
            $h['Content-Length'] -notmatch '\A[1-9][0-9]{0,7}\z' -or [int]$h['Content-Length'] -gt 32MB) {
            Fail 400 'Invalid live request headers'; return
        }
        try {
            $raw28 = [byte[]]::new([int]$h['Content-Length'])
            $pos28 = 0
            while ($pos28 -lt $raw28.Length) {
                $read28 = $stream.Read($raw28,$pos28,($raw28.Length - $pos28))
                if ($read28 -le 0 -or $watch.Elapsed.TotalSeconds -gt 10) { throw 'Incomplete request' }
                $pos28 += $read28
            }
            $close45.pending = $false
            $body28 = $utf8.GetString($raw28)
            if ($body28 -cmatch '"action"\s*:\s*"saveQueue"') {
                Live30-DraftShape $body28
                $request28 = Live44-ParseJson $body28
                if ($request28.action -cne 'saveQueue') { throw 'Invalid queue action' }
            } else {
                if ($raw28.Length -gt 20MB) { throw 'Non-queue request too large' }
                $request28 = Live44-ParseRequest $body28
            }
            Live28-CheckRequest $request28
        } catch {
            if ($_.Exception.Message.StartsWith('Live28: ')) { Fail 400 $_.Exception.Message; return }
            Fail 400 'Invalid live request. Check the action, settings, flop and node.'; return
        }
        try {
            if ($request28.action -cin 'estimate42','import42','export42','list') {
                Start-Background43 $request28 $client
                return
            }
            $reply28 = Live28-Dispatch $request28
        } catch {
            $reason28 = $_.Exception.Message
            if (!$reason28.StartsWith('Live28: ')) { $reason28 = 'Live28: operation failed. Check local files, solver path and Windows policy.' }
            Fail 409 $reason28; return
        }
        Reply 200 'application/json' ($utf8.GetBytes($reply28))
        return
    }

    if ($route -ceq '/queue') {
        if ($h['X-Pyramid'] -cne $nonce) { Fail 403 'Refresh the local page'; return }
        $path = Join-Path $Library 'pilot-queue-srp-v1.txt'
        try {
            if ([IO.File]::Exists($path) -and ([IO.File]::GetAttributes($path) -band [IO.FileAttributes]::ReparsePoint)) { throw 'Unexpected file' }
            if ($method -ceq 'GET') {
                $rec = '-'
                if ([IO.File]::Exists($path)) {
                    if ([IO.FileInfo]::new($path).Length -gt 4096) { throw 'Unexpected size' }
                    $rec = [IO.File]::ReadAllText($path,$ascii)
                }
            } else {
                if ($h['Origin'] -cne $origin) { Fail 403 'Local requests only'; return }
                if ($h['Content-Length'] -notmatch '\A[1-9][0-9]{0,3}\z' -or [int]$h['Content-Length'] -gt 4096 -or $h['Content-Type'] -notmatch '\Atext/plain(?:; *charset=utf-8)?\z') { Fail 400 'Invalid view'; return }
                $bytes = [byte[]]::new([int]$h['Content-Length'])
                for ($i=0; $i -lt $bytes.Length; $i++) {
                    $v = $stream.ReadByte()
                    if ($v -lt 0) { return }
                    $bytes[$i] = $v
                }
                $rec = $ascii.GetString($bytes)
            }
            if ($rec -cne '-') {
                if ($rec -cnotmatch '\AHL1:(?:[2-9TJQKA][cdhs]){3}(?:,(?:[2-9TJQKA][cdhs]){3})*(?:\|(?:[2-9TJQKA][cdhs]){3})?\z') { Fail 400 'Invalid queue'; return }
                $pieces = $rec.Substring(4) -split '\|'
                $entries = @($pieces[0] -split ',')
                if ($pieces.Count -gt 1 -and $entries -cnotcontains $pieces[1]) { Fail 400 'Invalid checkpoint'; return }
                foreach ($b in $entries) {
                    if (!(Is-Board $b)) { Fail 400 'Invalid flop'; return }
                }
            }
            if ($method -ceq 'POST') {
                [void][IO.Directory]::CreateDirectory($Library)
                $tmp = Join-Path $Library ('.queue-' + [guid]::NewGuid().ToString('N'))
                [IO.File]::WriteAllText($tmp,$rec,$ascii)
                if ([IO.File]::Exists($path)) { [IO.File]::Replace($tmp,$path,[System.Management.Automation.Language.NullString]::Value) }
                else { [IO.File]::Move($tmp,$path) }
            }
            Reply 200 'text/plain' ($ascii.GetBytes($rec)); return
        } catch { Fail 500 'Unable to access saved view'; return }
    }

    if ($route -ceq '/resume') {
        if ($h['X-Pyramid'] -cne $nonce) { Fail 403 'Refresh the local page'; return }
        $path = Join-Path $Library 'pilot-resume-v1.txt'
        try {
            if ([IO.File]::Exists($path) -and ([IO.File]::GetAttributes($path) -band [IO.FileAttributes]::ReparsePoint)) { throw 'Unexpected file' }
            if ($method -ceq 'GET') {
                $rec = '-'
                if ([IO.File]::Exists($path)) {
                    if ([IO.FileInfo]::new($path).Length -gt 64) { throw 'Unexpected size' }
                    $rec = [IO.File]::ReadAllText($path,$ascii)
                }
            } else {
                if ($h['Origin'] -cne $origin) { Fail 403 'Local requests only'; return }
                if ($h['Content-Length'] -notmatch '\A[1-9][0-9]?\z' -or [int]$h['Content-Length'] -gt 64 -or $h['Content-Type'] -notmatch '\Atext/plain(?:; *charset=utf-8)?\z') { Fail 400 'Invalid view'; return }
                $bytes = [byte[]]::new([int]$h['Content-Length'])
                for ($i=0; $i -lt $bytes.Length; $i++) {
                    $v = $stream.ReadByte()
                    if ($v -lt 0) { return }
                    $bytes[$i] = $v
                }
                $rec = $ascii.GetString($bytes)
            }
            if ($rec -cne '-') {
                if ($rec -cnotmatch '\A([2-9TJQKAcdhs]{6})\|r:0:b250:c(?::c(?::b250)?)?\|(?:[2-9TJQKA]{2}[so]?)?\|(?:-1|[0-9]{1,4})\|[01]\z') { Fail 400 'Invalid view'; return }
                $savedBoard = $Matches[1]
                if (!(Is-Board $savedBoard)) { Fail 400 'Invalid flop'; return }
                if ($method -ceq 'POST' -and @(List-Pilots) -cnotcontains $savedBoard) { Fail 409 'Not saved'; return }
            }
            if ($method -ceq 'POST') {
                [void][IO.Directory]::CreateDirectory($Library)
                $tmp = Join-Path $Library ('.resume-' + [guid]::NewGuid().ToString('N'))
                [IO.File]::WriteAllText($tmp,$rec,$ascii)
                if ([IO.File]::Exists($path)) { [IO.File]::Replace($tmp,$path,[System.Management.Automation.Language.NullString]::Value) }
                else { [IO.File]::Move($tmp,$path) }
            }
            Reply 200 'text/plain' ($ascii.GetBytes($rec)); return
        } catch { Fail 500 'Unable to access saved view'; return }
    }

    if ($method -ceq 'GET') {
        if ($route -ceq '/session') { Reply 200 'text/plain' ($ascii.GetBytes($nonce)); return }
        if ($route -ceq '/library') {
            if ($h['X-Pyramid'] -cne $nonce) { Fail 403 'Refresh the local page'; return }
            try { $list = ConvertTo-Json -InputObject @(List-Pilots | Sort-Object) -Compress }
            catch { Fail 500 'Cannot read library'; return }
            Reply 200 'application/json' ($utf8.GetBytes($list)); return
        }
        if ($files.Keys -cnotcontains $route) { Fail 404 'Not found'; return }
        $mime = if ($files[$route].EndsWith('.js')) { 'text/javascript' } else { 'text/html' }
        $file42 = Join-Path $PSScriptRoot $files[$route]
        if (![IO.File]::Exists($file42)) { Fail 404 'Not found'; return }
        if ($route.StartsWith('/data/')) { Live28-Local $data42 }
        Live28-Local $file42
        Reply 200 $mime ([IO.File]::ReadAllBytes($file42))
        return
    }
    if ($route -cnotin '/solve','/save','/open') { Fail 404 'Not found'; return }
    if ($h['Origin'] -cne $origin -or $h['X-Pyramid'] -cne $nonce) { Fail 403 'Refresh the local page'; return }
    if ($h['Content-Length'] -cne '6' -or $h['Content-Type'] -notmatch '\Atext/plain(?:; *charset=utf-8)?\z') { Fail 400 'Expected six plain text characters'; return }
    $body = [byte[]]::new(6)
    for ($i=0; $i -lt 6; $i++) {
        $v = $stream.ReadByte()
        if ($v -lt 0) { return }
        $body[$i] = $v
    }
    $flop = $ascii.GetString($body)
    if (!(Is-Board $flop)) {
        Fail 400 'Expected three distinct cards, e.g. Js8s3d'; return
    }
    if ($route -ceq '/save') {
        try { Save-Pilot $flop } catch {
            Write-Warning $_.Exception.Message
            Fail 409 'No matching verified result or saved result differs. Nothing overwritten.'; return
        }
        Reply 200 'text/plain' ($ascii.GetBytes('OK')); return
    }
    if ($route -ceq '/open') {
        try { $saved = Read-Pilot (Join-Path $Library $flop) $flop } catch {
            Write-Warning $_.Exception.Message
            Fail 409 'Saved result is missing or failed verification.'; return
        }
        Reply 200 'application/json' $saved.bytes; return
    }
    # Historical fixed-size pilot archives stay accessible, but their old
    # endpoint cannot bypass the reviewed live solve and memory checks.
    Fail 409 'Pilot solves are retired. Open an existing archive or review a new live plan.'
}
function Start-Background43($request43,$socket43) {
    $lane43 = if ($request43.action -ceq 'list') { 'list' } else { 'operation' }
    if ($script:tasks43.ContainsKey($lane43)) { throw 'Live28: another request is in progress. Try again after it finishes.' }
    $ps43 = [PowerShell]::Create()
    try {
        $args43 = @{request=$request43;estimates=$script:estimates42;packetChecks=$script:packetChecks42}
        $null = $ps43.AddCommand($PSCommandPath).AddParameter('Background43',$args43).AddParameter('Solver',$Solver).AddParameter('Output',$Output)
        $async43 = $ps43.BeginInvoke()
        $script:tasks43[$lane43] = @{ps=$ps43;handle=$async43;socket=$socket43}
    } catch { $ps43.Dispose(); throw }
}
function Finish-Background43 {
    foreach ($name43 in @($script:tasks43.Keys)) {
        $task43=$script:tasks43[$name43]
        if (!$task43.handle.IsCompleted) { continue }
        try {
            $stream=$task43.socket.GetStream()
            $data43=@($task43.ps.EndInvoke($task43.handle))
            if ($task43.ps.HadErrors -or $data43.Count -ne 1) { throw 'Live28: background request failed.' }
            Reply 200 'application/json' ($utf8.GetBytes([string]$data43[0]))
        } catch {
            $reason43=$_.Exception.GetBaseException().Message
            if (!$reason43.StartsWith('Live28: ')) { $reason43='Live28: background operation failed. Check files and refresh.' }
            try { Fail 409 $reason43 } catch {}
        } finally {
            $task43.socket.Close(); $task43.ps.Dispose(); $script:tasks43.Remove($name43)
        }
    }
}
function Accept-One {
    $client = $server.AcceptTcpClient()
    $close45 = @{pending=$false}
    try {
        $client.ReceiveTimeout = 3000; $client.SendTimeout = 10000
        $stream = $client.GetStream()
        Serve
    } catch {
        if ($SelfTest -or $LibraryTest) { throw }
        Write-Warning $_.Exception.Message
    } finally {
        if (!($script:tasks43.Values | Where-Object { $_.socket -eq $client })) {
            # Finish a rejection before disposing a socket with unread POST data.
            # Discard bytes only; never parse them or re-enter dispatch.
            if ($close45.pending) {
                try {
                    $client.Client.Shutdown([Net.Sockets.SocketShutdown]::Send)
                    $sink45 = [byte[]]::new(8192)
                    $left45 = 65536
                    $clock45 = [Diagnostics.Stopwatch]::StartNew()
                    while ($left45 -gt 0 -and $clock45.ElapsedMilliseconds -lt 500) {
                        $client.ReceiveTimeout = [math]::Max(1,[math]::Min(200,500-[int]$clock45.ElapsedMilliseconds))
                        $n45 = $stream.Read($sink45,0,[math]::Min($left45,$sink45.Length))
                        if ($n45 -le 0) { break }
                        $left45 -= $n45
                    }
                } catch { }
            }
            $client.Close()
        }
    }
}
function Invoke-LibraryCheck([string]$path,[string]$body='', [int]$expected=200, [string]$token=$nonce, [string]$site=$origin) {
    $web = [Net.WebClient]::new()
    $web.Proxy = $null
    try {
        if ($path -cne '/session') { $web.Headers['X-Pyramid'] = $token }
        if ($body) {
            $web.Headers['Content-Type'] = 'text/plain'
            $web.Headers['Origin'] = $site
            $pending = $web.UploadDataTaskAsync([uri]"$origin$path",'POST',$ascii.GetBytes($body))
        } else {
            $pending = $web.DownloadDataTaskAsync([uri]"$origin$path")
        }
        Accept-One
        try { $answer = $utf8.GetString($pending.GetAwaiter().GetResult()) }
        catch {
            $err = $_.Exception
            while ($err -isnot [Net.WebException] -and $err.InnerException) { $err = $err.InnerException }
            if ($err -isnot [Net.WebException] -or !$err.Response) { throw }
            $status = [int]$err.Response.StatusCode
            $err.Response.Close()
            if ($status -ne $expected) { throw "$path returned $status instead of $expected" }
            return
        }
        if ($expected -ne 200) { throw "$path accepted invalid request" }
        return $answer
    } finally { $web.Dispose() }
}
function Test-Library {
    $board = 'Js8s3d'
    $fixture = Read-Pilot $Output $board
    if ((Invoke-LibraryCheck '/session') -cne $nonce) { throw 'Session mismatch' }
    Invoke-LibraryCheck '/library' '' 403 'invalid'
    Invoke-LibraryCheck '/save' $board 403 'invalid'
    Invoke-LibraryCheck '/open' $board 403 $nonce 'http://other.invalid'
    Invoke-LibraryCheck '/save' 'JsJs3d' 400
    Invoke-LibraryCheck '/open' '../abc' 400
    if ((Invoke-LibraryCheck '/library') -cne '[]') { throw 'Expected new library' }
    if ((Invoke-LibraryCheck '/save' $board) -cne 'OK') { throw 'Save failed' }
    if ((Invoke-LibraryCheck '/save' $board) -cne 'OK') { throw 'Duplicate failed' }
    if ((Invoke-LibraryCheck '/library') -cne '["Js8s3d"]') { throw 'Library mismatch' }
    if ((Invoke-LibraryCheck '/resume') -cne '-') { throw 'Unexpected view' }
    $pin = 'Js8s3d|r:0:b250:c:c|J9o|-1|1'
    if ((Invoke-LibraryCheck '/resume' $pin) -cne $pin) { throw 'Write view failed' }
    Invoke-LibraryCheck '/resume' 'JsJs3d|r:0:b250:c||-1|0' 400
    Invoke-LibraryCheck '/resume' 'As7d2c|r:0:b250:c||-1|0' 409
    if ((Invoke-LibraryCheck '/resume') -cne $pin) { throw 'Read view failed' }
    if ((Invoke-LibraryCheck '/resume' '-') -cne '-' -or (Invoke-LibraryCheck '/resume') -cne '-') { throw 'Reset failed' }
    Invoke-LibraryCheck '/solve' 'Js8s3d' 409
    Invoke-LibraryCheck '/solve' 'As7d2c' 409
    if ((Invoke-LibraryCheck '/queue') -cne '-') { throw 'Unexpected queue' }
    $q = 'HL1:Js8s3d,As7d2c|As7d2c'
    if ((Invoke-LibraryCheck '/queue' $q) -cne $q) { throw 'Queue checkpoint failed' }
    Invoke-LibraryCheck '/queue' 'HL1:JsJs3d' 400
    Invoke-LibraryCheck '/queue' 'HL1:Js8s3d|As7d2c' 400
    if ((Invoke-LibraryCheck '/queue') -cne $q) { throw 'Queue changed after rejection' }
    if ((Invoke-LibraryCheck '/queue' '-') -cne '-') { throw 'Queue reset failed' }
    # Mask the cache path in this scope. No fixture files are changed.
    $Output = Join-Path $Library 'no-cache'
    if ((Invoke-LibraryCheck '/open' $board) -cne $utf8.GetString($fixture.bytes)) { throw 'Reopen mismatch' }
    Remove-Variable Output -Scope Local
    $dataPath = Join-Path (Join-Path $Library $board) ($prefix + $board + '.json.gz')
    $damaged = $fixture.data.Clone()
    $damaged[0] = $damaged[0] -bxor 1
    try {
        [IO.File]::WriteAllBytes($dataPath,$damaged)
        Invoke-LibraryCheck '/open' $board 409
        Invoke-LibraryCheck '/save' $board 409
        if ([IO.File]::ReadAllBytes($dataPath)[0] -ne $damaged[0]) { throw 'Invalid entry overwritten' }
    } finally { [IO.File]::WriteAllBytes($dataPath,$fixture.data) }
    if ((Invoke-LibraryCheck '/open' $board) -cne $utf8.GetString($fixture.bytes)) { throw 'Restore mismatch' }
    [ordered]@{board=$board; signature=$fixture.signature; resultHash=$fixture.hash; save='OK'; duplicate='OK'; list='OK'; reopen='OK'; rejection='OK'} | ConvertTo-Json -Compress
}
function Test-Bridge {
    $web = [Net.WebClient]::new()
    $web.Proxy = $null
    try {
        $pending = $web.DownloadDataTaskAsync([uri]"$origin/session")
        Accept-One
        $token = $ascii.GetString($pending.GetAwaiter().GetResult())
        if ($token -cne $nonce) { throw 'Session test failed' }
        Invoke-LibraryCheck '/solve' 'Js8s3d' 409
        $summary = [ordered]@{utc=[datetime]::UtcNow.ToString('o'); http=409; pilot='retired'; session='OK'}
        $report = $summary | ConvertTo-Json -Depth 5
        [IO.File]::WriteAllText((Join-Path $Output 'selftest23.json'),$report,$utf8)
        Write-Output $report
    } finally { $web.Dispose() }
}
$script:tasks43=@{}
if ($null -ne $Background43) {
    if ($Background43.request.action -cnotin 'estimate42','import42','export42','list') { throw 'Unknown background request' }
    $script:estimates42=$Background43.estimates
    $script:packetChecks42=$Background43.packetChecks
    Live28-CheckRequest $Background43.request
    Live28-Dispatch $Background43.request
    return
}
$script:estimates42=[hashtable]::Synchronized(@{})
$random = [byte[]]::new(32)
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($random) } finally { $rng.Dispose() }
$nonce = [BitConverter]::ToString($random).Replace('-','')
$server = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
$lockRoot = if ($LibraryTest) { $Output } else { $PSScriptRoot }
$guard = [IO.File]::Open((Join-Path $lockRoot 'bridge23.lock'),'OpenOrCreate','ReadWrite','None')
try {
    $server.Start()
    $authority = '127.0.0.1:' + $server.LocalEndpoint.Port
    $origin = 'http://' + $authority
    if ($LibraryTest) { Test-Library; return }
    if ($SelfTest) { Test-Bridge; return }
    Write-Host "Pyramids: $origin/Live28.html  Keep this window open. Ctrl+C to stop."
    if (!$NoBrowser) { Start-Process "$origin/Live28.html" }
    while ($true) {
        Finish-Background43
        if ($server.Pending()) { Accept-One } else { Start-Sleep -Milliseconds 50 }
    }
} finally { $server.Stop(); $guard.Dispose() }
