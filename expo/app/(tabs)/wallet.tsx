import { useRouter } from "expo-router";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Heading } from "@/components/Heading";
import { ScreenTitle } from "@/components/LanguageButton";
import { Icon } from "@/components/Icon";
import { ListSkeleton, LoadError } from "@/components/States";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { type GetWalletOutput, getWallet } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { language, t, useLanguage } from "@/lib/i18n";
import { sampled } from "@/lib/sample-data";

const day = (iso: string) => new Date(iso).toLocaleDateString(language(), { day: "numeric", month: "short", year: "numeric" });
const empty: GetWalletOutput = { balance: 0, entries: [] };

export default function WalletScreen() {
  useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const colors = useThemeColors();
  const account = useAccount();
  const { data, error, loading, reload } = useApi(
    () => (account.signedIn ? sampled("getWallet", getWallet)() : Promise.resolve(empty)),
    account.signedIn ? "in" : "out",
  );

  const header = (
    <View className="gap-group pb-inset">
      <ScreenTitle title={t("Wallet")} />
      <View className="gap-stack rounded-card bg-panel p-inset">
        <Heading size="sm" className="text-panel-foreground/70">
          {t("Your BaitBucks")}
        </Heading>
        <View className="flex-row items-center gap-item">
          <Icon name="coin" size={40} color={colors.primary} />
          <Heading className="text-[56px] leading-[66px] text-panel-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {data?.balance ?? 0}
          </Heading>
        </View>
        <Text className="text-[15px] text-panel-foreground/80">
          {t("Every event pays 5 BaitBucks per angler, shared by the top three longest and the top three heaviest fish.")}
        </Text>
      </View>
      <View className="gap-inline">
        <Heading size="sm" className="text-muted-foreground">
          {t("Using your BaitBucks")}
        </Heading>
        <Text className="text-[15px] leading-[20px]">
          {t("Spending BaitBucks is still in development. For now your BaitBucks stay safely here; only you can see them.")}
        </Text>
      </View>
      {account.signedIn ? <Heading size="md">{t("History")}</Heading> : undefined}
    </View>
  );

  return (
    <FlatList
      className="flex-1 bg-background"
      data={account.signedIn ? (data?.entries ?? []) : []}
      keyExtractor={(entry) => entry.id}
      contentContainerStyle={[readable, { paddingTop: insets.top + 16, paddingBottom: clearance + 24, paddingHorizontal: 20 }]}
      ListHeaderComponent={header}
      ItemSeparatorComponent={() => <View className="h-hairline bg-border" />}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          disabled={!item.eventId}
          onPress={() => item.eventId && router.push({ pathname: "/event/[id]", params: { id: item.eventId } })}
          className="min-h-[64px] flex-row items-center gap-item py-stack active:opacity-70"
        >
          <View className="flex-1">
            <Text className="text-[17px] font-semibold" numberOfLines={1}>
              {item.reason || t("BaitBucks")}
            </Text>
            <Text variant="caption" numberOfLines={1}>
              {item.eventTitle ? `${item.eventTitle} · ` : ""}
              {day(item.createdAt)}
            </Text>
          </View>
          <Heading size="md" className={item.amount >= 0 ? "text-primary" : "text-foreground"}>
            {item.amount >= 0 ? "+" : ""}
            {item.amount}
          </Heading>
        </Pressable>
      )}
      ListEmptyComponent={
        !account.signedIn ? (
          <View className="gap-item">
            <Text className="text-center text-muted-foreground">{t("Sign in to see the BaitBucks you have won.")}</Text>
            <Button onPress={() => router.navigate("/profile")}>{t("Sign in")}</Button>
          </View>
        ) : loading ? (
          <ListSkeleton rows={3} />
        ) : error ? (
          <LoadError message={error} onRetry={() => void reload()} />
        ) : (
          <View className="gap-item">
            <Text className="text-center text-muted-foreground">{t("BaitBucks you win in events shows up here.")}</Text>
            <Button onPress={() => router.navigate("/events")}>{t("Find an event")}</Button>
          </View>
        )
      }
    />
  );
}
