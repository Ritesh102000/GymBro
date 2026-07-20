import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuth } from '@/auth-store';
import { registerPushDevice } from '@/device';
import { colors } from '@/theme';

export default function RootLayout(){const [client]=useState(()=>new QueryClient({defaultOptions:{queries:{retry:2,staleTime:30_000},mutations:{retry:1}}}));const hydrate=useAuth(s=>s.hydrate);const accessToken=useAuth(s=>s.accessToken);useEffect(()=>{void hydrate()},[hydrate]);useEffect(()=>{if(accessToken)void registerPushDevice().catch(()=>undefined)},[accessToken]);return <GestureHandlerRootView style={{flex:1}}><SafeAreaProvider><QueryClientProvider client={client}><StatusBar style="dark"/><Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:colors.paper}}}><Stack.Screen name="(auth)"/><Stack.Screen name="(tabs)"/><Stack.Screen name="trainer/[id]" options={{presentation:'modal'}}/><Stack.Screen name="booking/[trainerId]" options={{presentation:'modal'}}/><Stack.Screen name="booking/session/[bookingId]" options={{presentation:'modal'}}/><Stack.Screen name="trainer-dashboard"/><Stack.Screen name="settings"/></Stack></QueryClientProvider></SafeAreaProvider></GestureHandlerRootView>}
