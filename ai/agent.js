import { publicClient, contracts } from '../blockchain.js';
import Groq from 'groq-sdk';
import dotenv from 'dotenv';
dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ── Simple Vector Store ─────────────────────────────────────
class VectorStore {
    constructor() {
        this.chunks = [];
    }

    addChunk(id, text, metadata = {}) {
        const embedding = this._computeEmbedding(text);
        this.chunks.push({ id, text, embedding, metadata });
    }

    // TF-IDF inspired: character n-grams + word frequency
    _computeEmbedding(text) {
        const lower = text.toLowerCase();
        const features = {};
        // Character bigrams
        for (let i = 0; i < lower.length - 1; i++) {
            const bigram = lower.substring(i, i + 2);
            features[bigram] = (features[bigram] || 0) + 1;
        }
        // Word frequency (words > 2 chars)
        const words = lower.split(/\s+/);
        for (const word of words) {
            if (word.length > 2) {
                features['w:' + word] = (features['w:' + word] || 0) + 1;
            }
        }
        return features;
    }

    _cosineSimilarity(a, b) {
        let dot = 0, normA = 0, normB = 0;
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        for (const key of keys) {
            const va = a[key] || 0;
            const vb = b[key] || 0;
            dot += va * vb;
            normA += va * va;
            normB += vb * vb;
        }
        if (normA === 0 || normB === 0) return 0;
        return dot / (Math.sqrt(normA) * Math.sqrt(normB));
    }

    retrieveTopK(query, k = 5) {
        if (this.chunks.length === 0) return [];
        const queryEmb = this._computeEmbedding(query);
        const scored = this.chunks.map(chunk => ({
            ...chunk,
            score: this._cosineSimilarity(queryEmb, chunk.embedding)
        }));
        scored.sort((a, b) => b.score - a.score);
        return scored.slice(0, k);
    }
}

// ── Chunking ─────────────────────────────────────────────────
function chunkText(text, maxChars = 300) {
    if (!text || text.length <= maxChars) return [text];
    const chunks = [];
    const sentences = text.match(/[^.!?\n]+[.!?\n]*/g) || [text];
    let current = '';
    for (const sentence of sentences) {
        const trimmed = sentence.trim();
        if (!trimmed) continue;
        if ((current + ' ' + trimmed).length > maxChars && current.length > 0) {
            chunks.push(current.trim());
            current = trimmed;
        } else {
            current += (current ? ' ' : '') + trimmed;
        }
    }
    if (current.trim()) chunks.push(current.trim());
    return chunks;
}

// ── Data retrieval from blockchain ──────────────────────────
async function fetchBlockchainData(studentGroup) {
    const count = await publicClient.readContract({
        address: contracts.announcementLog.address,
        abi: contracts.announcementLog.abi,
        functionName: 'announcementCount'
    });

    const announcements = [];
    for (let i = 1; i <= Number(count); i++) {
        const a = await publicClient.readContract({
            address: contracts.announcementLog.address,
            abi: contracts.announcementLog.abi,
            functionName: 'getAnnouncement',
            args: [BigInt(i)]
        });
        if (a.targetGroup === studentGroup || a.targetGroup === 'all') {
            announcements.push({
                id: a.id.toString(),
                professor: a.professor,
                category: a.category,
                targetGroup: a.targetGroup,
                contentHash: a.contentHash,
                timestamp: new Date(Number(a.timestamp) * 1000).toLocaleString()
            });
        }
    }
    return announcements;
}

// ── RAG Pipeline ────────────────────────────────────────────
export async function askAgent(question, studentGroup) {
    // 1 — RETRIEVAL : fetch announcements from blockchain
    const announcements = await fetchBlockchainData(studentGroup);

    if (announcements.length === 0) {
        return "Aucune annonce disponible pour le moment.";
    }

    // 2 — CHUNKING : build text representation for each announcement
    const store = new VectorStore();
    for (const a of announcements) {
        const text = `Annonce #${a.id} [${a.category}] groupe: ${a.targetGroup} - Hash: ${a.contentHash} - Publiée le ${a.timestamp} par ${a.professor}`;
        const chunks = chunkText(text);
        chunks.forEach((chunk, idx) => {
            store.addChunk(`${a.id}-${idx}`, chunk, { id: a.id, category: a.category });
        });
    }

    // 3 — RETRIEVAL : find top-K relevant chunks
    const topK = store.retrieveTopK(question, 5);

    // 4 — CONTEXT CONSTRUCTION
    const context = topK.length > 0
        ? topK.map(c => `[${c.metadata.category} #${c.metadata.id}] ${c.text} (pertinence: ${(c.score * 100).toFixed(1)}%)`).join('\n')
        : 'Aucune information pertinente trouvée dans la blockchain.';

    // 5 — GENERATION : call Groq
    const response = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        messages: [
            {
                role: 'system',
                content: `Tu es un assistant académique. Réponds aux questions des étudiants 
en te basant UNIQUEMENT sur les annonces suivantes de la blockchain :

${context}

Règles :
- Réponds en français.
- Si la réponse n'est pas dans les annonces, dis-le clairement.
- Cite les numéros d'annonce quand c'est pertinent.`
            },
            {
                role: 'user',
                content: question
            }
        ]
    });

    return response.choices[0].message.content;
}
