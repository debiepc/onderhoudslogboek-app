// Web-fallback voor preview in Codespaces (Expo gebruikt op iOS/Android automatisch database.ts)
export async function getDatabase(): Promise<null> {
  return null;
}

export async function initDatabase(): Promise<void> {
  console.log('Web preview actief: database-initialisatie overgeslagen (gebruikt web-opslag).');
  return Promise.resolve();
}