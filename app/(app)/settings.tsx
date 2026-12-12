import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, ScrollView, StatusBar, Switch, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { pushService } from '@/api/services/push.service';
import { useTheme } from '@/context/ThemeContext';
import { T, shadow, space } from '@/components/fluent';
import { AppearanceSelect } from '@/components/fluent/AppearanceSelect';

async function enablePush(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }
  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') {
    if (current.canAskAgain === false) {
      Alert.alert('Notifications are off', 'Turn them on for Atlas in your phone’s Settings.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return false;
    }
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== 'granted') return false;
  try {
    const token = (await Notifications.getExpoPushTokenAsync()).data;
    await pushService.registerToken(token, 'EXPO');
  } catch (err) {
    console.warn('Failed to register push token:', err);
  }
  return true;
}

export default function Settings() {
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [pushOn, setPushOn] = useState(false);

  const refreshPermission = useCallback(() => {
    Notifications.getPermissionsAsync().then(({ status }) => setPushOn(status === 'granted'));
  }, []);
  useFocusEffect(refreshPermission);
  // Coming back from the phone's Settings app: re-read the permission.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshPermission());
    return () => sub.remove();
  }, [refreshPermission]);

  const onTogglePush = async (v: boolean) => {
    if (v) setPushOn(await enablePush());
    else
      Alert.alert('Turn off notifications', 'iOS manages this for each app. Open Settings to switch Atlas notifications off.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
  };

  const group = [{ borderRadius: 14, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.cardBorder, overflow: 'hidden' as const }, shadow(1, isDark)];
  const label = (t: string) => (
    <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: 8, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 0.6 }}>
      {t}
    </T>
  );
  const tile = (icon: React.ComponentProps<typeof Ionicons>['name']) => (
    <View style={{ width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.primarySoft }}>
      <Ionicons name={icon} size={17} color={palette.primary} />
    </View>
  );
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const build = Constants.expoConfig?.ios?.buildNumber ?? Constants.expoConfig?.android?.versionCode;

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: space.lg, paddingBottom: 6, flexDirection: 'row', alignItems: 'center' }}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Back" hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cardTertiary }}>
          <Ionicons name="chevron-back" size={22} color={palette.text} />
        </TouchableOpacity>
        <T style={{ flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', marginRight: 40 }}>Settings</T>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + 120 }}>
        {label('Appearance')}
        <AppearanceSelect />
        <T variant="caption" tone="muted" style={{ marginTop: 8, marginLeft: 4 }}>
          Device follows your phone’s light or dark setting.
        </T>

        {label('Notifications')}
        <View style={group}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg }}>
            {tile('notifications-outline')}
            <View style={{ flex: 1 }}>
              <T variant="body">Push notifications</T>
              <T variant="caption" tone="muted">Updates, fees and messages from the school</T>
            </View>
            <Switch value={pushOn} onValueChange={onTogglePush} trackColor={{ false: palette.border, true: palette.primary }} thumbColor="#FFFFFF" />
          </View>
        </View>

        {label('About')}
        <View style={group}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg }}>
            {tile('information-circle-outline')}
            <T variant="body" style={{ flex: 1 }}>Version</T>
            <T variant="body" tone="muted">{build ? `${version} (${build})` : version}</T>
          </View>
        </View>
        <T variant="caption" tone="muted" style={{ textAlign: 'center', marginTop: space.xl }}>
          Atlas · by Limitify
        </T>
      </ScrollView>
    </View>
  );
}
