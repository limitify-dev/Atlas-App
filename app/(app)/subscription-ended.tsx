import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { AuthService } from '@/api/services/auth.service';

export default function SubscriptionEndedScreen() {
  const { palette } = useTheme();
  const { signOut } = useAuth();
  const params = useLocalSearchParams();

  const reason = typeof params.reason === 'string' ? params.reason : null;
  const message = typeof params.message === 'string' ? params.message : null;
  const supportEmail =
    typeof params.supportEmail === 'string' ? params.supportEmail : null;
  const supportPhone =
    typeof params.supportPhone === 'string' ? params.supportPhone : null;

  const isSuspended = reason === 'suspended';

  const handleLogout = async () => {
    try {
      await AuthService.signOut();
    } catch {
      /* ignore */
    }
    await signOut();
    router.replace('/(auth)/login');
  };

  const contact = supportEmail || supportPhone;

  return (
    <View
      style={{ flex: 1, backgroundColor: palette.background }}
      className="px-6"
    >
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 40 }}
      >
        <View style={{ alignItems: 'center' }}>
          <View
            style={{
              width: 88,
              height: 88,
              borderRadius: 44,
              backgroundColor: isSuspended ? '#FEF3C7' : '#FEE2E2',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 24,
            }}
          >
            <Ionicons
              name={isSuspended ? 'ban' : 'calendar-outline'}
              size={44}
              color={isSuspended ? '#B45309' : '#B91C1C'}
            />
          </View>

          <Text
            style={{ color: palette.text, fontSize: 24, fontWeight: '800', textAlign: 'center' }}
          >
            {isSuspended ? 'Access Suspended' : 'Your subscription has ended'}
          </Text>

          <Text
            style={{
              color: palette.textMuted,
              fontSize: 15,
              textAlign: 'center',
              marginTop: 12,
              lineHeight: 22,
              maxWidth: 320,
            }}
          >
            {message ||
              'Please contact your system administrator to restore access.'}
          </Text>

          {contact ? (
            <View
              style={{
                backgroundColor: palette.card,
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: 16,
                padding: 20,
                marginTop: 28,
                width: '100%',
                maxWidth: 360,
              }}
            >
              <Text
                style={{
                  color: palette.textMuted,
                  fontSize: 12,
                  fontWeight: '600',
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                  marginBottom: 12,
                }}
              >
                Contact your administrator
              </Text>

              {supportEmail ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`mailto:${supportEmail}`)}
                  style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}
                >
                  <Ionicons name="mail-outline" size={20} color={palette.primary} />
                  <Text style={{ color: palette.text, fontSize: 15, marginLeft: 12 }}>
                    {supportEmail}
                  </Text>
                </TouchableOpacity>
              ) : null}

              {supportPhone ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(`tel:${supportPhone}`)}
                  style={{ flexDirection: 'row', alignItems: 'center' }}
                >
                  <Ionicons name="call-outline" size={20} color={palette.primary} />
                  <Text style={{ color: palette.text, fontSize: 15, marginLeft: 12 }}>
                    {supportPhone}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <TouchableOpacity
            onPress={handleLogout}
            style={{
              backgroundColor: palette.primary,
              borderRadius: 14,
              paddingVertical: 15,
              paddingHorizontal: 32,
              marginTop: 32,
              width: '100%',
              maxWidth: 360,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>
              Return to Login
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
