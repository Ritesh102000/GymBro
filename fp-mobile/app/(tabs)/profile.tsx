import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth-store';
import { ScreenHeader, ui } from '@/components/ui';
import { colors } from '@/theme';

export default function Profile(){
  const user=useAuth(state=>state.user);const trainer=user?.roles.includes('trainer');
  const rows=[...(trainer?[['Trainer workspace','Clients, weekly hours and package schedules',()=>router.push('/trainer-dashboard')] as const]:[]),['Settings & privacy','Devices, consent, export and deletion',()=>router.push('/settings')] as const,['Account recovery','Password and OTP security',()=>router.push('/settings')] as const];
  return <View style={ui.screen}><ScrollView contentContainerStyle={ui.content}><ScreenHeader eyebrow="YOUR ACCOUNT" title="Profile"/><View style={s.profile}><View style={[ui.avatar,{width:74,height:74,borderRadius:24}]}><Text style={[ui.avatarText,{fontSize:20}]}>GB</Text></View><View><Text style={s.name}>{trainer?'Trainer account':'GymBro member'}</Text><Text style={s.email}>{user?.roles.join(' · ')} · Metric</Text></View></View>{rows.map(([title,copy,onPress])=><Pressable key={title} onPress={onPress} style={s.row}><View><Text style={s.rowTitle}>{title}</Text><Text style={s.rowCopy}>{copy}</Text></View><Text style={s.arrow}>→</Text></Pressable>)}</ScrollView></View>;
}
const s=StyleSheet.create({profile:{flexDirection:'row',alignItems:'center',gap:15,marginBottom:26},name:{fontSize:19,fontWeight:'900',color:colors.ink},email:{fontSize:10,color:colors.muted,marginTop:3},row:{paddingVertical:18,borderBottomWidth:1,borderBottomColor:colors.line,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},rowTitle:{fontSize:14,fontWeight:'900',color:colors.ink},rowCopy:{fontSize:9,color:colors.muted,marginTop:4},arrow:{fontSize:18,color:colors.violet}});
