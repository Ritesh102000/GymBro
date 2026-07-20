import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '@/auth-store';
import { colors } from '@/theme';
export default function Index(){const {ready,user}=useAuth();if(!ready)return <View style={{flex:1,alignItems:'center',justifyContent:'center'}}><ActivityIndicator color={colors.violet}/></View>;return <Redirect href={user?'/(tabs)':'/(auth)/login'}/>}
