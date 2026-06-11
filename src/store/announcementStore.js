import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const STORE_PATH = join(__dirname, 'announcements.json');

function ensureStoreFile() {
    if (!existsSync(__dirname)) {
        mkdirSync(__dirname, { recursive: true });
    }

    if (!existsSync(STORE_PATH)) {
        writeFileSync(STORE_PATH, '{}\n', 'utf8');
    }
}

function readStoreFromDisk() {
    ensureStoreFile();

    try {
        const raw = readFileSync(STORE_PATH, 'utf8').trim();
        return raw ? JSON.parse(raw) : {};
    } catch (error) {
        console.error('Cannot read announcements store:', error.message);
        return {};
    }
}

let store = readStoreFromDisk();

function writeStoreToDisk() {
    ensureStoreFile();
    writeFileSync(STORE_PATH, `${JSON.stringify(store, null, 2)}\n`, 'utf8');
}

export function saveAnnouncementContent(id, announcement) {
    const key = String(id);

    store[key] = {
        title: announcement.title,
        content: announcement.content,
        category: announcement.category,
        targetGroup: announcement.targetGroup,
        timestamp: Number(announcement.timestamp),
        publisher: announcement.publisher
    };

    writeStoreToDisk();
    return store[key];
}

export function getAnnouncementContent(id) {
    return store[String(id)] || null;
}

export function enrichAnnouncement(announcement) {
    const local = getAnnouncementContent(announcement.id);
    const publisher = announcement.publisher || announcement.professor || local?.publisher || '';

    return {
        ...announcement,
        title: local?.title || '',
        content: local?.content || '',
        category: announcement.category || local?.category || 'general',
        targetGroup: announcement.targetGroup || local?.targetGroup || 'all',
        timestamp: Number(announcement.timestamp || local?.timestamp || 0),
        publisher,
        professor: announcement.professor || publisher
    };
}

export function enrichAnnouncements(announcements) {
    return announcements.map(enrichAnnouncement);
}
