import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, ScreenHeader, ui } from '@/components/ui';
import { uploadProgressPhoto } from '@/media';
import { colors } from '@/theme';

export default function Progress() {
  const bars = [35, 48, 42, 70, 64, 88, 77, 93, 82, 96, 89, 100];
  const [uploading, setUploading] = useState(false);
  async function addPhoto(): Promise<void> {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: true,
    });
    if (picked.canceled) return;
    setUploading(true);
    try {
      await uploadProgressPhoto(picked.assets[0]!.uri, picked.assets[0]!.mimeType ?? 'image/jpeg');
      Alert.alert('Uploaded privately', 'Your photo is quarantined until safety processing finishes.');
    } catch (error) {
      Alert.alert('Upload failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setUploading(false);
    }
  }
  return <View style={ui.screen}><ScrollView contentContainerStyle={ui.content}><ScreenHeader eyebrow="LAST 30 DAYS" title="Your progress"/><View style={s.stats}>{[['12','workouts'],['86%','complete'],['4.8h','active']].map(([value,label])=><Card style={s.stat} key={label}><Text style={s.value}>{value}</Text><Text style={s.label}>{label}</Text></Card>)}</View><Card><Text style={ui.sectionTitle}>Consistency</Text><Text style={ui.body}>Verified from completed workout logs</Text><View style={s.chart}>{bars.map((bar,index)=><View key={index} style={[s.bar,{height:`${bar}%`}]}/>)}</View></Card><Text style={[ui.sectionTitle,{marginTop:30}]}>Measurements</Text><Card><View style={s.row}><Text style={s.rowLabel}>Body weight</Text><Text style={s.rowValue}>— Add entry</Text></View><View style={s.row}><Text style={s.rowLabel}>Waist</Text><Text style={s.rowValue}>— Add entry</Text></View></Card><Text style={[ui.sectionTitle,{marginTop:30}]}>Private progress media</Text><Pressable disabled={uploading} onPress={()=>void addPhoto()} style={s.upload}><Text style={s.uploadTitle}>{uploading?'Uploading…':'Add progress photo'}</Text><Text style={s.uploadCopy}>Encrypted transport · private quarantine · metadata removed</Text></Pressable></ScrollView></View>;
}
const s=StyleSheet.create({stats:{flexDirection:'row',gap:8,marginBottom:15},stat:{flex:1,padding:13},value:{fontSize:23,fontWeight:'900',color:colors.ink},label:{fontSize:8,textTransform:'uppercase',fontWeight:'900',color:colors.muted,marginTop:3},chart:{height:200,flexDirection:'row',alignItems:'flex-end',gap:5,marginTop:22},bar:{flex:1,backgroundColor:colors.violet,borderRadius:5},row:{flexDirection:'row',justifyContent:'space-between',paddingVertical:14,borderBottomWidth:1,borderBottomColor:colors.line},rowLabel:{fontWeight:'800',color:colors.ink},rowValue:{fontSize:11,color:colors.violet,fontWeight:'800'},upload:{backgroundColor:colors.ink,borderRadius:20,padding:20,marginBottom:30},uploadTitle:{color:'#fff',fontWeight:'900',fontSize:15},uploadCopy:{color:'#B9B4C7',fontSize:10,marginTop:5}});
