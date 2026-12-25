# Generates Warren_Bike.png from Warren.png using isolated 24x40 frames.
# Layout: 12 columns x 4 rows. Rows: DOWN, UP, LEFT, RIGHT.
# Columns 0-5 are idle; columns 6-11 are riding.

Add-Type -AssemblyName System.Drawing

$sourcePath = Join-Path $PSScriptRoot "..\PortfolioProject\Warren.png"
$outputPath = Join-Path $PSScriptRoot "..\PortfolioProject\Warren_Bike.png"

$sourceFrameWidth = 16
$sourceFrameHeight = 32
$bikeFrameWidth = 24
$bikeFrameHeight = 40
$columns = 12
$rows = 4
$riderCropHeight = 27

$source = [System.Drawing.Bitmap]::FromFile($sourcePath)
$output = New-Object System.Drawing.Bitmap ($bikeFrameWidth * $columns), ($bikeFrameHeight * $rows)
$outputGraphics = [System.Drawing.Graphics]::FromImage($output)
$outputGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
$outputGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$outputGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$outputGraphics.Clear([System.Drawing.Color]::Transparent)

$black = [System.Drawing.Color]::FromArgb(255, 25, 24, 28)
$rim = [System.Drawing.Color]::FromArgb(255, 172, 184, 190)
$red = [System.Drawing.Color]::FromArgb(255, 191, 39, 35)
$redHighlight = [System.Drawing.Color]::FromArgb(255, 232, 63, 48)
$metal = [System.Drawing.Color]::FromArgb(255, 83, 91, 101)
$pants = [System.Drawing.Color]::FromArgb(255, 45, 53, 70)
$shoe = [System.Drawing.Color]::FromArgb(255, 24, 27, 34)

# Six integer offsets keep the tiny wheel and pedal animation crisp.
$rotationOffsets = @(
    @{ X = 0; Y = -3 },
    @{ X = 3; Y = -2 },
    @{ X = 3; Y = 2 },
    @{ X = 0; Y = 3 },
    @{ X = -3; Y = 2 },
    @{ X = -3; Y = -2 }
)

function New-Pen($color, $width) {
    $pen = New-Object System.Drawing.Pen $color, $width
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Square
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Square
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Miter
    return $pen
}

function Mirror-X($x, $isLeft) {
    if ($isLeft) { return ($bikeFrameWidth - 1) - $x }
    return $x
}

function Mirror-RectangleX($x, $width, $isLeft) {
    if ($isLeft) { return $bikeFrameWidth - $x - $width }
    return $x
}

function Draw-RotatingWheel($graphics, $x, $y, $diameter, $phase, $pens, $brushes) {
    $graphics.DrawEllipse($pens.tire, $x, $y, $diameter - 1, $diameter - 1)
    $graphics.DrawEllipse($pens.rim, $x + 2, $y + 2, $diameter - 5, $diameter - 5)

    $centerX = $x + [int](($diameter - 1) / 2)
    $centerY = $y + [int](($diameter - 1) / 2)
    $offset = $rotationOffsets[$phase]
    $oppositeX = $centerX - $offset.X
    $oppositeY = $centerY - $offset.Y
    $highlightX = $centerX + $offset.X
    $highlightY = $centerY + $offset.Y

    # A full metal spoke and one red half-spoke make all six phases distinct.
    $graphics.DrawLine($pens.spoke, $oppositeX, $oppositeY, $highlightX, $highlightY)
    $graphics.DrawLine($pens.spokeHighlight, $centerX, $centerY, $highlightX, $highlightY)
    $graphics.FillRectangle($brushes.redHighlight, $highlightX, $highlightY, 1, 1)
    $graphics.FillRectangle($brushes.hub, $centerX, $centerY, 1, 1)
}

