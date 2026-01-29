import React, { useState, useEffect, memo, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Image,
  StatusBar,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TouchableOpacity,
  Dimensions, // Ensure TouchableOpacity is imported
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek } from 'date-fns';
import QRCodeScanner from '@/components/ui/QRCodeScanner';
import PermissionForm from '@/components/ui/PermissionForm';

// Types
type ManageTab = 'Attendance' | 'Permissions';
type AttendanceStatus = 'present' | 'late' | 'absent';
type Grade = 'Grade 10' | 'Grade 11' | 'Grade 12';

interface Student {
  id: string;
  name: string;
  grade: Grade;
  avatar: string;
  status: AttendanceStatus;
  email: string;
  subject: string;
  period: string;
}

interface Permission {
  id: string;
  studentName: string;
  reason: string;
  duration: string;
  timestamp: string;
  approved: boolean;
}

// Mock Data
const MOCK_STUDENTS: Student[] = [
  { id: '1', name: 'Marcus Holloway', grade: 'Grade 10', avatar: 'https://i.pravatar.cc/150?u=1', status: 'absent', email: 'marcus.h@school.edu', subject: 'Computer Science', period: 'Period 4' },
  { id: '2', name: 'Sarah Jenkins', grade: 'Grade 10', avatar: 'https://i.pravatar.cc/150?u=2', status: 'absent', email: 'sarah.j@school.edu', subject: 'Mathematics', period: 'Period 2' },
  { id: '3', name: 'David Chen', grade: 'Grade 10', avatar: 'https://i.pravatar.cc/150?u=3', status: 'absent', email: 'david.c@school.edu', subject: 'Physics', period: 'Period 1' },
  { id: '4', name: 'Emma Wilson', grade: 'Grade 11', avatar: 'https://i.pravatar.cc/150?u=4', status: 'absent', email: 'emma.w@school.edu', subject: 'Chemistry', period: 'Period 3' },
  { id: '5', name: 'Michael Rodriguez', grade: 'Grade 11', avatar: 'https://i.pravatar.cc/150?u=5', status: 'absent', email: 'michael.r@school.edu', subject: 'Biology', period: 'Period 5' },
  { id: '6', name: 'Olivia Taylor', grade: 'Grade 11', avatar: 'https://i.pravatar.cc/150?u=6', status: 'absent', email: 'olivia.t@school.edu', subject: 'English', period: 'Period 6' },
  { id: '7', name: 'James Anderson', grade: 'Grade 12', avatar: 'https://i.pravatar.cc/150?u=7', status: 'absent', email: 'james.a@school.edu', subject: 'History', period: 'Period 1' },
  { id: '8', name: 'Sophia Martinez', grade: 'Grade 12', avatar: 'https://i.pravatar.cc/150?u=8', status: 'absent', email: 'sophia.m@school.edu', subject: 'Art', period: 'Period 3' },
];

const GRADES: Grade[] = ['Grade 10', 'Grade 11', 'Grade 12'];

