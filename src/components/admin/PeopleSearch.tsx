import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { StudentService } from '@/api/services/student.service';
import { UserService, PersonSearchResult } from '@/api/services/user.service';
import { useTheme } from '@/context/ThemeContext';

type ResultKind = 'STUDENT' | 'TEACHER' | 'STAFF';

interface UnifiedResult {
  kind: ResultKind;
  id: string;
  name: string;
  subtitle: string;
  avatar?: string | null;
  raw: any;
}

const KIND_META: Record<ResultKind, { color: string; icon: keyof typeof Ionicons.glyphMap; label: string }> = {
  STUDENT: { color: '#005EC4', icon: 'school-outline', label: 'Student' },
  TEACHER: { color: '#10B981', icon: 'book-outline', label: 'Teacher' },
  STAFF: { color: '#8B5CF6', icon: 'briefcase-outline', label: 'Staff' },
};

export default function PeopleSearch() {
  const router = useRouter();
  const { palette, isDark } = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UnifiedResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const [studentsRes, peopleRes] = await Promise.all([
          StudentService.listStudents({ search: q, limit: 5 }),
          UserService.searchStaffAndTeachers(q),
        ]);

        const students: UnifiedResult[] = (studentsRes.data || []).map((s) => ({
          kind: 'STUDENT',
          id: s.id,
          name: s.fullName,
          subtitle: [s.grade?.code || s.grade?.name, s.section?.name].filter(Boolean).join(' · ') || 'Student',
          avatar: s.photoUrl,
          raw: s,
        }));

        const people: UnifiedResult[] = (peopleRes.data || []).map((p: PersonSearchResult) => ({
          kind: p.userType === 'TEACHER' ? 'TEACHER' : 'STAFF',
          id: p.id,
          name: p.name,
          subtitle: p.userType === 'TEACHER' ? p.teacher?.specialization || 'Teacher' : p.staff?.staffRole || 'Staff',
          avatar: p.avatar || p.teacher?.photoUrl || p.staff?.photoUrl,
          raw: p,
        }));

        setResults([...students, ...people].slice(0, 10));
      } catch (error) {
        console.error('People search failed:', error);
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelect = (item: UnifiedResult) => {
    if (item.kind === 'STUDENT') {
      router.push({
        pathname: '/(staff-modal)/student-detail',
        params: { student: JSON.stringify(item.raw) },
      } as any);
    } else {
      router.push({
        pathname: '/(staff-modal)/staff-detail',
        params: { person: JSON.stringify(item.raw) },
      } as any);
    }
    setQuery('');
    setResults([]);
  };

  return (
    <View style={{ paddingHorizontal: 20 }}>
      <View style={[styles.searchRow, { backgroundColor: isDark ? '#ffffff0e' : '#0000000a' }]}>
        <Ionicons name="search-outline" size={16} color={palette.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: palette.text }]}
          placeholder="Search students, staff, or teachers…"
          placeholderTextColor={palette.textMuted}
          value={query}
          onChangeText={setQuery}
          keyboardAppearance={isDark ? 'dark' : 'light'}
        />
        {searching ? (
          <ActivityIndicator size="small" color={palette.textMuted} />
        ) : query.length > 0 ? (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={palette.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {query.trim().length >= 2 && (
        <View style={[styles.resultsBox, { backgroundColor: palette.card, borderColor: palette.border }]}>
          {searching && results.length === 0 ? (
            <View style={styles.emptyState}>
              <ActivityIndicator size="small" color={palette.textMuted} />
            </View>
          ) : results.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyText, { color: palette.textMuted }]}>No matches found</Text>
            </View>
          ) : (
            results.map((item, idx) => {
              const meta = KIND_META[item.kind];
              return (
                <TouchableOpacity
                  key={`${item.kind}-${item.id}`}
                  activeOpacity={0.7}
                  onPress={() => handleSelect(item)}
                  style={[
                    styles.resultRow,
                    idx !== results.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
                  ]}>
                  <View style={[styles.resultAvatar, { backgroundColor: meta.color + '18' }]}>
                    {item.avatar ? (
                      <Image source={{ uri: item.avatar }} style={{ width: '100%', height: '100%', borderRadius: 18 }} />
                    ) : (
                      <Ionicons name={meta.icon} size={16} color={meta.color} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.resultName, { color: palette.text }]} numberOfLines={1}>{item.name}</Text>
                    <Text style={[styles.resultSubtitle, { color: palette.textMuted }]} numberOfLines={1}>{item.subtitle}</Text>
                  </View>
                  <View style={[styles.kindPill, { backgroundColor: meta.color + '18' }]}>
                    <Text style={[styles.kindPillText, { color: meta.color }]}>{meta.label}</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 8,
  },
  searchInput: { flex: 1, fontFamily: 'Nunito', fontSize: 14 },

  resultsBox: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  emptyState: { paddingVertical: 20, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: 'Nunito', fontSize: 13 },

  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  resultAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 },
  resultName: { fontFamily: 'NunitoBold', fontSize: 13.5 },
  resultSubtitle: { fontFamily: 'Nunito', fontSize: 11.5, marginTop: 1 },
  kindPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  kindPillText: { fontSize: 10, fontWeight: '700', fontFamily: 'NunitoBold' },
});
