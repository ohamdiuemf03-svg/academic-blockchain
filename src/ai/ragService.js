import blockchainService from '../services/blockchainService.js';
import { enrichAnnouncements } from '../store/announcementStore.js';
import Groq from 'groq-sdk';
import dotenv from 'dotenv';
dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

class VectorStore {
    constructor() {
        this.documents = [];
        this.embeddings = [];
    }

    clear() {
        this.documents = [];
        this.embeddings = [];
    }

    addDocument(id, text, metadata = {}) {
        // Simple chunking: split by sentences or paragraphs
        const chunks = this.chunkText(text, 500);
        for (let i = 0; i < chunks.length; i++) {
            this.documents.push({
                id: `${id}-chunk-${i}`,
                text: chunks[i],
                metadata: { ...metadata, chunkIndex: i }
            });
            // Use TF-IDF-like simple embedding: character n-gram presence
            this.embeddings.push(this.computeEmbedding(chunks[i]));
        }
    }

    chunkText(text, maxChars) {
        if (text.length <= maxChars) return [text];
        const chunks = [];
        const sentences = text.match(/[^.!?\n]+[.!?\n]*/g) || [text];
        let current = '';
        for (const sentence of sentences) {
            if ((current + sentence).length > maxChars && current.length > 0) {
                chunks.push(current.trim());
                current = sentence;
            } else {
                current += sentence;
            }
        }
        if (current.trim()) chunks.push(current.trim());
        return chunks;
    }

    computeEmbedding(text) {
        const lower = text.toLowerCase();
        const features = {};
        // Character bigrams for simple similarity
        for (let i = 0; i < lower.length - 1; i++) {
            const bigram = lower.substring(i, i + 2);
            features[bigram] = (features[bigram] || 0) + 1;
        }
        // Word presence
        const words = lower.split(/\s+/);
        for (const word of words) {
            if (word.length > 2) {
                features['word:' + word] = (features['word:' + word] || 0) + 1;
            }
        }
        return features;
    }

    cosineSimilarity(a, b) {
        let dotProduct = 0;
        let normA = 0;
        let normB = 0;
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        for (const key of keys) {
            const va = a[key] || 0;
            const vb = b[key] || 0;
            dotProduct += va * vb;
            normA += va * va;
            normB += vb * vb;
        }
        if (normA === 0 || normB === 0) return 0;
        return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    }

    similaritySearch(query, k = 5) {
        if (this.documents.length === 0) return [];
        const queryEmbedding = this.computeEmbedding(query);
        const scores = this.embeddings.map((emb, i) => ({
            index: i,
            score: this.cosineSimilarity(queryEmbedding, emb)
        }));
        scores.sort((a, b) => b.score - a.score);
        return scores.slice(0, k).map(s => ({
            ...this.documents[s.index],
            score: s.score
        }));
    }
}

const vectorStore = new VectorStore();

function getDirectAnswer(question) {
    const normalized = question
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[!?.,;:]/g, '')
        .trim();

    const greetings = ['bonjour', 'salut', 'salam', 'hello', 'hi', 'bonsoir'];
    if (greetings.includes(normalized)) {
        return 'Bonjour, je suis à votre disposition. Posez-moi une question sur les cours, examens, annonces ou documents.';
    }

    if (['merci', 'thanks', 'thank you'].includes(normalized)) {
        return 'Avec plaisir. Je reste disponible si vous avez une autre question.';
    }

    if (['aide', 'help', 'comment ca marche', 'comment ça marche'].includes(normalized)) {
        return 'Je peux vous aider à consulter les annonces, les documents enregistrés et les informations académiques disponibles sur la blockchain.';
    }

    return null;
}

