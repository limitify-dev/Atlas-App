import { Ionicons } from "@expo/vector-icons";
import { View, Text } from "react-native";

export function ProfileInfo({ label, value, icon }: any) {
    return (
        <View className="w-[30%] items-center rounded-3xl border border-gray-50 bg-white p-4 shadow-lg shadow-gray-200">
            <Ionicons name={icon} size={18} color="#3b82f6" />
            <Text className="mt-2 text-[10px] font-bold uppercase text-gray-400">
                {label}
            </Text>
            <Text className="text-sm font-bold text-gray-900">
                {value}
            </Text>
        </View>
    );
}

export function ProfileRow({ icon, label, value }: any) {
    return (
        <View className="mb-4 flex-row items-center rounded-xl bg-white p-5 border border-gray-100">
            <View className="mr-4 h-12 w-12 items-center justify-center rounded-2xl bg-blue-50">
                <Ionicons name={icon} size={20} color="#3b82f6" />
            </View>
            <View>
                <Text className="text-xs font-bold uppercase text-gray-400">
                    {label}
                </Text>
                <Text className="text-base font-semibold text-gray-900">
                    {value}
                </Text>
            </View>
        </View>
    );
}
