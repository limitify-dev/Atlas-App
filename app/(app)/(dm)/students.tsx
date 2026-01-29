import React, { useState, useMemo, useCallback, memo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StatusBar,
  Image,
  TextInput,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';

// --- Types & Mock Data ---
type FilterType = 'all' | 'grade' | 'level';
type ViewMode = 'list' | 'grid' | 'compact';

interface Student {
  id: string;
  name: string;
  grade: string;
  level: string;
  avatar: string;
}

const MOCK_STUDENTS: Student[] = [
  { id: '1', name: 'Marcus Holloway', grade: '10', level: 'Secondary', avatar: 'https://i.pravatar.cc/150?u=1' },
  { id: '2', name: 'Sarah Jenkins', grade: '12', level: 'Secondary', avatar: 'https://i.pravatar.cc/150?u=2' },
  { id: '3', name: 'Leo Messi', grade: '05', level: 'Primary', avatar: 'https://i.pravatar.cc/150?u=3' },
  { id: '4', name: 'Chloe Price', grade: '10', level: 'Secondary', avatar: 'https://i.pravatar.cc/150?u=4' },
  { id: '5', name: 'Aiden Pearce', grade: '09', level: 'Secondary', avatar: 'https://i.pravatar.cc/150?u=5' },
  { id: '6', name: 'Lara Croft', grade: '04', level: 'Primary', avatar: 'https://i.pravatar.cc/150?u=6' },
  { id: '7', name: 'Nathan Drake', grade: '11', level: 'Secondary', avatar: 'https://i.pravatar.cc/150?u=7' },
  { id: '8', name: 'Ellie Williams', grade: '08', level: 'Primary', avatar: 'https://i.pravatar.cc/150?u=8' },
];

// ── Tailwind Filter Pill ────────────────────────────────────────────────────────
const FilterPill = memo(({ type, active, onPress }: { type: FilterType; active: boolean; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      active && styles.activeElevation,
      { opacity: pressed ? 0.8 : 1 }
    ]}
    className={`flex-1 flex-row items-center justify-center h-10 rounded-md ${active ? 'bg-white' : 'bg-transparent'}`}
  >
    <Text
      style={{ includeFontPadding: false }}
      className={`text-[10px] font-black uppercase tracking-[1.5px] text-center ${active ? 'text-blue-600' : 'text-gray-400'}`}
    >
      {type}
    </Text>
  </Pressable>
));

// ── Tailwind View Mode Button ────────────────────────────────────────────────────
const ViewModeBtn = memo(({ icon, active, onPress }: { icon: string; active: boolean; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      active && styles.activeElevation,
      { opacity: pressed ? 0.8 : 1 }
    ]}
    className={`px-3 py-2 rounded-xl items-center justify-center ${active ? 'bg-white' : 'bg-transparent'}`}
  >
    <Ionicons name={icon as any} size={18} color={active ? '#2563eb' : '#9ca3af'} />
  </Pressable>
));

// ── Student Card (Grid/List) ──────────────────────────────────────────────────────
const StudentItem = memo(({ student, viewMode, onPress }: { student: Student; viewMode: ViewMode; onPress: (s: Student) => void }) => {
  const isGrid = viewMode === 'grid';

  if (isGrid) {
    return (
      <Pressable
        onPress={() => onPress(student)}
        style={styles.gridCard}
        className="bg-white border border-gray-100 p-3 rounded-[28px] mb-4"
      >
        <Image source={{ uri: student.avatar }} className="w-full h-28 rounded-2xl mb-3 bg-gray-50" />
        <View className="px-1">
          <Text className="text-sm font-semibold text-gray-900" numberOfLines={1}>{student.name}</Text>
          <View className="flex-row items-center mt-1">
            <View className="bg-blue-50 px-1.5 py-0.5 rounded">
              <Text className="text-[9px] font-black text-blue-600">GR {student.grade}</Text>
            </View>
            <Text className="text-[9px] text-gray-400 font-bold ml-2 uppercase tracking-tight">{student.level}</Text>
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => onPress(student)}
      className="flex-row items-center bg-white border border-gray-100 p-3 rounded-[24px] mb-2"
    >
      <Image source={{ uri: student.avatar }} className="h-12 w-12 rounded-full bg-gray-50" />
      <View className="ml-4 flex-1">
        <Text className="text-base font-bold text-gray-900">{student.name}</Text>
        <Text className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
          Grade {student.grade} • {student.level}
        </Text>
      </View>
      <View className="bg-gray-50 p-1.5 rounded-full">
        <Ionicons name="chevron-forward" size={14} color="#3b82f6" />
      </View>
    </Pressable>
  );
});

