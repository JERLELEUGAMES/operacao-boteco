import { ORDER_IDS, type OrderId } from './game/Orders';
import type { AudioSettings } from './audio/SoundManager';
import { CAMPAIGN } from './config/campaignConfig';
import { isCheckpoint, type Checkpoint } from './game/Checkpoint';

export const CAMPAIGN_KEY = 'operacao-boteco:campanha:v1';
const PREFERENCES_KEY = 'operacao-boteco:preferencias:v1';

export function createRunId(): string {
  return Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4)),
    (part) => part.toString(16).padStart(8, '0')).join('');
}

interface CampaignSave {
  runId: string | null;
  completedTurns: number;
  trincaUnlocked?: true;
  checkpoint: Checkpoint | null;
}

function read(key: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? 'null');
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch {
    // A game can still run in memory when browser storage is unavailable.
  }
  return {};
}

function write(key: string, value: object): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Keep this session playable even if the browser refuses the write.
  }
}

export function readCampaign(): CampaignSave {
  const stored = read(CAMPAIGN_KEY);
  const count = stored.completedTurns;
  const completedTurns = typeof count === 'number' && Number.isInteger(count)
    && count >= 0 && count <= CAMPAIGN.length ? count : 0;
  const checkpoint = isCheckpoint(stored.checkpoint, completedTurns) ? stored.checkpoint : null;
  return {
    runId: typeof stored.runId === 'string' && stored.runId ? stored.runId : checkpoint ? 'legacy' : null,
    completedTurns,
    ...(completedTurns >= 1 && stored.trincaUnlocked === true ? { trincaUnlocked: true as const } : {}),
    checkpoint,
  };
}

export function writeCampaign(save: CampaignSave, replaceRun = false): CampaignSave {
  const current = readCampaign();
  const completedTurns = Math.max(save.completedTurns, current.completedTurns);
  const belongsToAnotherRun = current.runId !== null && current.runId !== save.runId;
  const next: CampaignSave = {
    ...(!replaceRun && belongsToAnotherRun ? current : save),
    completedTurns,
    ...(current.trincaUnlocked || save.trincaUnlocked ? { trincaUnlocked: true } : {}),
  };
  write(CAMPAIGN_KEY, next);
  return next;
}

export function readPreferences(defaultAudio: AudioSettings) {
  const stored = read(PREFERENCES_KEY);
  const audio = { ...defaultAudio };
  for (const key of ['masterVolume', 'musicVolume', 'sfxVolume'] as const) {
    const value = stored[key];
    if (typeof value === 'number' && value >= 0 && value <= 1) audio[key] = value;
  }
  if (typeof stored.muted === 'boolean') audio.muted = stored.muted;
  return {
    audio,
    tutorialEnabled: typeof stored.tutorialEnabled === 'boolean' ? stored.tutorialEnabled : true,
  };
}

export function writePreferences(audio: AudioSettings, tutorialEnabled: boolean): void {
  write(PREFERENCES_KEY, { ...audio, tutorialEnabled });
}

export const ORDERS_KEY = 'operacao-boteco:comandas:v1';

export function readOrders(): OrderId[] {
  const saved = read(ORDERS_KEY);
  return ORDER_IDS.filter(id => saved[id] === true);
}

export function saveOrder(earned: OrderId, current: readonly string[]): OrderId[] {
  const obtained = new Set([...current, ...readOrders(), earned]);
  const orders = ORDER_IDS.filter(id => obtained.has(id));
  write(ORDERS_KEY, Object.fromEntries(orders.map(id => [id, true])));
  return orders;
}
