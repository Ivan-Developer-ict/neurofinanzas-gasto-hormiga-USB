# ============================================================================
# COMPILADOR RÁPIDO LATEX -> PDF (TECTONIC)
# Compila todos los documentos .tex de entregables_latex en segundos
# ============================================================================
$ErrorActionPreference = "Stop"
$tectonic = "$env:USERPROFILE\.local\bin\tectonic.exe"

if (-not (Test-Path $tectonic)) {
  $cmd = Get-Command tectonic -ErrorAction SilentlyContinue
  if ($cmd) { $tectonic = $cmd.Source }
  else { throw "No se encontró tectonic.exe en $env:USERPROFILE\.local\bin ni en PATH." }
}

Push-Location $PSScriptRoot
try {
  Get-ChildItem -Path $PSScriptRoot -Filter "*.tex" | ForEach-Object {
    Write-Host "Compilando $($_.Name) ..." -ForegroundColor Cyan
    & $tectonic $_.FullName
    Write-Host "OK -> $($_.BaseName).pdf" -ForegroundColor Green
  }
} finally {
  Pop-Location
}
