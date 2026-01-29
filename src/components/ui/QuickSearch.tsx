import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

interface Student {
  id: string;
  name: string;
  grade: string;
  level: string;
  avatar: string;
  status: string;
}

interface QuickSearchProps {
  students: Student[];
}

export default function QuickSearch({ students }: QuickSearchProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [matchedStudent, setMatchedStudent] = useState<Student | null>(null);

  useEffect(() => {
    if (searchQuery.trim().length > 0) {
      const foundStudent = students.find(
        (s) =>
          s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.id.includes(searchQuery.toLowerCase())
      );
      setMatchedStudent(foundStudent || null);
    } else {
      setMatchedStudent(null);
    }
  }, [searchQuery, students]);

  const handleCardPress = () => {
    if (!matchedStudent) return;

    router.push({
      pathname: '/student-detail',
      params: {
        student: JSON.stringify(matchedStudent),
      },
    });
  };

  return (
    <View className="mt-6 px-6">
      <Text className="mb-4 text-xl font-black text-gray-900">
        Quick Search
      </Text>

      {/* SEARCH FIELD */}
      <View className="mb-6 flex-row items-center rounded-2xl border border-gray-200 bg-gray-100 px-4 py-3">
        <Ionicons name="search" size={20} color="#9CA3AF" />

        <TextInput
          placeholder="Search student name or ID..."
          placeholderTextColor="#9CA3AF"
          className="ml-3 flex-1 font-medium text-gray-900"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* STUDENT CARD */}
      <TouchableOpacity
        activeOpacity={0.9}
        disabled={!matchedStudent}
        onPress={handleCardPress}
        className={`relative h-56 overflow-hidden rounded-[10px] shadow-xl shadow-blue-200 ${matchedStudent ? 'bg-main' : 'bg-gray-200'
          }`}
      >
        {/* Decorative background */}
        <View className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <View className="absolute -bottom-5 -left-5 h-24 w-24 rounded-full bg-black/5" />

        <View className="h-full justify-between p-6">
          {/* Header */}
          <View className="flex-row items-start justify-between">
            <View>
              <Text
                className={`text-xs font-bold uppercase tracking-widest ${matchedStudent ? 'text-blue-100' : 'text-gray-400'
                  }`}
              >
                Student ID Card
              </Text>

              {matchedStudent ? (
                <Text className="mt-1 text-xl font-black text-white">
                  {matchedStudent.name}
                </Text>
              ) : (
                <View className="mt-2 h-6 w-40 rounded-md bg-gray-300" />
              )}
            </View>

            {/* Avatar */}
            <View className="h-16 w-16 overflow-hidden rounded-2xl border-2 border-white/30 bg-white/20">
              {matchedStudent ? (
                <Image
                  source={{ uri: matchedStudent.avatar }}
                  className="h-full w-full"
                />
              ) : (
                <View className="flex-1 items-center justify-center">
                  <Ionicons name="person" size={30} color="#9CA3AF" />
                </View>
              )}
            </View>
          </View>

          {/* Footer */}
          <View className="flex-row items-end justify-between">
            <View>
              <Text
                className={`text-[10px] font-bold uppercase ${matchedStudent ? 'text-blue-200' : 'text-gray-400'
                  }`}
              >
                REG ID
              </Text>

              {matchedStudent ? (
                <Text className="font-mono font-bold text-white">
                  {matchedStudent.id}
                </Text>
              ) : (
                <View className="mt-1 h-4 w-24 rounded-md bg-gray-300" />
              )}
            </View>

            <View className="items-end">
              <Text
                className={`text-[10px] font-bold uppercase ${matchedStudent ? 'text-blue-200' : 'text-gray-400'
                  }`}
              >
                Grade
              </Text>

              {matchedStudent ? (
                <View className="mt-1 rounded-full bg-white/20 px-3 py-1">
                  <Text className="text-xs font-bold text-white">
                    {matchedStudent.grade}
                  </Text>
                </View>
              ) : (
                <View className="mt-1 h-4 w-16 rounded-md bg-gray-300" />
              )}
            </View>
          </View>
        </View>

      </TouchableOpacity>
    </View>
  );
}