function Draw-SideBike($graphics, $isLeft, $phase, $pens, $brushes) {
    Draw-RotatingWheel $graphics 1 31 9 $phase $pens $brushes
    Draw-RotatingWheel $graphics 14 31 9 $phase $pens $brushes

    $rearHubX = Mirror-X 5 $isLeft
    $frontHubX = Mirror-X 18 $isLeft
    $seatX = Mirror-X 10 $isLeft
    $crankX = Mirror-X 11 $isLeft
    $barX = Mirror-X 18 $isLeft

    # Red diamond frame and metal front fork.
    $graphics.DrawLine($pens.frame, $rearHubX, 35, $seatX, 27)
    $graphics.DrawLine($pens.frame, $seatX, 27, $crankX, 35)
    $graphics.DrawLine($pens.frame, $crankX, 35, $rearHubX, 35)
    $graphics.DrawLine($pens.frame, $seatX, 27, $barX, 27)
    $graphics.DrawLine($pens.fork, $barX, 24, $frontHubX, 35)
    $graphics.DrawLine($pens.handlebar, $barX, 24, (Mirror-X 21 $isLeft), 24)
    $graphics.DrawLine($pens.seat, (Mirror-X 8 $isLeft), 27, (Mirror-X 12 $isLeft), 27)

    $offset = $rotationOffsets[$phase]
    $nearPedalX = 11 + $offset.X
    $nearPedalY = 35 + $offset.Y
    $farPedalX = 11 - $offset.X
    $farPedalY = 35 - $offset.Y

    # Opposing pedals and independently bending knees create a clear six-step cycle.
    $nearKneeX = [int][math]::Round((12 + $nearPedalX) / 2) + $(if ($nearPedalX -ge 11) { 2 } else { -1 })
    $nearKneeY = [int][math]::Round((25 + $nearPedalY) / 2)
    $farKneeX = [int][math]::Round((11 + $farPedalX) / 2) + $(if ($farPedalX -ge 11) { 1 } else { -1 })
    $farKneeY = [int][math]::Round((25 + $farPedalY) / 2)

    # Draw the far leg first so the near leg owns the crossing pose.
    $graphics.DrawLine($pens.legDark, (Mirror-X 11 $isLeft), 25, (Mirror-X $farKneeX $isLeft), $farKneeY)
    $graphics.DrawLine($pens.legDark, (Mirror-X $farKneeX $isLeft), $farKneeY, (Mirror-X $farPedalX $isLeft), $farPedalY)
    $graphics.FillRectangle($brushes.shoeDark, (Mirror-RectangleX ($farPedalX - 1) 3 $isLeft), $farPedalY, 3, 1)

    $graphics.DrawLine($pens.leg, (Mirror-X 12 $isLeft), 25, (Mirror-X $nearKneeX $isLeft), $nearKneeY)
    $graphics.DrawLine($pens.leg, (Mirror-X $nearKneeX $isLeft), $nearKneeY, (Mirror-X $nearPedalX $isLeft), $nearPedalY)
    $graphics.FillRectangle($brushes.shoe, (Mirror-RectangleX ($nearPedalX - 1) 3 $isLeft), $nearPedalY, 3, 1)
}

function Draw-FrontBike($graphics, $isUp, $phase, $pens, $brushes) {
    Draw-RotatingWheel $graphics 8 31 9 $phase $pens $brushes
    $graphics.DrawLine($pens.frame, 12, 26, 12, 35)
    $graphics.DrawLine($pens.handlebar, 6, 25, 18, 25)
    $graphics.DrawLine($pens.handlebar, 6, 25, 6, 27)
    $graphics.DrawLine($pens.handlebar, 18, 25, 18, 27)
    $graphics.DrawLine($pens.seat, 9, 27, 15, 27)

    $offset = $rotationOffsets[$phase]
    $leftPedalX = 12 + $offset.X
    $leftPedalY = 35 + $offset.Y
    $rightPedalX = 12 - $offset.X
    $rightPedalY = 35 - $offset.Y
    $leftKneeX = [int][math]::Round((10 + $leftPedalX) / 2) - 1
    $leftKneeY = [int][math]::Round((25 + $leftPedalY) / 2)
    $rightKneeX = [int][math]::Round((14 + $rightPedalX) / 2) + 1
    $rightKneeY = [int][math]::Round((25 + $rightPedalY) / 2)

    $graphics.DrawLine($pens.legDark, 14, 25, $rightKneeX, $rightKneeY)
    $graphics.DrawLine($pens.legDark, $rightKneeX, $rightKneeY, $rightPedalX, $rightPedalY)
    $graphics.FillRectangle($brushes.shoeDark, $rightPedalX - 1, $rightPedalY, 3, 1)
    $graphics.DrawLine($pens.leg, 10, 25, $leftKneeX, $leftKneeY)
    $graphics.DrawLine($pens.leg, $leftKneeX, $leftKneeY, $leftPedalX, $leftPedalY)
    $graphics.FillRectangle($brushes.shoe, $leftPedalX - 1, $leftPedalY, 3, 1)
}

function Draw-CanonicalUpperBody($graphics, $source, $row) {
    # Use Warren's complete idle upper body for every frame in this direction.
    # This keeps the original silhouette intact without importing walking-arm motion.
    $sourceRect = New-Object System.Drawing.Rectangle 0, ($row * $sourceFrameHeight), $sourceFrameWidth, $riderCropHeight
    $destinationRect = New-Object System.Drawing.Rectangle 4, 0, $sourceFrameWidth, $riderCropHeight
    $graphics.DrawImage($source, $destinationRect, $sourceRect, [System.Drawing.GraphicsUnit]::Pixel)
}

