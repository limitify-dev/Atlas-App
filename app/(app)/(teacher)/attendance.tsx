import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  classAttendanceService,
  type ClassRosterRow,
  type ClassStatus,
} from '@/api/services/class-attendance.service';

const STATUSES: { value: ClassStatus; label: string; color: string }[] = [
  { value: 'PRESENT', label: 'P', color: '#10B981' },
  { value: 'ABSENT', label: 'A', color: '#EF4444' },
  { value: 'LATE', label: 'L', color: '#F59E0B' },
  { value: 'EXCUSED', label: 'E', color: '#6366F1' },
];

export default function TeacherClassAttendance() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [pairKey, setPairKey] = useState('');
  const [draft, setDraft] = useState<Record<string, ClassStatus>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const { data: classes = [] } = useQuery({
    queryKey: ['teacher', 'markable-classes'],
    queryFn: () => classAttendanceService.myClasses(),
  });

  useEffect(() => {
    if (classes.length > 0 && !pairKey) {
      setPairKey(`${classes[0].sectionId}|${classes[0].subjectId}`);
    }
  }, [classes, pairKey]);

  const pair = useMemo(
    () => classes.find((c) => `${c.sectionId}|${c.subjectId}` === pairKey),
    [classes, pairKey],
  );

  const {
    data: roster = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['teacher', 'class-roster', pairKey, today],
    queryFn: () =>
      classAttendanceService.roster({
        sectionId: pair!.sectionId,
        subjectId: pair!.subjectId,
        date: today,
      }),
    enabled: !!pair,
  });

  useEffect(() => {
    const d: Record<string, ClassStatus> = {};
    roster.forEach((r: ClassRosterRow) => {
      if (r.status) d[r.studentId] = r.status;
    });
    setDraft(d);
  }, [roster]);

  const save = useMutation({
    mutationFn: () =>
      classAttendanceService.mark({
        sectionId: pair!.sectionId,
        subjectId: pair!.subjectId,
        date: today,
        records: roster
          .filter((r: ClassRosterRow) => draft[r.studentId])
          .map((r: ClassRosterRow) => ({
            studentId: r.studentId,
            status: draft[r.studentId],
          })),
      }),
    onSuccess: (res) => {
      setMsg(`Saved ${res.success} of ${res.total}`);
      void refetch();
    },
    onError: () => setMsg('Failed to save'),
  });

  const setStatus = useCallback((id: string, status: ClassStatus) => {
    setDraft((d) => ({ ...d, [id]: status }));
  }, []);

  const marked = roster.filter((r: ClassRosterRow) => draft[r.studentId]).length;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }} edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View className="flex-row items-center px-4 py-3">
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <Text className="ml-3 font-header text-xl" style={{ color: palette.text }}>
          Take Attendance
        </Text>
      </View>

      {classes.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="font-n-regular text-center text-sm" style={{ color: palette.textMuted }}>
            You have no class + subject assignments to mark.
          </Text>
        </View>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}>
            {classes.map((c) => {
              const key = `${c.sectionId}|${c.subjectId}`;
              const active = key === pairKey;
              return (
                <Pressable
                  key={key}
                  onPress={() => setPairKey(key)}
                  className="rounded-full px-3 py-2"
                  style={{
                    backgroundColor: active ? palette.primary : palette.cardSoft,
                  }}>
                  <Text
                    className="font-n-semibold text-xs"
                    style={{ color: active ? '#fff' : palette.textMuted }}>
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView className="flex-1 px-4">
            {isLoading ? (
              <ActivityIndicator style={{ marginTop: 40 }} color={palette.primary} />
            ) : (
              roster.map((r: ClassRosterRow) => (
                <View
                  key={r.studentId}
                  className="flex-row items-center justify-between py-2.5 border-b"
                  style={{ borderColor: palette.border }}>
                  <Text className="font-n-semibold text-sm flex-1" style={{ color: palette.text }}>
                    {r.name}
                  </Text>
                  <View className="flex-row gap-1.5">
                    {STATUSES.map((s) => {
                      const on = draft[r.studentId] === s.value;
                      return (
                        <Pressable
                          key={s.value}
                          onPress={() => setStatus(r.studentId, s.value)}
                          className="h-8 w-8 items-center justify-center rounded-lg border"
                          style={{
                            borderColor: on ? s.color : palette.border,
                            backgroundColor: on ? s.color : 'transparent',
                          }}>
                          <Text
                            className="font-n-bold text-xs"
                            style={{ color: on ? '#fff' : palette.textMuted }}>
                            {s.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))
            )}
            <View style={{ height: 100 }} />
          </ScrollView>

          <View className="px-4 pb-4 pt-2" style={{ backgroundColor: palette.background }}>
            {!!msg && (
              <Text className="mb-2 font-n-regular text-xs" style={{ color: palette.textMuted }}>
                {msg}
              </Text>
            )}
            <Pressable
              onPress={() => save.mutate()}
              disabled={save.isPending}
              className="items-center rounded-xl py-3"
              style={{ backgroundColor: palette.primary, opacity: save.isPending ? 0.6 : 1 }}>
              <Text className="font-n-bold text-sm text-white">
                {save.isPending ? 'Saving…' : `Save (${marked})`}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
