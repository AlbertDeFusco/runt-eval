import { makeAdapter } from "@livestore/adapter-node";
import { makeCfSync } from "@livestore/sync-cf";
import { makeSchema, State, Store as LiveStore } from "@livestore/livestore";
import { events, materializers, tables, createStorePromise } from "@runtimed/schema";

// Create the store schema manually for 0.7.1+
const state = State.SQLite.makeState({ tables, materializers });
const schema = makeSchema({ events, state });
export type Store = LiveStore<typeof schema>;

export interface LiveStoreConfig {
  notebookId: string;
  clientId?: string;
  authToken?: string;
  syncUrl?: string;
}

/**
 * Create a LiveStore instance with the standard configuration
 * This helper function can be used in both notebook-automation.ts and main.ts
 */
export async function createLiveStore(config: LiveStoreConfig) {
  const {
    notebookId,
    clientId = "default-client",
    authToken,
    syncUrl = "wss://app.runt.run/livestore"
  } = config;

  // Get auth token from config or environment
  const token = authToken || Deno.env.get("RUNT_API_KEY") || Deno.env.get("AUTH_TOKEN");
  
  if (!token) {
    throw new Error(
      "RUNT_API_KEY or AUTH_TOKEN is required for LiveStore sync"
    );
  }

  console.log("📡 Creating LiveStore connection...");
  console.log(`🔗 Sync URL: ${syncUrl}`);
  console.log(`📓 Notebook: ${notebookId}`);
  console.log(`👤 Client: ${clientId}`);

  // Create adapter with sync backend
  const adapter = makeAdapter({
    storage: { type: "in-memory" },
    sync: {
      backend: makeCfSync({ url: syncUrl }),
      onSyncError: "shutdown",
    },
  });

  // Create the store
  const store = await createStorePromise({
    schema,
    adapter,
    storeId: notebookId,
    syncPayload: {
      authToken: token,
      runtime: true,
      clientId,
    },
  });

  console.log("✅ LiveStore created successfully");

  return { store, adapter };
}

/**
 * Create a LiveStore instance specifically for automation clients
 */
export async function createAutomationStore(notebookId: string) {
  const { store } = await createLiveStore({
    notebookId,
    // clientId: "automation-client",
  });
  return store;
}

/**
 * Create a LiveStore instance specifically for runtime agents
 */
export async function createRuntimeStore(notebookId: string) {
  return await createLiveStore({
    notebookId,
    // clientId: userId,
  });
}
