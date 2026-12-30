import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import { ListSkeleton, LoadError } from "@/components/States";
import { Text } from "@/components/ui/Text";
import { listSpecies } from "@/lib/api.gen";
import { formatLength, formatWeight } from "@/lib/format";
import { readable } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { t, useLanguage } from "@/lib/i18n";

function Fact({ title, body }: { title: string; body: string }) {
  if (!body) return null;
  return (
    <View className="gap-inline">
      <Heading size="sm" className="text-muted-foreground">
        {title}
      </Heading>
      <Text className="text-[17px] leading-[22px]">{body}</Text>
    </View>
  );
}

export default function FishScreen() {
  useLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { data, error, loading, reload } = useApi(listSpecies, "species");
  const fish = data?.species.find((s) => s.id === id);

  if (!fish) {
    return (
      <View className="flex-1 bg-background">
        {loading ? (
          <ListSkeleton />
        ) : (
          <LoadError message={error ?? t("This fish is not in the guide.")} onRetry={() => void reload()} />
        )}
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32, gap: 32 }]}
    >
      {fish.imageUrl ? (
        <Image
          source={{ uri: fish.imageUrl }}
          accessibilityLabel={t("Picture of a {name}", { name: t(fish.name) })}
          style={{ width: "100%", aspectRatio: 3 / 2, borderRadius: 16 }}
          contentFit="cover"
          transition={150}
        />
      ) : null}
      <View className="gap-item rounded-card bg-panel p-inset">
        {fish.imageUrl ? null : <Icon name="fish" size={40} color={colors.primary} />}
        <Heading size="xl" className="text-panel-foreground">
          {t(fish.name)}
        </Heading>
        <Text className="italic text-panel-foreground/80">{fish.scientificName}</Text>
        <View className="flex-row flex-wrap gap-x-inset gap-y-stack">
          <Text className="text-[15px] text-panel-foreground">{t(fish.water)}</Text>
          {fish.typicalLengthCm ? (
            <View className="flex-row items-center gap-inline">
              <Icon name="ruler" size={16} color={colors.primary} />
              <Text className="text-[15px] text-panel-foreground">{t("around {size}", { size: formatLength(fish.typicalLengthCm) })}</Text>
            </View>
          ) : null}
          {fish.typicalWeightKg ? (
            <View className="flex-row items-center gap-inline">
              <Icon name="scale" size={16} color={colors.primary} />
              <Text className="text-[15px] text-panel-foreground">{t("around {size}", { size: formatWeight(fish.typicalWeightKg) })}</Text>
            </View>
          ) : null}
        </View>
      </View>
      <Fact title={t("About")} body={t(fish.description)} />
      <Fact title={t("Where it lives")} body={t(fish.habitat)} />
      <Fact title={t("How to catch it")} body={t(fish.baitTips)} />
    </ScrollView>
  );
}