// Components
const TabButton = memo(({ title, active, onPress }: { title: string; active: boolean; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    className={`flex-1 py-2.5 items-center justify-center rounded-xl ${active ? 'bg-white' : 'bg-transparent'
      }`}>
    <Text className={`text-[15px] font-bold ${active ? 'text-black' : 'text-gray-500'}`}>
      {title}
    </Text>
  </Pressable>
));

const GradeButton = memo(({ grade, selected, onPress }: { grade: string; selected: boolean; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    className={`px-6 py-3 rounded-xl mr-3 ${selected
      ? 'bg-main'
      : 'bg-white border border-gray-200'
      }`}>
    <Text className={`font-bold ${selected ? 'text-white' : 'text-gray-600'}`}>
      {grade}
    </Text>
  </Pressable>
));

const StudentCard = memo(
  ({
    student,
    onUpdate,
  }: {
    student: Student;
    onUpdate: (id: string, status: AttendanceStatus) => void;
  }) => {
    // Remove statusColors as it's no longer used with dynamic className
    // const statusColors = {
    //   present: { bg: 'bg-emerald-100/50', text: 'text-emerald-600' },
    //   late: { bg: 'bg-amber-100/50', text: 'text-amber-600' },
    //   absent: { bg: 'bg-red-100/50', text: 'text-red-600' },
    // };
    // const status = statusColors[student.status];

    return (
      <View className="bg-white border border-gray-100 rounded-2xl p-3 mb-2">
        <View className="flex-row items-center">
          <Image
            source={{ uri: student.avatar }}
            className="w-12 h-12 rounded-xl"
          />
          <View className="flex-1 ml-3">
            <Text className="text-md font-bold text-black">{student.name}</Text>
            <Text className="text-gray-400 text-xs mt-0.5">
              {student.subject} • {student.period}
            </Text>
          </View>
          <View className="flex-row gap-2">
            {[
              { status: 'present', icon: 'checkmark', color: 'green' },
              { status: 'late', icon: 'time-outline', color: 'amber' },
              { status: 'absent', icon: 'close', color: 'red' },
            ].map((item) => {
              const isActive = student.status === item.status;
              return (
                <TouchableOpacity
                  key={item.status}
                  onPress={() =>
                    onUpdate(student.id, item.status as AttendanceStatus)
                  }
                  activeOpacity={0.7} // Add activeOpacity for TouchableOpacity
                  style={[
                    styles.statusButton,
                    isActive ? styles[`statusButtonActive${item.color.charAt(0).toUpperCase() + item.color.slice(1)}` as keyof typeof styles] : styles.statusButtonInactive,
                  ]}
                  hitSlop={4}
                >
                  <Ionicons
                    name={item.icon as any}
                    size={16}
                    color={isActive ? '#fff' : '#9ca3af'}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    );
  }
);

// Calendar Component
const CalendarModal = memo(({ visible, selectedDate, onSelectDate, onClose }: {
  visible: boolean;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onClose: () => void;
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

        <View className="bg-white rounded-t-[40px] px-6 pt-4 pb-10">
          <View className="w-10 h-1.5 bg-gray-200 rounded-full self-center mb-6" />

          {/* Month Header */}
          <View className="flex-row items-center justify-between mb-8 px-2">
            <Text className="text-2xl font-bold text-black tracking-tight">
              {format(currentMonth, 'MMMM yyyy')}
            </Text>
            <View className="flex-row gap-x-2">
              <Pressable
                onPress={() => setCurrentMonth(subMonths(currentMonth, 1))}
                className="p-2 bg-gray-100 rounded-full active:opacity-60"
              >
                <Ionicons name="chevron-back" size={20} color="black" />
              </Pressable>

              {/* Disable Next Month if currentMonth is already this month */}
              <Pressable
                disabled={isSameMonth(currentMonth, today)}
                onPress={() => setCurrentMonth(addMonths(currentMonth, 1))}
                className={`p-2 rounded-full ${isSameMonth(currentMonth, today) ? 'opacity-20' : 'bg-gray-100 active:opacity-60'}`}
              >
                <Ionicons name="chevron-forward" size={20} color="black" />
              </Pressable>
            </View>
          </View>

          <View className="flex-row mb-4">
            {weekDays.map((day, i) => (
              <View key={i} className="flex-1 items-center">
                <Text className="text-[11px] font-black text-gray-300 uppercase tracking-widest">{day}</Text>
              </View>
            ))}
          </View>

          <View className="flex-row flex-wrap">
            {daysInMonth.map((day, index) => {
              const isCurrentMonth = isSameMonth(day, currentMonth);
              const isSelected = isSameDay(day, selectedDate);
              const isToday = isSameDay(day, today);
              const isFuture = day > today && !isToday; // Logic to check if date is in the future

              return (
                <Pressable
                  key={index}
                  disabled={isFuture} // Prevent interaction
                  onPress={() => {
                    onSelectDate(day);
                    onClose();
                  }}
                  className="w-[14.28%] aspect-square items-center justify-center"
                >
                  <View
                    style={{ width: 38, height: 38 }}
                    className={`items-center justify-center rounded-full ${isSelected ? 'bg-main shadow-md' : isToday ? 'bg-gray-100' : ''
                      } ${isFuture ? 'opacity-10' : 'opacity-100'}`} // Visual feedback for disabled
                  >
                    <Text className={`text-[15px] font-bold ${!isCurrentMonth ? 'text-gray-200' :
                      isSelected ? 'text-white' :
                        isToday ? 'text-blue-600' :
                          'text-black'
                      }`}>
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
            className="mt-8 py-4 items-center"
          >
            <Text className="text-blue-600 font-bold text-base">Go to Today</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
});

// Main Component
export default function Manage() {
  const [activeTab, setActiveTab] = useState<ManageTab>('Attendance');
  const [selectedGrade, setSelectedGrade] = useState<Grade>('Grade 10');
  const [attendance, setAttendance] = useState<Student[]>(MOCK_STUDENTS);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [showPermissionForm, setShowPermissionForm] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [permissionForm, setPermissionForm] = useState({
    title: '',
    studentName: '',
    reason: '',
    duration: '',
    type: ''
  });

  // Load data on mount and when date changes
  useEffect(() => {
    loadAttendance();
  }, [selectedDate]);

  useEffect(() => {
    loadPermissions();
  }, []);

  const loadAttendance = async () => {
    try {
      const dateKey = format(selectedDate, 'yyyy-MM-dd');
      const result = await SecureStore.getItemAsync(`attendance:${dateKey}`);
      if (result) {
        setAttendance(JSON.parse(result));
      } else {
        // Reset to default if no saved data for selected date
        setAttendance(MOCK_STUDENTS);
      }
    } catch (error) {
      console.log('No saved attendance for selected date');
      setAttendance(MOCK_STUDENTS);
    }
  };

  const loadPermissions = async () => {
    try {
      const result = await SecureStore.getItemAsync('permissions');
      if (result) {
        setPermissions(JSON.parse(result));
      }
    } catch (error) {
      console.log('No saved permissions');
    }
  };

  const saveAttendance = async (updatedAttendance: Student[]) => {
    try {
      const dateKey = format(selectedDate, 'yyyy-MM-dd');
      await SecureStore.setItemAsync(`attendance:${dateKey}`, JSON.stringify(updatedAttendance));
      Alert.alert('Success', `Attendance saved for ${format(selectedDate, 'MMMM d, yyyy')}`);
    } catch (error) {
      Alert.alert('Error', 'Failed to save attendance');
    }
  };

  const savePermissions = async (updatedPermissions: Permission[]) => {
    try {
      await SecureStore.setItemAsync('permissions', JSON.stringify(updatedPermissions));
    } catch (error) {
      console.error('Failed to save permissions');
    }
  };

  const updateAttendance = useCallback((id: string, status: AttendanceStatus) => {
    const updated = attendance.map(s => s.id === id ? { ...s, status } : s);
    setAttendance(updated);
  }, [attendance]);

  const handleSaveAttendance = () => {
    saveAttendance(attendance);
  };

  const handleGrantPermission = useCallback(() => {
    if (!permissionForm.studentName || !permissionForm.reason || !permissionForm.duration) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    const newPermission: Permission = {
      id: Date.now().toString(),
      ...permissionForm,
      timestamp: new Date().toLocaleString(),
      approved: true,
    };

    const updated = [newPermission, ...permissions];
    setPermissions(updated);
    savePermissions(updated);
    setShowPermissionForm(false);
    setPermissionForm({ studentName: '', reason: '', duration: '', title: '', type: '' });
    Alert.alert('Success', 'Permission granted successfully');
  }, [permissionForm, permissions]);

  const filteredStudents = attendance.filter(s => s.grade === selectedGrade);

  const stats = {
    present: filteredStudents.filter(s => s.status === 'present').length,
    late: filteredStudents.filter(s => s.status === 'late').length,
    absent: filteredStudents.filter(s => s.status === 'absent').length,
  };
  const Label = ({ text }: { text: string }) => (
    <Text className="text-[11px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">
      {text}
    </Text>
  );

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View className="px-6 pt-4 pb-2 flex-row justify-between items-end">
        <View>
          <Text className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-1">
            {format(selectedDate, 'EEEE, MMMM d, yyyy')}
          </Text>
          <Text className="text-2xl font-black text-gray-900">Manage</Text>
        </View>
        <Pressable
          onPress={() => setShowCalendar(true)}
          className="bg-white p-3 rounded-full shadow-sm border border-gray-100 active:opacity-70">
          <Ionicons name="calendar-outline" size={22} color="#111827" />
        </Pressable>
      </View>

      {/* Tabs */}
      <View className="px-6 py-4">
        <View className="flex-row bg-gray-100 rounded-xl p-1">
          <TabButton
            title="Attendance"
            active={activeTab === 'Attendance'}
            onPress={() => setActiveTab('Attendance')}
          />
          <TabButton
            title="Permissions"
            active={activeTab === 'Permissions'}
            onPress={() => setActiveTab('Permissions')}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 160 }}>

        {activeTab === 'Attendance' ? (
          <View>
            {/* Grade Picker */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-6 px-6">
              {GRADES.map(grade => (
                <GradeButton
                  key={grade}
                  grade={grade}
                  selected={selectedGrade === grade}
                  onPress={() => setSelectedGrade(grade)}
                />
              ))}
            </ScrollView>

            {/* Stats Cards */}
            <View className="flex-row justify-between mb-6 border-b border-gray-100">
              {[
                { label: 'Present', val: stats.present, color: 'text-emerald-500' },
                { label: 'Late', val: stats.late, color: 'text-amber-500' },
                { label: 'Absent', val: stats.absent, color: 'text-red-500' },
              ].map((item, i) => (
                <View key={i} className="w-[30%] p-4 items-center">
                  <Text className={`text-2xl font-black ${item.color}`}>{item.val}</Text>
                  <Text className="text-[11px] font-bold text-gray-400 uppercase mt-1">{item.label}</Text>
                </View>
              ))}
            </View>

            {/* Student Roster */}
            <View className='px-6'>
              <Text className="text-xl font-bold text-gray-900 mb-4">{selectedGrade} - Students</Text>
              {filteredStudents.length === 0 ? (
                <View className="bg-white border-2 border-dashed border-gray-200 rounded-3xl py-12 items-center">
                  <Ionicons name="school-outline" size={48} color="#d1d5db" />
                  <Text className="text-gray-400 font-bold mt-3">No students in this grade</Text>
                </View>
              ) : (
                filteredStudents.map(student => (
                  <StudentCard key={student.id} student={student} onUpdate={updateAttendance} />
                ))
              )}
            </View>
          </View>
        ) : (
          <View className="px-6">
            {/* Permission Tools */}
            <View className="bg-white border border-gray-100 rounded-xl p-6 mb-6 ">
              <Text className="text-lg font-bold text-gray-900 mb-1">Authorization</Text>
              <Text className="text-gray-400 text-sm mb-5">Grant and verify hall passes</Text>

              <View className="flex-row gap-3">
                <Pressable
                  onPress={() => setShowPermissionForm(true)}
                  className="flex-1 bg-main py-4 rounded-2xl flex-row items-center justify-center">
                  <Ionicons name="add-circle" size={20} color="white" />
                  <Text className="text-white font-bold ml-2">New Pass</Text>
                </Pressable>

                <Pressable
                  onPress={() => setShowCamera(true)}
                  className="flex-1 bg-gray-100 py-4 rounded-2xl flex-row items-center justify-center">
                  <Ionicons name="qr-code" size={20} color="#111827" />
                  <Text className="text-black font-bold ml-2">Scan QR</Text>
                </Pressable>
              </View>
            </View>

            {/* Recent History */}
            <Text className="text-xl font-bold text-gray-900 mb-4">Recent History</Text>

            {permissions.length === 0 ? (
              <View className="bg-white border-2 border-dashed border-gray-200 rounded-xl py-12 items-center">
                <Ionicons name="document-text-outline" size={48} color="#d1d5db" />
                <Text className="text-gray-400 font-semibold mt-3">No active passes</Text>
              </View>
            ) : (
              permissions.map((permission) => (
                <View
                  key={permission.id}
                  className="bg-white border border-gray-100 rounded-xl p-5 mb-4"
                >
                  {/* Top Row: Student & Status */}
                  <View className="flex-row justify-between items-start mb-4">
                    <View className="flex-row items-center flex-1">
                      <View className="w-12 h-12 bg-blue-50 rounded-2xl items-center justify-center border border-blue-100">
                        <Ionicons name="person-outline" size={24} color="#3b82f6" />
                      </View>
                      <View className="ml-3 flex-1">
                        <Text className="text-lg font-black text-black tracking-tight" numberOfLines={1}>
                          {permission.studentName}
                        </Text>
                        <Text className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">
                          Verified Permission
                        </Text>
                      </View>
                    </View>
                    <View className="bg-emerald-100 px-3 py-1 rounded-full">
                      <Text className="text-emerald-700 text-[10px] font-black uppercase">Active</Text>
                    </View>
                  </View>

                  {/* Details Box */}
                  <View className="bg-gray-50 rounded-2xl p-4 mb-4 border border-gray-100">
                    <View className="flex-row items-center mb-2">
                      <Ionicons name="medkit-outline" size={14} color="#6b7280" />
                      <Text className="text-gray-700 font-bold ml-2 text-sm" numberOfLines={2}>
                        {permission.reason}
                      </Text>
                    </View>
                    <View className="flex-row items-center">
                      <Ionicons name="time-outline" size={14} color="#6b7280" />
                      <Text className="text-gray-500 font-semibold ml-2 text-xs">
                        Valid: {permission.duration}
                      </Text>
                    </View>
                  </View>

                  {/* Footer Info */}
                  <View className="flex-row justify-between items-center pt-2">
                    <View>
                      <Text className="text-[10px] font-bold text-gray-300 uppercase">Issued At</Text>
                      <Text className="text-[11px] text-gray-400 font-medium">{permission.timestamp}</Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        // Add logic to remove permission
                        const updated = permissions.filter(p => p.id !== permission.id);
                        setPermissions(updated);
                        savePermissions(updated);
                      }}
                      className="bg-red-50 px-4 py-2 rounded-xl"
                    >
                      <Text className="text-red-500 font-bold text-xs">Revoke</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Floating Action Button */}
      {activeTab === 'Attendance' && filteredStudents.length > 0 && (
        <View className="absolute bottom-32 left-6 right-6" style={{ zIndex: 10 }}>
          <Pressable
            onPress={handleSaveAttendance}
            className="bg-main py-5 px-3 rounded-xl items-center shadow-lg active:opacity-90"
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 8,
            }}>
            <Text className="text-white font-bold text-base tracking-tight">Save All Changes</Text>
          </Pressable>
        </View>
      )}

      {/* Permission Form Modal */}
      {showPermissionForm && (
        <PermissionForm showPermissionForm={showPermissionForm} setShowPermissionForm={setShowPermissionForm} handleGrantPermission={handleGrantPermission} />
      )}

      {/* Camera Modal */}
      <QRCodeScanner
        isVisible={showCamera}
        onClose={() => setShowCamera(false)}
        onScan={(data: string) => {
          try {
            // 1. Parse the JSON string
            const parsedData = JSON.parse(data);

            // 2. Map to your state structure
            const newPermission: Permission = {
              id: parsedData.permissionId,
              studentName: parsedData.studentName,
              reason: `${parsedData.title}: ${parsedData.reason}`,
              duration: `${parsedData.fromTime} - ${parsedData.toTime}`,
              timestamp: new Date(parsedData.issuedAt).toLocaleString(),
              approved: true,
            };

            // 3. Update State & Storage
            const updated = [newPermission, ...permissions];
            setPermissions(updated);
            savePermissions(updated);

            setShowCamera(false);
          } catch (error) {
            Alert.alert("Error", "Invalid QR Code format");
          }
        }}
      />

      {/* Calendar Modal */}
      <CalendarModal
        visible={showCalendar}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onClose={() => setShowCalendar(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tabBarWrapper: {
    position: 'absolute',
    bottom: 0,
    width: Dimensions.get('window').width,
    height: 80,
    backgroundColor: 'transparent',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -3 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
      },
      android: { elevation: 20 },
    }),
  },
  tabBarContent: { flex: 1, flexDirection: 'row', height: 95 },
  tabGroup: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    paddingTop: 18,
  },
  tabItem: { padding: 10 },
  middleSpace: { width: 80, alignItems: 'center' },
  circle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    top: -25,
  },
  circleInactive: {
    backgroundColor: '#005ec4',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  circleActive: {
    backgroundColor: '#005ec4',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 15,
    elevation: 2,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  statusButton: {
    width: 32, // w-8
    height: 32, // h-8
    borderRadius: 9999, // rounded-full
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusButtonActiveGreen: {
    backgroundColor: '#22C55E', // bg-green-500
  },
  statusButtonActiveAmber: {
    backgroundColor: '#F59E0B', // bg-amber-500
  },
  statusButtonActiveRed: {
    backgroundColor: '#EF4444', // bg-red-500
  },
  statusButtonInactive: {
    backgroundColor: '#F3F4F6', // bg-gray-100
  },
});