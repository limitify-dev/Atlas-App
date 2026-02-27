import React, { useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useQueries } from '@tanstack/react-query';
import { useParentChildren } from '@/hooks/useParentChildren';
import { AttendanceService } from '@/api/services/attendance.service';
import { ConductService } from '@/api/services/conduct.service';
import { Attendance } from '@/types/api';
import { CachedImage as Image, prefetchImageUris } from '@/components/ui/CachedImage';
import { useTheme } from '@/context/ThemeContext';

const attendancePercentage = (rows: Attendance[]) => {
  const tracked = rows.filter((r) =>
    ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'].includes(String(r.status))
  );

  if (!tracked.length) return null;

  const attended = tracked.filter((r) => ['PRESENT', 'LATE'].includes(String(r.status))).length;
  return Math.round((attended / tracked.length) * 100);
};

const formatPoints = (value: number | null | undefined) => {
  if (typeof value !== 'number') return '--';
  return `${value}`;
};

const formatClassroomLabel = (child: {
  grade?: { name?: string | null } | null;
  section?: { name?: string | null } | null;
}) => {
  const section = (child.section?.name?.trim() || '').replace(/\s+/g, '');
  return (section || 'N/A').toUpperCase();
};

const getAttendanceColor = (value: number | null | undefined) => {
  if (typeof value !== 'number') return '#94A3B8';
  if (value >= 95) return '#16A34A';
  if (value >= 85) return '#0EA5E9';
  if (value >= 75) return '#F59E0B';
  return '#EF4444';
};

const getBehaviorColor = (value: number | null | undefined) => {
  if (typeof value !== 'number') return '#94A3B8';
  if (value >= 80) return '#16A34A';
  if (value >= 60) return '#2563EB';
  if (value >= 40) return '#F59E0B';
  return '#EF4444';
};

