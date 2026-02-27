import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { useParentChildren } from '@/hooks/useParentChildren';
import { AttendanceService } from '@/api/services/attendance.service';
import { ConductService } from '@/api/services/conduct.service';
import { PermissionService } from '@/api/services/permissions.service';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { useTheme } from '@/context/ThemeContext';

const statusStyle = (status?: string | null) => {
  switch ((status || '').toUpperCase()) {
    case 'APPROVED':
      return { bg: '#DCFCE7', text: '#166534' };
    case 'PENDING':
      return { bg: '#FEF3C7', text: '#92400E' };
    case 'REJECTED':
    case 'EXPIRED':
      return { bg: '#FEE2E2', text: '#991B1B' };
    default:
      return { bg: '#E2E8F0', text: '#334155' };
  }
};

const formatDate = (value?: string | null) => {
  if (!value) return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return format(date, 'dd MMM yyyy');
};

export default function ParentStudentAcademicDetails() {
  const { palette, isDark } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ studentId?: string }>();
  const studentId = params.studentId || '';
  const { data: children = [] } = useParentChildren();

  const student = useMemo(
    () => children.find((c) => c.id === studentId) || null,
    [children, studentId]
  );

  const { data: attendance, isLoading: attendanceLoading } = useQuery({
    queryKey: ['parent', 'student', studentId, 'attendance-analytics'],
    queryFn: () => AttendanceService.getStudentAnalytics(studentId, { period: 'term' }),
    enabled: !!studentId,
    refetchInterval: 45000,
  });

  const { data: behavior, isLoading: behaviorLoading } = useQuery({
    queryKey: ['parent', 'student', studentId, 'behavior'],
    queryFn: () => ConductService.getStudentPoints(studentId),
    enabled: !!studentId,
    refetchInterval: 45000,
  });

  const { data: permissionsResponse, isLoading: permissionsLoading } = useQuery({
    queryKey: ['parent', 'student', studentId, 'permissions'],
    queryFn: () => PermissionService.getPermissions({ studentId, limit: 20 }),
    enabled: !!studentId,
    refetchInterval: 45000,
  });

  const permissions = permissionsResponse?.data || [];

  if (!studentId) {
    return (
      <SafeAreaView
        className="flex-1 items-center justify-center"
        style={{ backgroundColor: palette.background }}>
        <Text className="font-n-semibold" style={{ color: palette.text }}>
          Student not selected.
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View className="px-5 pb-3 pt-2">
        <View className="flex-row items-center">
          <TouchableOpacity className="mr-3" onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={palette.text} />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="font-header text-xl" style={{ color: palette.text }}>
              Student Details
            </Text>
            <Text className="text-xs" style={{ color: palette.textMuted }}>
              Academics, attendance, permissions and more
            </Text>
          </View>
        </View>
      </View>

      <ScrollView className="flex-1 px-5 pt-4" contentContainerStyle={{ paddingBottom: 120 }}>
        <View className="mb-4 rounded-2xl p-4">
          <View className="flex-row items-center">
            <View
              className="mr-3 h-24 w-24 overflow-hidden rounded-2xl"
              style={{ backgroundColor: palette.chip }}>
              {student?.photoUrl ? (
                <Image source={{ uri: student.photoUrl }} className="h-full w-full" />
              ) : (
                <View className="h-full w-full items-center justify-center">
                  <Ionicons name="person-outline" size={28} color={palette.primary} />
                </View>
              )}
            </View>
            <View className="flex-1">
              <Text className="font-n-bold text-base" style={{ color: palette.text }}>
                {student?.fullName || 'Student'}
              </Text>
              <Text
                className="mt-0.5 text-xs uppercase tracking-wide"
                style={{ color: palette.textMuted }}>
                {(student?.section?.name || 'N/A').toUpperCase()}
              </Text>
              {!!student?.studentId && (
                <Text className="mt-0.5 text-xs" style={{ color: palette.textMuted }}>
                  ID: {student.studentId}
                </Text>
              )}
            </View>
          </View>
        </View>

        <View
          className="mb-4 rounded-2xl p-4"
          style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
          <Text className="mb-3 font-n-bold text-sm" style={{ color: palette.text }}>
            Attendance
          </Text>
          {attendanceLoading ? (
            <ActivityIndicator color="#005ec4" />
          ) : (
            <View>
              <View className="mb-2 flex-row items-center justify-between">
                <Text className="text-xs uppercase" style={{ color: palette.textMuted }}>
                  Rate
                </Text>
                <Text className="font-n-black text-lg text-green-600">
                  {typeof attendance?.attendanceRate === 'number'
                    ? `${attendance.attendanceRate}%`
                    : '--'}
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-xs uppercase" style={{ color: palette.textMuted }}>
                  Days Tracked
                </Text>
                <Text className="font-n-semibold text-xs" style={{ color: palette.text }}>
                  {attendance?.totalDays ?? '--'}
                </Text>
              </View>
            </View>
          )}
        </View>

        <View
          className="mb-4 rounded-2xl p-4"
          style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
          <Text className="mb-3 font-n-bold text-sm" style={{ color: palette.text }}>
            Behavior Points
          </Text>
          {behaviorLoading ? (
            <ActivityIndicator color="#005ec4" />
          ) : (
            <Text className="font-n-black text-lg text-blue-600">
              {typeof behavior?.currentPoints === 'number' ? behavior.currentPoints : '--'}
            </Text>
          )}
        </View>

        <View
          className="mb-4 rounded-2xl p-4"
          style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
          <Text className="mb-3 font-n-bold text-sm" style={{ color: palette.text }}>
            Permissions
          </Text>
          {permissionsLoading ? (
            <ActivityIndicator color="#005ec4" />
          ) : permissions.length === 0 ? (
            <Text className="text-xs" style={{ color: palette.textMuted }}>
              No permission records for this student.
            </Text>
          ) : (
            permissions.slice(0, 5).map((permission) => {
              const badge = statusStyle(permission.status);
              return (
                <View
                  key={permission.id}
                  className="mb-3 rounded-xl p-3"
                  style={{
                    borderWidth: 1,
                    borderColor: palette.border,
                    backgroundColor: palette.cardSoft,
                  }}>
                  <View className="mb-1 flex-row items-start justify-between">
                    <Text
                      className="mr-2 flex-1 font-n-bold text-sm"
                      style={{ color: palette.text }}>
                      {permission.title}
                    </Text>
                    <View style={{ backgroundColor: badge.bg }} className="rounded-full px-2 py-1">
                      <Text
                        style={{ color: badge.text }}
                        className="font-n-bold text-[10px] uppercase">
                        {permission.status}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-xs" style={{ color: palette.textMuted }}>
                    {permission.reason}
                  </Text>
                  <Text className="mt-1 text-[11px]" style={{ color: palette.textMuted }}>
                    {formatDate(permission.fromDate)} - {formatDate(permission.toDate)}
                  </Text>
                </View>
              );
            })
          )}
        </View>

        <View
          className="mb-4 rounded-2xl border border-dashed p-4"
          style={{ borderColor: palette.border, backgroundColor: palette.cardSoft }}>
          <Text className="font-n-bold text-sm" style={{ color: palette.text }}>
            More Student Data
          </Text>
          <Text className="mt-1 text-xs" style={{ color: palette.textMuted }}>
            This screen is structured to add new modules easily (results, assignments, teacher
            notes, meetings, etc.).
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
