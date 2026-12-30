import { Image } from "expo-image";
import { Text, View } from "react-native";

import { initials } from "@/lib/format";

export function Avatar({ name, url, size = 44 }: { name: string; url: string | null; size?: number }) {
  if (url) {
    return (
      <Image
        source={{ uri: url }}
        accessibilityLabel={name}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="cover"
      />
    );
  }
  return (
    <View
      className="items-center justify-center bg-panel"
      style={{ width: size, height: size, borderRadius: size / 2 }}
    >
      <Text className="font-bold text-panel-foreground" style={{ fontSize: size * 0.36 }}>
        {initials(name)}
      </Text>
    </View>
  );
}
