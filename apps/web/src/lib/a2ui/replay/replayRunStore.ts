import type { ReplayRun } from "./replayRun";

const DATABASE_NAME = "agent-stack-a2ui-replays";
const DATABASE_VERSION = 1;
const RUN_STORE_NAME = "runs";

let databasePromise: Promise<IDBDatabase> | undefined;

function openReplayDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
  }

  if (databasePromise) return databasePromise;

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(RUN_STORE_NAME)) {
        database.createObjectStore(RUN_STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        databasePromise = undefined;
      };
      resolve(request.result);
    };
    request.onerror = () => {
      databasePromise = undefined;
      reject(request.error ?? new Error("Could not open the replay library."));
    };
    request.onblocked = () => {
      databasePromise = undefined;
      reject(new Error("Close other sandbox tabs to update the replay library."));
    };
  });

  return databasePromise;
}

function waitForTransaction(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => {
      reject(transaction.error ?? new Error("The replay library transaction failed."));
    };
    transaction.onerror = () => {
      reject(transaction.error ?? new Error("The replay library transaction failed."));
    };
  });
}

export async function listReplayRuns(probeId?: string): Promise<ReplayRun[]> {
  const database = await openReplayDatabase();
  const transaction = database.transaction(RUN_STORE_NAME, "readonly");
  const transactionComplete = waitForTransaction(transaction);
  const request = transaction.objectStore(RUN_STORE_NAME).getAll();
  const runs = await new Promise<ReplayRun[]>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as ReplayRun[]);
    request.onerror = () => {
      reject(request.error ?? new Error("Could not read saved replay runs."));
    };
  });
  await transactionComplete;

  return runs
    .filter((run) => probeId === undefined || run.probeId === probeId)
    .toSorted((first, second) => second.capturedAt.localeCompare(first.capturedAt));
}

export async function saveReplayRun(run: ReplayRun): Promise<void> {
  const database = await openReplayDatabase();
  const transaction = database.transaction(RUN_STORE_NAME, "readwrite");
  transaction.objectStore(RUN_STORE_NAME).put(run);
  await waitForTransaction(transaction);
}

export async function deleteReplayRun(runId: string): Promise<void> {
  const database = await openReplayDatabase();
  const transaction = database.transaction(RUN_STORE_NAME, "readwrite");
  transaction.objectStore(RUN_STORE_NAME).delete(runId);
  await waitForTransaction(transaction);
}
