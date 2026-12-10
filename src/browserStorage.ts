import type { AudioSettings } from './audio/SoundManager';
import { CAMPAIGN } from './config/campaignConfig';
import { isCheckpoint, type Checkpoint } from './game/Checkpoint';

const CAMPAIGN_KEY = 'operacao-boteco:campanha:v1';
const PREFERENCES_KEY = 'operacao-boteco:preferencias:v1';

interface CampaignSave {
  completedTurns: number;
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
  return {
    completedTurns,
    checkpoint: isCheckpoint(stored.checkpoint, completedTurns) ? stored.checkpoint : null,
  };
}

export function writeCampaign(save: CampaignSave): CampaignSave {
  const completedTurns = Math.max(save.completedTurns, readCampaign().completedTurns);
  const previous = { ...save, completedTurns };
  write(CAMPAIGN_KEY, previous);
  return previous;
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
