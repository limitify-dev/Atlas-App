import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { CachedImage as Image } from '@/components/ui/CachedImage';
import { Student } from '@/types/api';
import { useAuth } from '@/context/AuthContext';
// import QRCodeScanner from './QRCodeScanner';
import { useQueryClient } from '@tanstack/react-query';
import { StudentService } from '@/api/services/student.service';
import { StudentsResponse } from '@/types/api';
import { useTheme } from '@/context/ThemeContext';

const QUICK_ACTIONS = [
  {
    id: 'attendance',
    label: 'Attendance',
    icon: 'clipboard-outline' as const,
    color: '#10B981',
    route: '/(app)/(staff-academics)/manage',
  },
  {
    id: 'permissions',
    label: 'Permissions',
    icon: 'document-text-outline' as const,
    color: '#F59E0B',
    route: '/(app)/(staff-academics)/manage?activityTab=permissions',
  },
  {
    id: 'students',
    label: 'Students',
    icon: 'people-outline' as const,
    color: '#005EC4',
    route: '/(app)/(staff-academics)/students',
  },
];

// Format education level for display
const formatEducationLevel = (level?: string): string => {
  if (!level) return 'N/A';
  const levelMap: Record<string, string> = {
    NURSERY: 'Nursery',
    PRIMARY: 'Primary',
    ORDINARY: 'O-Level',
    ADVANCED: 'A-Level',
  };
  return levelMap[level] || level;
};

