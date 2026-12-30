import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useRouter } from 'expo-router';
import { MessageCircle, RefreshCw } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useColors } from '@/lib/useColors';
const API = process.env.EXPO_PUBLIC_API_URL || 'https://findback-lostandfound.onrender.com';
type Conversation = { _id:string; otherUser?:{name?:string}; report?:{itemName?:string;type?:string}; lastMessage?:{text?:string}; unread?:number };
export default function MessagesScreen(){
 const router=useRouter(), c=useColors(); const [items,setItems]=useState<Conversation[]>([]); const [loading,setLoading]=useState(true); const [refreshing,setRefreshing]=useState(false);
 const load=useCallback(async()=>{try{const token=await AsyncStorage.getItem('findback_token'); if(!token){router.replace('/login');return;} const r=await fetch(`${API}/api/messages`,{headers:{Authorization:`Bearer ${token}`}}); const d=await r.json(); if(!r.ok||!d.success)throw new Error(d.message||'Could not load messages');setItems(d.conversations||[]);}catch(e){console.log(e);}finally{setLoading(false);setRefreshing(false);}},[router]);
 useFocusEffect(useCallback(()=>{load();},[load]));
 return <ScrollView className="bg-background flex-1" contentContainerStyle={{padding:20,paddingBottom:48}} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{setRefreshing(true);load();}}/>}>
 <View className="mx-auto w-full max-w-[700px] gap-4"><View className="flex-row items-center justify-between"><View><Text className="text-2xl font-bold">Messages</Text><Text className="text-muted-foreground mt-1 text-sm">Your conversations about reported items.</Text></View><Pressable onPress={()=>{setRefreshing(true);load();}} className="bg-card rounded-xl p-3"><Icon as={RefreshCw} size={18}/></Pressable></View>
 {loading?<ActivityIndicator size="large"/>:items.length===0?<View className="border-border bg-card items-center rounded-2xl border p-8"><Icon as={MessageCircle} size={34} color={c.textMuted}/><Text className="mt-3 font-semibold">No messages yet</Text><Text className="text-muted-foreground mt-1 text-center text-sm">Open a report and tap Message to contact its owner.</Text></View>:items.map(x=><Pressable key={x._id} onPress={()=>router.push({pathname:'/chat',params:{conversationId:x._id,title:x.report?.itemName||'Conversation'}})} className="border-border bg-card flex-row items-center gap-3 rounded-2xl border p-4"><View className="bg-accent h-11 w-11 items-center justify-center rounded-full"><Icon as={MessageCircle} size={20} className="text-primary"/></View><View className="flex-1"><Text className="font-semibold">{x.otherUser?.name||'FindBack user'}</Text><Text className="text-primary text-xs">{x.report?.itemName||'Reported item'}</Text><Text className="text-muted-foreground mt-1 text-sm" numberOfLines={1}>{x.lastMessage?.text||'Start the conversation'}</Text></View>{(x.unread||0)>0?<View className="bg-primary min-w-6 items-center rounded-full px-2 py-1"><Text className="text-primary-foreground text-xs font-bold">{x.unread}</Text></View>:null}</Pressable>)}
 </View></ScrollView>;
}
