import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useTheme } from '@/context/ThemeContext';
import { classAttendanceService } from '@/api/services/class-attendance.service';
import {
  schoolEntryService,
  type SchoolEntryRosterRow,
  type SchoolEntryStatus,
} from '@/api/services/school-entry.service';

const STATUSES: { value: SchoolEntryStatus; label: string; color: string }[] = [
  { value: 'PRESENT', label: 'P', color: '#10B981' },
  { value: 'LATE', label: 'L', color: '#F59E0B' },
  { value: 'ABSENT', label: 'A', color: '#EF4444' },
  { value: 'EXCUSED', label: 'E', color: '#6366F1' },
];

export default function TeacherSchoolEntry() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [sectionId, setSectionId] = useState('');
  const [onlyUnrecorded, setOnlyUnrecorded] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Reuse the teacher's own section assignments (same source the in-class
  // roster uses) instead of a separate "my sections" endpoint — campus
  // entry isn't subject-scoped, but the section list is the same.
  const { data: classes = [] } = useQuery({
    queryKey: ['teacher', 'markable-classes'],
    queryFn: () => classAttendanceService.myClasses(),
  });
  const sections = useMemo(() => {
    const seen = new Map<string, { id: string; label: string }>();
    for (const c of classes) {
      if (!seen.has(c.sectionId)) {
        seen.set(c.sectionId, { id: c.sectionId, label: `${c.gradeCode} ${c.sectionName}` });
      }
    }
    return Array.from(seen.values());
  }, [classes]);

  useEffect(() => {
    if (sections.length > 0 && !sectionId) setSectionId(sections[0].id);
  }, [sections, sectionId]);

  const {
    data: roster = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['teacher', 'school-entry-roster', sectionId, today],
    queryFn: () => schoolEntryService.roster({ date: today, sectionId }),
    enabled: !!sectionId,
  });

  const mark = useMutation({
    mutationFn: (args: { studentId: string; status: SchoolEntryStatus }) =>
      schoolEntryService.mark({ studentId: args.studentId, date: today, status: args.status }),
    onMutate: (args) => setSavingId(args.studentId),
    onSuccess: () => {
      setMsg('Recorded.');
      void refetch();
    },
    onError: () => setMsg('Failed to record — try again.'),
    onSettled: () => setSavingId(null),
  });

  const unrecorded = roster.filter((r: SchoolEntryRosterRow) => !r.entry);
  const visible = onlyUnrecorded ? unrecorded : roster;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View className="flex-row items-center px-4 py-3">
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <View className="ml-3 flex-1">
          <Text className="font-header text-xl" style={{ color: palette.text }}>
            Campus Entry
          </Text>
          <Text className="font-n-regular text-xs" style={{ color: palette.textMuted }}>
            Record a student the gate missed today
          </Text>
        </View>
      </View>

      {sections.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="font-n-regular text-center text-sm" style={{ color: palette.textMuted }}>
            You have no class assignments to view.
          </Text>
        </View>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}>
            {sections.map((s) => {
              const active = s.id === sectionId;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => setSectionId(s.id)}
                  className="rounded-full px-3 py-2"
                  style={{ backgroundColor: active ? palette.primary : palette.cardSoft }}>
                  <Text
                    className="font-n-semibold text-xs"
                    style={{ color: active ? '#fff' : palette.textMuted }}>
                    {s.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View className="flex-row items-center justify-between px-4 pb-2">
            <Text className="font-n-regular text-xs" style={{ color: palette.textMuted }}>
              {unrecorded.length} not yet recorded of {roster.length}
            </Text>
            <Pressable
              onPress={() => setOnlyUnrecorded((v) => !v)}
              className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
              style={{ backgroundColor: palette.cardSoft }}>
              <Ionicons
                name={onlyUnrecorded ? 'eye-off-outline' : 'eye-outline'}
                size={13}
                color={palette.primary}
              />
              <Text className="font-n-semibold text-xs" style={{ color: palette.primary }}>
                {onlyUnrecorded ? 'Unrecorded only' : 'Showing all'}
              </Text>
            </Pressable>
          </View>

          <ScrollView className="flex-1 px-4">
            {isLoading ? (
              <ActivityIndicator style={{ marginTop: 40 }} color={palette.primary} />
            ) : visible.length === 0 ? (
              <View className="items-center justify-center py-16">
                <Ionicons name="checkmark-circle-outline" size={28} color={palette.textMuted} />
                <Text
                  className="mt-2 font-n-regular text-sm"
                  style={{ color: palette.textMuted }}>
                  {onlyUnrecorded ? 'Everyone has been recorded.' : 'No students in this section.'}
                </Text>
              </View>
            ) : (
              visible.map((r: SchoolEntryRosterRow) => (
                <View
                  key={r.studentId}
                  className="flex-row items-center justify-between py-2.5 border-b"
                  style={{ borderColor: palette.border }}>
                  <View className="flex-1 pr-2">
                    <Text className="font-n-semibold text-sm" style={{ color: palette.text }}>
                      {r.name}
                    </Text>
                    {r.entry && (
                      <Text className="font-n-regular text-[11px]" style={{ color: palette.textMuted }}>
                        Already recorded — {r.entry.status}
                      </Text>
                    )}
                  </View>
                  <View className="flex-row gap-1.5">
                    {savingId === r.studentId ? (
                      <ActivityIndicator size="small" color={palette.primary} />
                    ) : (
                      STATUSES.map((s) => {
                        const on = r.entry?.status === s.value;
                        // A teacher can only record a student with no entry
                        // yet — never override one, including the gate's
                        // own. The backend enforces this too; this just
                        // avoids the round-trip to find that out.
                        const locked = !!r.entry;
                        return (
                          <Pressable
                            key={s.value}
                            disabled={locked}
                            onPress={() => mark.mutate({ studentId: r.studentId, status: s.value })}
                            className="h-8 w-8 items-center justify-center rounded-lg border"
                            style={{
                              borderColor: on ? s.color : palette.border,
                              backgroundColor: on ? s.color : 'transparent',
                              opacity: locked && !on ? 0.4 : 1,
                            }}>
                            <Text
                              className="font-n-bold text-xs"
                              style={{ color: on ? '#fff' : palette.textMuted }}>
                              {s.label}
                            </Text>
                          </Pressable>
                        );
                      })
                    )}
                  </View>
                </View>
              ))
            )}
            <View style={{ height: 60 }} />
          </ScrollView>

          {!!msg && (
            <View className="px-4 pb-4">
              <Text className="font-n-regular text-xs" style={{ color: palette.textMuted }}>
                {msg}
              </Text>
            </View>
          )}
        </>
      )}
    </SafeAreaView>
  );
}
