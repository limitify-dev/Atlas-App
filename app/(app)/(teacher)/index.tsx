import React, { useState } from 'react';
import { View, Text, ScrollView, StatusBar, TouchableOpacity, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { teacherAcademicsService } from '@/api/services/teacher-academics.service';

export default function TeacherHome() {
  const { palette, isDark } = useTheme();
  const [dateFilter, setDateFilter] = useState('');
  const [studentId, setStudentId] = useState('');
  const [consultationDate, setConsultationDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('09:12');
  const [location, setLocation] = useState('School Campus');
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const { data, refetch, isFetching } = useQuery({
    queryKey: ['teacher', 'consultation-slots', dateFilter || 'all'],
    queryFn: () => teacherAcademicsService.getMyConsultationSlots({ limit: 100, date: dateFilter || undefined }),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  const slots = data?.items || [];
  const createBooking = async () => {
    setSubmitMessage(null);
    try {
      if (!studentId || !consultationDate) {
        setSubmitMessage('Student ID and date are required.');
        return;
      }
      await teacherAcademicsService.createConsultationBooking({
        studentId,
        consultationDate,
        startTime,
        endTime,
        location,
      });
      setSubmitMessage('Consultation slot created.');
      setStudentId('');
      void refetch();
    } catch (error: any) {
      setSubmitMessage(error?.message || 'Failed to create booking.');
    }
  };

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View className="px-6 pb-2 pt-4">
        <Text className="font-header text-2xl" style={{ color: palette.text }}>
          Teacher Portal
        </Text>
        <Text className="font-n-regular text-sm" style={{ color: palette.textMuted }}>
          Academics and consultation schedule
        </Text>
      </View>

      <ScrollView className="flex-1 px-6 pt-4">
        <View className="mb-4 flex-row items-center justify-between">
          <Text className="font-n-black text-lg" style={{ color: palette.text }}>
            Consultation Day
          </Text>
          <TouchableOpacity
            className="flex-row items-center rounded-full px-3 py-1.5"
            style={{ backgroundColor: palette.cardSoft }}
            onPress={() => refetch()}>
            <Ionicons name={isFetching ? 'sync' : 'refresh'} size={14} color={palette.primary} />
            <Text className="ml-1 font-n-semibold text-xs" style={{ color: palette.primary }}>
              Refresh
            </Text>
          </TouchableOpacity>
        </View>

        {slots.length === 0 ? (
          <View
            className="rounded-2xl p-5"
            style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
            <Text className="font-n-semibold" style={{ color: palette.textMuted }}>
              No consultation slots assigned yet.
            </Text>
          </View>
        ) : (
          slots.map((slot) => (
            <View
              key={slot.id}
              className="mb-3 rounded-2xl p-4"
              style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
              <Text className="font-n-bold text-base" style={{ color: palette.text }}>
                {slot.studentName}
              </Text>
              <Text className="font-n-medium text-xs mt-0.5" style={{ color: palette.textMuted }}>
                {slot.section || 'Section'} • Parent: {slot.parentName || 'N/A'}
              </Text>
              <Text className="font-n-semibold text-sm mt-2" style={{ color: palette.primary }}>
                {slot.date} • {slot.startTime} - {slot.endTime}
              </Text>
              <Text className="font-n-regular text-xs mt-1" style={{ color: palette.textMuted }}>
                {slot.location || 'School Campus'}
              </Text>
            </View>
          ))
        )}

        <View
          className="mt-5 rounded-2xl p-4"
          style={{ borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card }}>
          <Text className="font-n-bold text-base mb-3" style={{ color: palette.text }}>
            Manage Consultation Slots
          </Text>
          <TextInput
            placeholder="Filter by date (YYYY-MM-DD)"
            placeholderTextColor={palette.textMuted}
            value={dateFilter}
            onChangeText={setDateFilter}
            className="rounded-xl px-3 py-2 mb-2"
            style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
          />
          <TextInput
            placeholder="Student ID"
            placeholderTextColor={palette.textMuted}
            value={studentId}
            onChangeText={setStudentId}
            className="rounded-xl px-3 py-2 mb-2"
            style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
          />
          <TextInput
            placeholder="Date (YYYY-MM-DD)"
            placeholderTextColor={palette.textMuted}
            value={consultationDate}
            onChangeText={setConsultationDate}
            className="rounded-xl px-3 py-2 mb-2"
            style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
          />
          <View className="flex-row gap-2 mb-2">
            <TextInput
              placeholder="Start HH:mm"
              placeholderTextColor={palette.textMuted}
              value={startTime}
              onChangeText={setStartTime}
              className="rounded-xl px-3 py-2 flex-1"
              style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
            />
            <TextInput
              placeholder="End HH:mm"
              placeholderTextColor={palette.textMuted}
              value={endTime}
              onChangeText={setEndTime}
              className="rounded-xl px-3 py-2 flex-1"
              style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
            />
          </View>
          <TextInput
            placeholder="Location"
            placeholderTextColor={palette.textMuted}
            value={location}
            onChangeText={setLocation}
            className="rounded-xl px-3 py-2 mb-3"
            style={{ borderWidth: 1, borderColor: palette.border, color: palette.text }}
          />
          <TouchableOpacity
            className="rounded-xl px-4 py-3 items-center"
            style={{ backgroundColor: palette.primary }}
            onPress={createBooking}>
            <Text className="font-n-bold text-sm text-white">Create Slot</Text>
          </TouchableOpacity>
          {!!submitMessage && (
            <Text className="mt-2 text-xs" style={{ color: palette.textMuted }}>
              {submitMessage}
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
