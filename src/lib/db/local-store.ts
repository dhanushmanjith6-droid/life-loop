import fs from "node:fs";
import path from "node:path";
import type {
  AiConversation,
  CalendarEventItem,
  DecisionJournalEntry,
  LifeExperiment,
  LifeProfile,
  OpportunityBookmark,
  PrivacySettings,
  ProgressMilestone,
  SavingsEntry,
  Simulation,
  TwinMemoryItem,
} from "@/types/lifeloop";

export interface LocalAuthRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
}

/** Stored profile shape mirrors Supabase PostgreSQL: sensitive financial data is AES-256-GCM encrypted at rest */
export interface StoredLocalProfile extends Omit<LifeProfile, "financial"> {
  encryptedFinancialPayload: string | null;
}

export interface LocalDatabaseFile {
  version: 1;
  users: LocalAuthRecord[];
  profiles: StoredLocalProfile[];
  simulations: Simulation[];
  experiments: LifeExperiment[];
  conversations: AiConversation[];
  milestones: ProgressMilestone[];
  savingsEntries: SavingsEntry[];
  privacySettings: PrivacySettings[];
  twinMemories: TwinMemoryItem[];
  journalEntries: DecisionJournalEntry[];
  opportunityBookmarks: OpportunityBookmark[];
  calendarEvents: CalendarEventItem[];
}

function getDbFilePath(): string {
  if (process.env.LIFELOOP_DEV_DB_PATH) {
    return process.env.LIFELOOP_DEV_DB_PATH;
  }
  return path.join(process.cwd(), "data", "lifeloop-dev-db.json");
}

function createEmptyDb(): LocalDatabaseFile {
  return {
    version: 1,
    users: [],
    profiles: [],
    simulations: [],
    experiments: [],
    conversations: [],
    milestones: [],
    savingsEntries: [],
    privacySettings: [],
    twinMemories: [],
    journalEntries: [],
    opportunityBookmarks: [],
    calendarEvents: [],
  };
}

export function readLocalDb(): LocalDatabaseFile {
  const filePath = getDbFilePath();
  if (!fs.existsSync(filePath)) {
    return createEmptyDb();
  }
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDatabaseFile>;
    return {
      ...createEmptyDb(),
      ...parsed,
    };
  } catch {
    return createEmptyDb();
  }
}

export function writeLocalDb(db: LocalDatabaseFile): void {
  const filePath = getDbFilePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpPath, filePath);
}

export function mutateLocalDb<T>(mutator: (db: LocalDatabaseFile) => T): T {
  const db = readLocalDb();
  const result = mutator(db);
  writeLocalDb(db);
  return result;
}
