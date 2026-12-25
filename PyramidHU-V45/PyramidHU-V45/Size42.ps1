#requires -Version 5.1
<#
.SYNOPSIS
Build 1 only: measure a lossless, read-only export of ONE completed full save.
.DESCRIPTION
Run in a fresh 64-bit PowerShell process. No viewer, solver settings, solve,
tree changes, cutoffs, sampled boards, hand filtering or EV quantization.
Pio is needed for extraction only. The saved ID selects the same Documents
folder as Streets28. Use an unused local .jsonl.gz destination outside the
save folder. Explicit time/space limits abort the entire export, not a subset.
Only a successful rename, complete footer and success report count as a result.
A forced process termination may strand a uniquely named .part file.
.EXAMPLE
pwsh -NoProfile -File ./Size42.ps1 -SelfTest
.EXAMPLE
.\Size42.ps1 -Id $savedId -Solver $edgeExe -OutputPath $newJsonlGz -MaxBytes $limitBytes -ReserveBytes $freeBytesToKeep -MaxSeconds $wallSeconds
.NOTES
gzip UTF-8 JSON Lines: header (model, source hashes, combo order, stats);
decision rows (id, actor, board, raw 7-line children metadata per action,
ranges, strategy, acting-player EV/matchups and opponent EV/matchups at the
node and every child). All vectors are original space-separated UPI strings,
including nonfinite EV markers only at zero support. Chance rows list legal
next cards; child path = id + ':' + card. Terminal nodes are represented by
their parent child entries. Footer counts are checked against a separately
expanded betting schematic. Byte counts include header and footer.
https://piosolver.com/docs/upi/commands/
https://piosolver.com/docs/upi/
#>
[CmdletBinding(DefaultParameterSetName='Export')]
param(
 [Parameter(Mandatory=$true,ParameterSetName='Test')][switch]$SelfTest,
 [Parameter(Mandatory=$true,ParameterSetName='Export')][string]$Id,
 [Parameter(Mandatory=$true,ParameterSetName='Export')][string]$Solver,
 [Parameter(Mandatory=$true,ParameterSetName='Export')][string]$OutputPath,
 [Parameter(Mandatory=$true,ParameterSetName='Export')][ValidateScript({$_ -gt 0})][long]$MaxBytes,
 [Parameter(Mandatory=$true,ParameterSetName='Export')][ValidateScript({$_ -gt 0})][long]$ReserveBytes,
 [Parameter(Mandatory=$true,ParameterSetName='Export')][ValidateRange(1,2147483647)][int]$MaxSeconds
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$clock=[Diagnostics.Stopwatch]::StartNew()
$utf=[Text.UTF8Encoding]::new($false,$true)
# C# 5 hot loop: a full tree can have millions of vector rows. Never collect
# the full export in memory. No external assemblies or script dependencies.
$source42=@'
using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Collections.Generic;
using System.Text;
using System.Globalization;
using System.Threading.Tasks;
using System.Text.RegularExpressions;

public sealed class Size42 {
    sealed class LimitStream : Stream {
        readonly Stream target;
        readonly Size42 owner;
        public LimitStream(Stream output, Size42 engine) {target=output;owner=engine;}
        public override void Write(byte[] b,int start,int count) {
            owner.CheckTime();
            if (count > owner.limit-owner.Bytes) throw new IOException("Export byte limit reached.");
            if (owner.drive!=null && owner.drive.AvailableFreeSpace-count<owner.reserve)
                throw new IOException("Disk reserve would be breached.");
            target.Write(b,start,count);
            owner.Bytes+=count;
        }
        public override void Flush(){target.Flush();}
        public override bool CanWrite {get{return true;}}
        public override bool CanRead {get{return false;}}
        public override bool CanSeek {get{return false;}}
        public override long Length {get{return owner.Bytes;}}
        public override long Position {get{return owner.Bytes;} set{throw new NotSupportedException();}}
        public override int Read(byte[] b,int i,int n){throw new NotSupportedException();}
        public override long Seek(long n,SeekOrigin o){throw new NotSupportedException();}
        public override void SetLength(long n){throw new NotSupportedException();}
    }
    // Each Spot represents one betting history, not a single card realization.
    sealed class Spot {
        public string kind;
        public int street;
        public Dictionary<string,Spot> edges=new Dictionary<string,Spot>(StringComparer.Ordinal);
        public Spot(string k,int s){kind=k;street=s;}
        public Spot Add(string token,string k,int s) {
            Spot next;
            if (!edges.TryGetValue(token,out next)) edges.Add(token,next=new Spot(k,s));
            Require(next.kind==k && next.street==s,"Conflicting schematic branch.");
            return next;
        }
    }
    readonly Spot root=new Spot("OOP_DEC",0);
    readonly List<string> deck=new List<string>();
    readonly Stopwatch clock;
    readonly int seconds,cap;
    readonly long limit,reserve;
    readonly DriveInfo drive;
    readonly UTF8Encoding utf=new UTF8Encoding(false,true);
    readonly long[] expected=new long[8],seen=new long[8];
    static readonly CultureInfo inv=CultureInfo.InvariantCulture;
    int maximum;
    double lastProgress;
    Process proc;
    Stream gzip;
    Func<string,string[]> fake;
    public long Bytes {get;private set;}
    public long RawBytes {get;private set;}
    public long Commands {get;private set;}
    public long[] Counts {get{return (long[])seen.Clone();}}
    public long[] Planned {get{return (long[])expected.Clone();}}
    static void Require(bool ok,string reason){if(!ok)throw new InvalidDataException(reason);}
    public Size42(string[] lines,int stack,Stopwatch time,int secondsLimit,long maxBytes,long freeBytes,DriveInfo disk) {
        clock=time;seconds=secondsLimit;limit=maxBytes;reserve=freeBytes;drive=disk;cap=stack;
        foreach(char rank in "23456789TJQKA") foreach(char suit in "cdhs") deck.Add(rank.ToString()+suit);
        Require(lines.Length>0 && stack>0,"Empty schematic.");
        foreach(string line in lines) AddLine(line);
        Complete(root,false,false,0);
        Count(root,1);
        Require(expected[2]>0 && expected[3]>0 && expected[4]>0 && expected[5]>0,"Missing later-street decisions.");
    }
    void CheckTime(){
        if(clock.Elapsed.TotalSeconds>=seconds)throw new TimeoutException("Wall time limit reached.");
    }
    // Reconstruct explicit aggressive edges plus implicit checks/calls/folds.
    // A matched all-in ends betting. A check does not reset a cumulative amount.
    void AddLine(string line) {
        Require(Regex.IsMatch(line,@"\A(?:0|[1-9]\d*)(?: (?:0|[1-9]\d*))*\z"),"Bad line.");
        Spot p=root;
        int high=0,delta=0;
        bool first=true;
        foreach(string token in line.Split(' ')) {
            int n=int.Parse(token,inv);
            Require(p.street<3 && high<cap && n>=high && n<=cap,"Bad cumulative commitment.");
            if(n>high || first){
                if(n>high){
                    Require(n==cap || n-high>=delta,"Short raise.");
                    delta=n-high;
                }
                p=p.Add(n==high?"c":"b"+token,p.kind=="OOP_DEC"?"IP_DEC":"OOP_DEC",p.street);
                first=false;
            }else{
                Require(p.street<2,"Line continues after river closure.");
                p=p.Add("c","SPLIT_NODE",p.street);
                p=p.Add("?","OOP_DEC",p.street+1);
                first=true;delta=0;
            }
            high=n;maximum=Math.Max(maximum,n);
        }
        Require(high>0 && !first && delta>0,"Line must end with a wager.");
    }
    void Complete(Spot p,bool facing,bool checkedTo,int high){
        if(p.kind=="END_NODE")return;
        if(p.kind=="SPLIT_NODE"){
            Complete(p.Add("?","OOP_DEC",p.street+1),false,false,high);return;
        }
        if(facing)p.Add("f","END_NODE",p.street);
        bool closing=facing || checkedTo;
        p.Add("c",!closing?"IP_DEC":(p.street==2 || high==cap?"END_NODE":"SPLIT_NODE"),p.street);
        foreach(var pair in p.edges){
            bool bet=pair.Key[0]=='b';
            Complete(pair.Value,bet,!closing && !bet,bet?int.Parse(pair.Key.Substring(1),inv):high);
        }
    }
    static int Slot(Spot p){return p.kind=="SPLIT_NODE"?6+p.street:2*p.street+(p.kind=="IP_DEC"?1:0);}
    void Count(Spot p,long ways){
        if(p.kind=="END_NODE")return;
        checked{
            expected[Slot(p)]+=ways;
            if(p.kind=="SPLIT_NODE") ways*=deck.Count-3-p.street;
            foreach(var e in p.edges)Count(e.Value,ways);
        }
    }
    string[] Query(string cmd){
        CheckTime();Commands++;
        if(fake!=null)return fake(cmd);
        proc.StandardInput.WriteLine(cmd);
        List<string> rows=new List<string>();
        while(true){
            CheckTime();
            Task<string> task=proc.StandardOutput.ReadLineAsync();
            while(!task.Wait(200)) CheckTime();
            string line=task.Result;
            Require(line!=null,"Pio exited: "+cmd);
            line=line.Trim();
            if(line=="END"){
                if(rows.Count==0 && cmd=="set_end_string END")continue;
                Require(rows.Count>0,"Empty reply: "+cmd);
                return rows.ToArray();
            }
            Require(line.Length<262144 && rows.Count<8192 && !line.StartsWith("ERROR") &&
                !line.Contains("_ERROR") && !line.StartsWith("SOLVER:"),"UPI failure: "+cmd);
            if(line.Length>0)rows.Add(line);
        }
    }
    static string Quote(string s){
        foreach(char c in s)Require(c>=32 && c<127,"Unexpected UPI control or non-ASCII data.");
        return "\""+s.Replace("\\","\\\\").Replace("\"","\\\"")+"\"";
    }
    static string Strings(IEnumerable<string> strings) {
        StringBuilder b=new StringBuilder("[");
        foreach(string s in strings){if(b.Length>1)b.Append(',');b.Append(Quote(s));}
        return b.Append(']').ToString();
    }
    void Write(string json){
        CheckTime();
        byte[] bytes=utf.GetBytes(json+"\n");
        gzip.Write(bytes,0,bytes.Length);RawBytes+=bytes.Length;
        if(fake==null && clock.Elapsed.TotalSeconds-lastProgress>=30){
            lastProgress=clock.Elapsed.TotalSeconds;
            Console.Error.WriteLine("Size42 pending: {0:N1}s, {1} compressed bytes, seen {2}, planned {3}",
                lastProgress,Bytes,string.Join(",",seen),string.Join(",",expected));
        }
    }
    static double[] Vector(string row,int kind,double[] weights){
        string[] fields=row.Split(new[]{' '},StringSplitOptions.RemoveEmptyEntries);
        Require(fields.Length==1326,"Wrong vector length.");
        double[] values=new double[1326];
        for(int i=0;i<1326;i++){
            string t=fields[i];
            if(kind==2 && weights[i]==0){
                string special=t.TrimStart('+','-').ToLowerInvariant();
                if(special=="nan" || special=="inf" || special=="infinity")continue;
            }
            double x;
            Require(double.TryParse(t,NumberStyles.Float,inv,out x) && !double.IsNaN(x) && !double.IsInfinity(x)
                && (kind==2 || (x>=0 && (kind==1 || x<=1))),"Invalid UPI vector value.");
            values[i]=x;
        }
        return values;
    }
    string Range(string side,string id){
        string[] rows=Query("show_range "+side+" "+id);
        Require(rows.Length==1,"Range row count.");Vector(rows[0],0,null);return Quote(rows[0]);
    }
    string[] EV(string actor,string id){
        string[] rows=Query("calc_ev "+actor+" "+id);
        Require(rows.Length==2,"EV row count.");
        double[] weights=Vector(rows[1],1,null);
        Vector(rows[0],2,weights);
        return new[]{Quote(rows[0]),Quote(rows[1])};
    }
    // One validated pair for one exact action path, never stored on shared Spot nodes.
    sealed class EvPair {
        readonly string path,first,second;
        readonly string[] a,b;
        public EvPair(Size42 owner,string id,string actor,string other){
            path=id;first=actor;second=other;
            a=owner.EV(actor,id);b=owner.EV(other,id);
        }
        public void Append(StringBuilder json,string id,string actor,string other,bool inherited){
            Require(path==id && (inherited ? second==actor && first==other : first==actor && second==other),
                "EV path or seat mismatch: "+id);
            string[] own=inherited?b:a,opp=inherited?a:b;
            json.Append(",\"ev\":").Append(own[0]).Append(",\"matchups\":").Append(own[1])
                .Append(",\"opponentEV\":").Append(opp[0]).Append(",\"opponentMatchups\":").Append(opp[1]);
        }
    }
    static string Strip(string s){return s.Replace(" ","");}
    static void Validate(string[] info,int i,string id,string board,Spot p){
        Require(info[i]==id && info[i+1]==p.kind && Strip(info[i+2])==board &&
            info[i+5].StartsWith("flags:") && !info[i+5].Contains("INCOMPLETE_TREE"),"Unexpected or incomplete node: "+id);
        if(p.kind!="SPLIT_NODE"){
            int n=p.edges.Count;
            Require(info[i+4]==n.ToString(inv)+" children" || (n==1 && info[i+4]=="1 child"),"Child count: "+id);
        }
    }
    void Visit(Spot p,string id,string board,bool inspect,EvPair inherited=null) {
        CheckTime();
        bool decision=p.kind=="IP_DEC" || p.kind=="OOP_DEC";
        Require((inherited!=null)==(decision && !inspect),"Unexpected EV handoff: "+id);
        if(p.kind=="END_NODE")return;
        if(p.kind=="SPLIT_NODE"){
            List<string> cards=new List<string>();
            foreach(string card in deck)if(!board.Contains(card))cards.Add(card);
            Require(cards.Count==deck.Count-board.Length/2,"Duplicate board card.");
            Write("{\"type\":\"chance\",\"id\":"+Quote(id)+",\"board\":"+Quote(board)+",\"cards\":"+Strings(cards)+"}");
            seen[Slot(p)]++;
            foreach(string card in cards)Visit(p.edges["?"],id+":"+card,board+card,true);
            return;
        }
        if(inspect){
            string[] node=Query("show_node "+id);
            Require(node.Length==6,"Missing node: "+id);
            Validate(node,0,id,board,p);
        }
        string[] meta=Query("show_children "+id);
        int n=p.edges.Count;
        Require(meta.Length==7*n,"Wrong child metadata: "+id);
        var keys=new HashSet<string>(StringComparer.Ordinal);
        string[] ids=new string[n]; Spot[] next=new Spot[n];
        for(int j=0;j<n;j++){
            int k=j*7;
            string child=meta[k+1];
            Require(meta[k]=="child "+j+":" && child.StartsWith(id+":",StringComparison.Ordinal),"Wrong child path: "+id);
            string action=child.Substring(id.Length+1);
            Require(keys.Add(action) && p.edges.TryGetValue(action,out next[j]),"Duplicate or extra child: "+child);
            Validate(meta,k+1,child,board,next[j]);
            ids[j]=child;
        }
        string actor=p.kind=="OOP_DEC"?"OOP":"IP", other=actor=="IP"?"OOP":"IP";
        string[] strategy=Query("show_strategy "+id);
        Require(strategy.Length==n,"Strategy action count: "+id);
        foreach(string row in strategy)Vector(row,0,null);
        StringBuilder json=new StringBuilder();
        json.Append("{\"type\":\"decision\",\"id\":").Append(Quote(id)).Append(",\"actor\":").Append(Quote(actor))
            .Append(",\"board\":").Append(Quote(board)).Append(",\"children\":").Append(Strings(meta))
            .Append(",\"childIds\":").Append(Strings(ids)).Append(",\"strategy\":").Append(Strings(strategy))
            .Append(",\"ip\":").Append(Range("IP",id)).Append(",\"oop\":").Append(Range("OOP",id));
        (inherited??new EvPair(this,id,actor,other)).Append(json,id,actor,other,inherited!=null);
        inherited=null;
        json.Append(",\"actions\":[");
        EvPair[] direct=new EvPair[n];
        for(int j=0;j<n;j++){
            if(j>0)json.Append(',');
            json.Append("{\"id\":").Append(Quote(ids[j]));
            var pair=new EvPair(this,ids[j],actor,other);
            pair.Append(json,ids[j],actor,other,false);
            json.Append('}');
            if(next[j].kind=="IP_DEC" || next[j].kind=="OOP_DEC")direct[j]=pair;
        }
        Write(json.Append("]}").ToString());
        seen[Slot(p)]++;
        for(int j=0;j<n;j++){
            EvPair child=direct[j];direct[j]=null;
            Visit(next[j],ids[j],board,false,child);
        }
    }
    void Export(Stream file,string board,string header){
        using(var stream=new GZipStream(new LimitStream(file,this),CompressionLevel.Fastest,true)){
            gzip=stream;
            Write(header);
            Visit(root,"r:0",board,true);
            for(int i=0;i<8;i++)Require(seen[i]==expected[i],"Incomplete coverage.");
            Write("{\"type\":\"complete\",\"counts\":["+string.Join(",",seen)+"]}");
        }
        CheckTime();
    }
    public void Run(Process reader,string tree,string board,string hands,string pot,string header,Stream output){
        Require(reader!=null && drive!=null && deck.Count==52 && fake==null,"Not a live reader.");
        proc=reader;
        string[] hello=Query("set_end_string END");
        Require(Array.IndexOf(hello,"set_end_string ok!")>=0 && Array.IndexOf(Query("is_ready"),"is_ready ok!")>=0,
            "UPI handshake failed.");
        Require(Regex.IsMatch(string.Join(" ",hello)+" "+string.Join(" ",Query("show_version")),@"PioSOLVER[- ]edge\s+3\.9\.1\b"),"Wrong Pio version.");
        Require(Regex.Replace(string.Join(" ",Query("show_hand_order")),@"\s+"," ")==hands,"Hand order mismatch.");
        Require(Array.IndexOf(Query("load_tree \""+tree+"\" fast"),"load_tree ok!")>=0,"Full save load failed.");
        string[] r=Query("show_node r");
        Require(r.Length==6 && r[0]=="r" && r[1]=="ROOT" && Strip(r[2])==board && !r[5].Contains("INCOMPLETE_TREE"),"Invalid full root.");
        int reported=int.Parse(string.Join("",Query("show_effective_stack")),inv);
        Require(reported==cap || (reported==maximum && maximum<cap),"Stack mismatch.");
        string[] first=Query("show_node r:0");
        Require(first.Length==6 && first[3]=="0 0 "+pot,"Wrong starting pot.");
        Export(output,board,header);
    }
    // Mock UPI for one artificial schematic: check-through to river, OOP can
    // bet 10, IP can raise to 20. No Process or filesystem in this mode.
    static string V(string token){return string.Join(" ",new string[1327]).Replace(" ",token+" ").Trim();}
    static string[] Mock(string query){
        string[] args=query.Split(' ');string id=args[args.Length-1];
        string board="2c3c4c",tail="";
        foreach(string t in id.Substring(3).Split(':')) {
            if(t.Length==2 && t[1]=='c') {board+=t;tail="";}
            else if(t!="")tail+=":"+t;
        }
        if(args[0]=="calc_ev")return new[]{V(args[1]=="OOP"?"-1.00000001":"2.125"),V("1")};
        if(args[0]=="show_range")return new[]{V("1")};
        bool river=board.Length==10;
        int count=river?(tail==""?2:tail==":b10"?3:tail==":b10:b20"?2:1):1;
        if(args[0]=="show_strategy"){
            string[] values=new string[count];
            for(int i=0;i<count;i++) values[i]=V(i==0?"1":"0");
            return values;
        }
        if(args[0]=="show_node")return new[]{id,"OOP_DEC",board,"0 0 20",count+" children","flags:"};
        Require(args[0]=="show_children","Unexpected mock command.");
        var meta=new List<string>();
        Action<string,string,int> add=(token,type,n)=>meta.AddRange(new[]{
            "child "+(meta.Count/7)+":",id+":"+token,type,board,"0 0 20",n+" children","flags:"});
        if(tail==""){
            add("c","IP_DEC",1);
            if(river)add("b10","IP_DEC",3);
        }else if(tail==":c")add("c",river?"END_NODE":"SPLIT_NODE",0);
        else{
            add("f","END_NODE",0);add("c","END_NODE",0);
            if(tail==":b10")add("b20","OOP_DEC",2);
        }
        return meta.ToArray();
    }
    static Size42 Fixture(long size,int seconds){
        var t=new Size42(new[]{"0 0 0 0 10 20"},100,Stopwatch.StartNew(),seconds,size,0,null);
        Require(string.Join(",",t.Planned)=="1,1,49,49,4704,4704,1,49","Full deck counts.");
        // Five-card toy universe for a complete, small round-trip, not a flag
        // available to real exports. Real Run requires 52 cards and a process.
        t.deck.Clear();t.deck.AddRange(new[]{"2c","3c","4c","5c","6c"});
        Array.Clear(t.expected,0,t.expected.Length);t.Count(t.root,1);t.fake=Mock;
        return t;
    }
    public static byte[] Synthetic(){
        foreach(string fault in new[]{"time","space","extra","ev","missing","order"}){
            var z=Fixture(fault=="space"?1:10000000,fault=="time"?0:30);
            z.fake=delegate(string q){
                string[] answer=Mock(q);
                if(q=="show_children r:0"){
                    if(fault=="extra")answer[1]="r:0:b555";
                    if(fault=="missing")return new string[0];
                    if(fault=="order")answer[0]="child 1:";
                }
                if(fault=="ev" && q.StartsWith("calc_ev "))answer[0]=V("nan");
                return answer;
            };
            bool rejected=false;
            try{using(var mem=new MemoryStream())z.Export(mem,"2c3c4c","{}");}
            catch(InvalidDataException){if(fault!="time" && fault!="space")rejected=true;}
            catch(IOException){if(fault=="space")rejected=true;}
            catch(TimeoutException){if(fault=="time")rejected=true;}
            Require(rejected,"Synthetic failure not detected: "+fault);
        }
        var test=Fixture(10000000,30);
        using(var mem=new MemoryStream()){
            test.Export(mem,"2c3c4c","{\"type\":\"header\",\"synthetic\":true}");
            Require(test.Bytes==mem.Length && test.RawBytes>mem.Length,"Bad byte count.");
            return mem.ToArray();
        }
    }
}
'@
if (!('Size42' -as [type])) { Add-Type -TypeDefinition $source42 -Language CSharp }
if ($SelfTest) {
    $bytes=[Size42]::Synthetic()
    $mem=[IO.MemoryStream]::new($bytes)
    $gz=[IO.Compression.GZipStream]::new($mem,[IO.Compression.CompressionMode]::Decompress)
    $reader=[IO.StreamReader]::new($gz,$utf)
    try {
        $rows=@()
        while ($null -ne ($line=$reader.ReadLine())) { $rows+=($line|ConvertFrom-Json) }
        if ($rows.Count -ne 19 -or $rows[0].type -cne 'header' -or $rows[-1].type -cne 'complete' -or
            ($rows[-1].counts -join ',') -cne '1,1,2,2,4,4,1,2') { throw 'Synthetic stream coverage failed.' }
        $decisions=@($rows|Where-Object type -eq 'decision')
        if ($decisions.Count -ne 14 -or @($decisions.id|Sort-Object -Unique).Count -ne 14) { throw 'Duplicate decision.' }
        foreach ($row in $decisions) {
            $expected=if ($row.actor -ceq 'OOP') {'-1.00000001'} else {'2.125'}
            if ($row.ev.Split(' ')[0] -cne $expected -or $row.opponentEV -ceq $row.ev -or
                $row.strategy.Count -ne $row.actions.Count -or $row.ip.Split(' ').Count -ne 1326 -or
                $row.oop.Split(' ').Count -ne 1326) { throw 'Synthetic payload mismatch.' }
        }
        [ordered]@{synthetic=$true;passed=$true;decisions=$decisions.Count;chances=3;negativeTests=6;toyGzipBytes=$bytes.Length} | ConvertTo-Json -Compress
    } finally { $reader.Dispose();$gz.Dispose();$mem.Dispose() }
    return
}

# Scope, locking and signed receipt checks follow the archived V41 reader.
function Assert-Time42 {
 if ($clock.Elapsed.TotalSeconds -ge $MaxSeconds) { throw 'Wall time limit reached.' }
}
if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT -or ![Environment]::Is64BitProcess) { throw 'Use 64-bit Windows PowerShell on the PC with the existing save.' }
if ($Id -cnotmatch '\A(?:HU100_LIMP_(?:CHECK|ISO350_CALL)|LIVE28_[0-9A-F]{24})_((?:[2-9TJQKA][cdhs]){3})\z') { throw 'Invalid saved-tree ID.' }
$board=$Matches[1]
$live=$Id.StartsWith('LIVE28_')
$docs=[Environment]::GetFolderPath('MyDocuments')
if (!$docs) { throw 'Documents folder unavailable.' }
$allowed=if ($live) { Join-Path $docs "Perplexity\Pyramid\Live28\$Id" } else { Join-Path $docs 'Perplexity\HU-Limp-75' }
$Folder=(Get-Item -LiteralPath $allowed).FullName.TrimEnd('\')
if ($Folder -ne $allowed -or $Folder -match '[\x00-\x1f"]') { throw 'Use the dedicated save folder for this ID.' }
$dir=[IO.DirectoryInfo]::new($Folder)
while ($dir.FullName.TrimEnd('\') -ne $docs.TrimEnd('\')) {
 if ($dir.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked save folder is not supported.' }
 $dir=$dir.Parent
}
$Solver=(Get-Item -LiteralPath $Solver).FullName
if ([IO.Path]::GetFileName($Solver) -ine 'PioSOLVER3-edge.exe') { throw 'Pio Edge 3.9.1 required.' }
if (@([regex]::Matches($board,'..')|ForEach-Object Value|Sort-Object -Unique).Count -ne 3) { throw 'Duplicate flop card.' }
$OutputPath=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath)
$OutputPath=[IO.Path]::GetFullPath($OutputPath)
if ($OutputPath -notmatch '\A[A-Za-z]:\\[^:"]+\.jsonl\.gz\z' -or
    $OutputPath.StartsWith($Folder+'\',[StringComparison]::OrdinalIgnoreCase) -or
    (Test-Path -LiteralPath $OutputPath)) { throw 'Use a new local .jsonl.gz file outside the save folder.' }
$parent=[IO.DirectoryInfo]::new([IO.Path]::GetDirectoryName($OutputPath))
while ($null -ne $parent) {
 if (!$parent.Exists -or ($parent.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Use an existing unlinked destination directory.' }
 $parent=$parent.Parent
}
$drive=[IO.DriveInfo]::new([IO.Path]::GetPathRoot($OutputPath))
if ($drive.DriveType -ne [IO.DriveType]::Fixed -or $drive.AvailableFreeSpace -le $ReserveBytes) { throw 'Insufficient local destination space.' }
Assert-Time42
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
 try {
  $stream.Position=0; $block=[byte[]]::new(1048576)
  while (($got=$stream.Read($block,0,$block.Length)) -gt 0) {
   Assert-Time42
   [void]$sha.TransformBlock($block,0,$got,$block,0)
  }
  [void]$sha.TransformFinalBlock($block,0,0)
  return [BitConverter]::ToString($sha.Hash).Replace('-','')
 }
 finally { $sha.Dispose(); $stream.Position=0 }
}
function Assert-Idle {
 if (@(Get-Process | Where-Object { $_.ProcessName -like 'PioSOLVER*' }).Count) { throw 'Busy: PioSOLVER already running.' }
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
 $script:rawModel42=$text.Substring(9,$cut-9)
 $script:receipt42=$d
 $x=$text | ConvertFrom-Json
 $m=$x.model
 if ($x.signature -cne $d.signature -or ($m.spot+'_'+$m.board) -cne $Id -or
     $m.settings.saveTree -isnot [bool] -or !$m.settings.saveTree -or $m.pot -le 0 -or $m.stack -le 0 -or
     $m.ip.Count -ne 1326 -or $m.oop.Count -ne 1326 -or $x.handOrder.Count -ne 1326 -or
     $x.root[0] -cne 'r:0' -or $x.root[1] -cne 'OOP_DEC' -or ($x.root[2] -replace '\s','') -cne $board -or
     $x.root[3] -cne "0 0 $($m.pot)") { throw 'Invalid saved model or root.' }
 foreach ($key in 'iterations','accuracyReached','exploitChips','exploitPct') {
  if ($null -eq $x.stats.$key -or $x.stats.$key -cne $d.stats.$key) { throw 'Receipt statistics mismatch.' }
 }
 $s=$x.stats
 if ($s.accuracyReached -isnot [bool] -or !$s.accuracyReached -or $s.iterations -le 0 -or
     $s.exploitChips -lt 0 -or $s.exploitPct -lt 0 -or $s.exploitPct -gt $m.settings.accuracyPct -or
     [math]::Abs(100*$s.exploitChips/$m.pot-$s.exploitPct) -gt 0.0000001) { throw 'Incomplete solve or accuracy mismatch.' }
 $full=Hold $tree
 if ($full.Length -le 0) { throw 'No full tree.' }
 if ($live) {
  $manifest=Hold (Join-Path $Folder 'manifest.json')
  if ($manifest.Length -gt 20MB -or (Hash-Stream $manifest) -cne $d.manifestHash -or $x.manifestHash -cne $d.manifestHash) { throw 'Saved manifest hash mismatch.' }
  $spec=[IO.File]::ReadAllText((Join-Path $Folder 'manifest.json'),$utf) | ConvertFrom-Json
  foreach ($field in 'spot','board','pot','stack','ip','oop','lines') {
   if ((ConvertTo-Json -InputObject $m.$field -Compress) -cne (ConvertTo-Json -InputObject $spec.$field -Compress)) { throw 'Saved manifest model mismatch.' }
  }
  foreach ($field in 'rakeFraction','rakeCap','accuracyPct','threads','maxMemoryMB','reserveMB','maxSeconds','algorithm') {
   if ($m.settings.$field -cne $spec.$field) { throw 'Saved settings mismatch.' }
  }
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

$stage=$OutputPath+'.'+[guid]::NewGuid().ToString('N')+'.part'
$file=$null
$created=$false
$published=$false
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
 Assert-Time42
 $engine=[Size42]::new([string[]]$record.model.lines,[int]$record.model.stack,$clock,$MaxSeconds,$MaxBytes,$ReserveBytes,$drive)
 $info=[ordered]@{
  type='header';format='PyramidSize42/1';id=$Id;board=$board;handOrder=$record.handOrder
  stats=$record.stats;signature=$receipt42.signature;resultHash=$receipt42.resultHash;treeHash=$receipt42.treeHash
  countOrder=@('flopOOP','flopIP','turnOOP','turnIP','riverOOP','riverIP','turnChance','riverChance')
  planned=$engine.Planned
 }
 $header=($info | ConvertTo-Json -Compress -Depth 8)
 $header=$header.Substring(0,$header.Length-1)+',"model":'+$rawModel42+'}'
 if ($header -match '[\r\n]') { throw 'Unexpected multiline export header.' }
 [Console]::Error.WriteLine('Size42 planned [flop OOP/IP, turn OOP/IP, river OOP/IP, turn/river chance] '+($engine.Planned -join ','))
 $file=[IO.File]::Open($stage,'CreateNew','Write','None')
 $created=$true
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
 $exportStart=$clock.Elapsed.TotalSeconds
 $engine.Run($proc,$tree,$board,($record.handOrder -join ' '),[string]$record.model.pot,$header,$file)
 $file.Flush($true)
 if ($file.Length -ne $engine.Bytes -or !$engine.Bytes) { throw 'Compressed byte verification failed.' }
 $file.Dispose();$file=$null
 $exportSeconds=$clock.Elapsed.TotalSeconds-$exportStart
 Assert-Time42
 if ($drive.AvailableFreeSpace -lt $ReserveBytes) { throw 'Destination reserve no longer available.' }
 [IO.File]::Move($stage,$OutputPath)
 $published=$true
 $report=[ordered]@{
  complete=$true;id=$Id;output=$OutputPath;sourceCfrBytes=[IO.FileInfo]::new($tree).Length
  compressedBytes=$engine.Bytes;jsonlBytes=$engine.RawBytes;exportSeconds=$exportSeconds
  elapsedSeconds=$clock.Elapsed.TotalSeconds;commands=$engine.Commands;countOrder=$info.countOrder;counts=$engine.Counts
 }
} finally {
 try {
  if ($started -and !$proc.HasExited) {
   try { $proc.StandardInput.WriteLine('exit') } catch {}
   if (!$proc.WaitForExit(3000)) { $proc.Kill();[void]$proc.WaitForExit(3000) }
  }
 } finally {
  try {
   if ($null -ne $proc) { $proc.Dispose() }
   if ($null -ne $file) { $file.Dispose() }
   if ($created -and !$published -and [IO.File]::Exists($stage)) { [IO.File]::Delete($stage) }
  } finally {
   foreach ($stream in $streams) { $stream.Dispose() }
   if ($owned) { $mutex.ReleaseMutex() }
   $mutex.Dispose()
  }
 }
}
$report | ConvertTo-Json -Compress -Depth 4
