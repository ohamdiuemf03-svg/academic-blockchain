import TelegramBot from 'node-telegram-bot-api';
import dotenv from 'dotenv';

dotenv.config();

const API_URL = 'http://localhost:3000';
const NEUTRAL_WALLET_ADDRESS = '0x0000000000000000000000000000000000000000';
const token = process.env.TELEGRAM_TOKEN?.trim();
const placeholderTokens = new Set(['TON_TOKEN_ICI', 'TOKEN_OBTENU_VIA_BOTFATHER']);

if (!token || placeholderTokens.has(token)) {
    console.error('❌ TELEGRAM_TOKEN manquant dans .env');
    process.exit(1);
}

const bot = new TelegramBot(token, { polling: true });

console.log('✅ Bot Telegram démarré');

function buildApiUrl(path) {
    return `${API_URL}${path}`;
}

async function fetchJson(path, options = {}) {
    const response = await fetch(buildApiUrl(path), options);
    const data = await response.json().catch(() => null);

    if (!response.ok || data?.success === false) {
        const message = data?.error?.message || data?.message || `Erreur HTTP ${response.status}`;
        throw new Error(message);
    }

    return data;
}

function formatTimestamp(timestamp) {
    if (timestamp === undefined || timestamp === null) {
        return 'Date inconnue';
    }

    const numericTimestamp = Number(timestamp);
    const date = Number.isFinite(numericTimestamp)
        ? new Date(numericTimestamp * 1000)
        : new Date(timestamp);

    if (Number.isNaN(date.getTime())) {
        return 'Date inconnue';
    }

    return date.toLocaleString();
}

function formatAnnouncement(announcement) {
    const contentHash = announcement.contentHash || '';
    const shortHash = contentHash ? `${contentHash.slice(0, 10)}...` : 'Hash indisponible';

    return [
        `📢 Annonce #${announcement.id}`,
        `📁 Catégorie : ${announcement.category || 'general'}`,
        `👥 Groupe : ${announcement.targetGroup || 'all'}`,
        `🕐 Date : ${formatTimestamp(announcement.timestamp)}`,
        `🔗 Hash : ${shortHash}`
    ].join('\n');
}

async function askAssistant(chatId, question) {
    await bot.sendMessage(chatId, "⏳ L'assistant IA réfléchit...");

    try {
        const data = await fetchJson('/api/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                question,
                walletAddress: NEUTRAL_WALLET_ADDRESS
            })
        });

        await bot.sendMessage(chatId, `🤖 Réponse :\n\n${data.answer || 'Aucune réponse reçue.'}`);
    } catch (error) {
        console.error('Erreur /api/ask:', error.message);
        await bot.sendMessage(
            chatId,
            "❌ Impossible d'obtenir une réponse de l'assistant IA.\nLe serveur est-il démarré ?"
        );
    }
}

// Commande /start
bot.onText(/^\/start$/, async (msg) => {
    await bot.sendMessage(
        msg.chat.id,
        '🎓 Academic Blockchain Bot\n' +
        "Bonjour ! Je suis l'assistant du système académique.\n\n" +
        'Commandes disponibles :\n' +
        '/annonces — Voir les dernières annonces on-chain\n' +
        "/ask [question] — Poser une question à l'assistant IA\n" +
        '/help — Afficher cette aide\n\n' +
        'Posez aussi directement vos questions sans commande !'
    );
});

// Commande /annonces
bot.onText(/^\/annonces$/, async (msg) => {
    try {
        const data = await fetchJson('/api/announcements');
        const announcements = Array.isArray(data?.data) ? data.data : [];

        if (announcements.length === 0) {
            await bot.sendMessage(msg.chat.id, '📭 Aucune annonce disponible.');
            return;
        }

        const text = announcements.map(formatAnnouncement).join('\n\n');
        await bot.sendMessage(msg.chat.id, text);
    } catch (error) {
        console.error('Erreur /api/announcements:', error.message);
        await bot.sendMessage(
            msg.chat.id,
            '❌ Impossible de récupérer les annonces.\nLe serveur est-il démarré ?'
        );
    }
});

// Commande /ask
bot.onText(/^\/ask(?:\s+(.+))?$/, async (msg, match) => {
    const question = match?.[1]?.trim();

    if (!question) {
        await bot.sendMessage(msg.chat.id, '❌ Merci d’ajouter une question après /ask.');
        return;
    }

    await askAssistant(msg.chat.id, question);
});

// Message normal -> assistant IA
bot.on('message', async (msg) => {
    if (!msg.text || msg.text.startsWith('/')) {
        return;
    }

    await askAssistant(msg.chat.id, msg.text.trim());
});

// Commande /help
bot.onText(/^\/help$/, async (msg) => {
    await bot.sendMessage(
        msg.chat.id,
        '🎓 Academic Blockchain Bot\n' +
        "Bonjour ! Je suis l'assistant du système académique.\n\n" +
        'Commandes disponibles :\n' +
        '/annonces — Voir les dernières annonces on-chain\n' +
        "/ask [question] — Poser une question à l'assistant IA\n" +
        '/help — Afficher cette aide\n\n' +
        'Posez aussi directement vos questions sans commande !'
    );
});