export default function Academics() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const { data: children = [] } = useParentChildren();

  const childMetricsQueries = useQueries({
    queries: children.map((child) => ({
      queryKey: ['parent', 'academics', 'metrics', child.id],
      queryFn: async () => {
        const [analyticsResult, recordsFallbackResult, pointsResult] = await Promise.allSettled([
          AttendanceService.getStudentAnalytics(child.id, { period: 'term' }),
          AttendanceService.getAttendanceRecords({
            sectionId: child.section?.id,
            limit: 500,
          }),
          ConductService.getStudentPoints(child.id),
        ]);

        let attendancePct: number | null = null;

        if (
          analyticsResult.status === 'fulfilled' &&
          typeof analyticsResult.value?.attendanceRate === 'number'
        ) {
          attendancePct = analyticsResult.value.attendanceRate;
        } else if (recordsFallbackResult.status === 'fulfilled') {
          const attendanceRows = (recordsFallbackResult.value.data || []).filter(
            (r) => r.studentId === child.id
          );
          attendancePct = attendancePercentage(attendanceRows);
        }

        const behaviorPoints =
          pointsResult.status === 'fulfilled' ? pointsResult.value.currentPoints : null;

        return {
          attendancePct,
          behaviorPoints,
        };
      },
      enabled: !!child.id,
      staleTime: 60000,
      refetchInterval: 45000,
    })),
  });

  const childMetrics = useMemo(() => {
    const map = new Map<string, { attendancePct: number | null; behaviorPoints: number | null }>();
    children.forEach((child, idx) => {
      const query = childMetricsQueries[idx];
      map.set(child.id, query?.data || { attendancePct: null, behaviorPoints: null });
    });
    return map;
  }, [children, childMetricsQueries]);

  const quickActions = [
    {
      icon: 'calendar-outline' as const,
      label: 'Exam Schedule',
      color: '#FACC15',
      route: '/(app)/parent/academics/exam-schedule',
    },
    {
      icon: 'document-text-outline' as const,
      label: 'Report Cards',
      color: '#4ADE80',
      route: '/(app)/parent/academics/report-cards',
    },
    {
      icon: 'book-outline' as const,
      label: 'Assignments',
      color: '#60A5FA',
      route: '/(app)/parent/academics/assignments',
    },
    {
      icon: 'medal-outline' as const,
      label: 'Awards',
      color: '#F87171',
      route: '/(app)/parent/academics/awards',
    },
  ];

  useEffect(() => {
    prefetchImageUris(children.map((child) => child.photoUrl || null));
  }, [children]);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View className="px-6 pb-2 pt-4">
        <Text className="font-header text-2xl" style={{ color: palette.text }}>
          Academics
        </Text>
        <Text className="font-n-regular text-sm" style={{ color: palette.textMuted }}>
          Track your children&apos;s progress
        </Text>
      </View>

      <ScrollView className="flex-1 px-6 pt-4">
        {children.map((child, idx) => {
          const metricsQuery = childMetricsQueries[idx];
          const metrics = childMetrics.get(child.id);

          return (
            <TouchableOpacity
              key={child.id}
              style={[
                styles.card,
                { backgroundColor: palette.card, shadowColor: isDark ? '#000000' : '#0F172A' },
              ]}
              activeOpacity={0.9}
              onPress={() =>
                router.push({
                  pathname: '/(app)/parent/academics/student',
                  params: {
                    studentId: child.id,
                  },
                } as any)
              }>
              <View className="mb-4 flex-row items-center justify-between">
                <View className="flex-row items-center">
                  <View
                    className="mr-3 h-12 w-12 items-center justify-center overflow-hidden rounded-full"
                    style={{ backgroundColor: palette.chip }}>
                    {child.photoUrl ? (
                      <Image
                        source={{ uri: child.photoUrl }}
                        style={{ width: '100%', height: '100%' }}
                        resizeMode="cover"
                      />
                    ) : (
                      <Ionicons name="person" size={24} color={palette.primary} />
                    )}
                  </View>
                  <View>
                    <Text className="font-n-bold text-lg" style={{ color: palette.text }}>
                      {child.fullName}
                    </Text>
                    <Text
                      className="text-xs uppercase tracking-widest"
                      style={{ color: palette.textMuted }}>
                      {formatClassroomLabel(child)}
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={palette.textMuted} />
              </View>

              <View
                className="flex-row justify-between pt-4"
                style={{ borderTopWidth: 1, borderTopColor: palette.border }}>
                <View className="flex-1 items-center">
                  <Text
                    className="mb-1 font-n-bold text-xs uppercase"
                    style={{ color: palette.textMuted }}>
                    Attendance
                  </Text>
                  {metricsQuery?.isLoading ? (
                    <ActivityIndicator size="small" color="#16A34A" />
                  ) : (
                    <Text
                      className="font-n-black text-lg"
                      style={{ color: getAttendanceColor(metrics?.attendancePct) }}>
                      {metrics?.attendancePct != null ? `${metrics.attendancePct}%` : '--'}
                    </Text>
                  )}
                </View>
                <View className="h-10 w-px" style={{ backgroundColor: palette.border }} />
                <View className="flex-1 items-center">
                  <Text
                    className="mb-1 font-n-bold text-xs uppercase"
                    style={{ color: palette.textMuted }}>
                    Behavior
                  </Text>
                  {metricsQuery?.isLoading ? (
                    <ActivityIndicator size="small" color="#2563EB" />
                  ) : (
                    <Text
                      className="font-n-black text-lg"
                      style={{ color: getBehaviorColor(metrics?.behaviorPoints) }}>
                      {formatPoints(metrics?.behaviorPoints)}
                    </Text>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        {children.length === 0 && (
          <View
            className="rounded-2xl p-5"
            style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
            <Text className="font-n-semibold" style={{ color: palette.textMuted }}>
              No linked children found for this parent account.
            </Text>
          </View>
        )}

        <View className="mb-10 mt-6">
          <Text className="mb-4 font-n-black text-lg" style={{ color: palette.text }}>
            Quick Actions
          </Text>
          <View className="flex-row flex-wrap justify-between">
            {quickActions.map((action) => (
              <QuickAction
                key={action.label}
                icon={action.icon}
                label={action.label}
                color={action.color}
                palette={palette}
                onPress={() => router.push(action.route as any)}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function QuickAction({
  icon,
  label,
  color,
  palette,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  palette: { card: string; border: string; textMuted: string };
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.actionBtn, { backgroundColor: palette.card, borderColor: palette.border }]}
      onPress={onPress}
      activeOpacity={0.8}>
      <View style={[styles.actionIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <Text className="text-center font-n-semibold text-xs" style={{ color: palette.textMuted }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  actionBtn: {
    width: '48%',
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
});
