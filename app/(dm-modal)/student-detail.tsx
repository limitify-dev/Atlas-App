import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  View,
  TouchableOpacity,
  Text,
  Image,
  ScrollView,
  Modal,
  Pressable,
  Linking,
  TextInput,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

const { width } = Dimensions.get('window');

type ActionType = 'attendance' | 'behavior' | 'permissions' | null;

export default function StudentDetail() {
  const params = useLocalSearchParams();

  // ── Safely parse the student object from params ─────────────────────────────
  let student: any = null;

  const rawStudentParam = params.student;

  if (typeof rawStudentParam === 'string' && rawStudentParam.trim() !== '') {
    try {
      student = JSON.parse(rawStudentParam);
    } catch (error) {
      console.error('Failed to parse student param:', error);
    }
  } else {
    console.warn('No student param received or invalid type:', params);
  }

  const [isModalVisible, setModalVisible] = useState(false);
  const [activeAction, setActiveAction] = useState<ActionType>(null);
  const [behaviorPoints, setBehaviorPoints] = useState('0');

  const parent = {
    name: 'Eric Munyarugamba',
    phone: '+250788569255',
    relation: 'Father',
  };
  // ── Fallback UI when student data is missing ────────────────────────────────
  if (!student || !student.name || !student.avatar) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-white p-6">
        <Ionicons name="alert-circle-outline" size={80} color="#ef4444" />
        <Text className="mt-6 text-center text-2xl font-bold text-gray-900">
          Student profile not found
        </Text>
        <Text className="mt-3 text-center text-base text-gray-600">
          The student information could not be loaded. Please try again or go back.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-8 rounded-2xl bg-blue-600 px-10 py-4">
          <Text className="text-lg font-bold text-white">Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Dynamic Header */}
      <View className="flex-row items-center justify-between border-b border-gray-100 bg-white px-6 py-4">
        <TouchableOpacity onPress={() => router.back()} className="rounded-xl bg-gray-100 p-2">
          <Ionicons name="chevron-back" size={24} color="black" />
        </TouchableOpacity>
        <Text className="text-lg font-black text-gray-900">Student Profile</Text>
        <View className="w-8" />
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* --- HERO SECTION --- */}
        <View className="items-center border-b border-gray-200 bg-white pb-6 pt-8 ">
          <View className="relative">
            <View className="rounded-[45px] border-4 border-blue-50 p-1 shadow-xl shadow-blue-200">
              <Image source={{ uri: student.avatar }} className="h-32 w-32 rounded-[40px]" />
            </View>
            <View className="absolute bottom-1 right-1 h-6 w-6 items-center justify-center rounded-full border-4 border-white bg-green-500" />
          </View>

          <Text className="mt-4 text-2xl font-semibold text-gray-900">{student.name}</Text>
          <Text className="mt-1 text-[10px] font-bold uppercase tracking-widest text-gray-400">
            {student.level} • {student.grade}
          </Text>
        </View>

        {/* --- QUICK INFO STRIP --- */}
        <View className="-mt-4 flex-row justify-between px-6">
          <InfoBox label="ID" value={`#${student.id}`} icon="finger-print" />
          <InfoBox label="Entry" value="Aug '23" icon="calendar" />
          <InfoBox label="Rank" value="Top 5" icon="trophy" />
        </View>

        <View className="mt-8 px-6">
          {/* --- MODERN ACTION TILES --- */}
          <Text className="mb-4 text-lg font-bold text-gray-900">Direct Actions</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="justify-between">
            <ActionTile
              label="Attendance"
              icon="calendar"
              color="#3b82f6"
              active={activeAction === 'attendance'}
              onPress={() => setActiveAction(activeAction === 'attendance' ? null : 'attendance')}
            />
            <ActionTile
              label="Sanctions"
              icon="remove-circle-outline"
              color="#ef4444"
              active={activeAction === 'behavior'}
              onPress={() => setActiveAction(activeAction === 'behavior' ? null : 'behavior')}
            />
            <ActionTile
              label="Permissions"
              icon="document-text"
              color="#3FA84E"
              active={activeAction === 'permissions'}
              onPress={() => setActiveAction(activeAction === 'permissions' ? null : 'permissions')}
            />
          </ScrollView>

          {/* --- EXPANDABLE ACTION CONTENT --- */}
          {activeAction === 'attendance' && (
            <View className="mt-4 rounded-3xl border border-blue-100 bg-white p-6 shadow-xl shadow-blue-100">
              <Text className="mb-4 font-bold text-gray-900">Mark Today's Attendance</Text>
              <View className="flex-row justify-between">
                <StatusButton label="Present" color="#10b981" icon="checkmark-circle" />
                <StatusButton label="Late" color="#f59e0b" icon="time" />
              </View>
            </View>
          )}

          {activeAction === 'behavior' && (
            <View className="mt-4 rounded-3xl border border-red-100 bg-white p-6 shadow-xl shadow-red-100">
              <Text className="mb-4 font-bold text-gray-900">Behavior Points</Text>
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center rounded-2xl bg-gray-50 px-4 py-3">
                  <TouchableOpacity
                    onPress={() =>
                      setBehaviorPoints(Math.max(0, parseInt(behaviorPoints) - 1).toString())
                    }>
                    <Ionicons name="remove" size={24} color="black" />
                  </TouchableOpacity>
                  <TextInput
                    className="mx-6 w-10 text-center text-xl font-black"
                    value={behaviorPoints}
                    keyboardType="numeric"
                  />
                  <TouchableOpacity
                    onPress={() => setBehaviorPoints((parseInt(behaviorPoints) + 1).toString())}>
                    <Ionicons name="add" size={24} color="black" />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity className="h-14 w-14 items-center justify-center rounded-2xl bg-red-500">
                  <Ionicons name="send" size={24} color="white" />
                </TouchableOpacity>
              </View>
            </View>
          )}
          {activeAction === 'permissions' && (
            <View className="rounded-3xl border border-green-100 bg-white p-6 shadow-xl shadow-green-900/20">
              <Text className="mb-4 font-bold text-gray-900">Active Pass</Text>
              <View className="flex-row items-center justify-between rounded-3xl border border-green-100 bg-green-50 p-4">
                <View>
                  <Text className="font-bold text-green-900">Early Departure</Text>
                  <Text className="text-xs font-bold text-green-500">Approved by Director</Text>
                </View>
                <Ionicons name="qr-code" size={32} color="#3FA84E" />
              </View>
              <TouchableOpacity className="mt-4 items-center rounded-full bg-green-600 py-4">
                <Text className="font-black text-white">Issue New Pass</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* --- PARENT CONTACT CARD --- */}
          <Text className="mb-4 mt-10 text-lg font-bold text-gray-900">Parent's Contact</Text>
          <TouchableOpacity
            onPress={() => setModalVisible(true)}
            activeOpacity={0.7}
            className="flex-row items-center justify-between rounded-lg p-5">
            <View className="flex-row items-center">
              <View className="mr-4 h-14 w-14 items-center justify-center rounded-2xl bg-blue-50">
                <Text className="text-xl font-black text-blue-600">E</Text>
              </View>
              <View>
                <Text className="text-base font-bold text-gray-900">{parent.name}</Text>
                <Text className="text-xs font-bold uppercase tracking-tighter text-gray-400">
                  {parent.relation} • {parent.phone}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        <View className="h-32" />
      </ScrollView>

      {/* Modern Action Sheet */}
      <Modal animationType="slide" transparent={true} visible={isModalVisible}>
        <View className="flex-1 justify-end bg-black/60">
          <Pressable className="flex-1" onPress={() => setModalVisible(false)} />
          <View className="rounded-t-[50px] bg-white px-10 pb-16 pt-6">
            <View className="mb-8 h-1.5 w-12 self-center rounded-full bg-gray-200" />
            <TouchableOpacity
              onPress={() => Linking.openURL(`tel:${parent.phone}`)}
              className="mb-4 flex-row items-center rounded-3xl bg-gray-50 p-6">
              <Ionicons name="call-outline" size={24} color="#3b82f6" />
              <Text className="ml-4 text-lg font-black text-gray-900">Voice Call</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => Linking.openURL(`sms:${parent.phone}`)}
              className="flex-row items-center rounded-3xl bg-gray-50 p-6">
              <Ionicons name="chatbubble-outline" size={24} color="#10b981" />
              <Text className="ml-4 text-lg font-black text-gray-900">Message</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// --- NEW DESIGN COMPONENTS ---

