import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  StyleSheet,
  // Platform, // No longer needed
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format, addDays, startOfWeek, isSameDay } from 'date-fns';

import StatCard from '@/components/ui/StatCard';
import ActivityItem from '@/components/ui/ActivityItem';
import QuickSearch from '@/components/ui/QuickSearch';

// Mock student data (copied from manage.tsx for local use)
const MOCK_STUDENTS = [
  { id: '1', name: 'Marcus Holloway', grade: 'Senior 1A', level: 'Secondary', avatar: 'https://i.pravatar.cc/150?u=1', status: 'present' },
  { id: '2', name: 'Sarah Jenkins', grade: 'Senior 4MPC', level: 'Secondary', avatar: 'https://i.pravatar.cc/150?u=2', status: 'present' },
  { id: '3', name: 'Leo Messi', grade: 'Senior 2B', level: 'Primary', avatar: 'https://i.pravatar.cc/150?u=3', status: 'absent' },
  { id: '4', name: 'Chloe Price', grade: 'Senior 3C', level: 'Secondary', avatar: 'https://i.pravatar.cc/150?u=4', status: 'late' },
  { id: '5', name: 'Aiden Pearce', grade: 'Senior 6PCM', level: 'Secondary', avatar: 'https://i.pravatar.cc/150?u=5', status: 'present' },
];


export default function Home() {
  const [selectedDate, setSelectedDate] = useState(new Date());

  const weekDays = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, []);

  // Calculate relevant stats
  const totalStudents = MOCK_STUDENTS.length;
  const presentStudents = MOCK_STUDENTS.filter(s => s.status === 'present').length;
  const absentStudents = MOCK_STUDENTS.filter(s => s.status === 'absent').length;
  const pendingPermissions = 3; // Mock value for now, as there's no actual permission data in index.tsx

  return (
    <SafeAreaView className="flex-1 bg-background">
      <StatusBar barStyle="dark-content" />

      {/* HEADER */}
      <View className="px-6 pb-2 pt-4 flex-row items-center justify-between">
        <View>
          <Text className="text-xs font-bold uppercase tracking-widest text-gray-400">
            {format(selectedDate, 'EEEE, MMMM d, yyyy')}
          </Text>
          <Text className="text-2xl font-black text-gray-900">Atlas</Text>
        </View>
        {/* Today Button */}
        {!isSameDay(selectedDate, new Date()) && (
          <TouchableOpacity
            onPress={() => setSelectedDate(new Date())}
            activeOpacity={0.7}
            style={styles.todayButtonSmall}
          >
            <Text style={styles.todayButtonSmallText}>Today</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* DATE STRIP */}
      <View className="border-b border-gray-100 bg-background pb-6 pt-2">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 24 }}
        >
          {weekDays.map((date, index) => {
            const isSelected = isSameDay(date, selectedDate);

            return (
              <TouchableOpacity
                key={index}
                onPress={() => {
                  if (!isSelected) setSelectedDate(date);
                }}
                activeOpacity={0.7}
                style={[
                  styles.dayChip,
                  isSelected && styles.dayChipSelected,
                ]}
              >
                <Text
                  style={isSelected ? styles.dayTextSelected : styles.dayText}
                >
                  {format(date, 'EEE')}
                </Text>

                <Text
                  style={isSelected ? styles.dateTextSelected : styles.dateText}
                >
                  {format(date, 'd')}
                </Text>

                {isSelected && (
                  <View style={styles.dotIndicator} />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* CONTENT */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120, paddingTop: 10 }}
      >
        {/* STATS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="border-b border-gray-100 px-6"
        >
          <StatCard title="Total Students" value={totalStudents} icon="people" color="bg-main" />
          <StatCard title="Present Today" value={presentStudents} icon="checkmark-circle" color="bg-green-600" />
          <StatCard title="Absent Today" value={absentStudents} icon="close-circle" color="bg-red-600" />
          <StatCard title="Pending Permissions" value={pendingPermissions} icon="alert-circle" color="bg-amber-600" />
        </ScrollView>

        {/* QUICK SEARCH */}
        <QuickSearch students={MOCK_STUDENTS} />

        {/* ACTIVITY */}
        <View className="mt-4 px-6">
          <Text className="mb-4 text-xl font-black text-gray-900">Activity</Text>

          <ActivityItem
            title="Class Session Started"
            time="09:00 AM"
            desc="Advanced Mathematics • Room 4"
            icon="time"
            iconBg="bg-blue-100"
            iconColor="#3B82F6"
          />

          <ActivityItem
            title="New Enrollment"
            time="Yesterday"
            desc="Sarah Jenkins joined Class B"
            icon="person-add"
            iconBg="bg-green-100"
            iconColor="#10B981"
            isLast
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  dayChip: {
    marginRight: 16,
    height: 80,
    width: 80,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB', // Matches Tailwind 'bg-gray-50'
  },
  dayChipSelected: {
    backgroundColor: '#005EC4', // Matches Tailwind 'bg-main'
    shadowColor: '#93C5FD',     // Matches Tailwind 'shadow-blue-300'
    shadowOffset: { width: 0, height: 2 }, // shadow-sm ≈ 2
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  // Removed 'pressed' style as TouchableOpacity uses activeOpacity
  dayText: {
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    color: '#9CA3AF', // text-gray-400
  },
  dayTextSelected: {
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    color: '#E0E7FF', // text-blue-100
  },
  dateText: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: '900', // Equivalent to 'font-black'
    color: '#111827', // text-gray-900
  },
  dateTextSelected: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: '900', // Equivalent to 'font-black'
    color: '#FFFFFF', // text-white
  },
  dotIndicator: {
    marginTop: 4,
    height: 6,
    width: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF', // bg-white
  },
  todayButtonSmall: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 5,
    borderColor: '#005EC4',
    borderWidth: 1,
    // backgroundColor: '#005EC4', // Keeping it transparent with border
    shadowColor: '#005EC4',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  todayButtonSmallText: {
    color: '#000000', // Making text dark for contrast on transparent background
    fontWeight: '600',
    fontSize: 12,
  },
});