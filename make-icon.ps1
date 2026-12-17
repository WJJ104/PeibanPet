$path = Join-Path $PSScriptRoot "build\icon.png"
$W = 256
$rowBytes = 1 + $W * 4
$raw = New-Object 'byte[]' ($W * $rowBytes)

function SetPx($x, $y, $r, $g, $b, $a) {
  if ($x -lt 0 -or $x -ge 256 -or $y -lt 0 -or $y -ge 256) { return }
  $i = $y * $rowBytes + 1 + $x * 4
  $raw[$i] = $r; $raw[$i+1] = $g; $raw[$i+2] = $b; $raw[$i+3] = $a
}
function InTri($px, $py, $ax, $ay, $bx, $by, $cx, $cy) {
  $d1 = ($px-$bx)*($ay-$by) - ($ax-$bx)*($py-$by)
  $d2 = ($px-$cx)*($by-$cy) - ($bx-$cx)*($py-$cy)
  $d3 = ($px-$ax)*($cy-$ay) - ($cx-$ax)*($py-$ay)
  return ((($d1 -ge 0) -and ($d2 -ge 0) -and ($d3 -ge 0)) -or (($d1 -le 0) -and ($d2 -le 0) -and ($d3 -le 0)))
}
function FillCircle($cx, $cy, $rad, $r, $g, $b) {
  for ($y=$cy-$rad; $y -le $cy+$rad; $y++) {
    for ($x=$cx-$rad; $x -le $cx+$rad; $x++) {
      if (($x-$cx)*($x-$cx) + ($y-$cy)*($y-$cy) -le $rad*$rad) { SetPx $x $y $r $g $b 255 }
    }
  }
}
function Append-U32($list, $v) {
  $list.Add([byte](($v -shr 24) -band 255))
  $list.Add([byte](($v -shr 16) -band 255))
  $list.Add([byte](($v -shr 8) -band 255))
  $list.Add([byte]($v -band 255))
}

for ($y=70; $y -le 225; $y++) {
  for ($x=45; $x -le 210; $x++) {
    $v = (($x-128)*($x-128))/(80*80) + (($y-148)*($y-148))/(76*76)
    if ($v -le 1) { SetPx $x $y 255 165 0 255 }
  }
}
for ($y=20; $y -le 105; $y++) {
  for ($x=55; $x -le 120; $x++) { if (InTri $x $y 58 100 70 22 116 82) { SetPx $x $y 255 165 0 255 } }
  for ($x=136; $x -le 201; $x++) { if (InTri $x $y 198 100 186 22 140 82) { SetPx $x $y 255 165 0 255 } }
}
FillCircle 94 136 17 255 255 255
FillCircle 162 136 17 255 255 255
FillCircle 96 139 8 70 50 40
FillCircle 164 139 8 70 50 40
FillCircle 74 169 12 255 155 155
FillCircle 182 169 12 255 155 155
FillCircle 129 168 8 228 103 91
for ($x=112; $x -le 146; $x++) {
  $t = ($x-129)/19
  $yy = [int](178 + 9*$t*$t)
  SetPx $x $yy 90 60 45 255
  SetPx $x ($yy+1) 90 60 45 255
}

$idatLen = $raw.Length + 5 * 5 + 6
$idat = New-Object 'byte[]' $idatLen
$idat[0] = 0x78
$idat[1] = 0x01
$pos = 2
$offset = 0
while ($offset -lt $raw.Length) {
  $len = [Math]::Min(65535, $raw.Length - $offset)
  $last = if ($offset + $len -ge $raw.Length) { 1 } else { 0 }
  $idat[$pos] = [byte]$last; $pos++
  $idat[$pos] = [byte]($len -band 255); $pos++
  $idat[$pos] = [byte](($len -shr 8) -band 255); $pos++
  $nlen = (-bnot $len) -band 65535
  $idat[$pos] = [byte]($nlen -band 255); $pos++
  $idat[$pos] = [byte](($nlen -shr 8) -band 255); $pos++
  [Array]::Copy($raw, $offset, $idat, $pos, $len)
  $pos += $len
  $offset += $len
}
$a1 = 1
$b1 = 0
foreach ($byte in $raw) {
  $a1 = ($a1 + $byte) % 65521
  $b1 = ($b1 + $a1) % 65521
}
$adler = ($b1 -shl 16) -bor $a1
$idat[$pos] = [byte](($adler -shr 24) -band 255); $pos++
$idat[$pos] = [byte](($adler -shr 16) -band 255); $pos++
$idat[$pos] = [byte](($adler -shr 8) -band 255); $pos++
$idat[$pos] = [byte]($adler -band 255); $pos++

$crcTable = New-Object 'uint32[]' 256
for ($i=0; $i -lt 256; $i++) {
  $c = [uint32]$i
  for ($k=0; $k -lt 8; $k++) {
    if (($c -band 1) -ne 0) { $c = [uint32]([uint32]3988292384 -bxor ($c -shr 1)) } else { $c = $c -shr 1 }
  }
  $crcTable[$i] = $c
}
function Get-Crc([byte[]]$data) {
  $crc = [uint32]4294967295
  for ($i=0; $i -lt $data.Length; $i++) {
    $idx = [int](($crc -bxor [uint32]$data[$i]) -band 255)
    $crc = [uint32](($crc -shr 8) -bxor $crcTable[$idx])
  }
  return [uint32]($crc -bxor [uint32]4294967295)
}

$chunks = New-Object System.Collections.Generic.List[byte]
$chunks.AddRange([byte[]]@(137,80,78,71,13,10,26,10))
$ihdrData = New-Object 'byte[]' 13
$ihdrData[0] = 0; $ihdrData[1] = 0; $ihdrData[2] = 1; $ihdrData[3] = 0
$ihdrData[4] = 0; $ihdrData[5] = 0; $ihdrData[6] = 1; $ihdrData[7] = 0
$ihdrData[8] = 8; $ihdrData[9] = 6; $ihdrData[10] = 0; $ihdrData[11] = 0; $ihdrData[12] = 0
foreach ($ch in @(@('IHDR',$ihdrData), @('IDAT',$idat), @('IEND',[byte[]]@()))) {
  $type = [System.Text.Encoding]::ASCII.GetBytes($ch[0])
  $data = $ch[1]
  $crcInput = New-Object 'byte[]' ($type.Length + $data.Length)
  [Array]::Copy($type, 0, $crcInput, 0, $type.Length)
  [Array]::Copy($data, 0, $crcInput, $type.Length, $data.Length)
  Append-U32 $chunks $data.Length
  $chunks.AddRange($type)
  $chunks.AddRange($data)
  Append-U32 $chunks (Get-Crc $crcInput)
}
[System.IO.File]::WriteAllBytes($path, $chunks.ToArray())
Get-Item $path | Select-Object FullName, Length
