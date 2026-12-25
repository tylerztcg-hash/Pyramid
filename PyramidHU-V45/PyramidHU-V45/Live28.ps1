#requires -Version 5.1
# One explicit two-player postflop model. No UI, bridge, network or device dependencies.
# Protocol: https://piosolver.com/docs/upi/basics/ and https://piosolver.com/docs/upi/commands/
# -Manifest <file> -ValidateOnly performs no write or solver operation.
# -Manifest <file> -Solver <exe> -EstimateOnly returns a JSON schematic
# estimate. No job directory, build, go, solver save or receipt.
# Otherwise supply -Manifest <file> -Output <local directory> -Solver <PioSOLVER*.exe>.
# HU and two-player remnants of six-max only. Amounts in chips; accuracyPct in % pot.
# The caller assigns the LIVE28_<24 hex> slug. Signature covers the entire serialized model.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Manifest,
    [string]$Output, [string]$Solver, [switch]$ValidateOnly, [switch]$EstimateOnly
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$inv = [Globalization.CultureInfo]::InvariantCulture
$utf = [Text.UTF8Encoding]::new($false)
$num = '[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?'
function Digest([string]$value) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($utf.GetBytes($value))).Replace('-','') } finally { $sha.Dispose() }
}
function FileHash($path) { return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash }
function Require-Number($name,$lo,$hi,[bool]$integer=$true) {
    $v = $cfg.$name
    if ($null -eq $v -or $v.GetType().Name -notin 'Int32','Int64','Double','Decimal' -or
        [double]::IsNaN($v) -or $v -lt $lo -or $v -gt $hi -or
        ($integer -and [math]::Truncate([double]$v) -ne $v)) { throw "Invalid $name" }
}
function Assert-Range($weights) {
    if ($weights -isnot [array] -or $weights.Count -ne 1326) { throw 'Expected 1326 weights per range' }
    $positive = $false
    foreach ($v in $weights) {
        if ($null -eq $v -or $v.GetType().Name -notin 'Int64','Int32','Double','Decimal' -or [double]::IsNaN($v) -or $v -lt 0 -or $v -gt 1) { throw 'Weights must be numeric, 0 to 1' }
        if ($v -gt 0) { $positive = $true }
    }
    if (!$positive) { throw 'Empty range' }
}
# Build the full expected flop decision set from cumulative Pio lines.
function Assert-TreeStack34($spec34,[int]$reported34,[switch]$Saved34) {
    # The configured stack alone proves nothing about action coverage. Check
    # even full-stack trees. Keep the legacy batch reader's exact-stack path.
    if ($Saved34) { throw 'Unexpected saved tree in live worker.' }
    $paths34 = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
    foreach ($p34 in 'r','r:0','r:0:c','r:0:c:c','r:0:c:c:?:c','r:0:c:c:?:c:c','r:0:c:c:?:c:c:?:c','r:0:c:c:?:c:c:?:c:c') {
        [void]$paths34.Add($p34)
    }
    $max34=0
    foreach ($line34 in $spec34.lines) {
        $prefix34='r:0'
        $street34=0
        $first34=$true
        $high34=0
        $increment34=0
        foreach ($token34 in $line34.Split(' ')) {
            $v34=[int]$token34
            if ($street34 -gt 2 -or $v34 -lt $high34 -or $high34 -ge $spec34.stack -or $v34 -gt $spec34.stack) { throw 'Invalid cumulative commitment.' }
            if ($v34 -gt $high34) {
                if ($v34 -ne $spec34.stack -and $v34-$high34 -lt $increment34) { throw 'Invalid minimum raise.' }
                $increment34=$v34-$high34
                $prefix34+=':b'+$token34
                # Every distinct wager implies fold and call. Non-all-in calls
                # permit a fresh check/check on each remaining street, even
                # where the chart supplied no additional aggressive option.
                if ($paths34.Add($prefix34)) {
                    [void]$paths34.Add($prefix34+':f')
                    $close34=$prefix34+':c'
                    [void]$paths34.Add($close34)
                    if ($v34 -lt $spec34.stack) {
                        for ($next34=$street34+1; $next34 -le 2; $next34++) {
                            [void]$paths34.Add($close34+':?:c')
                            $close34+=':?:c:c'
                            [void]$paths34.Add($close34)
                        }
                    }
                }
                $first34=$false
                $max34=[Math]::Max($max34,$v34)
            } elseif ($first34) {
                $prefix34+=':c'
                $first34=$false
            } else {
                $prefix34+=':c:?'
                $street34++
                $first34=$true
                $increment34=0
            }
            $high34=$v34
        }
    }
    if ($reported34 -ne $spec34.stack -and ($max34 -le 0 -or $max34 -ne $reported34)) {
        throw "Unexpected tree stack: reported $reported34, modeled maximum $max34, behind $($spec34.stack)."
    }
    # Read the actual complete schematic before the first go. Missing, extra
    # or duplicate actions on any street invalidate the whole tree.
    foreach ($path34 in @(Query 'show_all_lines' 900)) {
        if (!$paths34.Remove($path34)) { throw "Unexpected or duplicate Pio path: $path34" }
    }
    if ($paths34.Count) { throw "Missing $($paths34.Count) modeled Pio paths. No solve started." }
}

