# Creates a local pixel portrait from Warren.png for the Sheikah Slate UI.
Add-Type -AssemblyName System.Drawing

$sourcePath = Join-Path $PSScriptRoot "..\PortfolioProject\Warren.png"
$outputPath = Join-Path $PSScriptRoot "..\PortfolioProject\Warren_Profile.png"
$source = [System.Drawing.Bitmap]::FromFile($sourcePath)
$output = New-Object System.Drawing.Bitmap 96, 144
$graphics = [System.Drawing.Graphics]::FromImage($output)
$graphics.Clear([System.Drawing.Color]::Transparent)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
$graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$sourceRect = New-Object System.Drawing.Rectangle 0, 8, 16, 24
$destinationRect = New-Object System.Drawing.Rectangle 0, 0, 96, 144
$graphics.DrawImage($source, $destinationRect, $sourceRect, [System.Drawing.GraphicsUnit]::Pixel)
$graphics.Dispose()
$output.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
$output.Dispose()
$source.Dispose()
Write-Output "Generated $outputPath"
