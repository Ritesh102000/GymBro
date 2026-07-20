import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import { readSecure, saveSecure } from './storage';

function uuid(): string {
  return globalThis.crypto?.randomUUID?.() ?? `device-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function installationId(): Promise<string> {
  const existing = await readSecure('installation-id');
  if (existing) return existing;
  const value = uuid();
  await saveSecure('installation-id', value);
  return value;
}

export async function registerPushDevice(): Promise<void> {
  if (Platform.OS === 'web') return;
  const permission = await Notifications.getPermissionsAsync();
  const status = permission.granted
    ? permission.status
    : (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId || projectId.startsWith('00000000')) return;
  const pushToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api('/devices', {
    method: 'POST',
    body: JSON.stringify({
      platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      device_id: await installationId(),
      push_token: pushToken,
      app_version: Constants.expoConfig?.version,
      locale: Intl.DateTimeFormat().resolvedOptions().locale,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }),
  });
}
