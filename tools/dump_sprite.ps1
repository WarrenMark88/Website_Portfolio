# Prints a character map of one 16x32 frame per direction from Warren.png,
# plus the colour behind each character. Used to design the bike sprite.
Add-Type -AssemblyName System.Drawing
$sheet = [System.Drawing.Bitmap]::FromFile((Join-Path $PSScriptRoot "..\PortfolioProject\Warren.png"))
$symbols = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
$palette = @{}
foreach ($row in 0..3) {
    Write-Output "=== ROW $row (0=DOWN 1=UP 2=LEFT 3=RIGHT), column 0 ==="
    for ($y = 8; $y -lt 32; $y++) {
        $line = ""
        for ($x = 0; $x -lt 16; $x++) {
            $p = $sheet.GetPixel($x, $row * 32 + $y)
            if ($p.A -lt 128) { $line += "."; continue }
            $key = "{0:X2}{1:X2}{2:X2}" -f $p.R, $p.G, $p.B
            if (-not $palette.ContainsKey($key)) { $palette[$key] = $symbols[$palette.Count] }
            $line += $palette[$key]
        }
        Write-Output ("{0,2} {1}" -f $y, $line)
    }
}
Write-Output "=== PALETTE ==="
$palette.GetEnumerator() | Sort-Object Value | ForEach-Object { Write-Output "$($_.Value) = #$($_.Key)" }
$sheet.Dispose()
