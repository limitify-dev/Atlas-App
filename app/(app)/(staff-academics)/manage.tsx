import React, { useState, useEffect, memo, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StatusBar,
  Alert,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
} from 'date-fns';
import PermissionForm from '@/components/ui/PermissionForm';
import {
  useStudentsByClassroom,
  useAttendanceSummary,
  useMarkBulkAttendance,
} from '@/hooks/useAttendance';
import {
  usePermissions,
  useCreatePermission,
  useRevokePermission,
  useApprovePermission,
  useRejectPermission,
  usePermission,
} from '@/hooks/usePermissions';
import {
  Student,
  AttendanceStatus as ApiAttendanceStatus,
  Permission as ApiPermission,
  Classroom,
  StudentWithAttendance,
  EducationLevel,
} from '@/types/api';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';

// Types
type ManageTab = 'Attendance' | 'Permissions';

type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused' | 'none';

// The four real attendance statuses, in the order staff refer to them: P·A·L·E.
const STATUS_OPTIONS: { key: AttendanceStatus; letter: string; label: string; color: string }[] = [
  { key: 'present', letter: 'P', label: 'Present', color: '#10B981' },
  { key: 'absent', letter: 'A', label: 'Absent', color: '#EF4444' },
  { key: 'late', letter: 'L', label: 'Late', color: '#F59E0B' },
  { key: 'excused', letter: 'E', label: 'Excused', color: '#8B5CF6' },
];

// Sun(0) → Sat(6), for rendering a recurring permission's schedule days
const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Education level labels and order
const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  ORDINARY: 'O-Level',
  ADVANCED: 'A-Level',
  PRIMARY: 'Primary',
  NURSERY: 'Nursery',
};

const EDUCATION_LEVEL_ORDER: EducationLevel[] = ['NURSERY', 'PRIMARY', 'ORDINARY', 'ADVANCED'];

interface LocalAttendanceRecord {
  studentId: string;
  student: StudentWithAttendance;
  status: AttendanceStatus;
  originalStatus: AttendanceStatus; // Track original status for change detection
  checkInTime: string | null;
  isEdited: boolean; // Track if this record was manually edited
}

type ThemePalette = {
  background: string;
  card: string;
  cardSoft: string;
  text: string;
  textMuted: string;
  border: string;
  chip: string;
  primary: string;
};

// Map between local status and API status
const statusToApi = (status: AttendanceStatus): ApiAttendanceStatus => {
  const map: Record<AttendanceStatus, ApiAttendanceStatus> = {
    present: 'PRESENT',
    late: 'LATE',
    absent: 'ABSENT',
    excused: 'EXCUSED',
    none: 'NONE',
  };
  return map[status];
};

const statusFromApi = (status: ApiAttendanceStatus): AttendanceStatus => {
  const map: Record<ApiAttendanceStatus, AttendanceStatus> = {
    PRESENT: 'present',
    LATE: 'late',
    ABSENT: 'absent',
    EXCUSED: 'excused',
    NONE: 'none',
  };
  return map[status] || 'absent';
};

// Components
const TabButton = memo(
  ({
    title,
    active,
    onPress,
    palette,
  }: {
    title: string;
    active: boolean;
    onPress: () => void;
    palette: ThemePalette;
  }) => (
    <Pressable
      onPress={onPress}
      className="flex-1 items-center justify-center rounded-full py-2.5"
      style={{ backgroundColor: active ? palette.card : 'transparent' }}>
      <Text
        className="font-n-bold text-[15px]"
        style={{ color: active ? palette.text : palette.textMuted }}>
        {title}
      </Text>
    </Pressable>
  )
);

const SectionButton = memo(
  ({
    section,
    selected,
    onPress,
    palette,
  }: {
    section: { id: string; name: string; gradeCode: string };
    selected: boolean;
    onPress: () => void;
    palette: ThemePalette;
  }) => (
    <Pressable
      onPress={onPress}
      className="mr-2 rounded-full px-5 py-2.5"
      style={{
        backgroundColor: selected ? palette.primary : palette.card,
        borderWidth: selected ? 0 : 1,
        borderColor: selected ? 'transparent' : palette.border,
      }}>
      <Text
        className="font-n-bold text-sm"
        style={{ color: selected ? '#FFFFFF' : palette.textMuted }}>
        {section.gradeCode} {section.name}
      </Text>
    </Pressable>
  )
);

