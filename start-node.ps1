$env:Path = "C:\Program Files\nodejs;$env:Path"
Write-Host "=== Academic Blockchain - Local Hardhat Node ===" -ForegroundColor Cyan
Write-Host ""

# 1. Compiler les contrats
Write-Host "[1/3] Compilation des contrats..." -ForegroundColor Yellow
npx hardhat compile
if ($LASTEXITCODE -ne 0) {
    Write-Host "Erreur de compilation !" -ForegroundColor Red
    exit 1
}
Write-Host "✅ Contrats compilés" -ForegroundColor Green
Write-Host ""

# 2. Lancer le nœud Hardhat local
Write-Host "[2/3] Démarrage du nœud Hardhat (localhost:8545)..." -ForegroundColor Yellow
Write-Host "   📌 Chain ID: 31337"
Write-Host "   👛 Comptes de test disponibles (10000 ETH chacun)"
Write-Host "   ⚡ Auto-mining (aucune confirmation nécessaire)"
Write-Host ""

$nodeJob = Start-Job -ScriptBlock {
    param($path)
    $env:Path = "C:\Program Files\nodejs;$env:Path"
    Set-Location $path
    npx hardhat node
} -ArgumentList $PWD

Start-Sleep -Seconds 3

# 3. Déployer les contrats
Write-Host "[3/3] Déploiement des contrats sur localhost..." -ForegroundColor Yellow
npx hardhat ignition deploy ./ignition/modules/Deploy.ts --network localhost
if ($LASTEXITCODE -ne 0) {
    Write-Host "⚠️  Déploiement échoué (peut-être déjà fait)" -ForegroundColor Yellow
} else {
    Write-Host "✅ Contrats déployés sur localhost" -ForegroundColor Green
}

Write-Host ""
Write-Host "=== 🚀 Prêt ! ===" -ForegroundColor Cyan
Write-Host "   🔗 Hardhat Node: http://localhost:8545"
Write-Host "   🌐 App:          http://localhost:3000"
Write-Host ""
Write-Host "📋 MetaMask - Configuration réseau locale :" -ForegroundColor Magenta
Write-Host "   Network Name:   Hardhat Local"
Write-Host "   RPC URL:        http://localhost:8545"
Write-Host "   Chain ID:       31337"
Write-Host "   Currency Symbol: ETH"
Write-Host ""
Write-Host "🔑 Clé privée du compte #0 (à importer dans MetaMask) :" -ForegroundColor Magenta
Write-Host "   0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
Write-Host ""
Write-Host "Appuyez sur Ctrl+C pour arrêter le nœud."

# Attendre que le nœud se termine
Receive-Job -Job $nodeJob -Wait