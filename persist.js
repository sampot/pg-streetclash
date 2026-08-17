const KEY = "progress";

/** @param {typeof window.PG.kv} kv */
export async function loadProgress(kv) {
  try {
    const raw = await kv.get(KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

/** @param {typeof window.PG.kv} kv @param {object} data */
export async function saveProgress(kv, data) {
  try {
    await kv.put(KEY, JSON.stringify(data));
  } catch {
    /* degrade gracefully */
  }
  return data;
}