// Education-level filter chips + section picker, used by the Attendance tab
const LevelSectionPicker = memo(
  ({
    classroomsData,
    educationLevelFilter,
    setEducationLevelFilter,
    classroomsByLevel,
    sections,
    selectedSectionId,
    setSelectedSectionId,
    palette,
  }: {
    classroomsData: Classroom[] | undefined;
    educationLevelFilter: EducationLevel | 'all';
    setEducationLevelFilter: (level: EducationLevel | 'all') => void;
    classroomsByLevel: Record<EducationLevel, Classroom[]>;
    sections: { id: string; name: string; gradeCode: string; educationLevel: EducationLevel }[];
    selectedSectionId: string | null;
    setSelectedSectionId: (id: string) => void;
    palette: ThemePalette;
  }) => (
    <>
      {/* Education Level Filter */}
      {classroomsData && classroomsData.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3 px-3">
          <Pressable
            onPress={() => setEducationLevelFilter('all')}
            className="mr-2 rounded-full px-4 py-2"
            style={{
              backgroundColor: educationLevelFilter === 'all' ? palette.primary : palette.cardSoft,
            }}>
            <Text
              className="font-n-bold text-sm"
              style={{ color: educationLevelFilter === 'all' ? '#FFFFFF' : palette.textMuted }}>
              All Levels
            </Text>
          </Pressable>
          {EDUCATION_LEVEL_ORDER.map((level) => {
            const levelClassrooms = classroomsByLevel[level];
            const hasClassrooms = levelClassrooms && levelClassrooms.length > 0;
            if (!hasClassrooms) return null;
            return (
              <Pressable
                key={level}
                onPress={() => setEducationLevelFilter(level)}
                className="mr-2 rounded-full px-4 py-2"
                style={{
                  backgroundColor:
                    educationLevelFilter === level ? palette.primary : palette.cardSoft,
                }}>
                <Text
                  className="font-n-bold text-sm"
                  style={{
                    color: educationLevelFilter === level ? '#FFFFFF' : palette.textMuted,
                  }}>
                  {EDUCATION_LEVEL_LABELS[level]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* Section Picker - Grouped by Education Level */}
      {sections.length > 0 && (
        <View className="mb-6">
          {educationLevelFilter === 'all' ? (
            EDUCATION_LEVEL_ORDER.map((level) => {
              const levelSections = sections.filter((s) => s.educationLevel === level);
              if (levelSections.length === 0) return null;
              return (
                <View key={level} className="mb-3 px-2">
                  <Text
                    className="mb-2 px-3 font-n-bold text-[10px] uppercase tracking-widest"
                    style={{ color: palette.textMuted }}>
                    {EDUCATION_LEVEL_LABELS[level]}
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} className="px-3">
                    {levelSections.map((section) => (
                      <SectionButton
                        key={section.id}
                        section={section}
                        palette={palette}
                        selected={selectedSectionId === section.id}
                        onPress={() => setSelectedSectionId(section.id)}
                      />
                    ))}
                  </ScrollView>
                </View>
              );
            })
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="px-3">
              {sections.map((section) => (
                <SectionButton
                  key={section.id}
                  section={section}
                  palette={palette}
                  selected={selectedSectionId === section.id}
                  onPress={() => setSelectedSectionId(section.id)}
                />
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </>
  )
);

// Format a check-in timestamp as "8:12 AM"; falls back to the raw string.
const formatCheckInTime = (timeString: string): string => {
  try {
    return format(new Date(timeString), 'h:mm a');
  } catch {
    return timeString;
  }
};

// One roster row — always interactive (tap a letter to set status), grouped
// with siblings inside a single card (see `rosterCard`) with hairline
// dividers between rows rather than each student getting its own box.
const StudentRow = memo(
  ({
    record,
    onUpdate,
    isLast,
    palette,
  }: {
    record: LocalAttendanceRecord;
    onUpdate: (studentId: string, status: AttendanceStatus) => void;
    isLast: boolean;
    palette: ThemePalette;
  }) => {
    const student = record.student;
    const accentColor =
      STATUS_OPTIONS.find((opt) => opt.key === record.status)?.color ?? palette.border;

    return (
      <View
        style={[
          styles.rosterRow,
          !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
        ]}>
        <View style={[styles.rosterAccent, { backgroundColor: accentColor }]} />
        {student.photoUrl ? (
          <Image source={{ uri: student.photoUrl }} style={styles.rosterAvatar} />
        ) : (
          <View style={[styles.rosterAvatar, { backgroundColor: palette.cardSoft, alignItems: 'center', justifyContent: 'center' }]}>
            <Ionicons name="person" size={18} color={palette.textMuted} />
          </View>
        )}
        <View style={styles.rosterInfo}>
          <Text style={[styles.rosterName, { color: palette.text }]} numberOfLines={1}>
            {student.firstName} {student.lastName}
          </Text>
          <Text style={[styles.rosterMeta, { color: palette.textMuted }]} numberOfLines={1}>
            {[student.grade?.code, student.section?.name].filter(Boolean).join(' ')}
            {record.checkInTime ? ` • ${formatCheckInTime(record.checkInTime)}` : ''}
          </Text>
        </View>

        <View style={styles.statusSelector}>
          {STATUS_OPTIONS.map((opt) => {
            const isActive = record.status === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => onUpdate(student.id, isActive ? 'none' : opt.key)}
                activeOpacity={0.75}
                style={[
                  styles.statusPillCompact,
                  { backgroundColor: isActive ? opt.color : opt.color + '15' },
                ]}
                hitSlop={4}>
                <Text
                  style={[
                    styles.statusPillCompactLetter,
                    { color: isActive ? '#fff' : opt.color },
                  ]}>
                  {opt.letter}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  }
);

// Shared card for both the pending "Permission Requests" and "Active
// Permissions" lists — only the footer action(s) differ between the two.
const PermissionCard = memo(
  ({
    permission,
    studentName,
    palette,
    onPress,
    footer,
  }: {
    permission: ApiPermission;
    studentName: string;
    palette: ThemePalette;
    onPress: () => void;
    footer: React.ReactNode;
  }) => {
    const permAccent =
      permission.status === 'APPROVED'
        ? '#10B981'
        : permission.status === 'PENDING'
          ? '#F59E0B'
          : '#94A3B8';
    const requestedByLabel =
      permission.requestedBy?.charAt(0) + permission.requestedBy?.slice(1).toLowerCase();
    const isRecurring = permission.permissionType === 'RECURRING';
    const scheduleDays = permission.schedule?.days ?? [];
    const hasTimeWindow = !!permission.fromTime && !!permission.toTime;

    return (
      <Pressable
        onPress={onPress}
        className="mb-4 overflow-hidden rounded-[28px] py-5 pl-6 pr-5 active:opacity-80"
        style={[
          { backgroundColor: palette.card },
          Platform.select({
            ios: {
              shadowColor: palette.text,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.06,
              shadowRadius: 14,
            },
            android: { elevation: 2 },
          }),
        ]}>
        <View
          style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, backgroundColor: permAccent }}
        />
        {/* Top Row: Student & Status */}
        <View className="mb-4 flex-row items-start justify-between">
          <View className="flex-1 flex-row items-center">
            <View
              className="h-12 w-12 items-center justify-center rounded-2xl"
              style={{
                backgroundColor: palette.primary + '14',
                borderWidth: 1,
                borderColor: palette.primary + '30',
              }}>
              <Ionicons name="person-outline" size={24} color={palette.primary} />
            </View>
            <View className="ml-3 flex-1">
              <Text
                className="font-n-black text-lg tracking-tight"
                style={{ color: palette.text }}
                numberOfLines={1}>
                {studentName}
              </Text>
              <Text
                className="font-n-bold text-[10px] uppercase tracking-widest"
                style={{ color: palette.textMuted }}>
                {permission.permissionType === 'ONE_TIME' ? 'One-Time' : 'Recurring'} Permission
                {permission.requestedBy ? ` • Requested by ${requestedByLabel}` : ''}
              </Text>
            </View>
          </View>
          <View
            className={`rounded-full px-3 py-1 ${
              permission.status === 'APPROVED'
                ? 'bg-emerald-100'
                : permission.status === 'PENDING'
                  ? 'bg-amber-100'
                  : 'bg-gray-100'
            }`}>
            <Text
              className={`font-n-black text-[10px] uppercase ${
                permission.status === 'APPROVED'
                  ? 'text-emerald-700'
                  : permission.status === 'PENDING'
                    ? 'text-amber-700'
                    : 'text-gray-700'
              }`}>
              {permission.status === 'APPROVED' ? 'Active' : permission.status}
            </Text>
          </View>
        </View>

        {/* Details Box */}
        <View className="mb-4 rounded-2xl p-4" style={{ backgroundColor: palette.cardSoft }}>
          <View className="mb-2 flex-row items-center">
            <Ionicons name="document-text-outline" size={14} color={palette.textMuted} />
            <Text
              className="ml-2 font-n-bold text-sm"
              style={{ color: palette.text }}
              numberOfLines={2}>
              {permission.title}: {permission.reason}
            </Text>
          </View>

          {isRecurring && (
            <View className="mb-2 flex-row items-center">
              <Ionicons name="repeat-outline" size={14} color={palette.textMuted} />
              <View className="ml-2 flex-row flex-wrap gap-1">
                {WEEKDAY_LABELS.map((label, day) => {
                  const isOn = scheduleDays.includes(day);
                  return (
                    <View
                      key={day}
                      className="rounded-md px-1.5 py-0.5"
                      style={{ backgroundColor: isOn ? permAccent + '20' : 'transparent' }}>
                      <Text
                        className="font-n-bold text-[10px]"
                        style={{ color: isOn ? permAccent : palette.textMuted }}>
                        {label.slice(0, 2)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          <View className="flex-row items-center">
            <Ionicons name="time-outline" size={14} color={palette.textMuted} />
            <Text className="ml-2 font-n-semibold text-xs" style={{ color: palette.textMuted }}>
              {hasTimeWindow
                ? `${isRecurring ? 'Daily' : 'Valid'}: ${permission.fromTime} - ${permission.toTime}`
                : isRecurring
                  ? 'All day'
                  : 'No time window set'}
            </Text>
          </View>
        </View>

        {/* Footer */}
        <View className="flex-row items-center justify-between pt-2">
          <View>
            <Text className="font-n-bold text-[10px] uppercase" style={{ color: palette.textMuted }}>
              Issued At
            </Text>
            <Text className="font-n-medium text-[11px]" style={{ color: palette.textMuted }}>
              {format(new Date(permission.createdAt), 'MMM d, yyyy h:mm a')}
            </Text>
          </View>
          {footer}
        </View>
      </Pressable>
    );
  }
);

// Calendar Component
const CalendarModal = memo(
  ({
    visible,
    selectedDate,
    onSelectDate,
    onClose,
    palette,
    isDark,
  }: {
    visible: boolean;
    selectedDate: Date;
    onSelectDate: (date: Date) => void;
    onClose: () => void;
    palette: ThemePalette;
    isDark: boolean;
  }) => {
    const [currentMonth, setCurrentMonth] = useState(selectedDate);
    const today = new Date();

    const daysInMonth = useMemo(() => {
      const monthStart = startOfMonth(currentMonth);
      const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
      const monthEnd = endOfMonth(currentMonth);
      const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
      return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
    }, [currentMonth]);

    const weekDays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

    if (!visible) return null;

    return (
      <Modal visible={visible} animationType="slide" transparent={true}>
        <View className="flex-1 justify-end bg-black/40">
          <Pressable className="absolute inset-0" onPress={onClose} />

          <View
            className="rounded-t-[40px] px-6 pb-10 pt-4"
            style={{ backgroundColor: palette.card }}>
            <View
              className="mb-6 h-1.5 w-10 self-center rounded-full"
              style={{ backgroundColor: palette.border }}
            />

            {/* Month Header */}
            <View className="mb-8 flex-row items-center justify-between px-2">
              <Text className="font-n-bold text-2xl tracking-tight" style={{ color: palette.text }}>
                {format(currentMonth, 'MMMM yyyy')}
              </Text>
              <View className="flex-row gap-x-2">
                <Pressable
                  onPress={() => setCurrentMonth(subMonths(currentMonth, 1))}
                  className="rounded-full p-2 active:opacity-60"
                  style={{ backgroundColor: palette.cardSoft }}>
                  <Ionicons name="chevron-back" size={20} color={palette.text} />
                </Pressable>

                <Pressable
                  disabled={isSameMonth(currentMonth, today)}
                  onPress={() => setCurrentMonth(addMonths(currentMonth, 1))}
                  className={`rounded-full p-2 ${
                    isSameMonth(currentMonth, today) ? 'opacity-20' : 'active:opacity-60'
                  }`}
                  style={
                    !isSameMonth(currentMonth, today)
                      ? { backgroundColor: palette.cardSoft }
                      : undefined
                  }>
                  <Ionicons name="chevron-forward" size={20} color={palette.text} />
                </Pressable>
              </View>
            </View>

            <View className="mb-4 flex-row">
              {weekDays.map((day, i) => (
                <View key={i} className="flex-1 items-center">
                  <Text
                    className="font-n-black text-[11px] uppercase tracking-widest"
                    style={{ color: palette.textMuted }}>
                    {day}
                  </Text>
                </View>
              ))}
            </View>

            <View className="flex-row flex-wrap">
              {daysInMonth.map((day, index) => {
                const isCurrentMonth = isSameMonth(day, currentMonth);
                const isSelected = isSameDay(day, selectedDate);
                const isToday = isSameDay(day, today);
                const isFuture = day > today && !isToday;

                return (
                  <Pressable
                    key={index}
                    disabled={isFuture}
                    onPress={() => {
                      onSelectDate(day);
                      onClose();
                    }}
                    className="aspect-square w-[14.28%] items-center justify-center">
                    <View
                      style={{ width: 38, height: 38 }}
                      className={`items-center justify-center rounded-full ${
                        isSelected ? 'bg-main shadow-md' : isToday ? 'bg-gray-100' : ''
                      } ${isFuture ? 'opacity-10' : 'opacity-100'}`}>
                      <Text
                        className={`font-n-bold text-[15px] ${
                          !isCurrentMonth
                            ? 'text-gray-200'
                            : isSelected
                              ? 'text-white'
                              : isToday
                                ? 'text-blue-600'
                                : ''
                        }`}
                        style={
                          !isCurrentMonth
                            ? { color: isDark ? '#334155' : '#E5E7EB' }
                            : isSelected
                              ? { color: '#FFFFFF' }
                              : isToday
                                ? { color: palette.primary }
                                : { color: palette.text }
                        }>
                        {format(day, 'd')}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => {
                onSelectDate(new Date());
                onClose();
              }}
              className="mt-8 items-center py-4">
              <Text className="font-n-bold text-base" style={{ color: palette.primary }}>
                Go to Today
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    );
  }
);

// Permission Details Modal
const PermissionDetailsModal = memo(
  ({
    visible,
    permission,
    studentName,
    onClose,
    onRevoke,
    isRevoking,
    onApprove,
    onReject,
    isUpdatingStatus,
    palette,
    isDark,
  }: {
    visible: boolean;
    permission: ApiPermission | null;
    studentName: string;
    onClose: () => void;
    onRevoke: () => void;
    isRevoking: boolean;
    onApprove: () => void;
    onReject: () => void;
    isUpdatingStatus: boolean;
    palette: ThemePalette;
    isDark: boolean;
  }) => {
    if (!visible || !permission) return null;

    const student = permission.student;

    return (
      <Modal visible={visible} animationType="slide" transparent={true}>
        <View className="flex-1 justify-end bg-black/40">
          <Pressable className="absolute inset-0" onPress={onClose} />

          <View
            className="rounded-t-[40px] px-6 pb-10 pt-4"
            style={{ backgroundColor: palette.card }}>
            <View
              className="mb-6 h-1.5 w-10 self-center rounded-full"
              style={{ backgroundColor: palette.border }}
            />

            {/* Header */}
            <Text className="mb-6 font-n-bold text-2xl" style={{ color: palette.text }}>
              Permission Details
            </Text>

            {/* Student Info */}
            <View
              className="mb-4 rounded-2xl p-4"
              style={{
                backgroundColor: palette.primary + '14',
                borderWidth: 1,
                borderColor: palette.primary + '30',
              }}>
              <Text className="mb-2 font-n-bold text-[10px] uppercase tracking-widest text-blue-400">
                Student Information
              </Text>
              <View className="flex-row items-center">
                {student?.photoUrl ? (
                  <Image source={{ uri: student.photoUrl }} className="h-14 w-14 rounded-xl" />
                ) : (
                  <View
                    className="h-14 w-14 items-center justify-center rounded-xl"
                    style={{ backgroundColor: palette.cardSoft }}>
                    <Ionicons name="person" size={24} color={palette.textMuted} />
                  </View>
                )}
                <View className="ml-3 flex-1">
                  <Text className="font-n-bold text-lg" style={{ color: palette.text }}>
                    {studentName}
                  </Text>
                  <Text className="text-sm" style={{ color: palette.textMuted }}>
                    {student?.grade?.code || 'N/A'} {student?.section?.name || 'N/A'}
                  </Text>
                  {student?.studentId && (
                    <Text className="mt-0.5 text-xs" style={{ color: palette.textMuted }}>
                      ID: {student.studentId}
                    </Text>
                  )}
                </View>
              </View>
            </View>

            {/* Permission Info */}
            <View
              className="mb-4 rounded-2xl p-4"
              style={{
                backgroundColor: palette.cardSoft,
                borderWidth: 1,
                borderColor: palette.border,
              }}>
              <Text className="mb-3 font-n-bold text-[10px] uppercase tracking-widest text-gray-400">
                Permission Details
              </Text>

              <View className="mb-3">
                <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                  Title
                </Text>
                <Text className="font-n-semibold" style={{ color: palette.text }}>
                  {permission.title}
                </Text>
              </View>

              <View className="mb-3">
                <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                  Reason
                </Text>
                <Text style={{ color: palette.text }}>{permission.reason}</Text>
              </View>

              <View className="mb-3 flex-row">
                <View className="flex-1">
                  <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                    Type
                  </Text>
                  <Text className="font-n-semibold" style={{ color: palette.text }}>
                    {permission.permissionType === 'ONE_TIME' ? 'One-Time' : 'Recurring'}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="mb-1 font-n-bold text-xs text-gray-400">Status</Text>
                  <View className="flex-row items-center">
                    <View
                      className={`mr-1.5 h-2 w-2 rounded-full ${
                        permission.status === 'APPROVED'
                          ? 'bg-emerald-500'
                          : permission.status === 'PENDING'
                            ? 'bg-amber-500'
                            : 'bg-gray-500'
                      }`}
                    />
                    <Text className="font-n-semibold" style={{ color: palette.text }}>
                      {permission.status === 'APPROVED' ? 'Active' : permission.status}
                    </Text>
                  </View>
                </View>
              </View>

              <View className="mb-3 flex-row">
                <View className="flex-1">
                  <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                    Date
                  </Text>
                  <Text className="font-n-semibold" style={{ color: palette.text }}>
                    {format(new Date(permission.fromDate), 'MMM d, yyyy')}
                    {permission.fromDate !== permission.toDate &&
                      ` - ${format(new Date(permission.toDate), 'MMM d, yyyy')}`}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                    Time
                  </Text>
                  <Text className="font-n-semibold" style={{ color: palette.text }}>
                    {permission.fromTime && permission.toTime
                      ? `${permission.fromTime} - ${permission.toTime}`
                      : 'All day'}
                  </Text>
                </View>
              </View>

              {permission.permissionType === 'RECURRING' && (
                <View className="mb-3">
                  <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                    Days
                  </Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {WEEKDAY_LABELS.map((label, day) => {
                      const isOn = (permission.schedule?.days ?? []).includes(day);
                      return (
                        <View
                          key={day}
                          className="rounded-lg px-2 py-1"
                          style={{
                            backgroundColor: isOn ? palette.primary + '18' : palette.card,
                            borderWidth: 1,
                            borderColor: isOn ? palette.primary + '40' : palette.border,
                          }}>
                          <Text
                            className="font-n-bold text-[11px]"
                            style={{ color: isOn ? palette.primary : palette.textMuted }}>
                            {label.slice(0, 3)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {permission.remarks && (
                <View>
                  <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                    Remarks
                  </Text>
                  <Text style={{ color: palette.textMuted }}>{permission.remarks}</Text>
                </View>
              )}
            </View>

            {/* Granted By Info */}
            <View
              className="mb-6 rounded-2xl p-4"
              style={{
                backgroundColor: isDark ? '#052E28' : '#ECFDF5',
                borderWidth: 1,
                borderColor: isDark ? '#065F46' : '#A7F3D0',
              }}>
              <Text className="mb-2 font-n-bold text-[10px] uppercase tracking-widest text-emerald-400">
                Authorization Info
              </Text>
              <View className="flex-row justify-between">
                <View>
                  <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                    Granted By
                  </Text>
                  <Text className="font-n-semibold" style={{ color: palette.text }}>
                    {permission.approvedBy || permission.requestedBy || 'System'}
                  </Text>
                </View>
                <View>
                  <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                    Issued At
                  </Text>
                  <Text className="font-n-semibold" style={{ color: palette.text }}>
                    {format(new Date(permission.createdAt), 'MMM d, yyyy h:mm a')}
                  </Text>
                </View>
              </View>
            </View>

            {/* Actions */}
            <View className="flex-row gap-3">
              <Pressable
                onPress={onClose}
                className="flex-1 items-center rounded-2xl py-4"
                style={{ backgroundColor: palette.cardSoft }}>
                <Text className="font-n-bold" style={{ color: palette.text }}>
                  Close
                </Text>
              </Pressable>
              {permission.status === 'PENDING' ? (
                <>
                  <Pressable
                    onPress={onReject}
                    disabled={isUpdatingStatus}
                    className={`flex-1 items-center rounded-2xl bg-red-500 py-4 ${
                      isUpdatingStatus ? 'opacity-70' : ''
                    }`}>
                    <Text className="font-n-bold text-white">Reject</Text>
                  </Pressable>
                  <Pressable
                    onPress={onApprove}
                    disabled={isUpdatingStatus}
                    className={`flex-1 items-center rounded-2xl bg-emerald-500 py-4 ${
                      isUpdatingStatus ? 'opacity-70' : ''
                    }`}>
                    <Text className="font-n-bold text-white">
                      {isUpdatingStatus ? 'Approving...' : 'Approve'}
                    </Text>
                  </Pressable>
                </>
              ) : permission.status === 'APPROVED' ? (
                <Pressable
                  onPress={onRevoke}
                  disabled={isRevoking}
                  className={`flex-1 items-center rounded-2xl bg-red-500 py-4 ${
                    isRevoking ? 'opacity-70' : ''
                  }`}>
                  <Text className="font-n-bold text-white">
                    {isRevoking ? 'Revoking...' : 'Revoke Permission'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </Modal>
    );
  }
);

// Loading component
const LoadingState = ({ palette }: { palette: ThemePalette }) => (
  <View className="flex-1 items-center justify-center py-20">
    <ActivityIndicator size="large" color={palette.primary} />
    <Text className="mt-4 font-n-medium" style={{ color: palette.textMuted }}>
      Loading...
    </Text>
  </View>
);

// Empty state component
const EmptyState = ({
  icon,
  message,
  palette,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  message: string;
  palette: ThemePalette;
}) => (
  <View
    className="items-center rounded-3xl py-12"
    style={{
      backgroundColor: palette.card,
      borderWidth: 2,
      borderStyle: 'dashed',
      borderColor: palette.border,
    }}>
    <Ionicons name={icon} size={48} color="#d1d5db" />
    <Text className="mt-3 font-n-bold" style={{ color: palette.textMuted }}>
      {message}
    </Text>
  </View>
);

// Main Component
export default function Manage() {
  const { palette, isDark } = useTheme();
  const params = useLocalSearchParams<{ activityTab?: string; permissionId?: string }>();
  const [activeTab, setActiveTab] = useState<ManageTab>('Attendance');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [showPermissionForm, setShowPermissionForm] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [localAttendance, setLocalAttendance] = useState<Map<string, LocalAttendanceRecord>>(
    new Map()
  );
  const [hasChanges, setHasChanges] = useState(false);
  const [selectedPermission, setSelectedPermission] = useState<ApiPermission | null>(null);
  const hasAppliedDeepLinkRef = useRef(false);
  const deepLinkedPermissionId = params.permissionId ? String(params.permissionId) : '';
  const { data: deepLinkedPermission } = usePermission(deepLinkedPermissionId);

  const dateString = format(selectedDate, 'yyyy-MM-dd');

  // Fetch students grouped by classroom WITH attendance data (aligns with web frontend)
  const {
    data: classroomsData,
    isLoading: isLoadingClassrooms,
    refetch: refetchClassrooms,
  } = useStudentsByClassroom({ date: dateString });

  // State for education level filter
  const [educationLevelFilter, setEducationLevelFilter] = useState<EducationLevel | 'all'>('all');

  // Group classrooms by education level
  const classroomsByLevel = useMemo(() => {
    if (!classroomsData) return {};

    const grouped: Record<EducationLevel, Classroom[]> = {
      NURSERY: [],
      PRIMARY: [],
      ORDINARY: [],
      ADVANCED: [],
    };

    classroomsData.forEach((classroom: Classroom) => {
      const level = classroom.section.grade.educationLevel;
      if (grouped[level]) {
        grouped[level].push(classroom);
      }
    });

    // Sort classrooms within each level by section name
    Object.keys(grouped).forEach((level) => {
      grouped[level as EducationLevel].sort((a: Classroom, b: Classroom) =>
        a.section.name.localeCompare(b.section.name)
      );
    });

    return grouped;
  }, [classroomsData]);

  // Extract sections filtered by education level
  const sections = useMemo(() => {
    if (!classroomsData) return [];

    let filtered = classroomsData;
    if (educationLevelFilter !== 'all') {
      filtered = classroomsData.filter(
        (c: Classroom) => c.section.grade.educationLevel === educationLevelFilter
      );
    }

    return filtered
      .map((c: Classroom) => ({
        id: c.section.id,
        name: c.section.name,
        gradeName: c.section.grade.name,
        gradeCode: c.section.grade.code,
        educationLevel: c.section.grade.educationLevel,
      }))
      .sort((a, b) => a.gradeCode.localeCompare(b.gradeCode) || a.name.localeCompare(b.name));
  }, [classroomsData, educationLevelFilter]);

  // Get students for selected section with attendance data
  const studentsWithAttendance = useMemo(() => {
    if (!classroomsData || !selectedSectionId) return [];

    const classroom = classroomsData.find((c: Classroom) => c.section.id === selectedSectionId);
    if (!classroom) return [];

    // Enrich students with grade/section info for display
    return classroom.students
      .map((student: StudentWithAttendance) => ({
        ...student,
        grade: {
          id: classroom.section.grade.id,
          name: classroom.section.grade.name,
          code: classroom.section.grade.code,
          educationLevel: classroom.section.grade.educationLevel,
        },
        section: {
          id: classroom.section.id,
          name: classroom.section.name,
        },
      }))
      .sort((a: StudentWithAttendance, b: StudentWithAttendance) =>
        (a.fullName || '').localeCompare(b.fullName || '')
      );
  }, [classroomsData, selectedSectionId]);

  // Flatten all students from all classrooms (for permission form and lookups)
  const allStudents = useMemo(() => {
    if (!classroomsData) return [];

    return classroomsData
      .flatMap((classroom: Classroom) =>
        classroom.students.map((student: StudentWithAttendance) => ({
          id: student.id,
          studentId: student.studentId,
          firstName: student.firstName,
          lastName: student.lastName,
          // Use fullName if available, otherwise construct from firstName + lastName
          fullName:
            student.fullName || `${student.firstName || ''} ${student.lastName || ''}`.trim(),
          photoUrl: student.photoUrl,
          grade: {
            id: classroom.section.grade.id,
            name: classroom.section.grade.name,
          },
          section: {
            id: classroom.section.id,
            name: classroom.section.name,
          },
        }))
      )
      .sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''));
  }, [classroomsData]);

  // Fetch attendance summary
  const { data: summaryData, refetch: refetchSummary } = useAttendanceSummary({
    date: dateString,
    sectionId: selectedSectionId || undefined,
  });

  // Fetch permissions
  const {
    data: permissionsData,
    isLoading: isLoadingPermissions,
    refetch: refetchPermissions,
  } = usePermissions({
    status: 'APPROVED',
    limit: 50,
  });

  // Pending permission requests — staff/admin-created permissions
  // auto-approve, so anything sitting PENDING is (in practice) a parent's
  // request awaiting review.
  const {
    data: pendingPermissionsData,
    isLoading: isLoadingPendingPermissions,
    refetch: refetchPendingPermissions,
  } = usePermissions({
    status: 'PENDING',
    limit: 50,
  });
  const pendingPermissions = pendingPermissionsData?.data ?? [];

  useEffect(() => {
    const tab = String(params.activityTab || '').toLowerCase();
    if (tab === 'permissions') {
      setActiveTab('Permissions');
    } else if (tab === 'attendance') {
      setActiveTab('Attendance');
    }
  }, [params.activityTab]);

  useEffect(() => {
    if (hasAppliedDeepLinkRef.current) return;
    if (!deepLinkedPermissionId) return;
    if (!deepLinkedPermission) return;
    if (selectedPermission?.id === deepLinkedPermission.id) {
      hasAppliedDeepLinkRef.current = true;
      return;
    }
    setSelectedPermission(deepLinkedPermission as ApiPermission);
    hasAppliedDeepLinkRef.current = true;
  }, [deepLinkedPermission, selectedPermission?.id]);

  // Mutations
  const markBulkAttendance = useMarkBulkAttendance();
  const createPermission = useCreatePermission();
  const revokePermission = useRevokePermission();
  const approvePermission = useApprovePermission();
  const rejectPermission = useRejectPermission();

  // Set initial section when sections are loaded
  useEffect(() => {
    if (!selectedSectionId && sections.length > 0) {
      setSelectedSectionId(sections[0].id);
    }
  }, [selectedSectionId, sections]);

  // Initialize local attendance from students with attendance data
  useEffect(() => {
    if (!studentsWithAttendance || studentsWithAttendance.length === 0) return;

    const newAttendanceMap = new Map<string, LocalAttendanceRecord>();

    studentsWithAttendance.forEach((student: StudentWithAttendance) => {
      const status = student.attendance ? statusFromApi(student.attendance.status) : 'none';
      newAttendanceMap.set(student.id, {
        studentId: student.id,
        student,
        status,
        originalStatus: status, // Store original for change detection
        checkInTime: student.attendance?.checkInTime || null,
        isEdited: false,
      });
    });

    setLocalAttendance(newAttendanceMap);
    setHasChanges(false);
  }, [studentsWithAttendance]);

  // Update attendance locally
  const updateAttendance = useCallback((studentId: string, status: AttendanceStatus) => {
    setLocalAttendance((prev) => {
      const newMap = new Map(prev);
      const record = newMap.get(studentId);
      if (record) {
        // Mark as edited only if status changed from original
        const isEdited = status !== record.originalStatus;
        newMap.set(studentId, { ...record, status, isEdited });
      }
      return newMap;
    });
    setHasChanges(true);
  }, []);

  // Save attendance
  const handleSaveAttendance = useCallback(async () => {
    // Only save records that were actually edited by the user
    // This prevents overwriting auto check-in data
    const records = Array.from(localAttendance.values())
      .filter((record) => record.isEdited && record.status !== 'none')
      .map((record) => ({
        studentId: record.studentId,
        status: statusToApi(record.status),
        isManual: true,
      }));

    if (records.length === 0) {
      Alert.alert('No Changes', 'No attendance changes to save.');
      return;
    }

    try {
      // Use bulk mark endpoint which handles both create and update (upsert)
      await markBulkAttendance.mutateAsync(records);

      Alert.alert('Success', `Attendance saved for ${format(selectedDate, 'MMMM d, yyyy')}`);
      setHasChanges(false);
      refetchClassrooms();
      refetchSummary();
    } catch (error) {
      Alert.alert('Error', 'Failed to save attendance. Please try again.');
    }
  }, [localAttendance, selectedDate, markBulkAttendance, refetchClassrooms, refetchSummary]);

  // Discard unsaved attendance edits, reverting every record to whatever it
  // was before this session's edits.
  const handleCancelChanges = useCallback(() => {
    setLocalAttendance((prev) => {
      const reverted = new Map<string, LocalAttendanceRecord>();
      prev.forEach((record, studentId) => {
        reverted.set(studentId, { ...record, status: record.originalStatus, isEdited: false });
      });
      return reverted;
    });
    setHasChanges(false);
  }, []);

  // Handle permission creation from form
  const handleGrantPermission = useCallback(
    async (formData: {
      type: string;
      studentId: string;
      studentName: string;
      title: string;
      reason: string;
      fromDate: Date;
      toDate: Date;
      fromTime: Date;
      toTime: Date;
      remarks: string;
      scheduleDays?: number[];
    }) => {
      // Validate required fields
      if (!formData.studentId) {
        Alert.alert('Error', 'Please select a student');
        return;
      }

      if (!formData.reason) {
        Alert.alert('Error', 'Please provide a reason for the permission');
        return;
      }

      // Validate scheduleDays for recurring permissions
      if (
        formData.type === 'Recurring' &&
        (!formData.scheduleDays || formData.scheduleDays.length === 0)
      ) {
        Alert.alert('Error', 'Please select at least one day for recurring permission');
        return;
      }

      try {
        await createPermission.mutateAsync({
          studentId: formData.studentId,
          title: formData.title || 'Permission Request',
          reason: formData.reason,
          permissionType: formData.type === 'One-Time' ? 'ONE_TIME' : 'RECURRING',
          fromDate: format(formData.fromDate, 'yyyy-MM-dd'),
          toDate: format(formData.toDate, 'yyyy-MM-dd'),
          fromTime: format(formData.fromTime, 'HH:mm'),
          toTime: format(formData.toTime, 'HH:mm'),
          remarks: formData.remarks || undefined,
          scheduleDays: formData.type === 'Recurring' ? formData.scheduleDays : undefined,
        });

        setShowPermissionForm(false);
        Alert.alert('Success', `Permission granted for ${formData.studentName}`);
        refetchPermissions();
      } catch (error: any) {
        const message =
          error?.response?.data?.message || 'Failed to create permission. Please try again.';
        Alert.alert('Error', message);
      }
    },
    [createPermission, refetchPermissions]
  );

  // Handle permission revocation with confirmation
  const handleRevokePermission = useCallback(
    (permissionId: string, studentName: string) => {
      Alert.alert(
        'Revoke Permission',
        `Are you sure you want to revoke permission for ${studentName}? This action cannot be undone.`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Revoke',
            style: 'destructive',
            onPress: async () => {
              try {
                await revokePermission.mutateAsync(permissionId);
                setSelectedPermission(null);
                refetchPermissions();
              } catch (error) {
                Alert.alert('Error', 'Failed to revoke permission');
              }
            },
          },
        ]
      );
    },
    [revokePermission, refetchPermissions]
  );

  // Approve a parent's pending permission request
  const handleApprovePermission = useCallback(
    async (permissionId: string) => {
      try {
        await approvePermission.mutateAsync({ id: permissionId });
        setSelectedPermission(null);
        refetchPendingPermissions();
        refetchPermissions();
      } catch (error) {
        Alert.alert('Error', 'Failed to approve the request. Please try again.');
      }
    },
    [approvePermission, refetchPendingPermissions, refetchPermissions]
  );

  // Reject a parent's pending permission request (with confirmation)
  const handleRejectPermission = useCallback(
    (permissionId: string, studentName: string) => {
      Alert.alert(
        'Reject Request',
        `Reject ${studentName}'s permission request?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Reject',
            style: 'destructive',
            onPress: async () => {
              try {
                await rejectPermission.mutateAsync({ id: permissionId });
                setSelectedPermission(null);
                refetchPendingPermissions();
                refetchPermissions();
              } catch (error) {
                Alert.alert('Error', 'Failed to reject the request. Please try again.');
              }
            },
          },
        ]
      );
    },
    [rejectPermission, refetchPendingPermissions, refetchPermissions]
  );

  // Get filtered attendance records
  const filteredRecords = useMemo(() => {
    return Array.from(localAttendance.values());
  }, [localAttendance]);

  // Calculate stats from local data
  const stats = useMemo(() => {
    if (summaryData) {
      return {
        present: summaryData.present,
        late: summaryData.late,
        absent: summaryData.absent,
        excused: summaryData.excused,
      };
    }

    // Calculate from local data if summary not available
    const records = Array.from(localAttendance.values());
    return {
      present: records.filter((r) => r.status === 'present').length,
      late: records.filter((r) => r.status === 'late').length,
      absent: records.filter((r) => r.status === 'absent').length,
      excused: records.filter((r) => r.status === 'excused').length,
    };
  }, [summaryData, localAttendance]);

  const isLoading = isLoadingClassrooms;
  const isSaving = markBulkAttendance.isPending;

  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: palette.background }}
      edges={['top']}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View className="flex-row items-end justify-between px-6">
        <View>
          <Text style={{ fontFamily: 'Cabinet-Bold', fontSize: 24, letterSpacing: -0.5, color: palette.text }}>
            Manage
          </Text>
        </View>
        <Pressable
          onPress={() => setShowCalendar(true)}
          className="rounded-full p-3 active:opacity-70">
          <Ionicons name="calendar-outline" size={22} color={palette.text} />
        </Pressable>
      </View>

      {/* Tabs */}
      <View className="px-6 py-4">
        <View className="flex-row rounded-full p-1" style={{ backgroundColor: palette.cardSoft }}>
          <TabButton
            title="Attendance"
            active={activeTab === 'Attendance'}
            palette={palette}
            onPress={() => setActiveTab('Attendance')}
          />
          <TabButton
            title="Permissions"
            active={activeTab === 'Permissions'}
            palette={palette}
            onPress={() => setActiveTab('Permissions')}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 160 }}>
        {activeTab === 'Attendance' ? (
          <View>
            {/* P·A·L·E Stats */}
            <View style={[styles.statsBar, { backgroundColor: palette.card, shadowColor: palette.text }]}>
              {STATUS_OPTIONS.map((opt) => (
                <View key={opt.key} style={styles.statsBarItem}>
                  <View style={[styles.statsBarBadge, { backgroundColor: opt.color + '18' }]}>
                    <Text style={[styles.statsBarBadgeLetter, { color: opt.color }]}>{opt.letter}</Text>
                  </View>
                  <Text style={[styles.statsBarValue, { color: palette.text }]}>
                    {stats[opt.key as keyof typeof stats] ?? 0}
                  </Text>
                  <Text style={[styles.statsBarLabel, { color: palette.textMuted }]}>{opt.label}</Text>
                </View>
              ))}
            </View>

            <LevelSectionPicker
              classroomsData={classroomsData}
              educationLevelFilter={educationLevelFilter}
              setEducationLevelFilter={setEducationLevelFilter}
              classroomsByLevel={classroomsByLevel as Record<EducationLevel, Classroom[]>}
              sections={sections}
              selectedSectionId={selectedSectionId}
              setSelectedSectionId={setSelectedSectionId}
              palette={palette}
            />

            {/* Student Roster */}
            <View className="px-3">
              <View className="mb-4 flex-row items-center justify-between">
                <Text className="font-n-bold text-xl" style={{ color: palette.text }}>
                  {(() => {
                    const sec = sections.find((s) => s.id === selectedSectionId);
                    return sec ? `${sec.gradeCode} ${sec.name}` : 'All';
                  })()}{' '}
                  - Students
                </Text>
                {filteredRecords.length > 0 && (
                  <Text className="font-n-medium text-xs" style={{ color: palette.textMuted }}>
                    {filteredRecords.length} student{filteredRecords.length === 1 ? '' : 's'}
                  </Text>
                )}
              </View>

              {isLoading ? (
                <LoadingState palette={palette} />
              ) : filteredRecords.length === 0 ? (
                <EmptyState
                  icon="school-outline"
                  message="No students in this section"
                  palette={palette}
                />
              ) : (
                <View style={[styles.rosterCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
                  {filteredRecords.map((record, i) => (
                    <StudentRow
                      key={record.studentId}
                      record={record}
                      palette={palette}
                      onUpdate={updateAttendance}
                      isLast={i === filteredRecords.length - 1}
                    />
                  ))}
                </View>
              )}
            </View>
          </View>
        ) : (
          <View className="px-6">
            {/* Permission Tools */}
            <View
              className="mb-6 rounded-2xl p-6"
              style={{
                backgroundColor: palette.card,
                borderWidth: 1,
                borderColor: palette.border,
              }}>
              <Text className="mb-1 font-n-bold text-lg" style={{ color: palette.text }}>
                Authorization
              </Text>
              <Text className="mb-5 text-sm" style={{ color: palette.textMuted }}>
                Grant and verify hall passes
              </Text>

              <View className="flex-row gap-3">
                <Pressable
                  onPress={() => setShowPermissionForm(true)}
                  className="flex-1 flex-row items-center justify-center rounded-2xl bg-main py-4">
                  <Ionicons name="add-circle" size={20} color="white" />
                  <Text className="ml-2 font-n-bold text-white">New Pass</Text>
                </Pressable>
              </View>
            </View>

            {/* Permission Requests — pending, awaiting staff review (in
                practice always parent-submitted, since staff/admin requests
                auto-approve) */}
            <View className="mb-1 flex-row items-center gap-2">
              <Text className="font-n-bold text-xl" style={{ color: palette.text }}>
                Permission Requests
              </Text>
              {pendingPermissions.length > 0 && (
                <View className="rounded-full bg-amber-100 px-2.5 py-0.5">
                  <Text className="font-n-black text-xs text-amber-700">
                    {pendingPermissions.length}
                  </Text>
                </View>
              )}
            </View>
            <Text className="mb-4 text-xs" style={{ color: palette.textMuted }}>
              Requests from parents awaiting your approval
            </Text>

            {isLoadingPendingPermissions ? (
              <LoadingState palette={palette} />
            ) : pendingPermissions.length === 0 ? (
              <EmptyState
                icon="checkmark-done-outline"
                message="No pending requests"
                palette={palette}
              />
            ) : (
              pendingPermissions.map((permission: ApiPermission) => {
                const studentName = permission.student
                  ? `${permission.student.firstName} ${permission.student.lastName}`
                  : allStudents?.find((s) => s.id === permission.studentId)?.fullName || 'Student';

                return (
                  <PermissionCard
                    key={permission.id}
                    permission={permission}
                    studentName={studentName}
                    palette={palette}
                    onPress={() => setSelectedPermission(permission)}
                    footer={
                      <View className="flex-row gap-2">
                        <Pressable
                          onPress={() => handleRejectPermission(permission.id, studentName)}
                          disabled={rejectPermission.isPending}
                          className="rounded-xl bg-red-50 px-4 py-2">
                          <Text className="font-n-bold text-xs text-red-500">Reject</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleApprovePermission(permission.id)}
                          disabled={approvePermission.isPending}
                          className="rounded-xl bg-emerald-50 px-4 py-2">
                          <Text className="font-n-bold text-xs text-emerald-600">Approve</Text>
                        </Pressable>
                      </View>
                    }
                  />
                );
              })
            )}

            {/* Active Permissions */}
            <Text className="mb-4 mt-8 font-n-bold text-xl" style={{ color: palette.text }}>
              Active Permissions
            </Text>

            {isLoadingPermissions ? (
              <LoadingState palette={palette} />
            ) : !permissionsData?.data || permissionsData.data.length === 0 ? (
              <EmptyState
                icon="document-text-outline"
                message="No active permissions"
                palette={palette}
              />
            ) : (
              permissionsData.data.map((permission: ApiPermission) => {
                // Look up student name from local data if not in permission
                const studentName = permission.student
                  ? `${permission.student.firstName} ${permission.student.lastName}`
                  : allStudents?.find((s) => s.id === permission.studentId)?.fullName || 'Student';

                return (
                  <PermissionCard
                    key={permission.id}
                    permission={permission}
                    studentName={studentName}
                    palette={palette}
                    onPress={() => setSelectedPermission(permission)}
                    footer={
                      <Pressable
                        onPress={() => handleRevokePermission(permission.id, studentName)}
                        disabled={revokePermission.isPending}
                        className="rounded-xl bg-red-50 px-4 py-2">
                        <Text className="font-n-bold text-xs text-red-500">
                          {revokePermission.isPending ? 'Revoking...' : 'Revoke'}
                        </Text>
                      </Pressable>
                    }
                  />
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* Floating Action Bar */}
      {activeTab === 'Attendance' && filteredRecords.length > 0 && hasChanges && (
        <View className="absolute bottom-32 left-6 right-6 flex-row gap-3" style={{ zIndex: 10 }}>
          <Pressable
            onPress={handleCancelChanges}
            disabled={isSaving}
            className={`items-center justify-center rounded-xl px-5 py-5 ${
              isSaving ? 'opacity-50' : 'active:opacity-80'
            }`}
            style={{ backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border }}>
            <Text className="font-n-bold text-base tracking-tight" style={{ color: palette.text }}>
              Cancel
            </Text>
          </Pressable>
          <Pressable
            onPress={handleSaveAttendance}
            disabled={isSaving}
            className={`flex-1 items-center rounded-xl bg-main px-3 py-5 shadow-lg ${
              isSaving ? 'opacity-70' : 'active:opacity-90'
            }`}
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 8,
            }}>
            {isSaving ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text className="font-n-bold text-base tracking-tight text-white">
                Save All Changes
              </Text>
            )}
          </Pressable>
        </View>
      )}

      {/* Permission Form Modal */}
      {showPermissionForm && (
        <PermissionForm
          showPermissionForm={showPermissionForm}
          setShowPermissionForm={setShowPermissionForm}
          handleGrantPermission={handleGrantPermission}
          students={(allStudents as Student[]) || []}
          isSubmitting={createPermission.isPending}
        />
      )}

      {/* Calendar Modal */}
      <CalendarModal
        visible={showCalendar}
        selectedDate={selectedDate}
        palette={palette}
        isDark={isDark}
        onSelectDate={setSelectedDate}
        onClose={() => setShowCalendar(false)}
      />

      {/* Permission Details Modal */}
      <PermissionDetailsModal
        visible={!!selectedPermission}
        permission={selectedPermission}
        studentName={
          selectedPermission?.student
            ? `${selectedPermission.student.firstName} ${selectedPermission.student.lastName}`
            : allStudents?.find((s) => s.id === selectedPermission?.studentId)?.fullName ||
              'Student'
        }
        onClose={() => setSelectedPermission(null)}
        palette={palette}
        isDark={isDark}
        onRevoke={() => {
          if (selectedPermission) {
            const studentName = selectedPermission.student
              ? `${selectedPermission.student.firstName} ${selectedPermission.student.lastName}`
              : allStudents?.find((s) => s.id === selectedPermission.studentId)?.fullName ||
                'Student';
            handleRevokePermission(selectedPermission.id, studentName);
          }
        }}
        isRevoking={revokePermission.isPending}
        onApprove={() => {
          if (selectedPermission) {
            handleApprovePermission(selectedPermission.id);
          }
        }}
        onReject={() => {
          if (selectedPermission) {
            const studentName = selectedPermission.student
              ? `${selectedPermission.student.firstName} ${selectedPermission.student.lastName}`
              : allStudents?.find((s) => s.id === selectedPermission.studentId)?.fullName ||
                'Student';
            handleRejectPermission(selectedPermission.id, studentName);
          }
        }}
        isUpdatingStatus={approvePermission.isPending || rejectPermission.isPending}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 20,
    marginBottom: 24,
    borderRadius: 22,
    paddingVertical: 16,
    paddingHorizontal: 8,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.06,
        shadowRadius: 16,
      },
      android: { elevation: 2 },
    }),
  },
  statsBarItem: { flex: 1, alignItems: 'center', gap: 6 },
  statsBarBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsBarBadgeLetter: { fontSize: 13, fontWeight: '800', fontFamily: 'NunitoExtraBold' },
  statsBarValue: { fontSize: 18, fontWeight: '800', fontFamily: 'NunitoExtraBold' },
  statsBarLabel: { fontSize: 10, fontFamily: 'NunitoMedium' },

  // Grouped roster — one bordered card per section, hairline-divided rows
  // instead of a separate box per student (mirrors the parent portal's
  // "My Children" list).
  rosterCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  rosterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
  },
  rosterAccent: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  rosterAvatar: { width: 34, height: 34, borderRadius: 10, overflow: 'hidden', flexShrink: 0 },
  rosterInfo: { flex: 1 },
  rosterName: { fontSize: 14, fontWeight: '700', fontFamily: 'NunitoBold' },
  rosterMeta: { fontSize: 11, fontFamily: 'Nunito', marginTop: 1 },

  statusSelector: { flexDirection: 'row', gap: 5 },
  statusPillCompact: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillCompactLetter: { fontSize: 12, fontWeight: '800', fontFamily: 'NunitoExtraBold' },
});
