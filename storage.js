export async function setSyncStorageValue(key, value) {
    await browser.storage.sync.set({ [key]: value });
}

export async function getSyncStorageValue(key) {
    const result = await browser.storage.sync.get([key]);
    return result[key];
}