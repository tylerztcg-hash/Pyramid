#requires -Version 5.1
# Protocol: https://piosolver.com/docs/upi/basics/ and https://piosolver.com/docs/upi/commands/
# No mode flag: offline validation. -Benchmark: one pending board. -Run: resume.
# Manifest: JSON object or array {spot,board (or boards),pot,stack,oop,ip,lines}.
# 169 entries AA to 22, suited above diagonal, or 1326 in Pio show_hand_order.
[CmdletBinding()]
param(
    [string]$Manifest = (Join-Path $PSScriptRoot 'HU50-spot21.json'),
    [string]$BoardOverride,
    [string]$Solver,
    [string]$Output = (Join-Path $PSScriptRoot 'PioResults'),
    [ValidateRange(1,256)][int]$Threads = 4,
    [ValidateRange(1,86400)][int]$MaxSeconds = 1800,
    [ValidateRange(256,1048576)][int]$MaxMemoryMB = 8192,
    [ValidateRange(0,1000000)][int]$Limit = 0,
    [ValidateRange(0,1)][decimal]$RakeFraction,
    [ValidateRange(0,2147483647)][int]$RakeCap,
    [ValidateSet('auto','pio_cfr','original_pio')][string]$Algorithm = 'auto',
    [switch]$Run, [switch]$Benchmark, [switch]$SaveTree
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$inv = [Globalization.CultureInfo]::InvariantCulture
$utf = [Text.UTF8Encoding]::new($false)
$num = '[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?'
if ($Run -and $Benchmark) { throw 'Choose -Run or -Benchmark, not both.' }
if ($Benchmark) { $Limit = 1 }
if ($Run -or $Benchmark -or $PSBoundParameters.ContainsKey('RakeFraction') -or $PSBoundParameters.ContainsKey('RakeCap')) {
    if (!$PSBoundParameters.ContainsKey('RakeFraction') -or !$PSBoundParameters.ContainsKey('RakeCap') -or (($RakeFraction -eq 0) -ne ($RakeCap -eq 0))) {
        throw 'Specify -RakeFraction and -RakeCap. Use 0 and 0 only for a rake-free model.'
    }
}
function Assert-Range($weights) {
    if ($weights -isnot [array] -or $weights.Count -notin 169,1326) { throw 'Expected 169 or 1326 weights per range' }
    $positive = $false
    foreach ($v in $weights) {
        if ($null -eq $v -or $v.GetType().Name -notin 'Int64','Int32','Double','Decimal' -or [double]::IsNaN($v) -or $v -lt 0 -or $v -gt 1) { throw 'Weights must be numeric, 0 to 1' }
        if ($v -gt 0) { $positive = $true }
    }
    if (!$positive) { throw 'Empty range' }
}
function Assert-Line([string]$line,[int]$stack) {
    if ($line -cnotmatch '\A(?:0|[1-9]\d*)(?: (?:0|[1-9]\d*))*\z') { throw "Malformed line: $line" }
    $high = 0; $street = 0; $first = $true
    foreach ($n in $line.Split(' ')) {
        $amount = [int]$n
        if ($street -gt 2 -or $high -eq $stack -or $amount -lt $high -or $amount -gt $stack) { throw "Illegal cumulative line: $line" }
        if (!$first -and $amount -eq $high) { $street++; $first = $true } else { $first = $false }
        $high = $amount
    }
}
$rawModel = [IO.File]::ReadAllBytes((Get-Item -LiteralPath $Manifest).FullName)
$shaModel = [Security.Cryptography.SHA256]::Create()
try { $modelHash = [BitConverter]::ToString($shaModel.ComputeHash($rawModel)).Replace('-','') } finally { $shaModel.Dispose() }
if ($modelHash -cne 'EBE0CEC7420EEE2A7F04B7C80B5AA020ED87B7F6E01D91952FE304F3E265DD50') { throw 'Wrong pilot manifest' }
$rows = $utf.GetString($rawModel) | ConvertFrom-Json
if ($PSBoundParameters.ContainsKey('BoardOverride')) { $rows.board = $BoardOverride }
$jobs = [Collections.Generic.List[object]]::new()
$seen = @{}
foreach ($entry in $rows) {
    $s = $entry.spot
    if ($s -isnot [string] -or $s -cnotmatch '\A[A-Za-z0-9_-]{1,64}\z') { throw "Invalid spot: $s" }
    foreach ($value in @($entry.pot,$entry.stack)) {
        if ($value -isnot [long] -and $value -isnot [int]) { throw "$s needs integer pot and stack" }
        if ($value -lt 1 -or $value -gt 700000000) { throw "$s invalid pot or stack" }
    }
    Assert-Range $entry.oop
    Assert-Range $entry.ip
    $unique = @{}
    if ($entry.lines -isnot [array] -or !$entry.lines.Count) { throw "$s missing lines" }
    foreach ($line in $entry.lines) {
        if ($line -isnot [string] -or $unique.ContainsKey($line)) { throw "$s invalid or duplicate line" }
        Assert-Line $line $entry.stack
        $unique[$line] = 1
    }
    $keys = $entry.PSObject.Properties.Name
    if (($keys -contains 'board') -eq ($keys -contains 'boards')) { throw "$s needs board or boards" }
    if ($keys -contains 'boards') { $boards = $entry.boards } else { $boards = @($entry.board) }
    if ($boards -isnot [array] -or !$boards.Count) { throw "$s empty board list" }
    foreach ($board in $boards) {
        if ($board -isnot [string] -or $board -cnotmatch '\A(?:[2-9TJQKA][cdhs]){3}\z' -or @([regex]::Matches($board,'..') | ForEach-Object Value | Sort-Object -Unique).Count -ne 3) { throw "Invalid flop $board" }
        $id = $s + '_' + $board
        if ($seen.ContainsKey($id)) { throw "Duplicate $id" }
        $seen[$id] = 1
        $jobs.Add(@{id=$id; board=$board; cfg=$entry})
    }
}
if ($jobs.Count -ne 1) { throw 'Expected one job' }
Write-Host "Validated $($jobs.Count) board specifications. Target: <= 0.1% pot."
if (!$Run -and !$Benchmark) { Write-Host 'Offline validation only. No solver started.'; return }
if (!$Solver -or !(Test-Path -LiteralPath $Solver -PathType Leaf)) { throw 'Provide -Solver path to Pio Edge 3.9.1.' }
$Solver = (Get-Item -LiteralPath $Solver).FullName
$Output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
[void][IO.Directory]::CreateDirectory($Output)
$events = Join-Path $Output 'events.jsonl'
function Report($status,$detail) {
    $event = [ordered]@{utc=[datetime]::UtcNow.ToString('o'); id=$job.id; status=$status; detail=$detail}
    [IO.File]::AppendAllText($events,($event | ConvertTo-Json -Compress -Depth 6) + [Environment]::NewLine,$utf)
    Write-Host "$($job.id) $status $detail"
}
function Digest([string]$value) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($utf.GetBytes($value))).Replace('-','') } finally { $sha.Dispose() }
}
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

