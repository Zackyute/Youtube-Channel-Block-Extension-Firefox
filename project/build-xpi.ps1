# Build XPI file for Firefox extension
# Uses .NET ZipFile for proper path handling

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

# Remove old xpi if it exists
if (Test-Path "Youtube_Channel_Block.xpi") {
    Remove-Item "Youtube_Channel_Block.xpi" -Force
}

# Create new ZIP archive
$zipPath = Join-Path (Get-Location) "Youtube_Channel_Block.xpi"
$zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)

try {
    # Add manifest.json FIRST (some browsers require this)
    if (Test-Path "manifest.json") {
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "manifest.json", "manifest.json") | Out-Null
        Write-Host "Added: manifest.json"
    }
    
    # Add other files
    $files = @(
        "content.js",
        "popup.html",
        "popup.js",
        "popup.css",
        "storage.js"
    )
    
    foreach ($file in $files) {
        if (Test-Path $file) {
            $entryName = Split-Path $file -Leaf
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $file, $entryName) | Out-Null
            Write-Host "Added: $entryName"
        } else {
            Write-Warning "File not found: $file"
        }
    }
    
    # Add icon files with forward slash paths
    $iconFiles = @(
        @{Path="Icon\Extension_Image_16.png"; Entry="Icon/Extension_Image_16.png"},
        @{Path="Icon\Extension_Image_48.png"; Entry="Icon/Extension_Image_48.png"},
        @{Path="Icon\Extension_Image_128.png"; Entry="Icon/Extension_Image_128.png"}
    )
    
    foreach ($icon in $iconFiles) {
        if (Test-Path $icon.Path) {
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $icon.Path, $icon.Entry) | Out-Null
            Write-Host "Added: $($icon.Entry)"
        } else {
            Write-Warning "Icon file not found: $($icon.Path)"
        }
    }
}
finally {
    $zip.Dispose()
}

Write-Host "XPI file created successfully: Youtube_Channel_Block.xpi"