export default function Students() {
  const [filter, setFilter] = useState<FilterType>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchQuery, setSearchQuery] = useState('');

  const handleFilter = useCallback((type: FilterType) => setFilter(type), []);
  const handleViewMode = useCallback((mode: ViewMode) => setViewMode(mode), []);

  const onStudentPress = useCallback((student: Student) => {
    router.push({
      pathname: '/(dm-modal)/student-detail',
      params: { student: JSON.stringify(student) },
    });
  }, []);

  const groupedData = useMemo(() => {
    const filtered = MOCK_STUDENTS.filter((s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    if (filter === 'all') return [{ title: 'Overview', data: filtered }];
    const groups: Record<string, Student[]> = {};
    filtered.forEach((s) => {
      const key = filter === 'grade' ? `Grade ${s.grade}` : s.level;
      groups[key] ??= [];
      groups[key].push(s);
    });
    return Object.keys(groups).sort().map((key) => ({ title: key, data: groups[key] }));
  }, [filter, searchQuery]);

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      {/* Header Section */}
      <View className="px-6">
        <View className="flex-row items-center justify-between py-4">
          <Text className="text-2xl font-black text-gray-900">Students</Text>
          <View className="flex-row bg-gray-100 rounded-[20px] p-1">
            <ViewModeBtn icon="list" active={viewMode === 'list'} onPress={() => handleViewMode('list')} />
            <ViewModeBtn icon="grid" active={viewMode === 'grid'} onPress={() => handleViewMode('grid')} />
          </View>
        </View>

        {/* Search & Filter Unified Block */}
        <View className=" rounded-lg p-2 border border-gray-100">
          <View className="flex-row items-center px-4 py-3">
            <Ionicons name="search" size={18} color="#9ca3af" />
            <TextInput
              placeholder="Search student..."
              className="flex-1 ml-3 font-normal text-gray-900"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#9ca3af"
            />
          </View>
          {/* Aligned Filter Bar */}
          <View className="flex-row bg-gray-100 rounded-md p-1 mt-1 h-12 items-center">
            <FilterPill type="all" active={filter === 'all'} onPress={() => handleFilter('all')} />
            <FilterPill type="grade" active={filter === 'grade'} onPress={() => handleFilter('grade')} />
            <FilterPill type="level" active={filter === 'level'} onPress={() => handleFilter('level')} />
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 120, paddingTop: 10 }}
        showsVerticalScrollIndicator={false}
      >
        {groupedData.map((section, idx) => (
          <View key={idx} className="mb-8 px-6">
            <View className="flex-row items-center mb-4">
              <Text className="text-[10px] font-black text-gray-400 uppercase tracking-[2.5px]">{section.title}</Text>
              <View className="h-[1px] flex-1 bg-gray-100 ml-4" />
            </View>

            <View className={viewMode === 'grid' ? 'flex-row flex-wrap justify-between' : ''}>
              {section.data.map((student) => (
                <StudentItem
                  key={student.id}
                  student={student}
                  viewMode={viewMode}
                  onPress={onStudentPress}
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  activeElevation: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  gridCard: {
    width: '48.5%', // Mathematical alignment for 2-column grid
  },
});