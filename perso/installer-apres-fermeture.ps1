# Attend que les fils aient fini et que T3 Code Raphael soit ferme, puis installe l'interface compilee.
# Ne ferme jamais l'application. Sans accents : PowerShell 5.1 lit ce fichier en ANSI.
param(
  [Parameter(Mandatory = $true)][string]$Node,
  # Copie de l'app remise en place si l'installation la laisse sans executable.
  [Parameter(Mandatory = $true)][string]$Sauvegarde,
  # Affiche les fils actifs une fois, sans attendre ni installer.
  [switch]$Essai
)
$repo = Split-Path $PSScriptRoot -Parent
$app = Join-Path $env:LOCALAPPDATA 'Programs\T3 Code Raphael'
$exe = Join-Path $app 'T3 Code Raphael.exe'
$log = Join-Path $HOME 't3-raphael-sauvegardes\installation.log'

function Get-FilActif {
  # Sans reponse fiable, mieux vaut dire "inconnu" que "tout est calme".
  [Console]::OutputEncoding = [Text.Encoding]::UTF8
  $lignes = @(& $Node --no-warnings (Join-Path $repo 'perso\fils-actifs.mjs'))
  if ($LASTEXITCODE -ne 0) { return $null }
  return , $lignes
}

if ($Essai) {
  $fils = Get-FilActif
  if ($null -eq $fils) { 'inconnu' } else { "$($fils.Count) actif(s)"; $fils }
  exit 0
}

$Host.UI.RawUI.WindowTitle = 'Installation de T3 Code Raphael'
Set-Location $repo
"$(Get-Date -Format s) en attente" | Out-File $log -Encoding utf8
Write-Host ''
Write-Host '  Une nouvelle version est prete. Pour annuler, ferme cette fenetre.' -ForegroundColor Cyan

$limit = (Get-Date).AddHours(8)
$calme = 0
$etat = ''
while (Get-Process -Name 'T3 Code Raphael' -ErrorAction SilentlyContinue) {
  if ((Get-Date) -gt $limit) { 'delai depasse' | Out-File $log -Append -Encoding utf8; exit 1 }
  $fils = Get-FilActif
  if ($null -eq $fils) { $calme = 0; $nouveau = 'Etat des fils illisible, verifie dans l''application avant de la fermer.' }
  elseif ($fils.Count -gt 0) { $calme = 0; $nouveau = "Attends, ca travaille encore : $($fils -join ', ')" }
  else {
    # Un fil peut enchainer deux tours : 30 secondes de calme avant de le dire.
    $calme++
    $nouveau = if ($calme -ge 3) { 'Plus rien ne tourne, tu peux fermer T3 Code Raphael.' } else { $etat }
  }
  if ($nouveau -ne $etat) {
    $etat = $nouveau
    Write-Host "  $(Get-Date -Format HH:mm)  $etat" -ForegroundColor $(if ($calme -ge 3) { 'Green' } else { 'Yellow' })
    if ($calme -ge 3) { [Console]::Beep(880, 250); [Console]::Beep(1175, 350) }
  }
  Start-Sleep -Seconds 10
}
Start-Sleep -Seconds 3

Write-Host ''
Write-Host '  Installation...'
cmd /c "`"`"$Node`" `"$repo\perso\installer.mjs`" --local `"$repo`" 2>&1`"" | Tee-Object -Variable out
$code = $LASTEXITCODE
$out | Out-File $log -Append -Encoding utf8
"$(Get-Date -Format s) code $code" | Out-File $log -Append -Encoding utf8
if ($code -ne 0) {
  Write-Host '  L''installation a echoue.' -ForegroundColor Red
  if (-not (Test-Path $exe)) {
    Write-Host '  Je remets la version precedente.'
    robocopy $Sauvegarde $app /E /NFL /NDL /NJH /NJS | Out-Null
    'version precedente remise' | Out-File $log -Append -Encoding utf8
  }
}
if (Test-Path $exe) { Start-Process -FilePath $exe -WorkingDirectory $env:USERPROFILE }
Start-Sleep -Seconds $(if ($code -ne 0) { 60 } else { 5 })
exit $code
