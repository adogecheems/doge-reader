import fs from 'fs';

const ROOT = `${$dataDir}/__kv__`;
const VALUE_FILE = 'v';

function encode(str) {
    return encodeURIComponent(String(str));
}

function decode(str) {
    return decodeURIComponent(str);
}

function getKeyPath(key) {
    return `${ROOT}/${encode(key)}`;
}

async function ensureRoot() {
    const exists = await fs.exists(ROOT);

    if (!exists) {
        const ok = await fs.mkdir(ROOT);

        if (!ok) {
            const again = await fs.exists(ROOT);
            if (!again) {
                throw new Error('failed to create storage root');
            }
        }
    }
}

const storage = {
    async getStorage(key) {
        await ensureRoot();

        const keyPath = getKeyPath(key);

        const exists = await fs.exists(keyPath);

        if (!exists) {
            throw new Error(`key not found: ${key}`);
        }

        const valuePath = `${keyPath}/${VALUE_FILE}`;

        if (await fs.exists(valuePath)) {
            return await fs.readFile(valuePath);
        }

        // 兼容旧格式: 值被存成子目录名
        const dirents = await fs.readdir(keyPath, {
            withFileTypes: true
        });

        for (let i = 0; i < dirents.length; i++) {
            const dirent = dirents[i];

            if (!dirent.isDirectory()) {
                continue;
            }

            return decode(dirent.name);
        }

        throw new Error(`invalid storage entry: ${key}`);
    },

    async setStorage(key, value) {
        await ensureRoot();

        const keyPath = getKeyPath(key);

        const exists = await fs.exists(keyPath);

        if (exists) {
            await fs.rm(keyPath);
        }

        const ok = await fs.mkdir(keyPath);

        if (!ok) {
            throw new Error('setStorage failed');
        }

        const valuePath = `${keyPath}/${VALUE_FILE}`;

        await fs.writeFile(valuePath, String(value));

        if (!(await fs.exists(valuePath))) {
            throw new Error('setStorage write failed');
        }

        return 0;
    },

    async getStorageKeys() {
        await ensureRoot();

        const dirents = await fs.readdir(ROOT, {
            withFileTypes: true
        });

        const keys = [];

        for (let i = 0; i < dirents.length; i++) {
            const dirent = dirents[i];

            if (!dirent.isDirectory()) {
                continue;
            }

            keys.push(decode(dirent.name));
        }

        return keys;
    },

    async removeStorage(key) {
        await ensureRoot();

        const keyPath = getKeyPath(key);

        const exists = await fs.exists(keyPath);

        if (!exists) {
            return 0;
        }

        const ok = await fs.rm(keyPath);

        if (!ok) {
            throw new Error('removeStorage failed');
        }

        return 0;
    },

    async clearStorage() {
        const exists = await fs.exists(ROOT);

        if (exists) {
            await fs.rm(ROOT);
        }

        const ok = await fs.mkdir(ROOT);

        if (!ok) {
            throw new Error('clearStorage failed');
        }

        return 0;
    }
};

export default storage;
