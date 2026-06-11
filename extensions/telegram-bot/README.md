# Bot Telegram — Extension optionnelle

## Prérequis
1. Créer un bot via @BotFather sur Telegram
2. Copier le token reçu
3. Ajouter dans .env : TELEGRAM_TOKEN=ton_token

## Lancement
Le serveur Express doit tourner AVANT le bot :
  node server.js        # Terminal 1
  npm run telegram      # Terminal 2

## Commandes disponibles
/start    — Message d'accueil
/annonces — Dernières annonces on-chain
/ask [q]  — Question à l'assistant IA
/help     — Aide

## Architecture
Le bot ne lit pas la blockchain directement.
Il passe par l'API Express locale (localhost:3000).
Aucune clé privée dans le bot.
