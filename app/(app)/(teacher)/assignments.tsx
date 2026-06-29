import React, { useState } from 'react';
import { View, Text, ScrollView, StatusBar, TouchableOpacity, TextInput, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { teacherAcademicsService } from '@/api/services/teacher-academics.service';

type Tab = 'active' | 'grading';

export default function TeacherAssignments() {
  const { palette, isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<Tab>('active');

  const { data, isFetching } = useQuery({
    queryKey: ['teacher-assignments'],
    queryFn: () => teacherAcademicsService.getMyAssignments({ limit: 100 }),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const assignments = data?.items || [];
  const activeAssignments = assignments.filter((a: any) => new Date(a.dueDate) > new Date());
  const pendingGrading = assignments.filter((a: any) => new Date(a.dueDate) <= new Date());

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: palette.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      
      <View className="px-6 pb-2 pt-4">
        <Text className="font-header text-2xl" style={{ color: palette.text }}>
          Assignments
        </Text>
        <Text className="font-n-regular text-sm" style={{ color: palette.textMuted }}>
          Create and manage classroom assignments
        </Text>
      </View>

      {/* Tab Navigation */}
      <View className="flex-row px-6 mt-2 mb-4">
        <TouchableOpacity
          className={`px-4 py-2 rounded-lg mr-2 ${activeTab === 'active' ? 'bg-primary' : 'bg-zinc-100'}`}
          onPress={() => setActiveTab('active')}>
          <Text className={`font-n-semibold text-sm ${activeTab === 'active' ? 'text-white' : 'text-zinc-700'}`}>
            Active ({activeAssignments.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          className={`px-4 py-2 rounded-lg ${activeTab === 'grading' ? 'bg-primary' : 'bg-zinc-100'}`}
          onPress={() => setActiveTab('grading')}>
          <Text className={`font-n-semibold text-sm ${activeTab === 'grading' ? 'text-white' : 'text-zinc-700'}`}>
            Pending Grading ({pendingGrading.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1 px-6">
        {activeTab === 'active' ? (
          activeAssignments.length === 0 ? (
            <View className="rounded-2xl p-8 items-center" style={{ backgroundColor: palette.card, borderColor: palette.border, borderWidth: 1 }}>
              <Ionicons name="document-text-outline" size={40} color={palette.textMuted} />
              <Text className="mt-3 font-n-semibold text-base" style={{ color: palette.textMuted }}>
                No active assignments
              </Text>
            </View>
          ) : (
            <FlatList
              data={activeAssignments}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <View className="mb-3 rounded-2xl p-4" style={{ backgroundColor: palette.card, borderColor: palette.border, borderWidth: 1 }}>
                  <Text className="font-n-bold text-base" style={{ color: palette.text }}>{item.title}</Text>
                  <Text className="font-n-medium text-xs mt-1" style={{ color: palette.textMuted }}>
                    {item.type} • Due: {new Date(item.dueDate).toLocaleDateString()}
                  </Text>
                </View>
              )}
            />
          )
        ) : (
          pendingGrading.length === 0 ? (
            <View className="rounded-2xl p-8 items-center" style={{ backgroundColor: palette.card, borderColor: palette.border, borderWidth: 1 }}>
              <Ionicons name="checkmark-done-outline" size={40} color={palette.textMuted} />
              <Text className="mt-3 font-n-semibold text-base" style={{ color: palette.textMuted }}>
                Nothing pending grading
              </Text>
            </View>
          ) : (
            <FlatList
              data={pendingGrading}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <View className="mb-3 rounded-2xl p-4" style={{ backgroundColor: palette.card, borderColor: palette.border, borderWidth: 1 }}>
                  <Text className="font-n-bold text-base" style={{ color: palette.text }}>{item.title}</Text>
                  <Text className="font-n-medium text-xs mt-1" style={{ color: palette.textMuted }}>
                    {item.type} • Due: {new Date(item.dueDate).toLocaleDateString()}
                  </Text>
                  <TouchableOpacity className="mt-3 self-start bg-primary px-3 py-1.5 rounded-lg">
                    <Text className="text-white font-n-semibold text-xs">Post Grades</Text>
                  </TouchableOpacity>
                </View>
              )}
            />
          )
        )}
      </ScrollView>
    </SafeAreaView>
  );
}