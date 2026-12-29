import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://findback-lostandfound.onrender.com';
const TOKEN_KEY = 'findback_token';

export default function ClaimScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ reportId: string; reportType: string; itemName: string }>();
  const [message, setMessage] = useState('');
  const [details, setDetails] = useState('');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const isFound = params.reportType === 'Found';

  const submit = async () => {
    if (!message.trim() || !details.trim() || !contact.trim()) {
      Alert.alert('Missing information', 'Please complete all fields.');
      return;
    }
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (!token) { Alert.alert('Login required', 'Please login first.'); router.replace('/login'); return; }
      const response = await fetch(`${API_URL}/api/claims`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reportId: params.reportId, message, identifyingDetails: details, contactInfo: contact }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not submit request.');
      Alert.alert('Request submitted', 'Your request has been sent to the report owner.', [{ text: 'OK', onPress: () => router.replace('/claims') }]);
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Could not submit request.');
    } finally { setLoading(false); }
  };

  return (
    <ScrollView className="bg-background flex-1" contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Submit Request', headerShown: true }} />
      <View className="mx-auto w-full max-w-[640px] gap-5">
        <View className="gap-2">
          <Text className="text-2xl font-bold">{isFound ? 'Claim this item' : 'I found this item'}</Text>
          <Text className="text-muted-foreground">Item: {params.itemName || 'Selected report'}</Text>
          <Text className="text-muted-foreground text-sm">{isFound ? 'Tell the poster why this item belongs to you. The owner will review your details.' : 'Tell the owner where and how you found the item so they can verify it.'}</Text>
        </View>
        <View className="gap-2">
          <Text className="font-semibold">{isFound ? 'Why do you believe this item is yours?' : 'Where and when did you find it?'}</Text>
          <Input value={message} onChangeText={setMessage} placeholder={isFound ? 'Explain when and where you lost it...' : 'Explain where and when you found it...'} multiline numberOfLines={4} textAlignVertical="top" className="h-28 py-3" />
        </View>
        <View className="gap-2">
          <Text className="font-semibold">Ownership / identifying details</Text>
          <Input value={details} onChangeText={setDetails} placeholder="Describe a private identifying feature..." multiline numberOfLines={4} textAlignVertical="top" className="h-28 py-3" />
          <Text className="text-muted-foreground text-xs">Do not share sensitive passwords, PINs or full payment-card details.</Text>
        </View>
        <View className="gap-2">
          <Text className="font-semibold">Your contact information</Text>
          <Input value={contact} onChangeText={setContact} placeholder="Phone number or email" autoCapitalize="none" keyboardType="default" />
          <Text className="text-muted-foreground text-xs">Only the report owner can access this after reviewing your request.</Text>
        </View>
        <Button disabled={loading} onPress={submit}>
          {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text>Submit Request</Text>}
        </Button>
        <Button variant="outline" disabled={loading} onPress={() => router.back()}><Text>Cancel</Text></Button>
      </View>
    </ScrollView>
  );
}
