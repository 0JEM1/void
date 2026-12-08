$ErrorActionPreference = "Stop"

$ProjectDir = "C:\dev\void"
$RepoUrl = "https://github.com/0JEM1/void.git"
$CommitMessage = if ($args[0]) { $args[0] } else { "Update VOID build ($(Get-Date -Format 'yyyy-MM-dd HH:mm'))" }

Set-Location $ProjectDir

if (-not (Test-Path "node_modules")) {
    npm install
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Error "Build failed! Fix errors above before pushing."
    exit $LASTEXITCODE
}

if (-not (Test-Path ".git")) {
    git init
    git branch -M main
}

if ((git remote) -notcontains "origin") {
    git remote add origin $RepoUrl
}

git add .
if (git status --porcelain) {
    git commit -m $CommitMessage
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

git push -u origin main
