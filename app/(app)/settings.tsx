import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { pushService } from '@/api/services/push.service';
import { useTheme } from '@/context/ThemeContext';

async function registerForPushNotificationsAsync() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    Alert.alert('Permission Denied', 'Enable notifications in your device settings.');
    return null;
  }
  try {
    const token = (await Notifications.getExpoPushTokenAsync()).data;
    await pushService.registerToken(token, 'EXPO');
  } catch (err) {
    console.warn('Failed to register push token:', err);
  }
  return finalStatus;
}

export default function Settings() {
  const { mode, isDark, setMode, palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [darkMode, setDarkMode] = useState(isDark);
  const [useSystemTheme, setUseSystemTheme] = useState(mode === 'system');
  const [notifications, setNotifications] = useState(false);

  useEffect(() => {
    setDarkMode(isDark);
    setUseSystemTheme(mode === 'system');
  }, [isDark, mode]);

  useEffect(() => {
    Notifications.getPermissionsAsync().then(({ status }) => {
      setNotifications(status === 'granted');
    });
  }, []);

  const handleToggleDarkMode = (v: boolean) => {
    setDarkMode(v);
    setMode(v ? 'dark' : 'light');
  };

  const handleToggleSystemTheme = (v: boolean) => {
    setUseSystemTheme(v);
    setMode(v ? 'system' : isDark ? 'dark' : 'light');
  };

  const handleToggleNotifications = async (v: boolean) => {
    if (v) {
      const status = await registerForPushNotificationsAsync();
      setNotifications(status === 'granted');
    } else {
      setNotifications(false);
    }
  };

  const sections = [
    {
      title: 'Appearance',
      items: [
        {
          icon: 'phone-portrait-outline' as const,
          color: '#8B5CF6',
          label: 'Use System Theme',
          toggle: true,
          value: useSystemTheme,
          onToggle: handleToggleSystemTheme,
        },
        {
          icon: 'moon-outline' as const,
          color: '#005EC4',
          label: 'Dark Mode',
          toggle: true,
          value: darkMode,
          onToggle: handleToggleDarkMode,
        },
      ],
    },
    {
      title: 'Notifications',
      items: [
        {
          icon: 'notifications-outline' as const,
          color: '#F59E0B',
          label: 'Push Notifications',
          toggle: true,
          value: notifications,
          onToggle: handleToggleNotifications,
        },
      ],
    },
    {
      title: 'Account',
      items: [
        {
          icon: 'language-outline' as const,
          color: '#EC4899',
          label: 'Language',
          onPress: () => {},
        },
      ],
    },
    {
      title: 'About',
      items: [
        {
          icon: 'document-text-outline' as const,
          color: '#64748B',
          label: 'Privacy Policy',
          onPress: () => {},
        },
        {
          icon: 'information-circle-outline' as const,
          color: '#64748B',
          label: 'App Version',
          value: '1.0.0',
          onPress: () => {},
        },
      ],
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      {/* ── Header ── */}
      <View
        style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: palette.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={palette.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Settings</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {sections.map((section) => (
          <View key={section.title} style={styles.sectionBlock}>
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>{section.title}</Text>
            {section.items.map((item: any, i: number) => {
              const isLast = i === section.items.length - 1;
              return (
                <TouchableOpacity
                  key={item.label}
                  style={[
                    styles.row,
                    !isLast && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: palette.border,
                    },
                  ]}
                  onPress={item.onPress}
                  activeOpacity={item.toggle ? 1 : 0.65}
                  disabled={item.toggle}>
                  {/* Icon */}
                  <View
                    style={[styles.rowIcon, { backgroundColor: (item.color || '#64748B') + '18' }]}>
                    <Ionicons name={item.icon} size={18} color={item.color || '#64748B'} />
                  </View>

                  {/* Label */}
                  <Text style={[styles.rowLabel, { color: palette.text }]}>{item.label}</Text>

                  {/* Right side */}
                  {item.toggle ? (
                    <Switch
                      onValueChange={item.onToggle}
                      value={item.value as boolean}
                      trackColor={{ false: palette.border, true: '#005EC4' }}
                      thumbColor="#FFFFFF"
                    />
                  ) : (item as any).value && typeof (item as any).value === 'string' ? (
                    <Text style={[styles.rowValue, { color: palette.textMuted }]}>
                      {(item as any).value}
                    </Text>
                  ) : (
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={palette.textMuted}
                      style={{ opacity: 0.4 }}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 20, letterSpacing: -0.3 },

  sectionBlock: { paddingHorizontal: 20, marginTop: 28 },
  sectionTitle: {
    fontFamily: 'NunitoBold',
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 10,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    gap: 14,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowLabel: { fontFamily: 'NunitoSemiBold', fontSize: 15, flex: 1 },
  rowValue: { fontFamily: 'Nunito', fontSize: 14 },
});