function FileHash($path) { return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash }
function Write-Packed($path,$record) {
    $bytes = $utf.GetBytes(($record | ConvertTo-Json -Depth 12 -Compress))
    $stream = [IO.File]::Create($path)
    try {
        $zip = [IO.Compression.GZipStream]::new($stream,[IO.Compression.CompressionMode]::Compress)
        try { $zip.Write($bytes,0,$bytes.Length) } finally { $zip.Dispose() }
    } finally { $stream.Dispose() }
}
function Watch-Pio {
    if ($timer.Elapsed.TotalSeconds -gt $deadline) { throw 'UPI command timeout' }
    Check-PioMemory
}
function Check-PioMemory {
    $proc.Refresh()
    if ($proc.HasExited) { throw "Solver exited: $($proc.ExitCode)" }
    $stats.peakMB = [math]::Max([double]$stats.peakMB,([math]::Max($proc.PrivateMemorySize64,$proc.PeakWorkingSet64) / 1MB))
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
    $all = foreach ($k in 0..1325) {
        $ix = if ($values.Count -eq 169) { $indexMap[$k] } else { $k }
        ([double]$values[$ix]).ToString('R',$inv)
    }
    return $all -join ' '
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
$settings = [ordered]@{schema=1; solverHash=(FileHash $Solver); threads=$Threads; algorithm=$Algorithm; rakeFraction=$RakeFraction; rakeCap=$RakeCap; saveTree=[bool]$SaveTree; accuracyPct=0.1; smallStrats='off'}
$lock = [IO.File]::Open((Join-Path $Output 'runner.lock'),'OpenOrCreate','ReadWrite','None')
try {
    $done = 0
    foreach ($job in $jobs) {
        if ($Limit -and $done -ge $Limit) { break }
        if (Test-Path -LiteralPath (Join-Path $Output 'STOP')) { Write-Host 'STOP file present. Paused between boards.'; break }
        $cfg = $job.cfg
        $base = Join-Path $Output $job.id
        $data = "$base.json.gz"; $tree = "$base.cfr"; $mark = "$base.done.json"
        $model = [ordered]@{settings=$settings; spot=$cfg.spot; board=$job.board; pot=$cfg.pot; stack=$cfg.stack; oop=$cfg.oop; ip=$cfg.ip; lines=$cfg.lines}
        $signature = Digest ($model | ConvertTo-Json -Compress -Depth 8)
        if (Test-Path -LiteralPath $mark) {
            if ([IO.FileInfo]::new($mark).Length -gt 64KB -or [IO.FileInfo]::new($data).Length -gt 2MB) { throw 'Oversized result' }
            $old = Get-Content -Raw -Encoding UTF8 -LiteralPath $mark | ConvertFrom-Json
            if ($old.signature -isnot [string] -or $old.signature -cne $signature) { throw "Model changed for $base. Choose another output folder." }
            if ($old.resultHash -isnot [string] -or $old.resultHash -cne (FileHash $data) -or ($SaveTree -and ($old.treeHash -isnot [string] -or $old.treeHash -cne (FileHash $tree)))) { throw "Invalid checkpoint: $base. Inspect files before retrying." }
            $s = $old.stats
            foreach ($metric in @($s.iterations,$s.exploitChips,$s.peakMB)) {
                if (!(($metric -is [int]) -or ($metric -is [long]) -or ($metric -is [double]) -or ($metric -is [decimal]))) { throw 'Missing or nonnumeric checkpoint metric' }
                if ([double]::IsNaN($metric) -or [double]::IsInfinity($metric)) { throw 'Nonfinite checkpoint metric' }
            }
            if ($s.iterations -le 0 -or $s.iterations -ne [math]::Truncate([double]$s.iterations) -or $s.exploitChips -lt 0 -or $s.exploitChips -gt ([decimal]$cfg.pot / 1000) -or $s.peakMB -le 0) { throw 'Invalid checkpoint metrics' }
            $savedBytes = Expand-PilotResult ([IO.File]::ReadAllBytes($data))
            $savedText = [Text.UTF8Encoding]::new($false,$true).GetString($savedBytes)
            $boundary = $savedText.IndexOf(',"signature":',[StringComparison]::Ordinal)
            if (!$savedText.StartsWith('{"model":',[StringComparison]::Ordinal) -or $boundary -le 9 -or
                (Digest ($savedText.Substring(9,$boundary-9))) -cne $signature) { throw 'Packed model mismatch' }
            $savedDoc = $savedText | ConvertFrom-Json
            Assert-PilotReceipt $old $savedDoc $signature
            Report 'skip' 'verified'
            Write-Output $signature
            continue
        }
        foreach ($path in @($data,$tree,"$base.partial.cfr","$data.part","$mark.part")) {
            if (Test-Path -LiteralPath $path) { [IO.File]::Move($path,"$path.orphan.$([datetime]::UtcNow.Ticks)") }
        }
        $timer = [Diagnostics.Stopwatch]::StartNew()
        $stats = [ordered]@{peakMB=0.0}
        $proc = [Diagnostics.Process]::new()
        $started = $false
        try {
            Report 'start' $signature
            $proc.StartInfo.FileName = $Solver
            $proc.StartInfo.WorkingDirectory = [IO.Path]::GetDirectoryName($Solver)
            $proc.StartInfo.UseShellExecute = $false
            $proc.StartInfo.CreateNoWindow = $true
            $proc.StartInfo.RedirectStandardInput = $true
            $proc.StartInfo.RedirectStandardOutput = $true
            $proc.StartInfo.RedirectStandardError = $true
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
            if ($handOrder.Count -ne 1326) { throw 'Invalid hand order length' }
            $seenHands = @{}
            $indexMap = foreach ($hand in $handOrder) {
                if ($hand -cnotmatch '^(?:[2-9TJQKA][cdhs]){2}$') { throw 'Invalid hand order' }
                $a = $hand.Substring(0,2); $b = $hand.Substring(2)
                if ($a -eq $b -or $seenHands.ContainsKey($a+$b) -or $seenHands.ContainsKey($b+$a)) { throw 'Bad or repeated combo' }
                $seenHands[$a+$b] = 1
                $i = 'AKQJT98765432'.IndexOf($hand[0]); $j = 'AKQJT98765432'.IndexOf($hand[2])
                $hi = [math]::Min($i,$j); $lo = [math]::Max($i,$j)
                if ($hand[1] -eq $hand[3]) { 13*$hi + $lo } else { 13*$lo + $hi }
            }
            Ack "set_threads $Threads"
            Ack "set_algorithm $Algorithm"
            Ack 'small_strats off'
            Ack 'ignore_mem_check off'
            if ($cfg.oop.Count -eq 169 -and $cfg.ip.Count -eq 169) { Ack 'set_isomorphism 1 0' } else { Ack 'set_isomorphism 0 0' }
            Ack "set_range OOP $(Expand-Range $cfg.oop)"
            Ack "set_range IP $(Expand-Range $cfg.ip)"
            Ack "set_board $($job.board)"
            Ack "set_pot 0 0 $($cfg.pot)"
            Ack "set_eff_stack $($cfg.stack)"
            Ack 'clear_lines'
            foreach ($line in $cfg.lines) { Ack "add_line $line" }
            Ack 'build_tree'
            Ack "set_rake $($RakeFraction.ToString($inv)) $RakeCap"
            . (Join-Path $PSScriptRoot 'Rake43.ps1')
            Confirm-Rake43 $job.board $cfg.pot $RakeFraction $RakeCap
            $target = [decimal]$cfg.pot / 1000
            # Aim below threshold to allow for rounded calc_results.
            $aim = ($target * [decimal]0.99).ToString($inv)
            Ack "set_accuracy $aim chips"
            $actual = @(Query 'show_settings')
            $root = @(Query 'show_node r:0')
            if (($root -join '' -replace '\s','') -cnotlike "*$($job.board)*" -or $root -notcontains 'OOP_DEC') { throw 'Unexpected root' }
            if ((Get-FileHash -LiteralPath $Manifest).Hash -ne 'EBE0CEC7420EEE2A7F04B7C80B5AA020ED87B7F6E01D91952FE304F3E265DD50' -or $cfg.stack -ne 9750 -or $cfg.pot -ne 500 -or $RakeFraction -ne 0.05 -or $RakeCap -ne 240) {throw 'Wrong pilot model'}
            $maxLine = ($cfg.lines | ForEach-Object { [int]($_.Split(' ')[-1]) } | Measure-Object -Maximum).Maximum
            $reported = [int](Query 'show_effective_stack')
            if (!($root -match '^0\s+0\s+500$') -or $maxLine -ne 1750 -or $reported -ne $maxLine) {throw 'Unexpected pot or restricted-tree maximum'}
            $first = @(Query 'show_children r:0') -match '^r:0:'
            $second = @(Query 'show_children r:0:c') -match '^r:0:'
            if ($first.Count -ne 1 -or $first[0] -ne 'r:0:c' -or $second.Count -ne 2 -or $second -notcontains 'r:0:c:c' -or $second -notcontains 'r:0:c:b250'){throw 'Wrong pilot flop actions'}
            Report 'restricted_pilot' '9750 behind; tree maximum 1750; BB check only; BTN check or 250'
            $stats.setupSeconds = $timer.Elapsed.TotalSeconds
            Ack "go $MaxSeconds seconds"
            Ack 'wait_for_solver' ($MaxSeconds+120)
            $stats.solveSeconds = $timer.Elapsed.TotalSeconds - $stats.setupSeconds
            $results = @(Query 'calc_results')
            $hits = @($results -match "^Exploitable for:\s*$num$")
            if ($hits.Count -ne 1) { throw 'Missing or nonfinite exploitability' }
            $observed = [decimal]::Parse($hits[0].Split(':')[1],[Globalization.NumberStyles]::Float,$inv)
            $stats.exploitChips = $observed
            $stats.exploitPct = 100 * $observed / $cfg.pot
            $stats.iterations = [int](Query 'show_iters')
            Report 'measured' ($stats | ConvertTo-Json -Compress)
            if ($observed -lt 0 -or $observed -gt $target -or $stats.iterations -le 0) { throw 'Accuracy gate failed. Not checkpointed.' }
            $nodes = [Collections.Generic.List[object]]::new()
            Export-Flop 'r:0' 'OOP'
            $treeHash = $null
            if ($SaveTree) {
                Ack ('dump_tree "' + $base + '.partial.cfr" full') 1800
                if ((Get-Item -LiteralPath "$base.partial.cfr").Length -le 0) { throw 'Empty tree' }
                [IO.File]::Move("$base.partial.cfr",$tree)
                $treeHash = FileHash $tree
            }
            $record = [ordered]@{model=$model; signature=$signature; version=$version; actualSettings=$actual; root=$root; results=$results; stats=$stats; handOrder=$handOrder; nodes=$nodes.ToArray()}
            Check-PioMemory
            Write-Packed "$data.part" $record
            Check-PioMemory
            [IO.File]::Move("$data.part",$data)
            $stats.totalSeconds = $timer.Elapsed.TotalSeconds
            $receipt = [ordered]@{signature=$signature; stats=$stats; resultHash=(FileHash $data); treeHash=$treeHash}
            [IO.File]::WriteAllText("$mark.part",($receipt | ConvertTo-Json -Depth 5),$utf)
            [IO.File]::Move("$mark.part",$mark)
            $done++
            Report 'done' ($stats | ConvertTo-Json -Compress)
            Write-Output $signature
        } catch {
            Report 'failed' $_.Exception.Message
            throw
        } finally {
            if ($started -and !$proc.HasExited) {
                try { $proc.StandardInput.WriteLine('exit') } catch {}
                if (!$proc.WaitForExit(3000)) { $proc.Kill() }
            }
            $proc.Dispose()
        }
    }
} finally { $lock.Dispose() }
