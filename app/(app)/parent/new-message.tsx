import React, { useMemo, useState } from 'react';
import { ScrollView, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { space, T, tick } from '@/components/fluent';
import { ChatAvatar } from '@/components/parent/chatBits';
import { DIRECTORY, Person, startDirect } from '@/lib/demoChat';

const SECTIONS: Person['section'][] = ['Class teacher', 'School office'];

/** Parents can message teachers and school staff only: no parent-to-parent chats and no groups. */
export default function NewMessage() {
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [q, setQ] = useState('');
  const people = useMemo(() => DIRECTORY.filter((p) => !q.trim() || `${p.name} ${p.role}`.toLowerCase().includes(q.trim().toLowerCase())), [q]);
  const hairline = { height: 1, backgroundColor: palette.cardBorder, marginLeft: 60 };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <View style={{ paddingTop: 14, paddingHorizontal: space.xl, paddingBottom: 10, flexDirection: 'row', alignItems: 'center' }}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={{ flex: 1 }}>
          <T style={{ color: palette.primary, fontSize: 17 }}>Cancel</T>
        </TouchableOpacity>
        <T style={{ fontSize: 17, lineHeight: 22, fontWeight: '700' }}>New message</T>
        <View style={{ flex: 1 }} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + 32 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 12, paddingHorizontal: 12, marginTop: space.sm, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(60,60,67,0.09)' }}>
          <T variant="body" tone="muted">To:</T>
          <TextInput value={q} onChangeText={setQ} autoFocus placeholder="Search class teacher and school office" placeholderTextColor={palette.textSecondary} keyboardAppearance={isDark ? 'dark' : 'light'} style={{ flex: 1, fontSize: 16, color: palette.text, paddingVertical: 0 }} />
          {q ? <TouchableOpacity onPress={() => setQ('')} hitSlop={10}><Ionicons name="close-circle" size={16} color={palette.textSecondary} /></TouchableOpacity> : null}
        </View>

        {people.length === 0 ? (
          <View style={{ alignItems: 'center', paddingTop: 48, gap: 8 }}>
            <Ionicons name="search-outline" size={28} color={palette.textSecondary} />
            <T variant="bodyStrong">No one found</T>
            <T variant="caption" tone="muted">Try a different name or role.</T>
          </View>
        ) : (
          SECTIONS.map((sec) => {
            const list = people.filter((p) => p.section === sec);
            if (!list.length) return null;
            return (
              <View key={sec}>
                <T variant="captionStrong" tone="muted" style={{ marginTop: space.xl, marginBottom: 4, marginLeft: 4 }}>{sec}</T>
                {list.map((p, i) => (
                  <View key={p.id}>
                    <TouchableOpacity activeOpacity={0.6} onPress={() => { tick(); router.replace({ pathname: '/(app)/parent/thread', params: { id: startDirect(p) } } as any); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 4 }}>
                      <ChatAvatar conv={{ kind: 'direct', name: p.name, accent: p.accent, online: p.online }} size={44} />
                      <View style={{ flex: 1 }}>
                        <T variant="bodyStrong" numberOfLines={1}>{p.name}</T>
                        <T variant="caption" tone="muted" numberOfLines={1}>{p.role}</T>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
                    </TouchableOpacity>
                    {i < list.length - 1 ? <View style={hairline} /> : null}
                  </View>
                ))}
              </View>
            );
          })
        )}
        <T variant="caption" tone="muted" style={{ textAlign: 'center', marginTop: space.xl }}>You can message your child’s class teacher and the school office. Other teachers can’t be contacted from here.</T>
      </ScrollView>
    </View>
  );
}