function InfoBox({ label, value, icon }: any) {
  return (
    <View className="w-[30%] items-center rounded-3xl border border-gray-50 bg-white p-4 shadow-lg shadow-gray-200">
      <Ionicons name={icon} size={18} color="#3b82f6" />
      <Text className="mt-2 text-[10px] font-bold uppercase text-gray-400">{label}</Text>
      <Text className="text-sm font-bold text-gray-900">{value}</Text>
    </View>
  );
}

function ActionTile({ label, icon, color, active, onPress }: any) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ width: width * 0.3 }}
      className="items-center justify-center p-4" // Removed rounded-32 from here to make it feel less boxy
    >
      <View
        style={{ backgroundColor: active ? color : `${color}15` }}
        className="mb-3 rounded-2xl p-3 shadow-sm">
        <Ionicons name={icon} size={24} color={active ? 'white' : color} />
      </View>
      <Text className={`text-xs font-black ${active ? 'text-gray-900' : 'text-gray-400'}`}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function StatusButton({ label, color, icon }: any) {
  return (
    <TouchableOpacity className="w-[40%] items-center">
      <View
        style={{ backgroundColor: `${color}15` }}
        className="mb-2 w-full items-center rounded-2xl p-4">
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <Text style={{ color }} className="text-xs font-black uppercase">
        {label}
      </Text>
    </TouchableOpacity>
  );
}
