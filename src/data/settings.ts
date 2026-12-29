import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseSettings } from '../domain/reminders';
import type { Settings } from '../domain/types';
import { WRITE_ERROR } from './repository';

const SETTINGS_KEY = 'trovedo:settings';

export async function loadSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (raw === null) return parseSettings(undefined);
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    console.warn('Preferências ilegíveis; usando o padrão.');
  }
  return parseSettings(data);
}

export async function storeSettings(settings: Settings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (cause) {
    throw new Error(WRITE_ERROR, { cause });
  }
}
