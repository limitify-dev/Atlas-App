import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  View,
  TouchableOpacity,
  Text,
  ScrollView,
  Modal,
  Pressable,
  Linking,
  TextInput,
  Alert,
  StatusBar,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { format } from 'date-fns';
import { useAttendanceByDate, useMarkAttendance } from '@/hooks/useAttendance';
import { useStudentPoints, useAddPoints, useDeductPoints } from '@/hooks/useConduct';
import { usePermissions } from '@/hooks/usePermissions';
import { AttendanceStatus as ApiAttendanceStatus, Permission as ApiPermission } from '@/types/api';
import { StudentService } from '@/api/services/student.service';
import { chatService } from '@/api/services/chat.service';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { useTheme } from '@/context/ThemeContext';

type ActionType = 'attendance' | 'behavior' | 'permissions' | null;

export default function StudentDetail() {
  const params = useLocalSearchParams();
  const { palette, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const today = format(new Date(), 'yyyy-MM-dd');

  const [student, setStudent] = useState<any>(null);
  const [loadingStudent, setLoadingStudent] = useState(true);

  useEffect(() => {
    const loadStudent = async () => {
      try {
        /**
         * 1️⃣ Normal navigation (student passed)
         */
        if (typeof params.student === 'string') {
          setStudent(JSON.parse(params.student));
          return;
        }

        /**
         * 2️⃣ QR Scan navigation (token passed)
         */
        if (typeof params.token === 'string') {
          const result = await StudentService.scanStudentCard(params.token);

          setStudent({
            ...result.student,
            card: result.student.card,
            parents: result.student.parents ?? [],
          });
          return;
        }

        throw new Error('No student identifier provided');
      } catch (error) {
        console.error(error);
        Alert.alert('Error', 'Failed to load student profile');
        router.back();
      } finally {
        setLoadingStudent(false);
      }
    };

    loadStudent();
  }, [params.student, params.token]);

  const [isModalVisible, setModalVisible] = useState(false);
  const [activeAction, setActiveAction] = useState<ActionType>(null);
  const [pointsToAdd, setPointsToAdd] = useState('5');
  const [pointsReason, setPointsReason] = useState('');
  const [selectedPermission, setSelectedPermission] = useState<ApiPermission | null>(null);
  const [selectedParent, setSelectedParent] = useState<any>(null);

  // Fetch today's attendance for this student
  const {
    data: attendanceData,
    isLoading: isLoadingAttendance,
    refetch: refetchAttendance,
  } = useAttendanceByDate(today, {});

  // Fetch behavior points for this student
  const {
    data: studentPointsData,
    isLoading: isLoadingPoints,
    refetch: refetchPoints,
  } = useStudentPoints(student?.id || '');

  // Fetch permissions for this student
  const { data: permissionsData, isLoading: isLoadingPermissions } = usePermissions({
    studentId: student?.id,
    status: 'APPROVED',
    limit: 10,
  });

  // Mutations
  const markAttendance = useMarkAttendance();
  const addPoints = useAddPoints();
  const deductPoints = useDeductPoints();

  // Get student's attendance for today
  const studentAttendance = useMemo(() => {
    if (!attendanceData?.data || !student?.id) return null;
    return attendanceData.data.find((a) => a.studentId === student.id);
  }, [attendanceData?.data, student?.id]);

  // Get active permissions for this student
  const studentPermissions = useMemo(() => {
    if (!permissionsData?.data) return [];
    return permissionsData.data;
  }, [permissionsData?.data]);

  // Handle marking attendance
  const handleMarkAttendance = useCallback(
    async (status: ApiAttendanceStatus) => {
      if (!student?.id) return;

      try {
        // Use single mark endpoint - it handles both create and update
        await markAttendance.mutateAsync({
          studentId: student.id,
          status,
          isManual: true,
          remarks: 'Manual entry',
        });

        Alert.alert('Success', `Attendance marked as ${status.toLowerCase()}`);
        refetchAttendance();
      } catch {
        Alert.alert('Error', 'Failed to mark attendance');
      }
    },
    [student?.id, markAttendance, refetchAttendance]
  );

  // Handle adding points
  const handleAddPoints = useCallback(async () => {
    if (!student?.id || !pointsReason.trim()) {
      Alert.alert('Error', 'Please enter a reason for adding points');
      return;
    }

    try {
      await addPoints.mutateAsync({
        studentId: student.id,
        points: parseInt(pointsToAdd) || 5,
        reason: pointsReason,
      });
      Alert.alert('Success', 'Points added successfully');
      setPointsReason('');
      refetchPoints();
    } catch {
      Alert.alert('Error', 'Failed to add points');
    }
  }, [student?.id, pointsToAdd, pointsReason, addPoints, refetchPoints]);

  // Handle deducting points
  const handleDeductPoints = useCallback(async () => {
    if (!student?.id || !pointsReason.trim()) {
      Alert.alert('Error', 'Please enter a reason for deducting points');
      return;
    }

    try {
      await deductPoints.mutateAsync({
        studentId: student.id,
        points: parseInt(pointsToAdd) || 5,
        reason: pointsReason,
      });
      Alert.alert('Success', 'Points deducted successfully');
      setPointsReason('');
      refetchPoints();
    } catch {
      Alert.alert('Error', 'Failed to deduct points');
    }
  }, [student?.id, pointsToAdd, pointsReason, deductPoints, refetchPoints]);

  // Get points level color and label
  const getPointsInfo = (points: number) => {
    if (points >= 90) return { color: '#10b981', label: 'Excellent', bg: 'bg-emerald-200/10' };
    if (points >= 75) return { color: '#3b82f6', label: 'Good', bg: 'bg-blue-200/10' };
    if (points >= 60) return { color: '#f59e0b', label: 'Fair', bg: 'bg-amber-200/10' };
    return { color: '#ef4444', label: 'At Risk', bg: 'bg-red-200/10' };
  };

  const currentPoints = studentPointsData?.currentPoints ?? 100;
  const pointsInfo = getPointsInfo(currentPoints);

  // ── Fallback UI when student data is missing ────────────────────────────────
  if (!student || !(student.fullName || student.name)) {
    if (loadingStudent) {
      return (
        <SafeAreaView
          className="flex-1 items-center justify-center"
          style={{ backgroundColor: palette.background }}>
          <Text className="font-n-bold" style={{ color: palette.textMuted }}>
            Loading student profile…
          </Text>
          <ActivityIndicator size="large" color={palette.primary} />
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView
        className="flex-1 items-center justify-center p-6"
        style={{ backgroundColor: palette.background }}>
        <Ionicons name="alert-circle-outline" size={80} color="#ef4444" />
        <Text className="mt-6 text-center font-n-bold text-2xl" style={{ color: palette.text }}>
          Student profile not found
        </Text>
        <Text className="mt-3 text-center text-base" style={{ color: palette.textMuted }}>
          The student information could not be loaded. Please try again or go back.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-8 rounded-2xl px-10 py-4"
          style={{ backgroundColor: palette.primary }}>
          <Text className="font-n-bold text-lg text-white">Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // Normalize fullName (mock data uses `name`)
  const displayName = student.fullName || student.name || 'Unknown';

  // Extract parent information
  const parents = student.parents && student.parents.length > 0 ? student.parents : [];
  // Fallback avatar
  const avatarUri = student.photoUrl || null;

  // Format dates
  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  };

  const attendanceColor = studentAttendance
    ? studentAttendance.status === 'PRESENT'
      ? '#10B981'
      : studentAttendance.status === 'LATE'
        ? '#F59E0B'
        : '#EF4444'
    : palette.textMuted;

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 10,
            borderBottomColor: palette.border,
            backgroundColor: palette.background,
          },
        ]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10} style={styles.backButton}>
          <Ionicons name="chevron-back" size={26} color={palette.text} />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={[styles.headerTitle, { color: palette.text }]} numberOfLines={1}>
            {displayName}
          </Text>
          <Text style={[styles.headerSubtitle, { color: palette.textMuted }]} numberOfLines={1}>
            {[student.grade?.code || student.grade?.name || student.level, student.section?.name]
              .filter(Boolean)
              .join(' · ') || 'Student profile'}
          </Text>
        </View>
        <View
          style={[
            styles.statusPill,
            { backgroundColor: student.status === 'ACTIVE' ? '#10B98118' : palette.cardSoft },
          ]}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: student.status === 'ACTIVE' ? '#10B981' : '#94A3B8' },
            ]}
          />
          <Text
            style={[
              styles.statusText,
              { color: student.status === 'ACTIVE' ? '#10B981' : palette.textMuted },
            ]}>
            {student.status === 'ACTIVE' ? 'Active' : student.status || 'Unknown'}
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}>
        <View style={[styles.summaryStrip, { borderBottomColor: palette.border }]}>
          <View style={[styles.summaryAvatar, { backgroundColor: palette.chip }]}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.summaryAvatarImage} />
            ) : (
              <Text style={[styles.summaryAvatarInitial, { color: palette.primary }]}>
                {displayName[0]?.toUpperCase() || '?'}
              </Text>
            )}
          </View>
          <SummaryStat
            value={isLoadingAttendance ? '…' : studentAttendance?.status || 'Not set'}
            label="Today"
            color={attendanceColor}
            mutedColor={palette.textMuted}
          />
          <View style={[styles.summaryDivider, { backgroundColor: palette.border }]} />
          <SummaryStat
            value={isLoadingPoints ? '…' : String(currentPoints)}
            label="Conduct"
            color={pointsInfo.color}
            mutedColor={palette.textMuted}
          />
          <View style={[styles.summaryDivider, { backgroundColor: palette.border }]} />
          <SummaryStat
            value={isLoadingPermissions ? '…' : String(studentPermissions.length)}
            label="Permissions"
            color="#005EC4"
            mutedColor={palette.textMuted}
          />
        </View>

        <View style={styles.section}>
          <SectionHeading label="Student information" color={palette.textMuted} />
          <View
            style={[styles.card, { borderColor: palette.border, backgroundColor: palette.card }]}>
            <InfoRow
              icon="finger-print-outline"
              label="Student ID"
              value={student.studentId || 'N/A'}
              palette={palette}
            />
            <InfoRow
              icon="calendar-outline"
              label="Entry"
              value={formatDate(student.admissionDate)}
              palette={palette}
            />
            <InfoRow icon="mail" label="Email" value={student.email || 'N/A'} palette={palette} />
            <InfoRow icon="call" label="Phone" value={student.phone || 'N/A'} palette={palette} />
            <InfoRow
              icon="location"
              label="Address"
              value={student.address || 'N/A'}
              palette={palette}
            />
            <InfoRow
              icon="flag"
              label="Nationality"
              value={student.nationality || 'N/A'}
              palette={palette}
            />
            <InfoRow
              icon="male-female"
              label="Gender"
              value={student.gender || 'N/A'}
              last
              palette={palette}
            />
          </View>

          <SectionHeading label="Direct actions" color={palette.textMuted} />
          <View style={styles.quickActions}>
            <ActionTile
              label="Attendance"
              icon="calendar-outline"
              color="#005EC4"
              palette={palette}
              active={activeAction === 'attendance'}
              onPress={() => setActiveAction(activeAction === 'attendance' ? null : 'attendance')}
            />
            <ActionTile
              label="Sanctions"
              icon="remove-circle-outline"
              color="#ef4444"
              palette={palette}
              active={activeAction === 'behavior'}
              onPress={() => setActiveAction(activeAction === 'behavior' ? null : 'behavior')}
            />
            <ActionTile
              label="Permissions"
              icon="document-text"
              color="#3FA84E"
              palette={palette}
              active={activeAction === 'permissions'}
              onPress={() => setActiveAction(activeAction === 'permissions' ? null : 'permissions')}
            />
          </View>

          {/* --- EXPANDABLE ACTION CONTENT --- */}
          {activeAction === 'attendance' && (
            <View
              className="mt-3 rounded-2xl border p-5"
              style={{
                backgroundColor: palette.card,
                borderColor: palette.border,
              }}>
              <Text className="mb-4 font-n-bold" style={{ color: palette.text }}>
                Today&apos;s Attendance
              </Text>
              {studentAttendance ? (
                // Already recorded - show status
                <View
                  className="rounded-2xl border p-4"
                  style={{
                    borderColor: `${attendanceColor}35`,
                    backgroundColor: `${attendanceColor}12`,
                  }}>
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center">
                      <View
                        className="h-10 w-10 items-center justify-center rounded-full"
                        style={{ backgroundColor: attendanceColor }}>
                        <Ionicons
                          name={
                            studentAttendance.status === 'PRESENT'
                              ? 'checkmark'
                              : studentAttendance.status === 'LATE'
                                ? 'time'
                                : 'close'
                          }
                          size={20}
                          color="white"
                        />
                      </View>
                      <View className="ml-3">
                        <Text className="font-n-bold text-base" style={{ color: attendanceColor }}>
                          {studentAttendance.status === 'PRESENT'
                            ? 'Present'
                            : studentAttendance.status === 'LATE'
                              ? 'Late'
                              : 'Absent'}
                        </Text>
                        <Text className="text-xs" style={{ color: palette.textMuted }}>
                          Recorded at {format(new Date(studentAttendance.createdAt), 'h:mm a')}
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        Alert.alert('Update Attendance', 'Change attendance status?', [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Present', onPress: () => handleMarkAttendance('PRESENT') },
                          { text: 'Late', onPress: () => handleMarkAttendance('LATE') },
                          {
                            text: 'Absent',
                            onPress: () => handleMarkAttendance('ABSENT'),
                            style: 'destructive',
                          },
                        ]);
                      }}
                      className="rounded-xl px-3 py-2"
                      style={{ backgroundColor: palette.cardSoft }}>
                      <Text className="font-n-bold text-xs text-blue-600">Change</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                // Not recorded - show buttons
                <View className="flex-row justify-between">
                  <AttendanceButton
                    label="Present"
                    color="#10b981"
                    icon="checkmark-circle"
                    onPress={() => handleMarkAttendance('PRESENT')}
                    isLoading={markAttendance.isPending}
                  />
                  <AttendanceButton
                    label="Late"
                    color="#f59e0b"
                    icon="time"
                    onPress={() => handleMarkAttendance('LATE')}
                    isLoading={markAttendance.isPending}
                  />
                </View>
              )}
            </View>
          )}

          {activeAction === 'behavior' && (
            <View
              className="mt-3 rounded-2xl border p-5"
              style={{
                backgroundColor: palette.card,
                borderColor: palette.border,
              }}>
              {/* Current Points Display */}
              <View className="mb-4 flex-row items-center justify-between">
                <Text className="font-n-bold" style={{ color: palette.text }}>
                  Behavior Points
                </Text>
                <View className={`rounded-full px-3 py-1 ${pointsInfo.bg}`}>
                  <Text style={{ color: pointsInfo.color }} className="font-n-black text-xs">
                    {pointsInfo.label}
                  </Text>
                </View>
              </View>

              <View
                className={`mb-4 rounded-2xl p-4 ${pointsInfo.bg} border`}
                style={{ borderColor: pointsInfo.color + '30' }}>
                <Text
                  className="text-center font-n-black text-4xl"
                  style={{ color: pointsInfo.color }}>
                  {currentPoints}
                </Text>
                <Text className="mt-1 text-center text-xs" style={{ color: palette.textMuted }}>
                  Current Points
                </Text>
              </View>

              {/* Points Adjustment */}
              <View className="mb-4 flex-row items-center justify-between">
                <View
                  className="flex-row items-center rounded-2xl px-4 py-3"
                  style={{ backgroundColor: palette.cardSoft }}>
                  <TouchableOpacity
                    onPress={() =>
                      setPointsToAdd(Math.max(1, parseInt(pointsToAdd) - 1).toString())
                    }>
                    <Ionicons name="remove" size={24} color={palette.text} />
                  </TouchableOpacity>
                  <TextInput
                    className="mx-6 w-10 text-center font-n-black text-xl"
                    style={{ color: palette.text }}
                    value={pointsToAdd}
                    onChangeText={setPointsToAdd}
                    keyboardType="numeric"
                  />
                  <TouchableOpacity
                    onPress={() => setPointsToAdd((parseInt(pointsToAdd) + 1).toString())}>
                    <Ionicons name="add" size={24} color={palette.text} />
                  </TouchableOpacity>
                </View>
                <Text className="font-n-bold" style={{ color: palette.textMuted }}>
                  points
                </Text>
              </View>

              {/* Reason Input */}
              <TextInput
                className="mb-4 rounded-xl px-4 py-3 font-n-medium"
                style={{ backgroundColor: palette.cardSoft, color: palette.text }}
                placeholder="Reason for adjustment..."
                value={pointsReason}
                onChangeText={setPointsReason}
                placeholderTextColor={palette.textMuted}
              />

              {/* Action Buttons */}
              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={handleAddPoints}
                  disabled={addPoints.isPending || !pointsReason.trim()}
                  className={`flex-1 items-center justify-center rounded-2xl py-3 ${
                    addPoints.isPending || !pointsReason.trim()
                      ? 'bg-gray-200/20'
                      : 'bg-emerald-500'
                  }`}>
                  <View className="flex-row items-center">
                    <Ionicons name="add-circle" size={18} color="white" />
                    <Text className="ml-2 font-n-bold text-white">Add</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleDeductPoints}
                  disabled={deductPoints.isPending || !pointsReason.trim()}
                  className={`flex-1 items-center justify-center rounded-2xl py-3 ${
                    deductPoints.isPending || !pointsReason.trim() ? 'bg-gray-200/20' : 'bg-red-500'
                  }`}>
                  <View className="flex-row items-center">
                    <Ionicons name="remove-circle" size={18} color="white" />
                    <Text className="ml-2 font-n-bold text-white">Deduct</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {activeAction === 'permissions' && (
            <View
              className="mt-3 rounded-2xl border p-5"
              style={{
                backgroundColor: palette.card,
                borderColor: palette.border,
              }}>
              <Text className="mb-4 font-n-bold" style={{ color: palette.text }}>
                Active Permissions
              </Text>

              {/* Student Card Info */}
              {student.card && student.card.status === 'ACTIVE' && (
                <View className="mb-4 flex-row items-center justify-between rounded-2xl border border-green-200 bg-green-200 p-4">
                  <View>
                    <Text className="font-n-bold text-green-900">Student Card Active</Text>
                    <Text className="font-n-bold text-xs text-green-500">
                      Card #: {student.card.cardNumber}
                    </Text>
                  </View>
                  <Ionicons name="card" size={28} color="#3FA84E" />
                </View>
              )}

              {/* Active Permissions List */}
              {studentPermissions.length > 0 ? (
                studentPermissions.map((permission) => (
                  <Pressable
                    key={permission.id}
                    onPress={() => setSelectedPermission(permission)}
                    className="mb-3 rounded-2xl border p-4 active:opacity-70"
                    style={{ borderColor: palette.border, backgroundColor: palette.cardSoft }}>
                    <View className="mb-2 flex-row items-center justify-between">
                      <Text className="font-n-bold" style={{ color: palette.text }}>
                        {permission.title}
                      </Text>
                      <View className="rounded-full bg-emerald-100 px-2 py-1">
                        <Text className="font-n-bold text-[10px] text-emerald-700">
                          {permission.permissionType === 'ONE_TIME' ? 'One-Time' : 'Recurring'}
                        </Text>
                      </View>
                    </View>
                    <Text className="mb-2 text-xs" style={{ color: palette.textMuted }}>
                      {permission.reason}
                    </Text>
                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center">
                        <Ionicons name="time-outline" size={12} color={palette.textMuted} />
                        <Text className="ml-1 text-xs" style={{ color: palette.textMuted }}>
                          {permission.fromTime} - {permission.toTime} • Valid until{' '}
                          {format(new Date(permission.toDate), 'MMM d')}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
                    </View>
                  </Pressable>
                ))
              ) : (
                <View
                  className="rounded-2xl border p-4"
                  style={{ borderColor: palette.border, backgroundColor: palette.cardSoft }}>
                  <Text className="text-center" style={{ color: palette.textMuted }}>
                    No active permissions
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* --- PARENT CONTACT CARDS --- */}
          {parents.length > 0 && (
            <>
              <SectionHeading label="Guardian contacts" color={palette.textMuted} />
              {parents.map((p: any, index: number) => (
                <TouchableOpacity
                  key={p.id || index}
                  onPress={() => {
                    setSelectedParent(p);
                    setModalVisible(true);
                  }}
                  activeOpacity={0.7}
                  className="mb-3 flex-row items-center justify-between rounded-2xl border p-4"
                  style={{ borderColor: palette.border, backgroundColor: palette.card }}>
                  <View className="flex-row items-center">
                    <View
                      className="mr-4 h-14 w-14 items-center justify-center rounded-2xl"
                      style={{ backgroundColor: palette.chip }}>
                      <Text className="font-n-black text-xl" style={{ color: palette.primary }}>
                        {p.firstName?.[0] || p.fullName?.[0] || 'P'}
                      </Text>
                    </View>
                    <View>
                      <Text className="font-n-bold text-base" style={{ color: palette.text }}>
                        {p.fullName || `${p.firstName} ${p.lastName}`}
                      </Text>
                      <Text
                        className="font-n-bold text-xs uppercase tracking-tighter"
                        style={{ color: palette.textMuted }}>
                        {p.relationship || 'Parent'} • {p.phone || 'No phone'}
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={palette.primary} />
                </TouchableOpacity>
              ))}
            </>
          )}
        </View>
      </ScrollView>

      {/* Modern Action Sheet */}
      {selectedParent && (
        <Modal animationType="slide" transparent={true} visible={isModalVisible}>
          <View className="flex-1 justify-end bg-black/60">
            <Pressable className="flex-1" onPress={() => setModalVisible(false)} />
            <View
              className="rounded-t-[50px] px-10 pb-16 pt-6"
              style={{ backgroundColor: palette.card }}>
              <View
                className="mb-8 h-1.5 w-12 self-center rounded-full"
                style={{ backgroundColor: palette.border }}
              />

              <View className="mb-6">
                <Text className="mb-1 font-n-bold text-xl" style={{ color: palette.text }}>
                  {selectedParent.fullName ||
                    `${selectedParent.firstName} ${selectedParent.lastName}`}
                </Text>
                <Text className="text-sm" style={{ color: palette.textMuted }}>
                  {selectedParent.relationship || 'Parent'} of {displayName}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => {
                  setModalVisible(false);
                  Linking.openURL(`tel:${selectedParent.phone}`);
                }}
                className="mb-4 flex-row items-center rounded-3xl p-6"
                style={{ backgroundColor: palette.cardSoft }}>
                <Ionicons name="call-outline" size={24} color={palette.primary} />
                <View className="ml-4 flex-1">
                  <Text className="font-n-black text-lg" style={{ color: palette.text }}>
                    Voice Call
                  </Text>
                  <Text className="text-sm" style={{ color: palette.textMuted }}>
                    {selectedParent.phone}
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={async () => {
                  setModalVisible(false);
                  if (!selectedParent.userId) return;
                  try {
                    const res = await chatService.getOrCreateConversation(selectedParent.userId);
                    const conversation = res.data;
                    router.push({
                      pathname: '/(staff-modal)/chat',
                      params: {
                        conversationId: conversation.id,
                        participantName:
                          selectedParent.fullName ||
                          `${selectedParent.firstName} ${selectedParent.lastName}`,
                        participantAvatar: '',
                        displayRole: selectedParent.relationship || 'Parent',
                        conversationType: 'DIRECT',
                        isReadOnly: '0',
                      },
                    } as any);
                  } catch (error) {
                    console.error('Failed to start conversation', error);
                    Alert.alert('Error', 'Could not start conversation');
                  }
                }}
                className="flex-row items-center rounded-3xl p-6"
                style={{ backgroundColor: palette.cardSoft }}>
                <Image
                  source={require('../../assets/atlas-icon.png')}
                  style={{ width: 28, height: 28, borderRadius: 6 }}
                  resizeMode="contain"
                />
                <View className="ml-4 flex-1">
                  <Text className="font-n-black text-lg" style={{ color: palette.text }}>
                    Atlas Connect
                  </Text>
                  <Text className="text-sm" style={{ color: palette.textMuted }}>
                    Send a message
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Permission Details Modal */}
      {selectedPermission && (
        <Modal visible={!!selectedPermission} animationType="slide" transparent={true}>
          <View className="flex-1 justify-end bg-black/40">
            <Pressable className="absolute inset-0" onPress={() => setSelectedPermission(null)} />

            <View
              className="rounded-t-[40px] px-6 pb-10 pt-4"
              style={{ backgroundColor: palette.card }}>
              <View
                className="mb-6 h-1.5 w-10 self-center rounded-full"
                style={{ backgroundColor: palette.border }}
              />

              <Text className="mb-6 font-n-bold text-2xl" style={{ color: palette.text }}>
                Permission Details
              </Text>

              {/* Student Info */}
              <View
                className="mb-4 rounded-2xl border p-4"
                style={{
                  borderColor: isDark ? '#1D4ED8' : '#BFDBFE',
                  backgroundColor: isDark ? '#0F1D42' : '#EFF6FF',
                }}>
                <Text
                  className="mb-2 font-n-bold text-[10px] uppercase tracking-widest"
                  style={{ color: isDark ? '#93C5FD' : '#60A5FA' }}>
                  Student Information
                </Text>
                <View className="flex-row items-center">
                  <Image source={{ uri: avatarUri }} className="h-14 w-14 rounded-xl" />
                  <View className="ml-3 flex-1">
                    <Text className="font-n-bold text-lg" style={{ color: palette.text }}>
                      {displayName}
                    </Text>
                    <Text className="text-sm" style={{ color: palette.textMuted }}>
                      {student.grade?.name || 'N/A'} • {student.section?.name || 'N/A'}
                    </Text>
                    {student.studentId && (
                      <Text className="mt-0.5 text-xs" style={{ color: palette.textMuted }}>
                        ID: {student.studentId}
                      </Text>
                    )}
                  </View>
                </View>
              </View>

              {/* Permission Info */}
              <View
                className="mb-4 rounded-2xl border p-4"
                style={{ borderColor: palette.border, backgroundColor: palette.cardSoft }}>
                <Text
                  className="mb-3 font-n-bold text-[10px] uppercase tracking-widest"
                  style={{ color: palette.textMuted }}>
                  Permission Details
                </Text>

                <View className="mb-3">
                  <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                    Title
                  </Text>
                  <Text className="font-n-semibold" style={{ color: palette.text }}>
                    {selectedPermission.title}
                  </Text>
                </View>

                <View className="mb-3">
                  <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                    Reason
                  </Text>
                  <Text style={{ color: palette.text }}>{selectedPermission.reason}</Text>
                </View>

                <View className="mb-3 flex-row">
                  <View className="flex-1">
                    <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                      Type
                    </Text>
                    <Text className="font-n-semibold" style={{ color: palette.text }}>
                      {selectedPermission.permissionType === 'ONE_TIME' ? 'One-Time' : 'Recurring'}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                      Status
                    </Text>
                    <View className="flex-row items-center">
                      <View
                        className={`mr-1.5 h-2 w-2 rounded-full ${
                          selectedPermission.status === 'APPROVED'
                            ? 'bg-emerald-500'
                            : selectedPermission.status === 'PENDING'
                              ? 'bg-amber-500'
                              : 'bg-gray-500'
                        }`}
                      />
                      <Text className="font-n-semibold" style={{ color: palette.text }}>
                        {selectedPermission.status === 'APPROVED'
                          ? 'Active'
                          : selectedPermission.status}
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
                      {format(new Date(selectedPermission.fromDate), 'MMM d, yyyy')}
                      {selectedPermission.fromDate !== selectedPermission.toDate &&
                        ` - ${format(new Date(selectedPermission.toDate), 'MMM d, yyyy')}`}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                      Time
                    </Text>
                    <Text className="font-n-semibold" style={{ color: palette.text }}>
                      {selectedPermission.fromTime} - {selectedPermission.toTime}
                    </Text>
                  </View>
                </View>

                {selectedPermission.remarks && (
                  <View>
                    <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                      Remarks
                    </Text>
                    <Text style={{ color: palette.textMuted }}>{selectedPermission.remarks}</Text>
                  </View>
                )}
              </View>

              {/* Granted By Info */}
              <View
                className="mb-6 rounded-2xl border p-4"
                style={{
                  borderColor: isDark ? '#065F46' : '#A7F3D0',
                  backgroundColor: isDark ? '#052E28' : '#ECFDF5',
                }}>
                <Text
                  className="mb-2 font-n-bold text-[10px] uppercase tracking-widest"
                  style={{ color: isDark ? '#6EE7B7' : '#34D399' }}>
                  Authorization Info
                </Text>
                <View className="flex-row justify-between">
                  <View>
                    <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                      Granted By
                    </Text>
                    <Text className="font-n-semibold" style={{ color: palette.text }}>
                      {selectedPermission.approvedBy || selectedPermission.requestedBy || 'System'}
                    </Text>
                  </View>
                  <View>
                    <Text className="mb-1 font-n-bold text-xs" style={{ color: palette.textMuted }}>
                      Issued At
                    </Text>
                    <Text className="font-n-semibold" style={{ color: palette.text }}>
                      {format(new Date(selectedPermission.createdAt), 'MMM d, yyyy h:mm a')}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Close Button */}
              <Pressable
                onPress={() => setSelectedPermission(null)}
                className="items-center rounded-2xl py-4"
                style={{ backgroundColor: palette.cardSoft }}>
                <Text className="font-n-bold" style={{ color: palette.text }}>
                  Close
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

// --- DESIGN COMPONENTS ---

function SummaryStat({
  value,
  label,
  color,
  mutedColor,
}: {
  value: string;
  label: string;
  color: string;
  mutedColor: string;
}) {
  return (
    <View style={styles.summaryStat}>
      <Text style={[styles.summaryStatValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[styles.summaryStatLabel, { color: mutedColor }]}>{label}</Text>
    </View>
  );
}

function SectionHeading({ label, color }: { label: string; color: string }) {
  return <Text style={[styles.sectionHeading, { color }]}>{label}</Text>;
}

function InfoRow({ icon, label, value, last = false, palette }: any) {
  return (
    <View
      style={[
        styles.infoRow,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
      ]}>
      <View style={[styles.infoIcon, { backgroundColor: palette.cardSoft }]}>
        <Ionicons name={icon} size={17} color={palette.primary} />
      </View>
      <View style={styles.infoCopy}>
        <Text style={[styles.infoLabel, { color: palette.textMuted }]}>{label}</Text>
        <Text style={[styles.infoValue, { color: palette.text }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

function ActionTile({ label, icon, color, active, onPress, palette }: any) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.72}
      style={[
        styles.actionTile,
        {
          backgroundColor: active ? `${color}14` : palette.card,
          borderColor: active ? `${color}55` : palette.border,
        },
      ]}>
      <View style={[styles.actionIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.actionLabel, { color: active ? color : palette.text }]}>{label}</Text>
      {active && <View style={[styles.actionIndicator, { backgroundColor: color }]} />}
    </TouchableOpacity>
  );
}

function AttendanceButton({
  label,
  color,
  icon,
  onPress,
  isLoading,
}: {
  label: string;
  color: string;
  icon: string;
  onPress: () => void;
  isLoading?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isLoading}
      className={`w-[45%] items-center ${isLoading ? 'opacity-50' : ''}`}>
      <View
        style={{ backgroundColor: `${color}15` }}
        className="mb-2 w-full items-center rounded-2xl p-4">
        <Ionicons name={icon as any} size={24} color={color} />
      </View>
      <Text style={{ color }} className="font-n-black text-xs uppercase">
        {isLoading ? 'Saving...' : label}
      </Text>
    </TouchableOpacity>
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
  backButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -6,
  },
  headerCopy: { flex: 1, marginLeft: 4, marginRight: 10 },
  headerTitle: { fontFamily: 'Cabinet-Bold', fontSize: 20, letterSpacing: -0.3 },
  headerSubtitle: { fontFamily: 'Nunito', fontSize: 12, marginTop: 1 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 5,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: {
    fontFamily: 'NunitoBold',
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  summaryAvatar: {
    width: 48,
    height: 48,
    borderRadius: 15,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    flexShrink: 0,
  },
  summaryAvatarImage: { width: '100%', height: '100%' },
  summaryAvatarInitial: { fontFamily: 'Cabinet-Black', fontSize: 21 },
  summaryStat: { flex: 1, alignItems: 'center', paddingHorizontal: 3 },
  summaryStatValue: {
    maxWidth: '100%',
    fontFamily: 'Cabinet-Black',
    fontSize: 17,
    letterSpacing: -0.3,
    textTransform: 'capitalize',
  },
  summaryStatLabel: {
    marginTop: 2,
    fontFamily: 'Nunito',
    fontSize: 10,
  },
  summaryDivider: { width: StyleSheet.hairlineWidth, height: 30, marginHorizontal: 2 },
  section: { paddingHorizontal: 20 },
  sectionHeading: {
    marginTop: 24,
    marginBottom: 10,
    fontFamily: 'MontserratBlack',
    fontSize: 11,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCopy: { flex: 1, marginLeft: 12 },
  infoLabel: {
    fontFamily: 'Nunito',
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  infoValue: { marginTop: 1, fontFamily: 'NunitoBold', fontSize: 14 },
  quickActions: { flexDirection: 'row', gap: 8 },
  actionTile: {
    position: 'relative',
    flex: 1,
    minHeight: 88,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  actionLabel: { fontFamily: 'NunitoBold', fontSize: 11 },
  actionIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 18,
    right: 18,
    height: 2,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
});
