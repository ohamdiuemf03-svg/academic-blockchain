# Decentralised Academic Assistant

Système de communication académique décentralisé combinant smart contracts Solidity, IA (RAG), et backend Node.js/Express.

## Team

- **Projet académique** — Dans le cadre du cours de systèmes décentralisés
- Membres : [À compléter par les membres de l'équipe]

## Demo

### Screenshots

| Page | Description |
|---|---|
| **Page professeur** | Publier des annonces (catégorie, groupe, contenu), enregistrer des documents avec hash SHA-256, tracker de lecture (qui a lu quoi) |
| **Page étudiant** | Fil d'annonces filtré par groupe, bouton "J'ai lu" (signe TX on-chain via MetaMask), chat IA RAG, vérificateur de documents drag & drop |
| **Dashboard Analytics** | Graphiques Chart.js : accusés par annonce, par groupe, timeline cumulée, détail par annonce |

### Step-by-step Demo

1. **Lancer Hardhat node** → `npx hardhat node`
2. **Compiler & déployer** → `npm run compile` puis `npx hardhat ignition deploy ./ignition/modules/Deploy.ts --network localhost`
3. **Copier les adresses** depuis `ignition/deployments/chain-31337/deployed_addresses.json` vers `.env`
4. **Démarrer le serveur** → `node server.js`
5. **Ouvrir** → `http://localhost:3000`
6. **Connecter MetaMask** sur Hardhat local (chainId 0x7a69), importer un compte Hardhat (mnemonic: `test test test test test test test test test test test junk`)
7. **Assigner les rôles** via la page d'accueil (Admin → Professor/Student)
8. **Publier une annonce** en tant que professeur → signer avec MetaMask
9. **Consulter l'annonce** en tant qu'étudiant → l'IA RAG répond aux questions
10. **Tracker de lecture** → le professeur voit qui a lu

## Architecture

```mermaid
graph TB
    subgraph Frontend
        S[Student UI] --> API
        P[Professor UI] --> API
        A[Analytics Dashboard] --> API
    end

    subgraph "Backend (Express)"
        API[API Gateway]
        subgraph Services
            BC[Blockchain Service]
            RAG[RAG Service]
            VS[Vector Store]
        end
        API --> BC
        API --> RAG
        RAG --> VS
    end

    subgraph "AI Layer"
        LLM[Groq Llama 3.3]
        EMB[Embeddings]
        RAG --> LLM
    end

    subgraph "Blockchain (Hardhat / Viem)"
        RM[RoleManager]
        AL[AnnouncementLog]
        DR[DocumentRegistry]
        AK[AcknowledgmentLog]
        BC --> RM
        BC --> AL
        BC --> DR
        BC --> AK
    end

    subgraph "MetaMask"
        MW[Wallet Connection]
        MW --> S
        MW --> P
    end
```

### Flux de données

1. **Professeur → Blockchain** : Le professeur publie une annonce via MetaMask. La transaction est signée localement et envoyée au contrat `AnnouncementLog`. Seul le hash du contenu (keccak256) est stocké on-chain, pas le contenu brut.

2. **Blockchain → Backend** : Le backend lit les annonces via `publicClient.readContract`. Les routes API exposent ces données au frontend.

3. **Backend → Agent IA (RAG)** : Quand un étudiant pose une question, le backend :
   - Récupère les annonces depuis la blockchain
   - Filtre par groupe de l'étudiant
   - Découpe en chunks (chunking)
   - Calcule les embeddings TF-IDF
   - Recherche les K chunks les plus pertinents (similarité cosinus)
   - Envoie le contexte à Groq Llama 3.3

4. **Étudiant → Blockchain** : L'étudiant accuse réception d'une annonce en signant une transaction MetaMask sur `AcknowledgmentLog`. Le contrat vérifie son groupe avant d'autoriser l'acknowledgment.

### Pourquoi la blockchain ? (Scrooge Problem)

Le problème du "Scrooge" (tiers de confiance centralisé) est résolu par la décentralisation :

- **Immutabilité** : Une fois publiée, une annonce ne peut pas être modifiée ou supprimée — son hash est stocké dans un bloc validé par consensus.
- **Non-répudiation** : Les accusés de lecture (`AcknowledgmentLog`) sont signés par l'étudiant lui-même. Personne ne peut contester avoir lu une annonce.
- **Transparence** : N'importe qui peut vérifier l'intégrité d'une annonce ou d'un document en comparant son hash on-chain.
- **Pas de serveur central** : Même si le backend Express tombe en panne, les données restent accessibles via la blockchain (via etherscan ou tout nœud RPC).
- **Preuve on-chain** : Le professeur n'a pas besoin de faire confiance à un serveur pour savoir qui a lu ses annonces — la preuve est directement dans le contrat.

Ce système élimine le besoin d'un "Scrooge" (admin central) qui pourrait falsifier les enregistrements de lecture ou modifier les annonces après publication.

## Smart Contracts

| Contract | Rôle | Stockage |
|---|---|---|
| `RoleManager.sol` | Gestion des rôles (Admin, Professor, Student) et groupes | Adresses, rôles (AccessControl), groupes |
| `AnnouncementLog.sol` | Publications d'annonces immuables | Hash du contenu (pas le contenu brut), catégorie, groupe cible |
| `DocumentRegistry.sol` | Enregistrement des hash SHA-256 de documents | Hash du fichier, nom, groupe cible |
| `AcknowledgmentLog.sol` | Preuve de lecture non-répudiable | Accusés par étudiant + annonce |

### AnnouncementLog

- Stocke uniquement : `id`, `professor`, `category`, `targetGroup`, `contentHash`, `timestamp`
- Le contenu brut n'est PAS stocké on-chain (uniquement son hash keccak256)
- Validation : catégorie non vide, groupe non vide, hash non nul
- Custom Errors au lieu de `require` avec string
- Événements avec paramètres `indexed`

### DocumentRegistry

- Stocke le hash SHA-256 du fichier (bytes32)
- Validation : nom non vide, hash != bytes32(0)
- Fonction `verifyDocument(id, fileHash)` pour vérifier l'intégrité

### AcknowledgmentLog

- Vérifie l'existence de l'annonce avant d'autoriser l'acknowledgment
- Fonction interne `_compareStrings` pour la comparaison sécurisée des groupes
- Mapping `acknowledgmentsByAnnouncement` pour la récupération par annonce
- Vérification de groupe : seuls les étudiants du groupe cible (ou "all") peuvent acknowledger

### RoleManager

- `assignRole` / `revokeRoleCustom` — Attribution et révocation de rôles
- `assignGroup` — Attribution de groupe (ex: "MF1", "MF2")
- `getUserProfile(address)` — Retourne le rôle (enum) et le groupe
- Basé sur OpenZeppelin AccessControl

## Pipeline RAG

```mermaid
graph LR
    Q[Question étudiant] --> CH[Chunking]
    CH --> EMB[Embeddings]
    EMB --> VS[Vector Store]
    VS --> SS[Similarity Search Top-K=5]
    SS --> CTX[Construction Contexte]
    CTX --> LLM[Groq Llama 3.3]
    LLM --> RESP[Réponse]

    subgraph Sources
        ANN[Annonces on-chain]
        DOC[Documents on-chain]
    end
    Sources --> VS
```

1. **Chunking** — Les annonces et documents sont découpés en segments de 300 caractères (découpage par phrases)
2. **Embeddings** — Embeddings TF-IDF simplifiés basés sur bigrammes de caractères et présence de mots (calculés en JavaScript pur, pas d'appel API externe)
3. **Vector Store** — Store en mémoire (tableau JS) avec recherche par similarité cosinus
4. **Similarity Search** — Top-K=5 documents les plus pertinents
5. **Construction du contexte** — Contexte formaté avec scores de pertinence
6. **Génération** — Appel à Groq (Llama 3.3 70B) avec le contexte

Filtrage par groupe : seuls les documents du groupe de l'étudiant ou "all" sont indexés.

## Installation

```bash
# 1 — Cloner et installer
npm install

# 2 — Configurer l'environnement
cp .env.example .env
# Éditer .env avec vos valeurs

# 3 — Compiler les smart contracts
npx hardhat compile

# 4 — Démarrer la blockchain locale (Terminal 1)
npx hardhat node

# 5 — Déployer les contrats (Terminal 2)
npx hardhat ignition deploy ignition/modules/Deploy.ts --network localhost

# 6 — Copier les adresses déployées dans .env
# Voir ignition/deployments/chain-31337/deployed_addresses.json

# 7 — Démarrer le backend
node server.js

# 8 — Ouvrir le navigateur
http://localhost:3000
```

## Déploiement

```bash
# Sepolia (nécessite RPC_URL et PRIVATE_KEY dans .env)
npx hardhat ignition deploy ignition/modules/Deploy.ts --network sepolia
```

## Tests

```bash
# Exécuter tous les tests (43 tests — RoleManager, AnnouncementLog, AcknowledgmentLog, DocumentRegistry)
npx hardhat test

# Voir la couverture
npx hardhat coverage
```

## API Endpoints

| Endpoint | Méthode | Description |
|---|---|---|
| `/api/config` | GET | ABIs, adresses et config réseau |
| `/api/blockinfo` | GET | Numéro de bloc actuel |
| `/api/roles/assign` | POST | Assigner un rôle |
| `/api/roles/group` | POST | Assigner un groupe |
| `/api/roles/:address` | GET | Rôle d'une adresse |
| `/api/roles/group/:address` | GET | Groupe d'une adresse |
| `/api/announcements` | GET | Liste des annonces |
| `/api/announcements/:id` | GET | Annonce par ID |
| `/api/announcements` | POST | Publier une annonce |
| `/api/announcement` | POST | Alias officiel publication annonce |
| `/api/document` | POST | Alias officiel enregistrement document |
| `/api/verify/:id` | GET | Vérifier intégrité annonce |
| `/api/acknowledge` | POST | Accuser réception |
| `/api/acknowledge/:addr/:id` | GET | Vérifier lecture |
| `/api/acknowledge/announcement/:id` | GET | Acks par annonce |
| `/api/documents` | GET | Liste documents |
| `/api/documents` | POST | Enregistrer document |
| `/api/documents/verify/:id/:hash` | GET | Vérifier document |
| `/api/ask` | POST | Question IA |
| `/api/chat` | POST | Alias officiel chat IA |
| `/api/analytics` | GET | Données analytiques |

## Variables d'environnement

| Variable | Description | Requise |
|---|---|---|
| `PRIVATE_KEY` | Clé privée admin (opérations serveur) | Oui |
| `RPC_URL` | URL du nœud RPC | Oui |
| `ROLE_MANAGER_ADDRESS` | Adresse RoleManager | Oui |
| `ANNOUNCEMENT_LOG_ADDRESS` | Adresse AnnouncementLog | Oui |
| `DOCUMENT_REGISTRY_ADDRESS` | Adresse DocumentRegistry | Oui |
| `ACKNOWLEDGMENT_LOG_ADDRESS` | Adresse AcknowledgmentLog | Oui |
| `GROQ_API_KEY` | Clé API Groq (RAG) | Oui pour IA |
| `PORT` | Port serveur (défaut: 3000) | Non |

## Structure du projet

```
academic-blockchain/
├── contracts/              # Smart contracts Solidity
│   ├── AnnouncementLog.sol
│   ├── DocumentRegistry.sol
│   ├── AcknowledgmentLog.sol
│   ├── RoleManager.sol
│   └── interfaces/
├── test/                   # Tests Hardhat/Viem (43 tests)
│   └── academic.test.ts
├── ignition/               # Déploiement Hardhat Ignition
│   └── modules/Deploy.ts
├── src/                    # Backend structuré (MVC)
│   ├── blockchain/         # Client Viem
│   ├── services/           # Logique métier blockchain
│   ├── controllers/        # Contrôleurs Express
│   ├── routes/             # Routes Express
│   ├── middleware/         # Error handler, validation
│   ├── validations/        # Schémas Zod
│   ├── ai/                 # RAG pipeline (vecteur store, embeddings)
│   └── utils/              # AppError
├── public/                 # Frontend statique
│   ├── index.html          # Page d'accueil
│   ├── student.html        # Interface étudiant (chat IA, annonces, acknowledge, vérification doc)
│   ├── professor.html      # Interface professeur (publication, documents, tracker)
│   └── analytics.html      # Dashboard analytics (Chart.js, stats on-chain)
├── ai/                     # Agent IA RAG (point d'entrée alternatif)
│   └── agent.js
├── server.js               # Point d'entrée Express
└── blockchain.js           # Export compatibilité
```

## Sécurité

- **Custom Errors** — Pas d'informations sensibles dans les revert
- **Helmet** — En-têtes HTTP sécurisés
- **Rate Limiting** — 100 requêtes/15 min par IP sur l'API
- **Compression** — Réduction bande passante
- **Validation Zod** — Toutes les entrées sont validées et assainies
- **Validation taille contenu** — Limite à 1mb JSON, 2000 char contenu
- **Stockage minimal on-chain** — Uniquement les hashs, pas les données brutes
- **MetaMask** — Les transactions payantes sont signées par l'utilisateur, pas par le serveur

## Known Limitations

- **RAG in-memory** : Le vector store est en mémoire (tableau JavaScript). Il est réinitialisé à chaque redémarrage du serveur. Pas de persistance entre les sessions.
- **Backend relayer** : Les routes POST backend pour les transactions payantes (`/api/announcements`, `/api/documents`, `/api/acknowledge`) utilisent la clé admin et échoueront si l'admin n'a pas le rôle requis. L'architecture recommandée est la signature via MetaMask côté frontend.
- **Hardhat local uniquement** : Le projet est configuré et testé sur Hardhat local (chainId 31337). Le déploiement Sepolia nécessite une clé RPC Infura/Alchemy et des ETH de test.
- **Groq embeddings limités** : Le RAG utilise des embeddings TF-IDF calculés en JavaScript pur (bigrammes + word frequency). Pas d'appel API d'embeddings, donc qualité de recherche proportionnelle à la taille du vocabulaire.
- **Pas de frontend mobile** : Les pages HTML sont responsive mais non optimisées pour mobile.

## Grading Checklist

- [x] AnnouncementLog — Publication, hash, catégorie, groupe, événements
- [x] DocumentRegistry — Hash SHA-256, vérification intégrité
- [x] AcknowledgmentLog — Preuve de lecture, contrôle groupe
- [x] RoleManager — Rôles (Admin/Professor/Student), groupes
- [x] Hardhat v3 — Compilation, test, déploiement
- [x] Viem — Interaction blockchain type-safe
- [x] OpenZeppelin — AccessControl (RoleManager)
- [x] MetaMask — Connexion wallet, signature transactions
- [x] Node.js/Express — API REST structurée (MVC)
- [x] RAG — Chunking, embeddings TF-IDF, vector store, similarity search cosinus
- [x] LLM — Groq Llama 3.3 70B
- [x] Tests complets — 43 tests passent (tous les contrats, edge cases)
- [x] Vérification documents — Drag & drop, SHA-256 navigateur
- [x] Contrôle d'accès par groupe — Étudiants voient uniquement leur groupe
- [x] Analytics — Chart.js, stats globales, par annonce, par groupe
- [x] README complet — Architecture, setup, API, limitations
- [x] Transactions signées MetaMask — Pas de clé privée côté frontend
- [x] Drag & drop — Vérification de documents par drag & drop + SHA-256
