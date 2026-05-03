import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StampCard } from '../hooks/useStamps';

const STORAGE_KEY = '@bonuscard/stamps';

interface StampMap {
  [programId: string]: StampCard;
}

async function readMap(): Promise<StampMap> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : {};
}

async function writeMap(map: StampMap): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

export async function getCards(): Promise<StampCard[]> {
  const map = await readMap();
  return Object.values(map);
}

export async function getCard(programId: string): Promise<StampCard | undefined> {
  const map = await readMap();
  return map[programId];
}

export async function addStamp(program: {
  programId: string;
  reward: string;
  targetStamps: number;
}): Promise<StampCard> {
  const map = await readMap();
  const existing = map[program.programId];

const card: StampCard = {
    id: program.programId,
    programId: program.programId,
    businessId: '',
    businessName: existing?.businessName ?? '',
    businessLogo: existing?.businessLogo ?? null,
    reward: program.reward,
    currentStamps: (existing?.currentStamps ?? 0) + 1,
    targetStamps: program.targetStamps,
    isAnonymous: true,
    hasAvailableReward: false,
    oldestAvailableReward: null,
  };

  map[program.programId] = card;
  await writeMap(map);
  return card;
}

export async function clearAll(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}

