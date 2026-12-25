#requires -Version 5.1
# Loaded by Bridge23.ps1. PYSOLVE1: ASCII magic, Int32 count, then per solve
# a 38-byte ASCII ID and six fixed-order (Int64 length, bytes, SHA256) records.
# Integers are little endian. Never accept paths or filenames from the package.
function Transfer42-Ids($ids) {
    if ($ids -isnot [array] -or $ids.Count -lt 1 -or $ids.Count -gt 100) { throw 'Invalid selection' }
    $seen = @{}
    foreach ($id in $ids) {
        if ($id -isnot [string] -or $id -cnotmatch $live28IdPattern -or !(Is-Board $id.Substring(32))) { throw 'Invalid solve ID' }
        $seen.Add($id,1)
    }
}
function Transfer42-Names([string]$id) {
    return @('request.json','manifest.json',"$id.done.json","$id.json.gz","$id.no_rivers.cfr","$id.full.cfr")
}
function Transfer42-Size([int]$i,[long]$n) {
    if ($n -lt 1 -or ($i -lt 4 -and $n -gt @(20MB,20MB,256KB,32MB)[$i]) -or ($i -eq 5 -and $n -lt 1MB)) {
        throw 'Live28: invalid saved file size. A full tree and its matching decisions are required.'
    }
}
function Transfer42-Space([string]$path,[long]$need) {
    $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($path))
    if ($drive.AvailableFreeSpace -lt ($need + 256MB)) {
        throw ('Live28: transfer needs {0:N2} GiB free including a 256 MiB margin. Free space or choose another drive.' -f (($need + 256MB)/1GB))
    }
}
function Transfer42-Dialog {
    param([bool]$saving)
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Windows.Forms
    if ($saving) {
        $dialog = [Windows.Forms.SaveFileDialog]::new()
        $dialog.FileName = 'Pyramids-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.pysolve'
        $dialog.Title = 'Pyramids: export full solves to a NEW file'
        $dialog.OverwritePrompt = $true
    } else {
        $dialog = [Windows.Forms.OpenFileDialog]::new()
        $dialog.CheckFileExists = $true
        $dialog.Title = 'Pyramids: import full solves from a trusted file'
    }
    try {
        $dialog.Filter = 'Pyramids full solves (*.pysolve)|*.pysolve'
        $dialog.DefaultExt = 'pysolve'
        $dialog.AddExtension = $true
        $dialog.RestoreDirectory = $true
        $dialog.CheckPathExists = $true
        # A hidden console has no suitable window to own the file picker.
        $owner = [Windows.Forms.Form]::new()
        try {
            $owner.Text = 'Pyramids'
            $owner.ShowInTaskbar = $false
            $owner.Opacity = 0
            $owner.TopMost = $true
            $owner.Show()
            $owner.Activate()
            if ($dialog.ShowDialog($owner) -eq [Windows.Forms.DialogResult]::OK) { return $dialog.FileName }
        } finally { $owner.Dispose() }
    } finally { $dialog.Dispose() }
}
function Transfer42-Pick([bool]$saving) {
    try {
        if ([Threading.Thread]::CurrentThread.GetApartmentState() -eq 'STA') {
            $picked = Transfer42-Dialog $saving
        } else {
            # Use the same fixed picker body on a dedicated STA thread in MTA hosts.
            $rs = [RunspaceFactory]::CreateRunspace()
            try {
                $rs.ApartmentState = 'STA'
                $rs.ThreadOptions = 'ReuseThread'
                $rs.Open()
                $ps = [powershell]::Create()
                try {
                    $ps.Runspace = $rs
                    $null = $ps.AddScript(${function:Transfer42-Dialog}.ToString()).AddArgument($saving)
                    $result = $ps.Invoke()
                    if ($ps.HadErrors -or $result.Count -gt 1) { throw 'File picker unavailable' }
                    if (!$result.Count) { return }
                    $picked = [string]$result[0]
                } finally { $ps.Dispose() }
            } finally { $rs.Dispose() }
        }
    } catch { throw 'Live28: cannot open the Windows file picker. Start Pyramids in an interactive Windows PowerShell desktop session.' }
    if (!$picked) { return }
    $path = [IO.Path]::GetFullPath($picked)
    if ($path -notmatch '\A[A-Za-z]:\\[^:]+\.pysolve\z' -or
        [IO.DriveInfo]::new([IO.Path]::GetPathRoot($path)).DriveType.ToString() -cnotin 'Fixed','Removable') {
        throw 'Live28: choose a local .pysolve file on a fixed or removable drive.'
    }
    $dir = [IO.DirectoryInfo]::new([IO.Path]::GetDirectoryName($path))
    while ($null -ne $dir) { Live28-Local $dir.FullName; $dir = $dir.Parent }
    if (!$saving) { Live28-Local $path }
    return $path
}
function Transfer42-Copy([IO.Stream]$src,[IO.Stream]$dst,[long]$left,[byte[]]$buf) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        while ($left -gt 0) {
            $n = $src.Read($buf,0,[int][Math]::Min([long]$buf.Length,$left))
            if ($n -le 0) { throw 'Live28: truncated transfer file.' }
            [void]$sha.TransformBlock($buf,0,$n,$buf,0)
            $dst.Write($buf,0,$n)
            $left -= $n
        }
        [void]$sha.TransformFinalBlock($buf,0,0)
        return ,$sha.Hash
    } finally { $sha.Dispose() }
}
function Transfer42-Check($dir,$id,$models,$sums) {
    $plan = Live28-Saved $dir $id $models
    # The unchanged six-record format already carries custom ranges and their
    # source in request.json. Bind those exact bytes as well as the manifest;
    # never reconstruct the source from a similarly named library model.
    if ((Live44-RangeKey $plan.config.key) -and
        (Get-FileHash -LiteralPath (Join-Path $dir 'request.json') -Algorithm SHA256).Hash -cne $sums[0]) {
        throw 'Live28: custom range request changed during transfer.'
    }
    $state = Live28-State $dir $plan
    if ($state.state -cnotin 'ready','below') { throw 'Live28: only completed or explicitly kept below-target solves can be transferred.' }
    $receipt = ConvertFrom-Json -InputObject (Live28-Read (Join-Path $dir "$id.done.json") 256KB)
    if ($sums[1] -cne $receipt.manifestHash -or $sums[3] -cne $receipt.resultHash -or
        $sums[4] -cne $receipt.smallHash -or $sums[5] -cne $receipt.treeHash) {
        throw 'Live28: a saved tree, manifest or decision file does not match its receipt.'
    }
    # Checks the embedded model, signature, root, settings, stats and tree hashes.
    $null = Live28-Flop $dir $plan 'r:0'
    return ($state.state -ceq 'below')
}
function Transfer42-Export($root,$ids,$models,$path) {
    Transfer42-Ids $ids
    if ([IO.File]::Exists($path) -or [IO.Directory]::Exists($path)) { throw 'Live28: choose a new file name. Existing files are never replaced.' }
    $need = [long]12
    foreach ($id in $ids) {
        $dir = Join-Path $root $id
        Live28-Local $dir
        $need += 38
        $i = 0
        foreach ($name in (Transfer42-Names $id)) {
            $file = Join-Path $dir $name
            Live28-Local $file
            $len = [IO.FileInfo]::new($file).Length
            Transfer42-Size $i $len
            $need += 40 + $len
            $i++
        }
    }
    Transfer42-Space $path $need
    $tmp = Join-Path ([IO.Path]::GetDirectoryName($path)) ([guid]::NewGuid().ToString('N') + '.partial')
    $buf = [byte[]]::new(1MB)
    $below = 0
    $stream = [IO.File]::Open($tmp,'CreateNew','Write','None')
    try {
        $w = [IO.BinaryWriter]::new($stream)
        $w.Write([Text.Encoding]::ASCII.GetBytes('PYSOLVE1'))
        $w.Write([int]$ids.Count)
        foreach ($id in $ids) {
            $dir = Join-Path $root $id
            Live28-Local $dir
            $w.Write([Text.Encoding]::ASCII.GetBytes($id))
            $held = [Collections.Generic.List[IO.Stream]]::new()
            try {
                $sums = @()
                foreach ($name in (Transfer42-Names $id)) {
                    $file = Join-Path $dir $name
                    Live28-Local $file
                    $src = [IO.File]::Open($file,'Open','Read','Read')
                    $held.Add($src)
                    Transfer42-Size $sums.Count $src.Length
                    $w.Write([long]$src.Length)
                    $hash = Transfer42-Copy $src $stream $src.Length $buf
                    $w.Write([byte[]]$hash)
                    $sums += [BitConverter]::ToString($hash).Replace('-','')
                }
                if (Transfer42-Check $dir $id $models $sums) { $below++ }
            } finally { foreach ($src in $held) { $src.Dispose() } }
        }
        if ($stream.Length -ne $need) { throw 'Live28: solve changed during export. Refresh and try again.' }
        $stream.Flush($true)
        $stream.Dispose()
        [IO.File]::Move($tmp,$path)
    } finally {
        $stream.Dispose()
        if ([IO.File]::Exists($tmp)) { [IO.File]::Delete($tmp) }
    }
    return @{count=$ids.Count;below=$below;skipped=0}
}
function Transfer42-Import($root,$models,$path) {
    Live28-Local $path
    $stream = [IO.File]::Open($path,'Open','Read','Read')
    $stage = Join-Path $root ('.transfer-' + [guid]::NewGuid().ToString('N'))
    $created = $false
    $published = 0
    $restored43 = 0
    $skipped = 0
    $below = 0
    try {
        $r = [IO.BinaryReader]::new($stream)
        if ([Text.Encoding]::ASCII.GetString($r.ReadBytes(8)) -cne 'PYSOLVE1') { throw 'Live28: not a Pyramids full-solve file.' }
        $count = $r.ReadInt32()
        if ($count -lt 1 -or $count -gt 100) { throw 'Live28: unsupported solve count.' }
        Transfer42-Space $root $stream.Length
        $null = [IO.Directory]::CreateDirectory($stage)
        $created = $true
        Live28-Local $stage
        $buf = [byte[]]::new(1MB)
        $ids = @()
        $labels = @{}
        for ($j=0; $j -lt $count; $j++) {
            $id = [Text.Encoding]::ASCII.GetString($r.ReadBytes(38))
            $ids += $id
            Transfer42-Ids $ids
            $dir = Join-Path $stage $id
            $null = [IO.Directory]::CreateDirectory($dir)
            Live28-Local $dir
            $sums = @()
            foreach ($name in (Transfer42-Names $id)) {
                $len = $r.ReadInt64()
                Transfer42-Size $sums.Count $len
                if ($len -gt ($stream.Length - $stream.Position - 32)) { throw 'Live28: incomplete transfer file.' }
                $dst = [IO.File]::Open((Join-Path $dir $name),'CreateNew','Write','None')
                try {
                    $hash = Transfer42-Copy $stream $dst $len $buf
                    $dst.Flush($true)
                } finally { $dst.Dispose() }
                $digest = [BitConverter]::ToString($hash)
                if ($digest -cne [BitConverter]::ToString($r.ReadBytes(32))) { throw 'Live28: damaged transfer file. Checksum failed.' }
                $sums += $digest.Replace('-','')
            }
            $labels[$id] = Transfer42-Check $dir $id $models $sums
            # Streets28 takes this lock before opening a local tree. Never transfer process metadata.
            [IO.File]::Open((Join-Path $dir 'runner.lock'),'CreateNew','Write','None').Dispose()
        }
        if ($stream.Position -ne $stream.Length) { throw 'Live28: unexpected bytes after final solve.' }
        # Only publish after verifying the entire package. Same-volume move never replaces a save.
        foreach ($id in $ids) {
            $dest = Join-Path $root $id
            if ([IO.File]::Exists($dest)) { throw 'Live28: a file occupies the destination. No replacement attempted.' }
            if ([IO.Directory]::Exists($dest)) {
                Live28-Local $dest
                if (Live28-Running $dest) { throw 'Live28: current job still running. Cannot import over it.' }
                $old43=$null
                try { $old43 = Live28-State $dest (Live28-Saved $dest $id $models) } catch { $old43=$null }
                if ($old43 -and ($old43.state -eq 'ready' -or ($old43.state -eq 'below' -and $labels[$id]))) { $skipped++; continue }
                if ($old43 -and $old43.state -in 'running','awaiting') { throw 'Live28: job still active.' }
                $backup43 = Join-Path $root ('preserved-'+$id+'-'+[guid]::NewGuid().ToString('N'))
                [IO.Directory]::Move($dest,$backup43)
                try { [IO.Directory]::Move((Join-Path $stage $id),$dest) }
                catch { [IO.Directory]::Move($backup43,$dest); throw }
                $restored43++; $published++
                if ($labels[$id]) { $below++ }
                continue
            }
            [IO.Directory]::Move((Join-Path $stage $id),$dest)
            $published++
            if ($labels[$id]) { $below++ }
        }
        return @{count=$published;below=$below;skipped=$skipped;restored=$restored43}
    } catch {
        if ($published) { throw "Live28: imported $published verified solves before a storage error. Refresh the saved list. No existing solve was replaced." }
        throw
    } finally {
        $stream.Dispose()
        if ($created) { Live28-Local $stage; [IO.Directory]::Delete($stage,$true) }
    }
}
function Transfer42-Dispatch($root,$req,$models) {
    $saving = $req.action -ceq 'export42'
    $path = Transfer42-Pick $saving
    if (!$path) { return '{"cancelled":true}' }
    $lock = [IO.File]::Open((Join-Path $root 'dispatch.lock'),'OpenOrCreate','ReadWrite','None')
    try {
        if ($saving) { $report = Transfer42-Export $root $req.ids $models $path }
        else { $report = Transfer42-Import $root $models $path }
        return (ConvertTo-Json -InputObject $report -Compress)
    } catch {
        if ($_.Exception.Message.StartsWith('Live28: ')) { throw }
        throw 'Live28: transfer failed. Check free space, file integrity and model compatibility. Refresh the saved list; no existing solve was replaced.'
    } finally { $lock.Dispose() }
}