export default function QuickSearch({ students: initialStudents, onSearchStart }: any) {
  const queryClient = useQueryClient();
  const { width: screenWidth } = useWindowDimensions();
  const { session } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [matchedStudent, setMatchedStudent] = useState<Student | null>(null);
  // const [showCamera, setShowCamera] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  // Get school info from auth context
  const schoolName = session?.user?.schoolName || 'School';
  const schoolLogo = session?.user?.schoolLogo;
  const brandColor = session?.user?.brandColor || '#1e40af';

  // Get current school year
  const currentYear = new Date().getFullYear();
  const schoolYear = `${currentYear}-${currentYear + 1}`;

  // Search Logic
  useEffect(() => {
    const performSearch = async () => {
      if (searchQuery.trim().length > 0) {
        // Trigger scroll if callback provided
        onSearchStart?.();

        // 1. Try Cache first
        const cachedResponse = queryClient.getQueryData<StudentsResponse>(['students']);
        const cachedStudents = cachedResponse?.data || initialStudents || [];

        const searchTerms = searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
        const foundLocal = cachedStudents.find((s: any) => {
          const studentFullName = s.fullName?.toLowerCase() || '';
          const studentId = s.studentId?.toLowerCase() || '';
          const internalId = s.id?.toLowerCase() || '';

          // Option 1: Exact ID match (matches either studentId or internal UUID)
          if (
            searchTerms.length === 1 &&
            (studentId === searchTerms[0] || internalId === searchTerms[0])
          ) {
            return true;
          }

          // Option 2: All search terms must be found in the full name or student ID
          return searchTerms.every(
            (term) => studentFullName.includes(term) || studentId.includes(term)
          );
        });

        if (foundLocal) {
          setMatchedStudent(foundLocal);
          setIsSearching(false);
          return;
        }

        // 2. Fallback to API if not in cache (min 3 chars)
        if (searchQuery.trim().length >= 3) {
          setIsSearching(true);
          try {
            const apiResult = await StudentService.listStudents({ search: searchQuery, limit: 1 });
            if (apiResult.data && apiResult.data.length > 0) {
              setMatchedStudent(apiResult.data[0]);
            } else {
              setMatchedStudent(null);
            }
          } catch (error) {
            console.error('API Search failed:', error);
            setMatchedStudent(null);
          } finally {
            setIsSearching(false);
          }
        } else {
          setMatchedStudent(null);
          setIsSearching(false);
        }
      } else {
        setMatchedStudent(null);
        setIsSearching(false);
      }
    };

    const timer = setTimeout(performSearch, 500); // 500ms debounce
    return () => clearTimeout(timer);
  }, [searchQuery, initialStudents, queryClient, onSearchStart]);

  // QR Scan Handler — disabled along with the camera flow (see note above).
  // const handleQRScan = useCallback(
  //   async (data: string) => {
  //     // Check if the scanned data is our URL
  //     let token = data;
  //
  //     if (data.includes('https://limitify.rw/verify?data=')) {
  //       // Extract only the JWT part after the 'data=' query param
  //       token = data.split('data=')[1];
  //     }
  //
  //     try {
  //       // Now proceed with your existing JWT logic
  //       if (token.startsWith('eyJ')) {
  //         setShowCamera(false);
  //         router.push({
  //           pathname: '/(staff-modal)/student-detail',
  //           params: { token: token },
  //         });
  //         return;
  //       }
  //
  //       // 2️⃣ LEGACY/JSON QR
  //       const parsedData = JSON.parse(data);
  //       if (!parsedData.studentId) throw new Error('Invalid QR');
  //
  //       const cachedResponse = queryClient.getQueryData<StudentsResponse>(['students']);
  //       const allStudents = cachedResponse?.data || initialStudents || [];
  //
  //       const student = allStudents.find(
  //         (s: any) => s.id === parsedData.studentId || s.studentId === parsedData.studentId
  //       );
  //
  //       if (!student) {
  //         Alert.alert('Error', 'Student not found in system');
  //         return;
  //       }
  //
  //       setShowCamera(false);
  //       router.push({
  //         pathname: '/(staff-modal)/student-detail',
  //         params: { student: JSON.stringify(student) },
  //       });
  //     } catch (error) {
  //       Alert.alert('Error', 'Invalid or unsupported QR Code');
  //       setShowCamera(false);
  //     }
  //   },
  //   [initialStudents, queryClient]
  // );

  const handleCardPress = () => {
    if (matchedStudent) {
      router.push({
        pathname: '/(staff-modal)/student-detail',
        params: { student: JSON.stringify(matchedStudent) },
      });
    }
  };
  const { palette, isDark } = useTheme();
  return (
    <View className="mt-6 px-6">
      {/* SEARCH FIELD */}
      <View
        className={`mb-6 flex-row items-center rounded-lg border border-gray-200  px-4 py-2 bg-${isDark ? 'gray-800' : 'white'}`}
        style={{ borderColor: palette.border }}>
        <Ionicons name="search" size={20} color="#9CA3AF" />
        <TextInput
          placeholder="Search student name or ID..."
          placeholderTextColor="#9CA3AF"
          className={`ml-3 flex-1 font-n-medium text-${isDark ? 'white' : 'gray-900'}`}
          keyboardAppearance={isDark ? 'dark' : 'light'}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {isSearching ? (
          <ActivityIndicator size="small" color="#9CA3AF" />
        ) : searchQuery.length > 0 ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        ) : (
          <></>
        )}
      </View>

      {/* MATCHED STUDENT ID CARD */}
      {matchedStudent ? (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleCardPress}
          className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
          style={{ aspectRatio: 1.6 }}>
          {/* ==================== STUDENT ID CARD (FRONT FACE DESIGN) ==================== */}
          <>
            {/* 1. Main light background with border */}
            <View className="absolute inset-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {/* Background Gradient equivalent */}
              <View className="absolute inset-0 bg-slate-50" />

              {/* 2. Decorative wave pattern - EXACT MATCH TO WEB */}
              <View
                className="absolute"
                style={{
                  bottom: -20, // Adjusted to match web's -bottom-10
                  right: -40, // Adjusted to match web's -right-10
                  width: '120%',
                  height: 200,
                  opacity: 0.4,
                }}>
                <Svg width="100%" height="100%" viewBox="0 0 400 200">
                  {/* Darker base wave */}
                  <Path d="M0,100 Q100,150 200,100 T400,100 L400,200 L0,200 Z" fill="#cbd5e1" />
                  {/* Even darker top wave */}
                  <Path
                    d="M0,120 Q100,170 200,120 T400,120 L400,200 L0,200 Z"
                    fill="#94a3b8"
                    opacity={0.6}
                  />
                </Svg>
              </View>

              {/* 3. Header bar (Height 56 to match web's h-14) */}
              <View
                className="absolute left-0 right-0 top-0 flex-row items-center justify-between px-5 shadow-sm"
                style={{ backgroundColor: brandColor, height: 56 }}>
                <View className="flex-row items-center gap-3">
                  {/* School logo container matching 9x9 (w-9 h-9 = 36px) */}
                  <View className="h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white">
                    {schoolLogo ? (
                      <Image
                        source={{ uri: schoolLogo }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    ) : (
                      <Text style={{ color: brandColor }} className="font-n-black text-lg">
                        {schoolName?.charAt(0)}
                      </Text>
                    )}
                  </View>
                  <View>
                    <Text className="font-n-bold text-sm uppercase tracking-wide text-white">
                      {schoolName}
                    </Text>
                    <Text className="font-n-medium text-[8px] uppercase tracking-wider text-white/70">
                      Student Identification
                    </Text>
                  </View>
                </View>
                <View>
                  <Text className="font-n-bold text-[9px] text-white/90">S.Y. {schoolYear}</Text>
                </View>
              </View>

              {/* 4. Card content matching web padding (pt-16 = 64px) */}
              <View className="flex-1 flex-col px-5 pb-4 pt-16">
                <View className="mt-2 flex-1 flex-row items-start gap-4">
                  {/* Photo section (90x110) */}
                  <View
                    className="mt-4 overflow-hidden bg-slate-100 shadow-md"
                    style={{ width: 90, height: 90, borderRadius: 8 }}>
                    {matchedStudent.photoUrl ? (
                      <Image
                        source={{ uri: matchedStudent.photoUrl }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    ) : (
                      <View className="flex-1 items-center justify-center bg-slate-200">
                        <Ionicons name="person" size={48} color="#94a3b8" />
                      </View>
                    )}
                  </View>

                  {/* Student details */}
                  <View className="flex-1 pt-1">
                    <Text className="mb-1 font-n-bold text-[9px] uppercase tracking-widest text-slate-400">
                      Name
                    </Text>
                    <Text
                      className="text-md mb-3 font-n-extrabold leading-tight text-slate-900"
                      numberOfLines={1}>
                      {matchedStudent.fullName}
                    </Text>

                    <View className="mb-2 flex-row gap-4">
                      <View>
                        <Text className="font-n-bold text-[8px] uppercase tracking-wider text-slate-400">
                          Level
                        </Text>
                        <Text className="font-n-bold text-sm text-slate-800">
                          {formatEducationLevel(matchedStudent.grade?.educationLevel)}
                        </Text>
                      </View>
                      <View>
                        <Text className="font-n-bold text-[8px] uppercase tracking-wider text-slate-400">
                          Class
                        </Text>
                        <Text className="font-n-bold text-sm text-slate-800">
                          {[matchedStudent.grade?.code, matchedStudent.section?.name]
                            .filter(Boolean)
                            .join('') || 'N/A'}
                        </Text>
                      </View>
                    </View>

                    <View>
                      <Text className="font-n-bold text-[8px] uppercase tracking-wider text-slate-400">
                        ID
                      </Text>
                      <Text className="font-n-bold text-sm tracking-wider text-slate-700">
                        {matchedStudent.studentId}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Footer */}
                <View className="mt-auto pt-3">
                  <Text className="font-n-bold text-[7px] uppercase tracking-wider text-slate-400">
                    Property of {schoolName}
                  </Text>
                </View>
              </View>
            </View>
          </>
        </TouchableOpacity>
      ) : searchQuery.trim().length > 0 && !isSearching ? (
        /* ==================== NO MATCH FOUND ==================== */
        <View style={[styles.noResultBox, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={[styles.noResultIcon, { backgroundColor: palette.cardSoft }]}>
            <Ionicons name="search-outline" size={22} color={palette.textMuted} />
          </View>
          <Text style={[styles.noResultTitle, { color: palette.text }]}>No student found</Text>
          <Text style={[styles.noResultSub, { color: palette.textMuted }]} numberOfLines={1}>
            Nothing matches &quot;{searchQuery}&quot;
          </Text>
        </View>
      ) : (
        /* ==================== QUICK ACTIONS (DEFAULT EMPTY STATE) ==================== */
        <View style={styles.quickActionsRow}>
          {QUICK_ACTIONS.map((action) => (
            <TouchableOpacity
              key={action.id}
              activeOpacity={0.8}
              style={[styles.quickActionChip, { backgroundColor: palette.card, shadowColor: isDark ? '#000' : '#1E293B', }]}
              onPress={() => router.push(action.route as any)}>
              <View style={[styles.quickActionIcon, { backgroundColor: action.color + '18' }]}>
                <Ionicons name={action.icon} size={20} color={action.color} />
              </View>
              <Text style={[styles.quickActionLabel, { color: palette.text }]} numberOfLines={1}>
                {action.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* QR SCANNER MODAL — disabled along with the scan flow above.
      <QRCodeScanner
        isVisible={showCamera}
        onClose={() => setShowCamera(false)}
        onScan={handleQRScan}
      /> */}
    </View>
  );
}

const styles = StyleSheet.create({
  noResultBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  noResultIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  noResultTitle: { fontSize: 14, fontWeight: '700', fontFamily: 'NunitoBold' },
  noResultSub: { fontSize: 12, fontFamily: 'Nunito' },

  quickActionsRow: { flexDirection: 'row', gap: 10 },
  quickActionChip: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 6,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 20,
      },
      android: { elevation: 3 },
    }),
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: { fontSize: 11, fontWeight: '600', fontFamily: 'NunitoSemiBold', textAlign: 'center' },
});