function buildFallbackAnswer(relevantDocs) {
    const lines = relevantDocs.map((doc) => {
        const type = doc.metadata.type === 'announcement' ? 'Annonce' : 'Document';
        const category = doc.metadata.category;
        const target = doc.metadata.targetGroup;
        const title = doc.metadata.title;
        const content = doc.metadata.content;
        const file = doc.text.match(/File: ([^,]+)/)?.[1];
        const dateText = doc.text.match(/Date: ([^)]+)$/)?.[1];
        const date = dateText ? new Date(dateText).toLocaleString('fr-FR') : null;

        if (doc.metadata.type === 'announcement') {
            const details = [title, content].filter(Boolean).join(' — ');
            return `- ${type} #${doc.metadata.id}: ${details || 'contenu non disponible'}, catégorie ${category || 'non précisée'}, groupe ${target || 'all'}${date ? `, publiée le ${date}` : ''}.`;
        }

        return `- ${type} #${doc.metadata.id}: ${file || 'fichier enregistré'}${target ? `, groupe ${target}` : ''}${date ? `, publié le ${date}` : ''}.`;
    });

    return [
        "Le service IA externe n'est pas joignable pour le moment. D'après les données enregistrées sur la blockchain, j'ai trouvé :",
        lines.join('\n'),
        "Ces informations proviennent des métadonnées on-chain enrichies par le contenu local sauvegardé lors de la publication."
    ].join('\n\n');
}

async function initializeVectorStore(studentGroup) {
    vectorStore.clear();

    // Load announcements
    const announcements = enrichAnnouncements(await blockchainService.getAnnouncementsList());
    for (const a of announcements) {
        if (a.targetGroup === studentGroup || a.targetGroup === 'all') {
            const announcementText = `${a.title} ${a.content} catégorie:${a.category} groupe:${a.targetGroup}`.trim();

            vectorStore.addDocument(
                `announcement-${a.id}`,
                announcementText || `catégorie:${a.category} groupe:${a.targetGroup}`,
                {
                    type: 'announcement',
                    id: a.id,
                    title: a.title,
                    content: a.content,
                    category: a.category,
                    targetGroup: a.targetGroup,
                    timestamp: a.timestamp
                }
            );
        }
    }

    // Load documents
    const documents = await blockchainService.getDocumentsList();
    for (const d of documents) {
        if (d.targetGroup === studentGroup || d.targetGroup === 'all') {
            vectorStore.addDocument(
                `document-${d.id}`,
                `Document #${d.id}: File: ${d.fileName}, Hash: ${d.fileHash}, Target: ${d.targetGroup}, Date: ${d.timestamp}`,
                { type: 'document', id: d.id }
            );
        }
    }
}

export async function askAgent(question, studentGroup) {
    const directAnswer = getDirectAnswer(question);
    if (directAnswer) return directAnswer;

    await initializeVectorStore(studentGroup);

    // 1. Retrieve relevant context from vector store
    const relevantDocs = vectorStore.similaritySearch(question, 5);

    // 2. Build context
    let context = '';
    if (relevantDocs.length === 0) {
        context = 'Aucune information pertinente trouvée dans la blockchain.';
    } else {
        context = relevantDocs.map(d =>
            `[${d.metadata.type === 'announcement' ? 'Annonce' : 'Document'} #${d.metadata.id}] ${d.text} (pertinence: ${(d.score * 100).toFixed(1)}%)`
        ).join('\n');
    }

    // 3. Generate with LLM
    try {
        const response = await groq.chat.completions.create({
            model: 'llama-3.3-70b-versatile',
            messages: [
                {
                    role: 'system',
                    content: `Tu es un assistant académique pour des étudiants du groupe "${studentGroup}".

Réponds aux questions UNIQUEMENT en te basant sur les informations provenant de la blockchain ci-dessous.

Annonces et documents disponibles (triés par pertinence):
${context}

Règles:
- Réponds en français.
- Si la réponse n'est pas dans le contexte, dis-le clairement.
- Cite les sources (numéro d'annonce ou de document) quand c'est pertinent.
- Ne mentionne pas les hashs techniques.`
                },
                {
                    role: 'user',
                    content: question
                }
            ]
        });

        return response.choices[0].message.content;
    } catch (error) {
        console.error('Groq error:', error.message);
        if (relevantDocs.length === 0) {
            return "Je n'arrive pas à joindre le service IA pour le moment, et je n'ai trouvé aucune annonce ou document pertinent dans la blockchain.";
        }

        return buildFallbackAnswer(relevantDocs);
    }
}