function Assert-Line([string]$line,[int]$stack) {
    if ($line.Length -gt 256 -or $line -cnotmatch '\A(?:0|[1-9][0-9]{0,8})(?: (?:0|[1-9][0-9]{0,8})){0,127}\z') { throw 'Malformed line' }
    $high = 0; $street = 0; $first = $true; $node = 'r:0'; $raise = 0
    foreach ($n in $line.Split(' ')) {
        $amount = [int]$n
        if ($street -gt 2 -or $high -eq $stack -or $amount -lt $high -or $amount -gt $stack) { throw "Illegal cumulative line: $line" }
        if ($amount -gt $high) {
            if ($amount -ne $stack -and $amount - $high -lt $raise) { throw "Under-minimum raise: $line" }
            $raise = $amount - $high
            if ($street -eq 0) {
                $child = $node + ':b' + $n
                $expected[$node][$child] = 1
                if (!$expected.ContainsKey($child)) { $expected[$child] = @{($child + ':f')=1; ($child + ':c')=1} }
                $node = $child
            }
            $first = $false
        } elseif ($first) {
            $node += ':c'; $first = $false
        } else {
            $street++; $first = $true; $raise = 0
        }
        $high = $amount
    }
}
$manifestFile = Get-Item -LiteralPath $Manifest
if ($manifestFile.PSIsContainer -or $manifestFile.Length -gt 20MB) { throw 'Expected a single manifest file <=20 MiB' }
$Manifest = $manifestFile.FullName
$rawModel = [IO.File]::ReadAllBytes($Manifest)
$shaModel = [Security.Cryptography.SHA256]::Create()
try { $modelHash = [BitConverter]::ToString($shaModel.ComputeHash($rawModel)).Replace('-','') } finally { $shaModel.Dispose() }
$json = [Text.UTF8Encoding]::new($false,$true).GetString($rawModel).TrimStart([char]0xFEFF).Trim()
$keys = 'spot','board','pot','stack','oop','ip','lines','rakeFraction','rakeCap','accuracyPct','threads','maxMemoryMB','reserveMB','maxSeconds','algorithm'
# Simple flat JSON schema: no escaped strings, comments, nested objects or duplicate keys.
if (!$json.StartsWith('{') -or !$json.EndsWith('}') -or $json -match '[\\/]|,\s*[\]}]' -or $json.Substring(1,$json.Length-2) -match '[{}]') { throw 'Expected a single flat JSON object' }
$fields = [regex]::Matches($json,'"([a-zA-Z]+)"\s*:')
if ($fields.Count -ne $keys.Count) { throw 'Unexpected manifest fields' }
$cfg = ConvertFrom-Json -InputObject $json
if (@($cfg.PSObject.Properties).Count -ne $keys.Count) { throw 'Missing or duplicate fields' }
foreach ($key in $keys) {
    if ($cfg.PSObject.Properties.Name -cnotcontains $key) { throw "Missing $key" }
}
if ($cfg.spot -isnot [string] -or $cfg.spot -cnotmatch '\ALIVE28_[A-F0-9]{24}\z') { throw 'Invalid spot' }
if ($cfg.board -isnot [string] -or $cfg.board -cnotmatch '\A(?:[2-9TJQKA][cdhs]){3}\z') { throw 'Expected a three-card flop' }
$flop = @($cfg.board.Substring(0,2),$cfg.board.Substring(2,2),$cfg.board.Substring(4,2))
if (@($flop | Sort-Object -Unique).Count -ne 3) { throw 'Repeated flop card' }
if ($cfg.algorithm -isnot [string] -or @('auto','pio_cfr','original_pio') -cnotcontains $cfg.algorithm) { throw 'Unsupported algorithm' }
Require-Number pot 1 700000000
Require-Number stack 1 700000000
Require-Number rakeFraction 0 1 $false
Require-Number rakeCap 0 2147483647
Require-Number accuracyPct 0 100 $false
Require-Number threads 1 256
Require-Number maxMemoryMB 256 1048576
Require-Number reserveMB 1024 65536
Require-Number maxSeconds 1 86400
$RakeFraction = [decimal]$cfg.rakeFraction; $RakeCap = [int]$cfg.rakeCap
if (($RakeFraction -eq 0) -ne ($RakeCap -eq 0) -or ($cfg.rakeFraction -gt 0 -and $RakeFraction -eq 0)) { throw 'Specify positive rake and cap, or 0 and 0' }
$target = [decimal]$cfg.pot * [decimal]$cfg.accuracyPct / 100
if ($target -lt [decimal]0.000001) { throw 'Target must be at least 0.000001 chips' }
$Threads = [int]$cfg.threads; $Algorithm = $cfg.algorithm
$MaxMemoryMB = [int]$cfg.maxMemoryMB; $ReserveMB = [int]$cfg.reserveMB; $MaxSeconds = [int]$cfg.maxSeconds
Assert-Range $cfg.oop
Assert-Range $cfg.ip
$deck = foreach ($r in '23456789TJQKA'.ToCharArray()) { foreach ($suit in 'cdhs'.ToCharArray()) { [string]$r + $suit } }
$canonical = foreach ($a in 1..51) { for ($b=0;$b -lt $a;$b++) { $deck[$a] + $deck[$b] } }
$available = @{oop=@();ip=@()}
for ($k=0;$k -lt 1326;$k++) {
    $h = $canonical[$k]
    if ($flop -contains $h.Substring(0,2) -or $flop -contains $h.Substring(2)) { continue }
    foreach ($side in 'oop','ip') { if ($cfg.$side[$k] -gt 0) { $available[$side] += $h } }
}
$compatible = $false
foreach ($h in $available.oop) {
    foreach ($v in $available.ip) {
        if (!$v.Contains($h.Substring(0,2)) -and !$v.Contains($h.Substring(2))) { $compatible=$true; $probeCards44=$h+$v; break }
    }
    if ($compatible) { break }
}
if (!$compatible) { throw 'No compatible live hands on this flop' }
$expected = @{'r:0'=@{'r:0:c'=1}; 'r:0:c'=@{'r:0:c:c'=1}}
$unique = @{}
if ($cfg.lines -isnot [array] -or !$cfg.lines.Count -or $cfg.lines.Count -gt 65536) { throw 'Expected 1 to 65536 lines' }
foreach ($line in $cfg.lines) {
    if ($line -isnot [string] -or $unique.ContainsKey($line)) { throw 'Invalid or duplicate line' }
    Assert-Line $line $cfg.stack
    $unique[$line] = 1
}
$job = @{id=($cfg.spot + '_' + $cfg.board); board=$cfg.board}
if ($EstimateOnly -and ($ValidateOnly -or $Output)) { throw 'EstimateOnly accepts a manifest and solver only.' }
if ($ValidateOnly) { Write-Output "Validated $($job.id) $modelHash"; return }
# Keep older models readable and verifiable. Never silently change a queued
# model's settings: reject it before starting a new estimate or solve.
if ($ReserveMB -lt 4096 -or $MaxSeconds -gt 5400) { throw 'New jobs require at least 4096 MB reserve and at most 5400 seconds per solve interval.' }
if (!$Solver -or (!$EstimateOnly -and !$Output)) { throw 'A solver is required and a live solve also requires -Output.' }
$exe = Get-Item -LiteralPath $Solver
if ($exe.PSIsContainer -or $exe.Name -notmatch '\APioSOLVER[^\\/:]*\.exe\z') { throw 'Expected the PioSOLVER executable' }
$Solver = $exe.FullName
if (!$EstimateOnly) {
    $Output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
    if ($Output -cnotmatch '\A[A-Za-z]:\\[ -~]*\z' -or $Output.Substring(3) -match '[:;"|<>?*]') { throw 'Use an ASCII local output directory without UPI separators' }
    $base = Join-Path $Output $job.id
    if ($base.Length -gt 218) { throw 'Output path too long' }
    $data = "$base.json.gz"; $tree = "$base.full.cfr"; $small = "$base.no_rivers.cfr"; $mark = "$base.done.json"
    [void][IO.Directory]::CreateDirectory($Output)
    $events = Join-Path $Output 'events.jsonl'
}
function Report($status,$detail) {
    if ($EstimateOnly) { return }
    $event = [ordered]@{utc=[datetime]::UtcNow.ToString('o'); id=$job.id; status=$status; detail=$detail}
    [IO.File]::AppendAllText($events,($event | ConvertTo-Json -Compress -Depth 6) + [Environment]::NewLine,$utf)
    Write-Host "$($job.id) $status $detail"
}
function Write-Packed($path,$record) {
    $text = ConvertTo-Json -InputObject $record -Depth 12 -Compress
    $cut = $text.IndexOf(',"signature":',[StringComparison]::Ordinal)
    if (!$text.StartsWith('{"model":') -or $cut -le 9 -or (Digest ($text.Substring(9,$cut-9))) -cne $record.signature) { throw 'Model serialization mismatch' }
    $bytes = $utf.GetBytes($text)
    if ($bytes.Length -gt 67108864) { throw 'Export exceeds later-street size limit' }
    $stream = [IO.File]::Open($path,'CreateNew','Write','None')
    try {
        $zip = [IO.Compression.GZipStream]::new($stream,[IO.Compression.CompressionMode]::Compress)
        try { $zip.Write($bytes,0,$bytes.Length) } finally { $zip.Dispose() }
    } finally { $stream.Dispose() }
}
# Per-phase inbox: both the bridge and the worker use a create-only
# publication. A stop arriving at the solve/save boundary either wins the
# inbox or is refused; it can never spill into another round or attempt.
function Set-Phase42([string]$phase) {
    $ctrl42.token = [guid]::NewGuid().ToString('N')
    $ctrl42.state = $phase
    $slot42.path = Join-Path $Output ("control42_" + $ctrl42.token + '.txt')
    $payload42 = ConvertTo-Json -InputObject $ctrl42 -Compress -Depth 6
    $temp42 = Join-Path $Output ($ctrl42.token + '.tmp')
    $file42 = [IO.File]::Open($temp42,'CreateNew','Write','None')
    try {
        $bytes42 = $utf.GetBytes($payload42)
        $file42.Write($bytes42,0,$bytes42.Length)
    } finally { $file42.Dispose() }
    if (![IO.File]::Exists($status42)) {
        [IO.File]::Move($temp42,$status42)
    } else {
        if ([IO.File]::GetAttributes($status42) -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked status file.' }
        # A short bridge read may temporarily deny FILE_SHARE_DELETE on Windows.
        for ($i42=0; ; $i42++) {
            try { [IO.File]::Replace($temp42,$status42,($temp42+'.old')); break }
            catch [IO.IOException] { if ($i42 -ge 20) { throw }; Start-Sleep -Milliseconds 25 }
        }
        [IO.File]::Delete($temp42+'.old')
    }
}
function Read-Control42 {
    $inbox42 = $slot42.path
    if (![IO.File]::Exists($inbox42)) { return }
    $info42 = [IO.FileInfo]::new($inbox42)
    if (($info42.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $info42.Length -gt 8) { throw 'Invalid worker inbox.' }
    $action42 = [IO.File]::ReadAllText($inbox42,$utf)
    if ($action42 -ceq 'stop') { throw [OperationCanceledException]::new('Stopped by user.') }
    if ($ctrl42.state -cne 'waiting' -or $action42 -cnotin 'keep','open','discard') { throw 'Invalid phase command.' }
    return $action42
}
function Close-Running42 {
    try { $slotFile42 = [IO.File]::Open($slot42.path,'CreateNew','Write','None') }
    catch [IO.IOException] { Read-Control42; throw }
    try { $slotFile42.Write($utf.GetBytes('closed'),0,6) } finally { $slotFile42.Dispose() }
}
function Watch-Pio {
    if ($ctrl42.state -ceq 'running') { Read-Control42 }
    if ($timer.Elapsed.TotalSeconds -gt $deadline) { throw 'UPI command timeout' }
    $proc.Refresh()
    if ($proc.HasExited) { throw "Solver exited: $($proc.ExitCode)" }
    $stats.peakMB = [math]::Max([double]$stats.peakMB,([math]::Max($proc.PrivateMemorySize64,$proc.PeakWorkingSet64) / 1048576))
    if ($stats.peakMB -gt $MaxMemoryMB) { throw "Solver exceeded memory guard ($MaxMemoryMB MB)" }
}
# Separate asynchronous SOLVER: updates from command replies.
function Query([string]$command,[int]$timeout=300) {
    $deadline = $timer.Elapsed.TotalSeconds + $timeout
    Watch-Pio
    $proc.StandardInput.WriteLine($command)
    $response = [Collections.Generic.List[string]]::new()
    $update = $false
    while ($true) {
        $task = $proc.StandardOutput.ReadLineAsync()
        while (!$task.Wait(250)) { Watch-Pio }
        Watch-Pio
        $line = $task.Result
        if ($null -eq $line) { throw 'Unexpected end of solver stream' }
        $line = $line.Trim()
        if ($line -eq 'END') {
            if ($update -or !$response.Count) { $update = $false; continue }
            break
        }
        if ($line -match '^SOLVER:') {
            $update = ($line -eq 'SOLVER:')
            if (!$update) { Report 'solver' $line }
            continue
        }
        if ($update) {
            if ($line -match '^Exploitable for:') { Report 'progress' $line }
            Watch-Pio
            continue
        }
        if ($line -match '^(?:ERROR|[A-Z_]+_ERROR)\b') { throw "$($command.Split(' ')[0]): $line" }
        if ($line.Length) { $response.Add($line) }
    }
    Watch-Pio
    return $response.ToArray()
}
function Ack([string]$command,[int]$timeout=300) {
    $reply = @(Query $command $timeout)
    $verb = $command.Split(' ')[0]
    if ($reply -notcontains "$verb ok!") { throw "Missing acknowledgment: $verb" }
}
function Expand-Range($values) {
    $all = foreach ($value in $values) {
        $w44 = [double]$value
        $text44 = $w44.ToString('R',$inv)
        if ($text44 -match '^([0-9])(?:\.([0-9]+))?[Ee]-([0-9]+)$') {
            $text44 = '0.' + ('0' * ([int]$Matches[3] - 1)) + $Matches[1] + $Matches[2]
        }
        if ($text44 -match '[Ee]' -or [double]::Parse($text44,$inv) -ne $w44) { throw 'Range precision changed.' }
        $text44
    }
    return $all -join ' '
}
function Check-Disk($requiredMB) {
    $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($Output))
    if ($drive.AvailableFreeSpace / 1048576 -lt $requiredMB) { throw "Insufficient free disk space: need $requiredMB MB" }
}
function Assert-Budget42([switch]$Probe) {
    # maxMemoryMB is the concrete ceiling captured at dispatch. Re-check
    # available memory now, never increasing that ceiling as RAM changes.
    $stats.estimateMB=$needMB
    $stats.freeMB=$freeMB
    $stats.reserveMB=$ReserveMB
    $stats.budgetMB=[math]::Max(0.0,[math]::Min([double]$MaxMemoryMB,[double]$freeMB-$ReserveMB))
    if ($needMB -lt 1) { throw 'Invalid Pio memory estimate.' }
    $stats.oversized=[bool]($needMB -gt $stats.budgetMB)
    if ($stats.oversized -and !$Probe) {
        throw "Pio estimates $needMB MB; budget $($stats.budgetMB) MB ($freeMB MB free, $ReserveMB MB reserved). Tree not built or solved."
    }
}
function Check-Children($node,$children) {
    if (!$expected.ContainsKey($node) -or $children.Count -ne $expected[$node].Count -or
        (($children | Sort-Object) -join ',') -cne (($expected[$node].Keys | Sort-Object) -join ',')) { throw "Wrong flop actions at $node" }
}
function Vectors($command,$count) {
    $vectors = @(Query $command)
    if ($vectors.Count -ne $count) { throw "$command returned $($vectors.Count) rows, expected $count" }
    foreach ($v in $vectors) {
        if (($v -split '\s+').Count -ne 1326 -or $v -notmatch $vectorPattern) { throw "Malformed vector: $command" }
    }
    return $vectors
}
function Export-Flop([string]$node,[string]$actor) {
    $meta = @(Query "show_children $node")
    $children = @($meta | Where-Object { $_ -cmatch '^r:0(?::(?:c|f|b\d+))+$' })
    Check-Children $node $children
    if (!$children.Count) { throw "Missing children: $node" }
    $strat = @(Vectors "show_strategy $node" $children.Count)
    $actions = foreach ($child in $children) {
        if (!$child.StartsWith($node + ':')) { throw 'Unexpected child path' }
        $suffix = $child.Substring($node.Length+1)
        if ($suffix -notmatch '^(c|f|b\d+)$') { throw 'Unexpected child action' }
        $ev = @(Vectors "calc_ev $actor $child" 2)
        [ordered]@{id=$child; ev=$ev[0]; matchups=$ev[1]}
    }
    $ev = @(Vectors "calc_ev $actor $node" 2)
    $nodes.Add([ordered]@{id=$node; actor=$actor; children=$meta; strategy=$strat; actions=@($actions)
        oop=@(Vectors "show_range OOP $node" 1)[0]; ip=@(Vectors "show_range IP $node" 1)[0]; ev=$ev[0]; matchups=$ev[1]})
    $other = if ($actor -eq 'OOP') { 'IP' } else { 'OOP' }
    foreach ($child in $children) {
        if ($child -ceq 'r:0:c' -or $child -cmatch ':b\d+$') { Export-Flop $child $other }
    }
}
$vectorPattern = '^(?:(?:' + $num + '|[+-]?(?:nan|inf(?:inity)?))(?:\s+|$))+$'
$settings = [ordered]@{schema=1; solverHash=(FileHash $Solver); threads=$Threads; algorithm=$Algorithm; rakeFraction=$RakeFraction; rakeCap=$RakeCap; saveTree=$true; accuracyPct=$cfg.accuracyPct; smallStrats='on'; maxMemoryMB=$MaxMemoryMB; reserveMB=$ReserveMB; maxSeconds=$MaxSeconds}
$model = [ordered]@{settings=$settings; spot=$cfg.spot; board=$job.board; pot=$cfg.pot; stack=$cfg.stack; oop=$cfg.oop; ip=$cfg.ip; lines=$cfg.lines}
$signature = Digest (ConvertTo-Json -InputObject $model -Compress -Depth 8)
$mutex = [Threading.Mutex]::new($false,'Global\PyramidPio28')
$owned = $false; $lock = $null
try {
    try { $owned = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $owned=$true }
    if (!$owned) { throw 'Another Pyramid Pio job is running' }
    if (!$EstimateOnly) { $lock = [IO.File]::Open((Join-Path $Output 'runner.lock'),'OpenOrCreate','ReadWrite','None') }
    if (@(Get-Process | Where-Object { $_.ProcessName -like 'PioSOLVER*' }).Count) { throw 'PioSOLVER is already running' }
    if (!$EstimateOnly -and [IO.Directory]::GetFileSystemEntries($Output,($job.id + '.*')).Length) { throw 'Output exists. Choose another directory; no files replaced.' }
    if ((FileHash $Manifest) -ne $modelHash -or (FileHash $Solver) -ne $settings.solverHash) { throw 'Input changed after validation' }
    $timer = [Diagnostics.Stopwatch]::StartNew()
    $stats = [ordered]@{peakMB=0.0;solveSeconds=0.0;belowTarget=$false}
    if ($Output) {
        $status42 = Join-Path $Output 'worker42.json'
        if ([IO.File]::Exists($status42)) { throw 'Worker status already exists. Use a new attempt.' }
    }
    $slot42 = @{path=''}
    $ctrl42 = [ordered]@{id=$job.id;token='';state='';stats=$stats;workerPid=$PID;
        workerStarted=[Diagnostics.Process]::GetCurrentProcess().StartTime.ToUniversalTime().Ticks.ToString()}
    $proc = [Diagnostics.Process]::new()
    $started = $false
    try {
        if ($EstimateOnly) { $ctrl42.state='estimating' } else { Set-Phase42 'running' }
        Report 'start' $signature
        $proc.StartInfo.FileName = $Solver
        $proc.StartInfo.WorkingDirectory = [IO.Path]::GetDirectoryName($Solver)
        $proc.StartInfo.UseShellExecute = $false
        $proc.StartInfo.CreateNoWindow = $true
        $proc.StartInfo.RedirectStandardInput = $true
        $proc.StartInfo.RedirectStandardOutput = $true
        $proc.StartInfo.RedirectStandardError = $true
        if (!$EstimateOnly) { Read-Control42 }
        $started = $proc.Start()
        if (!$started) { throw 'Could not start solver' }
        $errDrain = $proc.StandardError.BaseStream.CopyToAsync([IO.Stream]::Null)
        $proc.StandardInput.AutoFlush = $true
        $welcome = @(Query 'set_end_string END' 60)
        if ($welcome -notcontains 'set_end_string ok!') { throw 'UPI handshake failed' }
        Ack 'is_ready'
        $version = @(Query 'show_version')
        if ((($welcome + $version) -join ' ') -notmatch '(?i)PioSOLVER[- ]edge\s+3\.9\.1\b') { throw 'Expected PioSOLVER-edge 3.9.1' }
        $handOrder = ((Query 'show_hand_order') -join ' ') -split '\s+'
        if (($handOrder -join ' ') -cne ($canonical -join ' ')) { throw 'Unexpected Pio combo order' }
        Ack "set_threads $Threads"
        Ack "set_algorithm $Algorithm"
        Ack 'small_strats on'
        Ack 'ignore_mem_check off'
        Ack 'set_isomorphism 0 0'
        Ack "set_range OOP $(Expand-Range $cfg.oop)"
        Ack "set_range IP $(Expand-Range $cfg.ip)"
        Ack "set_board $($job.board)"
        Ack "set_pot 0 0 $($cfg.pot)"
        Ack "set_eff_stack $($cfg.stack)"
        Ack 'clear_lines'
        foreach ($line in $cfg.lines) { Ack "add_line $line" }
        $estimate = @(Query 'estimate_schematic_tree')
        Add-Type -AssemblyName Microsoft.VisualBasic
        $freeMB = [math]::Floor([Microsoft.VisualBasic.Devices.ComputerInfo]::new().AvailablePhysicalMemory / 1MB)
        if ($freeMB -le 0) { throw 'Unable to verify available physical memory' }
        Report 'estimate' (($estimate -join ' | ') + " | free now $freeMB MB")
        # The original Pio and CFR+ estimates can differ severalfold. Never guess
        # the algorithm when auto is selected or match a free/physical-memory figure.
        if ($Algorithm -ceq 'original_pio') {
            $specific = [regex]::Matches(($estimate -join ' '),'(?i)\bpio algorithm\):\s*(\d+)\s*MB\b')
            if ($specific.Count -ne 1) { throw 'Expected one original Pio algorithm estimate' }
            $needMB = [int]$specific[0].Groups[1].Value
        } else {
            $figures = foreach ($row in $estimate) {
                if ($row -match '(?i)tree|algorithm|small|pio|cfr' -and $row -notmatch '(?i)available|physical|free') {
                    foreach ($m in [regex]::Matches($row,'(?i)([0-9]+(?:\.[0-9]+)?)\s*MB\b')) {
                        [math]::Ceiling([double]::Parse($m.Groups[1].Value,$inv))
                    }
                }
            }
            if (!$figures) { throw 'Unrecognized Pio schematic memory estimate' }
            $needMB = ($figures | Measure-Object -Maximum).Maximum
        }
        if ($EstimateOnly) {
            Assert-Budget42 -Probe
            if ((FileHash $Manifest) -ne $modelHash) { throw 'Manifest changed during estimate.' }
            $probe42=[ordered]@{id=$job.id;estimateMB=$stats.estimateMB;freeMB=$stats.freeMB;
                reserveMB=$stats.reserveMB;budgetMB=$stats.budgetMB;oversized=$stats.oversized}
            Write-Output (ConvertTo-Json -InputObject $probe42 -Compress)
            return
        }
        Read-Control42
        Assert-Budget42
        # Apply the smaller live budget to peak-memory enforcement too. The
        # originally requested ceiling remains in the signed settings.
        $MaxMemoryMB = [int]$stats.budgetMB
        Check-Disk ($needMB * 2 + 512)
        Ack 'build_tree' 900
        Ack "set_rake $($RakeFraction.ToString($inv)) $RakeCap"
        . (Join-Path $PSScriptRoot 'Rake43.ps1')
        Confirm-Rake43 $job.board $cfg.pot $RakeFraction $RakeCap $probeCards44
        $aim = ($target * [decimal]0.99).ToString($inv)
        Ack "set_accuracy $aim chips"
        $actual = @(Query 'show_settings')
        if ($actual -notcontains "thread_no: $Threads" -or $actual -notcontains 'accuracy mode: chips' -or $actual -notcontains 'isomorphism: 0 0') { throw 'Unexpected Pio settings' }
        $reportedAccuracy = @($actual -match "^accuracy:\s*$num$")
        if ($reportedAccuracy.Count -ne 1 -or [math]::Abs([double]::Parse($reportedAccuracy[0].Split(':')[1],$inv) - [double]$target*0.99) -gt [math]::Max(0.000001,[double]$target*0.000001)) { throw 'Accuracy readback mismatch' }
        $root = @(Query 'show_node r:0')
        if (($root -join '' -replace '\s','') -cnotlike "*$($job.board)*" -or $root -notcontains 'OOP_DEC') { throw 'Unexpected root' }
        $reported = [int](Query 'show_effective_stack')
        if (!($root -match "^0\s+0\s+$($cfg.pot)$") ) { throw 'Unexpected pot' }
        Assert-TreeStack34 $cfg $reported
        foreach ($node in $expected.Keys) {
            $actor42=if ((($node.Split(':').Count-2)%2) -eq 0) { 'OOP_DEC' } else { 'IP_DEC' }
            $info42=@(Query "show_node $node")
            if ($info42.Count -lt 2 -or $info42[0] -cne $node -or $info42[1] -cne $actor42) { throw "Wrong flop actor at $node" }
            $children = @(@(Query "show_children $node") -cmatch '^r:0(?::(?:c|f|b\d+))+$')
            Check-Children $node $children
        }
        if ((FileHash $Manifest) -ne $modelHash) { throw 'Manifest changed' }
        $stats.setupSeconds = $timer.Elapsed.TotalSeconds
        $prior42 = 0
        while ($true) {
            # Another time slice on exactly the same process and in-memory tree.
            $start42 = $timer.Elapsed.TotalSeconds
            Ack "go $MaxSeconds seconds"
            Ack 'wait_for_solver' ($MaxSeconds+120)
            $stats.solveSeconds += $timer.Elapsed.TotalSeconds - $start42
            $results = @(Query 'calc_results')
            $hits = @($results -match "^Exploitable for:\s*$num$")
            if ($hits.Count -ne 1) { throw 'Missing or nonfinite exploitability' }
            $observed = [decimal]::Parse($hits[0].Split(':')[1],[Globalization.NumberStyles]::Float,$inv)
            $stats.exploitChips = $observed
            $stats.exploitPct = 100 * $observed / $cfg.pot
            $stats.iterations = [int](Query 'show_iters')
            if ($observed -lt 0 -or $stats.iterations -le $prior42) { throw 'Invalid or non-advancing solve result. Not saved.' }
            $stats.accuracyReached = [bool]($observed -le $target)
            Report 'measured' ($stats | ConvertTo-Json -Compress)
            Close-Running42
            if ($stats.accuracyReached) { break }
            Set-Phase42 'waiting'
            Report 'waiting' 'Unfinished tree held for decision.'
            $deadline = [double]::PositiveInfinity
            do {
                Watch-Pio
                $choice42 = Read-Control42
                if (!$choice42) { Start-Sleep -Milliseconds 250 }
            } until ($choice42)
            if ($choice42 -ceq 'discard') {
                Set-Phase42 'discarded'
                Report 'discarded' 'Unfinished tree discarded. No result saved.'
                return
            }
            if ($choice42 -ceq 'open') { $stats.belowTarget=$true; break }
            $prior42 = $stats.iterations
            Set-Phase42 'running'
            if ([int](Query 'show_iters') -ne $prior42) { throw 'Tree changed while awaiting continuation.' }
        }
        Set-Phase42 'saving'
        $nodes = [Collections.Generic.List[object]]::new()
        Export-Flop 'r:0' 'OOP'
        if ($nodes.Count -ne $expected.Count) { throw 'Missing flop decisions' }
        foreach ($side in 'ip','oop') {
            $weights = $nodes[0][$side] -split '\s+'
            for ($k=0;$k -lt 1326;$k++) {
                $h=$canonical[$k]
                $want=if ($flop -contains $h.Substring(0,2) -or $flop -contains $h.Substring(2)) { 0 } else { $cfg.$side[$k] }
                if ($weights[$k] -notmatch "^$num$" -or [math]::Abs([double]::Parse($weights[$k],$inv) - $want) -gt 0.000001) { throw "Root range mismatch: $side $h" }
            }
        }
        Report 'saving' 'no_rivers and full'
        Check-Disk ($needMB * 2 + 512)
        Ack ('dump_tree "' + $base + '.no_rivers.partial.cfr" no_rivers') 3600
        Check-Disk ($needMB + 512)
        Ack ('dump_tree "' + $base + '.full.partial.cfr" full') 3600
        if ((Get-Item -LiteralPath "$base.no_rivers.partial.cfr").Length -le 0 -or (Get-Item -LiteralPath "$base.full.partial.cfr").Length -lt 1048576) { throw 'Missing or undersized CFR' }
        [IO.File]::Move("$base.no_rivers.partial.cfr",$small)
        [IO.File]::Move("$base.full.partial.cfr",$tree)
        $treeHash = FileHash $tree; $smallHash = FileHash $small
        if ((FileHash $Manifest) -ne $modelHash) { throw 'Manifest changed before publication' }
        $stats.totalSeconds = $timer.Elapsed.TotalSeconds
        $record = [ordered]@{model=$model; signature=$signature; manifestHash=$modelHash; version=$version; actualSettings=$actual; root=$root; results=$results; stats=$stats; handOrder=$handOrder; nodes=$nodes.ToArray(); treeHash=$treeHash; smallHash=$smallHash}
        Write-Packed "$data.part" $record
        if ((Get-Item -LiteralPath "$data.part").Length -gt 33554432) { throw 'Compressed export exceeds later-street limit' }
        [IO.File]::Move("$data.part",$data)
        $receipt = [ordered]@{signature=$signature; manifestHash=$modelHash; stats=$stats; resultHash=(FileHash $data); treeHash=$treeHash; smallHash=$smallHash}
        [IO.File]::WriteAllText("$mark.part",($receipt | ConvertTo-Json -Depth 5),$utf)
        [IO.File]::Move("$mark.part",$mark)
        Set-Phase42 'done'
        Report 'done' ($stats | ConvertTo-Json -Compress)
        Write-Output $signature
    } catch [OperationCanceledException] {
        if ($ctrl42.state -ceq 'estimating') { throw }
        Set-Phase42 'stopped'
        Report 'stopped' 'Stopped by user. No result saved.'
    } catch {
        if ($EstimateOnly) { throw }
        if (![IO.File]::Exists($mark)) { try { Set-Phase42 'failed' } catch {} }
        Report 'failed' $_.Exception.Message
        throw
    } finally {
        if ($started -and !$proc.HasExited) {
            try { $proc.StandardInput.WriteLine('exit') } catch {}
            if (!$proc.WaitForExit(3000)) { $proc.Kill(); $proc.WaitForExit() }
        }
        $proc.Dispose()
    }
} finally {
    if ($null -ne $lock) { $lock.Dispose() }
    if ($owned) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
