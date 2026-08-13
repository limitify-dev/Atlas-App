import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  StatusBar,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { chatService } from '@/api/services/chat.service';
import { getDisplayRole } from '@/lib/formatRole';
import { useTheme } from '@/context/ThemeContext';
import type { PersonSearchResult } from '@/api/services/user.service';

export default function StaffDetail() {
  const params = useLocalSearchParams<{ person?: string }>();
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const person: PersonSearchResult | null = useMemo(() => {
    if (typeof params.person !== 'string') return null;
    try {
      return JSON.parse(params.person);
    } catch {
      return null;
    }
  }, [params.person]);

  if (!person) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: palette.background, alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
        <Ionicons name="alert-circle-outline" size={64} color="#ef4444" />
        <Text style={[styles.emptyTitle, { color: palette.text }]}>Profile not found</Text>
        <TouchableOpacity onPress={() => router.back()} style={[styles.emptyBtn, { backgroundColor: palette.primary }]}>
          <Text style={styles.emptyBtnText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isTeacher = person.userType === 'TEACHER';
  const roleLabel = isTeacher ? 'Teacher' : person.staff?.staffRole ? getDisplayRole(person) : 'Staff';
  const department = person.teacher?.department || person.staff?.department;
  const photo = person.avatar || person.teacher?.photoUrl || person.staff?.photoUrl;
  const accentColor = isTeacher ? '#10B981' : '#8B5CF6';

  const handleMessage = async () => {
    try {
      const res = await chatService.getOrCreateConversation(person.id);
      const conversation = res.data;
      router.push({
        pathname: '/(staff-modal)/chat',
        params: {
          conversationId: conversation.id,
          participantName: person.name,
          participantAvatar: photo || '',
          displayRole: roleLabel,
          conversationType: 'DIRECT',
          isReadOnly: '0',
        },
      } as any);
    } catch (error) {
      console.error('Failed to start conversation', error);
      Alert.alert('Error', 'Could not start conversation');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar translucent backgroundColor="transparent" barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={[styles.header, { paddingTop: insets.top + 10, borderBottomColor: palette.border, backgroundColor: palette.background }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10} style={styles.backButton}>
          <Ionicons name="chevron-back" size={26} color={palette.text} />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>{person.name}</Text>
          <Text style={[styles.headerSubtitle, { color: palette.textMuted }]} numberOfLines={1}>{roleLabel}</Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: person.status === 'ACTIVE' ? '#10B98118' : palette.cardSoft }]}>
          <View style={[styles.statusDot, { backgroundColor: person.status === 'ACTIVE' ? '#10B981' : '#94A3B8' }]} />
          <Text style={[styles.statusText, { color: person.status === 'ACTIVE' ? '#10B981' : palette.textMuted }]}>
            {person.status === 'ACTIVE' ? 'Active' : person.status || 'Unknown'}
          </Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}>
        <View style={[styles.summaryStrip, { borderBottomColor: palette.border }]}>
          <View style={[styles.summaryAvatar, { backgroundColor: accentColor + '18' }]}>
            {photo ? (
              <Image source={{ uri: photo }} style={styles.summaryAvatarImage} />
            ) : (
              <Text style={[styles.summaryAvatarInitial, { color: accentColor }]}>
                {person.name?.[0]?.toUpperCase() || '?'}
              </Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.summaryName, { color: palette.text }]} numberOfLines={1}>{person.name}</Text>
            <View style={styles.summaryTagsRow}>
              <View style={[styles.rolePill, { backgroundColor: accentColor + '18' }]}>
                <Ionicons name={isTeacher ? 'book-outline' : 'briefcase-outline'} size={11} color={accentColor} />
                <Text style={[styles.rolePillText, { color: accentColor }]}>{roleLabel}</Text>
              </View>
              {!!department && (
                <Text style={[styles.department, { color: palette.textMuted }]} numberOfLines={1}>{department}</Text>
              )}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionHeading, { color: palette.textMuted }]}>Contact information</Text>
          <View style={[styles.card, { borderColor: palette.border, backgroundColor: palette.card }]}>
            <InfoRow icon="mail" label="Email" value={person.email || 'N/A'} palette={palette} />
            <InfoRow icon="at" label="Username" value={person.username || 'N/A'} palette={palette} last />
          </View>

          <Text style={[styles.sectionHeading, { color: palette.textMuted }]}>Direct actions</Text>
          <TouchableOpacity
            onPress={handleMessage}
            activeOpacity={0.85}
            style={[styles.messageBtn, { backgroundColor: palette.primary }]}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color="white" />
            <Text style={styles.messageBtnText}>Send Message</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

function InfoRow({ icon, label, value, last = false, palette }: any) {
  return (
    <View style={[styles.infoRow, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border }]}>
      <View style={[styles.infoIcon, { backgroundColor: palette.cardSoft }]}>
        <Ionicons name={icon} size={17} color={palette.primary} />
      </View>
      <View style={styles.infoCopy}>
        <Text style={[styles.infoLabel, { color: palette.textMuted }]}>{label}</Text>
        <Text style={[styles.infoValue, { color: palette.text }]} numberOfLines={1}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  headerCopy: { flex: 1, marginLeft: 4, marginRight: 10 },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 20, letterSpacing: -0.3 },
  headerSubtitle: { fontFamily: 'Nunito', fontSize: 12, marginTop: 1 },
  statusPill: { flexDirection: 'row', alignItems: 'center', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, gap: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontFamily: 'NunitoBold', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.3 },

  summaryStrip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 18, gap: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  summaryAvatar: { width: 64, height: 64, borderRadius: 20, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  summaryAvatarImage: { width: '100%', height: '100%' },
  summaryAvatarInitial: { fontFamily: 'Cabinet-Black', fontSize: 26 },
  summaryName: { fontFamily: 'Cabinet-Bold', fontSize: 18, letterSpacing: -0.3 },
  summaryTagsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' },
  rolePill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  rolePillText: { fontSize: 11, fontWeight: '700', fontFamily: 'NunitoBold' },
  department: { fontSize: 12, fontFamily: 'Nunito' },

  section: { paddingHorizontal: 20 },
  sectionHeading: { marginTop: 24, marginBottom: 10, fontFamily: 'MontserratBlack', fontSize: 11, letterSpacing: 0.7, textTransform: 'uppercase' },
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  infoRow: { flexDirection: 'row', alignItems: 'center', minHeight: 58, paddingHorizontal: 14, paddingVertical: 9 },
  infoIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  infoCopy: { flex: 1, marginLeft: 12 },
  infoLabel: { fontFamily: 'Nunito', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.4 },
  infoValue: { marginTop: 1, fontFamily: 'NunitoBold', fontSize: 14 },

  messageBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16, paddingVertical: 15 },
  messageBtnText: { color: 'white', fontFamily: 'NunitoBold', fontSize: 14 },

  emptyTitle: { fontFamily: 'Cabinet-Bold', fontSize: 18, marginTop: 16, marginBottom: 20 },
  emptyBtn: { borderRadius: 14, paddingHorizontal: 24, paddingVertical: 12 },
  emptyBtnText: { color: 'white', fontFamily: 'NunitoBold', fontSize: 14 },
});
