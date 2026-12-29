import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://findback-lostandfound.onrender.com';
const TOKEN_KEY = 'findback_token';
type Claim = { _id: string; status: 'Pending' | 'Accepted' | 'Rejected'; message: string; identifyingDetails?: string; contactInfo?: string; rejectionReason?: string; report?: { itemName?: string; type?: string; location?: string }; owner?: { name?: string }; claimant?: { name?: string } };

export default function ClaimsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<'my' | 'received'>('my');
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (!token) { router.replace('/login'); return; }
      const response = await fetch(`${API_URL}/api/claims/${tab}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not load requests.');
      setClaims(Array.isArray(data.claims) ? data.claims : []);
    } catch (error) { Alert.alert('Error', error instanceof Error ? error.message : 'Could not load requests.'); }
    finally { setLoading(false); }
  }, [router, tab]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const decide = async (claimId: string, action: 'accept' | 'reject') => {
    setBusyId(claimId);
    try {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      const response = await fetch(`${API_URL}/api/claims/${claimId}/${action}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({}),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Action failed.');
      Alert.alert('Success', data.message);
      await load();
    } catch (error) { Alert.alert('Error', error instanceof Error ? error.message : 'Action failed.'); }
    finally { setBusyId(''); }
  };

  const showDetails = async (claim: Claim) => {
    try {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      const response = await fetch(`${API_URL}/api/claims/${claim._id}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not load details.');
      const item = data.claim;
      const contact = item.contactExchange ? `

Claimant contact: ${item.contactExchange.claimantContact}
Owner email: ${item.contactExchange.ownerEmail}` : 'Contact details are shared after acceptance.';


      Alert.alert('Request details', `${item.message}

Identifying details: ${item.identifyingDetails || 'Private'}${contact}`);
    } catch (error) { Alert.alert('Error', error instanceof Error ? error.message : 'Could not load details.'); }
  };

  return (
    <ScrollView className="bg-background flex-1" contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
      <Stack.Screen options={{ title: 'Claims', headerShown: true }} />
      <View className="mx-auto w-full max-w-[700px] gap-4">
        <Text className="text-2xl font-bold">Claim Management</Text>
        <Text className="text-muted-foreground text-sm">Track requests you submitted and requests received for your reports.</Text>
        <View className="flex-row gap-2">
          <Button className="flex-1" variant={tab === 'my' ? 'default' : 'outline'} onPress={() => setTab('my')}><Text>My Requests</Text></Button>
          <Button className="flex-1" variant={tab === 'received' ? 'default' : 'outline'} onPress={() => setTab('received')}><Text>Received</Text></Button>
        </View>
        {loading ? <ActivityIndicator size="large" /> : claims.length === 0 ? (
          <View className="border-border bg-card rounded-2xl border p-5"><Text className="font-semibold">No requests found</Text><Text className="text-muted-foreground mt-1 text-sm">Requests will appear here when available.</Text></View>
        ) : claims.map((claim) => (
          <View key={claim._id} className="border-border bg-card gap-3 rounded-2xl border p-4">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="flex-1 text-lg font-semibold">{claim.report?.itemName || 'Reported item'}</Text>
              <View className="rounded-full bg-secondary px-3 py-1"><Text className="text-xs font-semibold">{claim.status}</Text></View>
            </View>
            <Text className="text-muted-foreground text-sm">{tab === 'my' ? `Report owner: ${claim.owner?.name || 'User'}` : `Requested by: ${claim.claimant?.name || 'User'}`}</Text>
            <Text numberOfLines={2} className="text-sm">{claim.message}</Text>
            <Button variant="outline" size="sm" onPress={() => showDetails(claim)}><Text>View Details</Text></Button>
            {tab === 'received' && claim.status === 'Pending' ? (
              <View className="flex-row gap-2">
                <Button className="flex-1" disabled={busyId === claim._id} onPress={() => decide(claim._id, 'accept')}><Text>Accept</Text></Button>
                <Button className="flex-1" variant="destructive" disabled={busyId === claim._id} onPress={() => decide(claim._id, 'reject')}><Text>Reject</Text></Button>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
