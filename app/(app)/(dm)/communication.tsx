import { StatusBar, Text, ImageBackground, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Communication() {
  return (
    <>
      <StatusBar barStyle="light-content" />

      <ImageBackground
        source={require('@assets/overlay.png')}
        style={{ flex: 1 }}
        resizeMode="cover"
      >
        {/* Dark overlay */}
        <SafeAreaView className="flex-1 bg-black/10 px-6 justify-center">
          <View className=" backdrop-blur-xl rounded-3xl p-8">

            {/* Title */}
            <Text className="text-3xl font-black text-black text-center mb-3">
              Community Forum
            </Text>

            {/* Subtitle */}
            <Text className="text-base text-neutral-900 text-center leading-relaxed">
              A space where members will connect, share ideas, and support each other.
            </Text>

            {/* Divider */}
            <View className="h-px bg-black/20 my-6" />

            {/* Status message */}
            <Text className="text-sm text-neutral-900 text-center mb-6">
              We’re currently building this feature to give you the best experience possible.
            </Text>

          </View>
        </SafeAreaView>
      </ImageBackground>
    </>
  );
}
