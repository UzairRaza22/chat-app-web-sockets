# Enable MongoDB Replica Set for Change Streams

$configPath = "C:\Program Files\MongoDB\Server\8.2\bin\mongod.cfg"
$tempPath = "$env:TEMP\mongod.cfg"

# 1. Read the current config
$content = Get-Content $configPath

# 2. Check if replication is already there
if ($content -match "replSetName") {
    Write-Host "Replication already configured." -ForegroundColor Green
} else {
    Write-Host "Updating config to enable Replica Set..." -ForegroundColor Yellow
    # Uncomment and set replication
    $newContent = $content -replace "#replication:", "replication:`r`n  replSetName: rs0"
    $newContent | Set-Content $tempPath
    
    # Move back with elevation (using PowerShell to overwrite)
    Move-Item -Path $tempPath -Destination $configPath -Force
}

# 3. Restart the MongoDB service
Write-Host "Restarting MongoDB service..." -ForegroundColor Yellow
Restart-Service -Name "MongoDB"

# 4. Initiate the Replica Set
Write-Host "Initiating Replica Set..." -ForegroundColor Yellow
Start-Sleep -Seconds 5
& mongosh --eval "rs.initiate()"

Write-Host "Done! You can now run 'npm start' in your project." -ForegroundColor Green
