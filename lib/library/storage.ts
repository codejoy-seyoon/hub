import { isLibraryState, type LibraryState } from './model';

// This development page uses browser-only storage. No protected material or
// claimed authorization is supplied here; server-side membership is a later integration.
const DATABASE = 'bni-one-library-preview-v1';
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('workspace');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('자료 저장소를 열 수 없습니다. 다른 창을 닫고 다시 시도해 주세요.'));
  });
}
export async function readLibrary(): Promise<LibraryState | null> {
  const database = await openDatabase();
  try {
    const value = await new Promise<unknown>((resolve, reject) => {
      const request = database.transaction('workspace').objectStore('workspace').get('state');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (value === undefined) return null;
    if (!isLibraryState(value)) throw new Error('저장한 자료를 읽을 수 없어 예시 화면을 표시합니다. 기존 저장 내용은 덮어쓰지 않습니다.');
    return value;
  } finally { database.close(); }
}
export async function writeLibrary(state: LibraryState): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('workspace', 'readwrite');
      transaction.objectStore('workspace').put(state, 'state');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('저장을 완료하지 못했습니다.'));
    });
  } finally { database.close(); }
}
