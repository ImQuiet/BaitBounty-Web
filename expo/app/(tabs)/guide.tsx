import { Image } from "expo-image";
import { Link } from "expo-router";
import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Chip } from "@/components/Chip";
import { Heading } from "@/components/Heading";
import { ScreenTitle } from "@/components/LanguageButton";
import { Icon } from "@/components/Icon";
import { ListSkeleton, LoadError } from "@/components/States";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { listSpecies } from "@/lib/api.gen";
import { waterMatches } from "@/lib/event-text";
import { readable } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { t, useLanguage } from "@/lib/i18n";

export default function GuideScreen() {
  useLanguage();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const colors = useThemeColors();
  const { data, error, loading, reload } = useApi(listSpecies, "species");
  const [query, setQuery] = useState("");
  const [water, setWater] = useState<"any" | "freshwater" | "saltwater">("any");
  const needle = query.trim().toLowerCase();
  const species = (data?.species ?? []).filter(
    (s) => waterMatches(water, s.water) && (!needle || s.name.toLowerCase().includes(needle) || t(s.name).toLowerCase().includes(needle) || s.scientificName.toLowerCase().includes(needle)),
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        className="flex-1 bg-background"
        data={species}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { paddingTop: insets.top + 16, paddingBottom: clearance + 24, paddingHorizontal: 20 }]}
        ListHeaderComponent={
          <View className="gap-item pb-item">
            <ScreenTitle title={t("Fish guide")} />
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder={t("Search fish")}
              accessibilityLabel={t("Search fish")}
              autoCorrect={false}
              returnKeyType="search"
            />
            <View className="flex-row flex-wrap gap-stack">
              <Chip label={t("All")} selected={water === "any"} onPress={() => setWater("any")} />
              <Chip label={t("Freshwater")} selected={water === "freshwater"} onPress={() => setWater("freshwater")} />
              <Chip label={t("Saltwater")} selected={water === "saltwater"} onPress={() => setWater("saltwater")} />
            </View>
          </View>
        }
        ItemSeparatorComponent={() => <View className="ml-[108px] h-hairline bg-border" />}
        renderItem={({ item }) => (
          <Link href={{ pathname: "/fish/[id]", params: { id: item.id } }} asChild>
            <Pressable accessibilityRole="button" className="min-h-[80px] flex-row items-center gap-item py-stack active:opacity-70">
              {item.imageUrl ? (
                <Image
                  source={{ uri: item.imageUrl }}
                  accessibilityLabel={t("Picture of a {name}", { name: t(item.name) })}
                  style={{ width: 96, height: 64, borderRadius: 12 }}
                  contentFit="cover"
                  transition={150}
                />
              ) : (
                <View className="h-[64px] w-[96px] items-center justify-center rounded-control bg-panel">
                  <Icon name="fish" size={24} color={colors.panelForeground} />
                </View>
              )}
              <View className="flex-1">
                <Text className="text-[17px] font-semibold">{t(item.name)}</Text>
                <Text variant="caption">{t(item.water)}</Text>
              </View>
              <Icon name="chevron" size={18} color={colors.mutedForeground} />
            </Pressable>
          </Link>
        )}
        ListEmptyComponent={
          loading ? (
            <ListSkeleton />
          ) : error ? (
            <LoadError message={error} onRetry={() => void reload()} />
          ) : (
            <Text className="py-group text-center text-muted-foreground">
              {needle ? t("No fish match “{query}”.", { query: query.trim() }) : t("No fish here yet.")}
            </Text>
          )
        }
      />
    </KeyboardAvoidingView>
  );
}
