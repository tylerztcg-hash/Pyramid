#requires -Version 5.1
# Read an existing complete HU save. No build, solve, rebuild, strategy edits or tree writes.
# https://piosolver.com/docs/upi/commands/ and https://piosolver.com/docs/upi/
[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][string]$Id,
 [Parameter(Mandatory=$true)][string]$Node,
 [Parameter(Mandatory=$true)][string]$Folder,
 [Parameter(Mandatory=$true)][string]$Solver,
 [Parameter(Mandatory=$true)][string]$OutputPath
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$utf=[Text.UTF8Encoding]::new($false,$true)
$inv=[Globalization.CultureInfo]::InvariantCulture
$card='[2-9TJQKA][cdhs]'
if ($Id -cnotmatch '\A(?:HU100_LIMP_(?:CHECK|ISO350_CALL)|LIVE28_[0-9A-F]{24})_((?:[2-9TJQKA][cdhs]){3})\z') { throw 'Invalid saved-tree ID.' }
$board=$Matches[1]
$live=$Id.StartsWith('LIVE28_')
if ($Node.Length -gt 400 -or $Node -cnotmatch '\Ar:0(?::(?:c|b[1-9][0-9]{0,8}|[2-9TJQKA][cdhs])){0,132}\z') { throw 'Invalid decision path.' }
$runout=$board
$parts=$Node.Split(':')
for ($k=2;$k -lt $parts.Count;$k++) {
 if ($parts[$k] -cmatch "^$card$") { $runout+=$parts[$k] }
}
if ($runout.Length -gt 10 -or @([regex]::Matches($runout,'..') | ForEach-Object Value | Sort-Object -Unique).Count*2 -ne $runout.Length) { throw 'Invalid or duplicate community card.' }
$docs=[Environment]::GetFolderPath('MyDocuments')
if (!$docs) { throw 'Documents folder unavailable.' }
$allowed=if ($live) { Join-Path $docs "Perplexity\Pyramid\Live28\$Id" } else { Join-Path $docs 'Perplexity\HU-Limp-75' }
$Folder=(Get-Item -LiteralPath $Folder).FullName.TrimEnd('\')
if ($Folder -ne $allowed -or $Folder -match '[\x00-\x1f"]') { throw 'Use the dedicated save folder for this ID.' }
$dir=[IO.DirectoryInfo]::new($Folder)
while ($dir.FullName.TrimEnd('\') -ne $docs.TrimEnd('\')) {
 if ($dir.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked save folder is not supported.' }
 $dir=$dir.Parent
}
$Solver=(Get-Item -LiteralPath $Solver).FullName
if ([IO.Path]::GetFileName($Solver) -ine 'PioSOLVER3-edge.exe') { throw 'Pio Edge 3.9.1 required.' }
$OutputPath=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath)
if ($OutputPath -notmatch '\.json\z' -or $OutputPath -match '\.done\.json\z' -or
    $OutputPath.Substring(2).Contains(':') -or (Test-Path -LiteralPath $OutputPath) -or
    ![IO.Directory]::Exists([IO.Path]::GetDirectoryName($OutputPath))) { throw 'Select an unused JSON output path in an existing directory.' }
$base=Join-Path $Folder $Id
$tree="$base.full.cfr"
$streams=[Collections.Generic.List[IO.Stream]]::new()
function Hold([string]$path,[IO.FileShare]$share=[IO.FileShare]::Read) {
 if ([IO.File]::GetAttributes($path) -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked input rejected.' }
 $stream=[IO.File]::Open($path,[IO.FileMode]::Open,[IO.FileAccess]::Read,$share)
 $streams.Add($stream)
 return $stream
}
function Hash-Stream([IO.Stream]$stream) {
 $sha=[Security.Cryptography.SHA256]::Create()
 try { $stream.Position=0; return [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','') }
 finally { $sha.Dispose(); $stream.Position=0 }
}
function Assert-Idle {
 if (@(Get-Process | Where-Object { $_.ProcessName -like 'PioSOLVER*' }).Count) { throw 'Busy: PioSOLVER already running.' }
}
function Assert-Accuracy42($x,$d,$m,[bool]$isLive42) {
 foreach ($key in 'iterations','accuracyReached','exploitChips','exploitPct') {
  if ($null -eq $x.stats.$key -or $x.stats.$key -cne $d.stats.$key) { throw 'Receipt statistics mismatch.' }
 }
 $s=$x.stats
 foreach ($side42 in @($s,$d.stats)) {
  if ($side42.accuracyReached -isnot [bool]) { throw 'Invalid accuracy flag.' }
  foreach ($metric42 in 'iterations','exploitChips','exploitPct') {
   $value42=$side42.$metric42
   if ($null -eq $value42 -or $value42.GetType().Name -notin 'Int32','Int64','Double','Decimal' -or
       [double]::IsNaN($value42) -or [double]::IsInfinity($value42)) { throw 'Invalid accuracy metric.' }
  }
  # Previous fully accurate exports lack this flag. Below-target exports
  # require explicit consent recorded in BOTH the hashed export and receipt.
  if ($side42.PSObject.Properties.Name -ccontains 'belowTarget') {
   if ($side42.belowTarget -isnot [bool] -or $side42.belowTarget -eq $side42.accuracyReached) { throw 'Conflicting accuracy flags.' }
  } elseif (!$side42.accuracyReached) { throw 'Missing below-target marker.' }
 }
 if ((!$s.accuracyReached -and !$isLive42) -or $s.iterations -le 0 -or [math]::Truncate([double]$s.iterations) -ne $s.iterations -or
     $s.exploitChips -lt 0 -or $s.exploitPct -lt 0 -or $s.accuracyReached -ne ($s.exploitPct -le $m.settings.accuracyPct) -or
     [math]::Abs(100*$s.exploitChips/$m.pot-$s.exploitPct) -gt 0.0000001) { throw 'Incomplete solve or accuracy mismatch.' }
}
function Read-Record {
 $mark=Hold "$base.done.json"
 $data=Hold "$base.json.gz"
 if ($mark.Length -gt 262144 -or $data.Length -gt 33554432) { throw 'Oversize receipt or export.' }
 $d=[IO.File]::ReadAllText("$base.done.json",$utf) | ConvertFrom-Json
 foreach ($h in @($d.signature,$d.treeHash,$d.resultHash)) {
  if ($h -isnot [string] -or $h -cnotmatch '\A[A-F0-9]{64}\z') { throw 'Invalid saved hash.' }
 }
 if ((Hash-Stream $data) -cne $d.resultHash) { throw 'Result hash mismatch.' }
 $gz=[IO.Compression.GZipStream]::new($data,[IO.Compression.CompressionMode]::Decompress,$true)
 $buf=[byte[]]::new(65536)
 $out=[IO.MemoryStream]::new()
 try {
  while (($n=$gz.Read($buf,0,$buf.Length)) -gt 0) {
   if ($out.Length+$n -gt 67108864) { throw 'Oversize export.' }
   $out.Write($buf,0,$n)
  }
  $text=$utf.GetString($out.ToArray())
 } finally { $out.Dispose(); $gz.Dispose() }
 # Hash the exact runner serialization; reformatting decimal weights may alter it.
 $cut=$text.IndexOf(',"signature":',[StringComparison]::Ordinal)
 if (!$text.StartsWith('{"model":',[StringComparison]::Ordinal) -or $cut -le 9) { throw 'Unknown export layout.' }
 $raw=[IO.MemoryStream]::new($utf.GetBytes($text.Substring(9,$cut-9)))
 try { if ((Hash-Stream $raw) -cne $d.signature) { throw 'Wrong model hash.' } } finally { $raw.Dispose() }
 $x=$text | ConvertFrom-Json
 $m=$x.model
 if ($x.signature -cne $d.signature -or ($m.spot+'_'+$m.board) -cne $Id -or
     $m.settings.saveTree -isnot [bool] -or !$m.settings.saveTree -or $m.pot -le 0 -or $m.stack -le 0 -or
     $m.ip.Count -ne 1326 -or $m.oop.Count -ne 1326 -or $x.handOrder.Count -ne 1326 -or
     $x.root[0] -cne 'r:0' -or $x.root[1] -cne 'OOP_DEC' -or ($x.root[2] -replace '\s','') -cne $board -or
     $x.root[3] -cne "0 0 $($m.pot)") { throw 'Invalid saved model or root.' }
 Assert-Accuracy42 $x $d $m $live
 $full=Hold $tree
 if ($full.Length -le 0) { throw 'No full tree.' }
 if ($live) {
  if ($x.treeHash -cne $d.treeHash) { throw 'Saved tree does not match export.' }
 } else {
  if ($m.settings.smallOnly -or $m.settings.accuracyPct -ne 0.1) { throw 'Not a complete batch model.' }
  foreach ($r in @($x.saveTest,$d.saveTest)) {
   if ($r.fullHash -cne $d.treeHash -or $r.fullBytes -ne $full.Length -or $r.full -ine $tree) { throw 'Full save receipt mismatch.' }
  }
 }
 $exe=Hold $Solver
 if ((Hash-Stream $exe) -cne $m.settings.solverHash) { throw 'Solver does not match saved model.' }
 if ((Hash-Stream $full) -cne $d.treeHash) { throw 'Full tree hash mismatch.' }
 return $x
}
function Query([string]$command,[int]$timeout=120) {
 $verb=$command.Split(' ')[0]
 if (@('set_end_string','is_ready','show_version','load_tree','show_node','show_children','show_effective_stack','show_hand_order','show_strategy','show_range','calc_ev') -cnotcontains $verb) { throw 'Unsupported UPI operation.' }
 $clock=[Diagnostics.Stopwatch]::StartNew()
 $proc.StandardInput.WriteLine($command)
 $rows=[Collections.Generic.List[string]]::new()
 while ($true) {
  $task=$proc.StandardOutput.ReadLineAsync()
  while (!$task.Wait(250)) {
   if ($clock.Elapsed.TotalSeconds -gt $timeout -or $proc.HasExited) { throw "Pio timeout or exit: $verb" }
  }
  if ($null -eq $task.Result -or $clock.Elapsed.TotalSeconds -gt $timeout) { throw "No complete reply: $verb" }
  $line=$task.Result.Trim()
  if ($line -ceq 'END') { if ($rows.Count) { break }; continue }
  if ($line -match '^(?:ERROR|[A-Z_]+_ERROR|SOLVER:)' -or $rows.Count -gt 1024 -or $line.Length -gt 262144) { throw "Unexpected solver reply: $verb" }
  if ($line.Length) { $rows.Add($line) }
 }
 return $rows.ToArray()
}
function Get-Decision([string]$path,[string]$current) {
 $info=@(Query "show_node $path")
 if ($info.Count -ne 6 -or $info[0] -cne $path -or ($info[2] -replace '\s','') -cne $current -or
     $info[5] -match 'INCOMPLETE_TREE' -or @('OOP_DEC','IP_DEC','SPLIT_NODE') -cnotcontains $info[1]) { throw 'Invalid saved-tree path.' }
 return $info
}
function Get-Children([string]$path,$info) {
 $meta=@(Query "show_children $path")
 if (!$meta.Count -or $meta.Count%7 -ne 0 -or
     ($info[4] -cne "$($meta.Count/7) children" -and !($meta.Count -eq 7 -and $info[4] -ceq '1 child'))) { throw 'Child count mismatch.' }
 $ids=@()
 for ($i=0;$i -lt $meta.Count;$i+=7) {
  $child=$meta[$i+1]
  if ($meta[$i] -cne "child $($i/7):" -or !$child.StartsWith($path+':',[StringComparison]::Ordinal) -or
      $child.Substring($path.Length+1) -cnotmatch '\A(?:c|f|b[1-9][0-9]*)\z' -or $ids -ccontains $child -or
      @('OOP_DEC','IP_DEC','SPLIT_NODE','END_NODE') -cnotcontains $meta[$i+2] -or $meta[$i+3] -cne $info[2]) { throw 'Invalid child metadata.' }
  $ids+=$child
 }
 if ($null -ne $script:storedPaths34) {
  $stem34=($path -creplace ':[2-9TJQKA][cdhs](?=:|$)',':?')
  $suffix42=$stem34.Substring($stem34.LastIndexOf('?')+1)
  $actor42=if ((($suffix42.Split(':').Count-1)%2) -eq 0) { 'OOP_DEC' } else { 'IP_DEC' }
  if (!$stem34.Contains('?')) { $actor42=if ((($stem34.Split(':').Count-2)%2) -eq 0) { 'OOP_DEC' } else { 'IP_DEC' } }
  if ($info[1] -cne $actor42) { throw 'Saved actor differs from model.' }
  if (!$script:childCounts42.ContainsKey($stem34) -or $script:childCounts42[$stem34] -ne $ids.Count) { throw 'Saved branch count differs from model.' }
  foreach ($id34 in $ids) {
   if (!$script:storedPaths34.Contains(($id34 -creplace ':[2-9TJQKA][cdhs](?=:|$)',':?'))) { throw 'Saved branch differs from model.' }
  }
 }
 return @{ids=$ids; meta=$meta}
}
function Vectors([string]$cmd,[int]$count) {
 $rows=@(Query $cmd)
 if ($rows.Count -ne $count) { throw 'Wrong vector row count.' }
 $isEV=$cmd.StartsWith('calc_ev ')
 for ($j=$count-1;$j -ge 0;$j--) {
  $tokens=$rows[$j] -split '\s+'
  if ($tokens.Count -ne 1326) { throw 'Wrong vector length.' }
  if ($isEV -and $j -eq 1) { $weights=$tokens }
  for ($k=0;$k -lt 1326;$k++) {
   if ($isEV -and $j -eq 0 -and $tokens[$k] -match '\A[+-]?(?:nan|inf(?:inity)?)\z' -and [double]::Parse($weights[$k],$inv) -eq 0) { continue }
   $v=[double]::Parse($tokens[$k],[Globalization.NumberStyles]::Float,$inv)
   if ([double]::IsNaN($v) -or [double]::IsInfinity($v) -or (!$isEV -and ($v -lt 0 -or $v -gt 1)) -or
       ($isEV -and $j -eq 1 -and $v -lt 0)) { throw 'Invalid strategy, range or EV.' }
  }
 }
 return $rows
}
function Assert-TreeStack34($spec34,[int]$reported34,[switch]$Saved34) {
    # The configured stack alone proves nothing about action coverage. Check
    # even full-stack trees. Keep the legacy batch reader's exact-stack path.
    if (!$live -and $reported34 -eq $spec34.stack) { return }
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
    # Lazy saves do not support show_all_lines. Index child counts once,
    # then check every queried branch against the hash-bound model.
    $script:storedPaths34=$paths34
    $script:childCounts42=[Collections.Generic.Dictionary[string,int]]::new([StringComparer]::Ordinal)
    foreach ($path34 in $paths34) {
        $split42=$path34.LastIndexOf(':')
        if ($split42 -lt 0) { continue }
        $parent42=$path34.Substring(0,$split42)
        if (!$script:childCounts42.ContainsKey($parent42)) { $script:childCounts42[$parent42]=0 }
        $script:childCounts42[$parent42]++
    }
}

function Export-Decision {
 $welcome=@(Query 'set_end_string END')
 if ($welcome -notcontains 'set_end_string ok!' -or @(Query 'is_ready') -notcontains 'is_ready ok!') { throw 'UPI handshake failed.' }
 if ((($welcome+@(Query 'show_version')) -join ' ') -notmatch 'PioSOLVER[- ]edge\s+3\.9\.1\b') { throw 'Pio Edge 3.9.1 required.' }
 $hands=((Query 'show_hand_order') -join ' ') -split '\s+'
 if ($hands.Count -ne 1326 -or ($hands -join ' ') -cne ($record.handOrder -join ' ')) { throw 'Hand order mismatch.' }
 # Fast is lazy disk access to the hash-pinned FULL save, not a small save.
 if (@(Query ('load_tree "'+$tree+'" fast') 300) -notcontains 'load_tree ok!') { throw 'Cannot load full save.' }
 $root=@(Query 'show_node r')
 if ($root.Count -ne 6 -or $root[0] -cne 'r' -or $root[1] -cne 'ROOT' -or $root[5] -notmatch '^flags:' -or
     $root[5] -match 'INCOMPLETE_TREE' -or ($root[2] -replace '\s','') -cne $board ) { throw 'Incomplete or wrong tree.' }
 $script:storedPaths34=$null
 Assert-TreeStack34 $record.model ([int](Query 'show_effective_stack')) -Saved34
 $path='r:0'
 $current=$board
 $info=@(Get-Decision $path $current)
 if ($info[1] -cne 'OOP_DEC' -or $info[3] -cne $record.root[3]) { throw 'Saved pot or actor mismatch.' }
 for ($i=2;$i -lt $parts.Count;$i++) {
  $next=$path+':'+$parts[$i]
  if ($info[1] -ceq 'SPLIT_NODE') {
   if ($parts[$i] -cnotmatch "^$card$") { throw 'Expected turn or river card.' }
   $current+=$parts[$i]
  } elseif ((Get-Children $path $info).ids -cnotcontains $next) { throw 'Action not in saved tree.' }
  $path=$next
  $info=@(Get-Decision $path $current)
 }
 if ($info[1] -ceq 'SPLIT_NODE' -or $current -cne $runout) { throw 'Select a decision, not a chance node.' }
 $actor=$info[1].Split('_')[0]
 $children=Get-Children $path $info
 $strategy=@(Vectors "show_strategy $path" $children.ids.Count)
 $actions=@(foreach ($child in $children.ids) {
  $pair=@(Vectors "calc_ev $actor $child" 2)
  [ordered]@{id=$child; ev=$pair[0]; matchups=$pair[1]}
 })
 $ev=@(Vectors "calc_ev $actor $path" 2)
 $oop=@(Vectors "show_range OOP $path" 1)[0]
 $ip=@(Vectors "show_range IP $path" 1)[0]
 $decision=[ordered]@{id=$path; board=$current; actor=$actor; children=$children.meta; childIds=$children.ids
  strategy=$strategy; ip=$ip; oop=$oop; ev=$ev[0]; matchups=$ev[1]; actions=$actions}
 return [ordered]@{id=$Id; board=$board; handOrder=$hands; node=$decision; stats=$record.stats}
}
$mutex=[Threading.Mutex]::new($false,'Global\PyramidPio28')
$owned=$false
$started=$false
$proc=$null
try {
 try { $owned=$mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $owned=$true }
 if (!$owned) { throw 'Busy: another Pyramid query or solve is active.' }
 Assert-Idle
 try { [void](Hold (Join-Path $Folder 'runner.lock') ([IO.FileShare]::None)) } catch { throw 'Busy or missing runner lock.' }
 $record=Read-Record
 Assert-Idle
 $proc=[Diagnostics.Process]::new()
 $proc.StartInfo.FileName=$Solver
 $proc.StartInfo.WorkingDirectory=[IO.Path]::GetDirectoryName($Solver)
 $proc.StartInfo.UseShellExecute=$false
 $proc.StartInfo.CreateNoWindow=$true
 $proc.StartInfo.RedirectStandardInput=$true
 $proc.StartInfo.RedirectStandardOutput=$true
 $proc.StartInfo.RedirectStandardError=$true
 $started=$proc.Start()
 if (!$started) { throw 'Failed to start tree reader.' }
 $drain=$proc.StandardError.BaseStream.CopyToAsync([IO.Stream]::Null)
 $proc.StandardInput.AutoFlush=$true
 $json=Export-Decision | ConvertTo-Json -Depth 8 -Compress
 $stage=$OutputPath+'.'+[guid]::NewGuid().ToString('N')+'.part'
 $file=[IO.File]::Open($stage,'CreateNew','Write','None')
 try {
  try { $bytes=$utf.GetBytes($json); $file.Write($bytes,0,$bytes.Length) } finally { $file.Dispose() }
  [IO.File]::Move($stage,$OutputPath)
 } finally { if ([IO.File]::Exists($stage)) { [IO.File]::Delete($stage) } }
} finally {
 try {
  if ($started -and !$proc.HasExited) {
   try { $proc.StandardInput.WriteLine('exit') } catch {}
   if (!$proc.WaitForExit(5000)) { $proc.Kill(); [void]$proc.WaitForExit(5000) }
  }
 } finally {
  if ($null -ne $proc) { $proc.Dispose() }
  foreach ($stream in $streams) { $stream.Dispose() }
  if ($owned) { $mutex.ReleaseMutex() }
  $mutex.Dispose()
 }
}
