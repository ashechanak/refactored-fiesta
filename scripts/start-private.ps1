$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$names = @('VEDZORA_DB','VEDZORA_HOST','VEDZORA_PORT','VEDZORA_ORIGIN','VEDZORA_PRODUCTION','VEDZORA_SECURE_COOKIE','VEDZORA_BACKUP_DIR','VEDZORA_OWNER_NAME','VEDZORA_OWNER_EMAIL','VEDZORA_OWNER_PASSWORD_STDIN','VEDZORA_OWNER_PASSWORD_FILE','VEDZORA_TRUST_PROXY')
$previous = @{}
$names += 'VEDZORA_COOKIE_NAME'
foreach ($name in $names) { $previous[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
Push-Location -LiteralPath $project
try {
    if (!(Test-Path -LiteralPath 'node_modules/unpdf/package.json') -or !(Test-Path -LiteralPath 'node_modules/word-extractor/package.json')) {
        npm.cmd ci --omit=dev --ignore-scripts
        if ($LASTEXITCODE) { throw 'Document reader installation failed.' }
    }
    $env:VEDZORA_DB = Join-Path $project 'data/private/academy.sqlite'
    $env:VEDZORA_BACKUP_DIR = Join-Path $project 'data/private/backups'
    $env:VEDZORA_HOST = '127.0.0.1'
    $env:VEDZORA_PORT = '3001'
    $env:VEDZORA_ORIGIN = 'http://127.0.0.1:3001'
    $env:VEDZORA_PRODUCTION = '0'
    $env:VEDZORA_SECURE_COOKIE = '0'
    $env:VEDZORA_TRUST_PROXY = '0'
    $env:VEDZORA_COOKIE_NAME = 'vz_private_session'
    $ready = node --input-type=module -e "import {openStore} from './src/db.mjs'; const s=openStore(); console.log(s.one('SELECT COUNT(*) n FROM institutes').n); s.db.close()"
    if ($LASTEXITCODE -ne 0) { throw 'Check the Node.js installation and database path.' }
    if ($ready -eq '0') {
        $env:VEDZORA_OWNER_NAME = Read-Host 'Owner name'
        $env:VEDZORA_OWNER_EMAIL = Read-Host 'Educator login email'
        $secret = Read-Host 'Private password (12 to 128 characters)' -AsSecureString
        $env:VEDZORA_OWNER_PASSWORD_STDIN = '1'
        $oldEncoding = $OutputEncoding
        try {
            $OutputEncoding = [Text.UTF8Encoding]::new($false)
            [Net.NetworkCredential]::new('', $secret).Password | node scripts/bootstrap.mjs owner
            if ($LASTEXITCODE -ne 0) { throw 'Owner setup was unsuccessful. Run the launcher again to retry.' }
        } finally {
            $secret.Dispose()
            $OutputEncoding = $oldEncoding
        }
    }
    Write-Host 'Educator login is at http://127.0.0.1:3001/login/owner'
    node server.mjs
    if ($LASTEXITCODE -ne 0) { throw 'The local server stopped. Check the message above.' }
} finally {
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name,$previous[$name],'Process') }
    Pop-Location
}
