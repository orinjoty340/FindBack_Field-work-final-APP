import AsyncStorage from '@react-native-async-storage/async-storage';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Send } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useColors } from '@/lib/useColors';
const API=process.env.EXPO_PUBLIC_API_URL||'https://findback-lostandfound.onrender.com';
type Msg={_id:string;text:string;sender:string|{_id:string;name?:string};createdAt?:string};
export default function ChatScreen(){
 const router=useRouter(),p=useLocalSearchParams<{conversationId?:string;reportId?:string;title?:string}>(),c=useColors(); const [id,setId]=useState(p.conversationId||''); const [messages,setMessages]=useState<Msg[]>([]); const [draft,setDraft]=useState(''); const [busy,setBusy]=useState(false); const [loading,setLoading]=useState(true); const scroll=useRef<ScrollView>(null);
 const getToken=async()=>{const t=await AsyncStorage.getItem('findback_token');if(!t)router.replace('/login');return t;};
 const load=useCallback(async()=>{try{const token=await getToken();if(!token)return;let conversationId=id;if(!conversationId&&p.reportId){const start=await fetch(`${API}/api/messages/start`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({reportId:p.reportId})});const sd=await start.json();if(!start.ok||!sd.success)throw new Error(sd.message||'Could not start chat');conversationId=sd.conversationId;setId(conversationId);}
 if(!conversationId)return;const r=await fetch(`${API}/api/messages/${conversationId}/messages`,{headers:{Authorization:`Bearer ${token}`}});const d=await r.json();if(!r.ok||!d.success)throw new Error(d.message||'Could not load chat');setMessages(d.messages||[]);
 }catch(e){console.log('Chat load:',e); }finally{setLoading(false);}},[id,p.reportId]);
 useEffect(()=>{load();const timer=setInterval(load,5000);return()=>clearInterval(timer);},[load]);
 const send=async()=>{const text=draft.trim();if(!text||!id||busy)return;setBusy(true);try{const token=await getToken();const r=await fetch(`${API}/api/messages/${id}/messages`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({text})});const d=await r.json();if(!r.ok||!d.success)throw new Error(d.message||'Message could not be sent');setDraft('');await load();}catch(e){console.log(e);}finally{setBusy(false);}};
 const me=async()=>{try{const raw=await AsyncStorage.getItem('findback_user');return raw?JSON.parse(raw):null;}catch{return null;}};
 const [myId,setMyId]=useState('');useEffect(()=>{me().then(u=>setMyId(String(u?.id||u?._id||'')));},[]);
 return <KeyboardAvoidingView className="bg-background flex-1" behavior={Platform.OS==='ios'?'padding':undefined}><Stack.Screen options={{title:p.title||'Chat',headerShown:true}}/>
 {loading?<ActivityIndicator className="mt-8" size="large"/>:<ScrollView ref={scroll} className="flex-1" contentContainerStyle={{padding:16,gap:10}} onContentSizeChange={()=>scroll.current?.scrollToEnd({animated:true})}>{messages.map(m=>{const sid=typeof m.sender==='string'?m.sender:m.sender?._id;const own=String(sid)===myId;return <View key={m._id} className={`max-w-[82%] rounded-2xl px-4 py-3 ${own?'bg-primary self-end':'bg-card border-border self-start border'}`}><Text className={own?'text-primary-foreground':'text-foreground'}>{m.text}</Text><Text className={`mt-1 text-[10px] ${own?'text-primary-foreground/70':'text-muted-foreground'}`}>{m.createdAt?new Date(m.createdAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):''}</Text></View>;})}{messages.length===0?<Text className="text-muted-foreground self-center mt-8">Say hello to start the conversation.</Text>:null}</ScrollView>}
 <View className="border-border bg-card flex-row items-end gap-2 border-t p-3"><TextInput value={draft} onChangeText={setDraft} placeholder="Write a message..." multiline maxLength={2000} className="bg-background text-foreground max-h-28 flex-1 rounded-2xl px-4 py-3" style={{minHeight:46}}/><Button disabled={!draft.trim()||busy||!id} size="icon" onPress={send}><Icon as={Send} size={18} className="text-primary-foreground"/></Button></View>
 </KeyboardAvoidingView>;
}