function Draw-BikeForeground($graphics, $row, $pens) {
    # Repaint only the connecting bicycle parts after Warren. The body used to
    # cover these lines, which made the front/back wheel appear detached.
    if ($row -eq 2 -or $row -eq 3) {
        $isLeft = $row -eq 2
        $seatX = Mirror-X 10 $isLeft
        $barX = Mirror-X 18 $isLeft
        $frontHubX = Mirror-X 18 $isLeft

        $graphics.DrawLine($pens.frame, $seatX, 27, $barX, 27)
        $graphics.DrawLine($pens.fork, $barX, 24, $frontHubX, 35)
        $graphics.DrawLine($pens.handlebar, $barX, 24, (Mirror-X 21 $isLeft), 24)
        return
    }

    # Front/back view: a clear handlebar and fork bridge Warren to the wheel.
    $graphics.DrawLine($pens.handlebar, 6, 25, 18, 25)
    $graphics.DrawLine($pens.handlebar, 6, 25, 6, 27)
    $graphics.DrawLine($pens.handlebar, 18, 25, 18, 27)
    $graphics.DrawLine($pens.frame, 12, 26, 12, 35)
    $graphics.DrawLine($pens.fork, 7, 27, 12, 35)
    $graphics.DrawLine($pens.fork, 17, 27, 12, 35)
}

for ($row = 0; $row -lt $rows; $row++) {
    for ($column = 0; $column -lt $columns; $column++) {
        # Every animation cell is composed in its own bitmap. Drawing is clipped
        # to this 24x40 surface before the cell is copied into the sheet.
        $frame = New-Object System.Drawing.Bitmap $bikeFrameWidth, $bikeFrameHeight
        $graphics = [System.Drawing.Graphics]::FromImage($frame)
        $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
        $graphics.Clear([System.Drawing.Color]::Transparent)

        $pens = @{
            tire = New-Pen $black 2
            rim = New-Pen $rim 1
            frame = New-Pen $red 2
            fork = New-Pen $metal 1
            handlebar = New-Pen $metal 2
            seat = New-Pen $black 2
            spoke = New-Pen $metal 1
            spokeHighlight = New-Pen $redHighlight 1
            leg = New-Pen $pants 2
            legDark = New-Pen $black 2
        }
        $brushes = @{
            shoe = New-Object System.Drawing.SolidBrush $shoe
            shoeDark = New-Object System.Drawing.SolidBrush $black
            black = New-Object System.Drawing.SolidBrush $black
            hub = New-Object System.Drawing.SolidBrush $black
            redHighlight = New-Object System.Drawing.SolidBrush $redHighlight
        }

        # Idle cells all use phase zero. Riding cells use each phase exactly once.
        $phase = if ($column -lt 6) { 0 } else { $column - 6 }
        if ($row -eq 2 -or $row -eq 3) {
            Draw-SideBike $graphics ($row -eq 2) $phase $pens $brushes
        } else {
            Draw-FrontBike $graphics ($row -eq 1) $phase $pens $brushes
        }

        Draw-CanonicalUpperBody $graphics $source $row
        Draw-BikeForeground $graphics $row $pens

        # Repaint the saddle edge over the hips to join rider and bicycle.
        $graphics.FillRectangle($brushes.black, 9, 27, 6, 1)
        $outputGraphics.DrawImageUnscaled($frame, $column * $bikeFrameWidth, $row * $bikeFrameHeight)

        foreach ($pen in $pens.Values) { $pen.Dispose() }
        foreach ($brush in $brushes.Values) { $brush.Dispose() }
        $graphics.Dispose()
        $frame.Dispose()
    }
}

$outputGraphics.Dispose()
$output.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
$output.Dispose()
$source.Dispose()

$generated = [System.Drawing.Bitmap]::FromFile($outputPath)
if ($generated.Width -ne ($bikeFrameWidth * $columns) -or $generated.Height -ne ($bikeFrameHeight * $rows)) {
    $actualDimensions = "$($generated.Width)x$($generated.Height)"
    $generated.Dispose()
    throw "Generated bike sheet has invalid dimensions: $actualDimensions"
}
$generated.Dispose()

Write-Output "Generated $outputPath ($($bikeFrameWidth * $columns)x$($bikeFrameHeight * $rows)); 12x4 isolated frames validated"
