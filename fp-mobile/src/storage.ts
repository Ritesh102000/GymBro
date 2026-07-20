import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const prefix = 'fp.mobile.';
export async function saveSecure(key:string,value:string){ if(Platform.OS==='web'){ localStorage.setItem(prefix+key,value); return; } await SecureStore.setItemAsync(prefix+key,value,{ keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }); }
export async function readSecure(key:string){ if(Platform.OS==='web') return localStorage.getItem(prefix+key); return SecureStore.getItemAsync(prefix+key); }
export async function deleteSecure(key:string){ if(Platform.OS==='web'){ localStorage.removeItem(prefix+key); return; } await SecureStore.deleteItemAsync(prefix+key); }
