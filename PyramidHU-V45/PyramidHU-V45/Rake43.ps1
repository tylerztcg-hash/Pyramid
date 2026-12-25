function Confirm-Rake43([string]$board43,[int]$pot43,[decimal]$fraction43,[int]$cap43,[string]$protect44='') {
    $active43 = $fraction43 -gt 0
    # A check-down is present in every supported tree. Use the engine's
    # terminal payoffs, not a copy of the requested settings.
    $deck43 = @(foreach ($rank43 in '23456789TJQKA'.ToCharArray()) {
        foreach ($suit43 in 'cdhs'.ToCharArray()) {
            $card43 = [string]$rank43 + $suit43
            if (!$board43.Contains($card43) -and !$protect44.Contains($card43)) { $card43 }
        }
    })
    $node43 = "r:0:c:c:$($deck43[0]):c:c:$($deck43[1]):c:c"
    $info43 = @(Query "show_node $node43")
    $flags43 = @($info43 -match '^flags:')
    if ($flags43.Count -ne 1 -or (($flags43[0] -match '\bRAKE_ON\b') -ne $active43)) { throw "Rake flag mismatch. Solve blocked. $flags43" }
    $net43 = Measure-Terminal43 $node43
    $want43 = $pot43 - [math]::Min([decimal]$cap43,($fraction43 * $pot43))
    if ([math]::Abs($net43 - [double]$want43) -gt 0.01) { throw "Rake payoff mismatch: expected $want43, observed $net43. Solve blocked." }
}
function Measure-Terminal43([string]$id43) {
    $culture43 = [Globalization.CultureInfo]::InvariantCulture
    $sum43 = 0.0
    foreach ($seat43 in 'OOP','IP') {
        $row43 = @(Query "calc_ev $seat43 $id43")
        if ($row43.Count -ne 2) { throw 'Rake probe missing vectors.' }
        $ev43 = $row43[0].Trim() -split '\s+'
        $match43 = $row43[1].Trim() -split '\s+'
        if ($ev43.Count -ne 1326 -or $match43.Count -ne 1326) { throw 'Rake probe incomplete vectors.' }
        $den43 = 0.0; $num43 = 0.0
        for ($i43=0; $i43 -lt 1326; $i43++) {
            $weight43 = [double]::Parse($match43[$i43],$culture43)
            if ($weight43 -eq 0) { continue }
            if ($weight43 -lt 0) { throw 'Invalid matchup weight.' }
            $den43 += $weight43
            $num43 += $weight43 * [double]::Parse($ev43[$i43],$culture43)
        }
        if ($den43 -le 0) { throw 'No joint reach for rake probe.' }
        $sum43 += $num43 / $den43
    }
    if ([double]::IsNaN($sum43) -or [double]::IsInfinity($sum43)) { throw 'Invalid rake readback.' }
    return $sum43
}
