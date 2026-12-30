import { useRouter } from "expo-router";
import { type ReactElement, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/Avatar";
import { Chip } from "@/components/Chip";
import { CountryField } from "@/components/CountryField";
import { EventCard } from "@/components/EventCard";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Heading } from "@/components/Heading";
import { ScreenTitle } from "@/components/LanguageButton";
import { Icon } from "@/components/Icon";
import { SegmentedControl } from "@/components/native";
import { ListSkeleton, LoadError } from "@/components/States";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { getLeaderboard, getMyProfile, listEvents } from "@/lib/api.gen";
import { countryName, deviceCountry } from "@/lib/countries";
import { formatWeight } from "@/lib/format";
import { readable } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { t, useLanguage } from "@/lib/i18n";
import { sampled } from "@/lib/sample-data";

type Mode = "events" | "leaderboard";
type Board = "wins" | "heaviest" | "catches";
const BOARDS: { value: Board; label: string }[] = [
  { value: "wins", label: "Tournament wins" },
  { value: "heaviest", label: "Heaviest catch" },
  { value: "catches", label: "Fish caught" },
];

function useListPadding() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return [readable, { paddingTop: insets.top + 16, paddingBottom: clearance + 24, paddingHorizontal: 20 }] as const;
}

function EventList({ header }: { header: ReactElement }) {
  const padding = useListPadding();
  const account = useAccount();
  const { data, error, loading, reload } = useApi(sampled("listEvents", listEvents), account.signedIn ? "in" : "out");
  // Events you joined first, then the ones ending soonest; finished events last.
  const events = [...(data?.events ?? [])].sort(
    (a, b) => Number(a.ended) - Number(b.ended) || Number(b.joined) - Number(a.joined),
  );
  return (
    <FlatList
      className="flex-1 bg-background"
      data={events}
      keyExtractor={(event) => event.id}
      renderItem={({ item }) => <EventCard event={item} />}
      contentContainerStyle={[...padding, { gap: 12 }]}
      ListHeaderComponent={header}
      ListEmptyComponent={
        loading ? (
          <ListSkeleton />
        ) : error ? (
          <LoadError message={error} onRetry={() => void reload()} />
        ) : (
          <Text className="py-group text-center text-muted-foreground">{t("No events are running. Host one from the Map tab.")}</Text>
        )
      }
    />
  );
}

function Leaderboard({ header }: { header: ReactElement }) {
  const router = useRouter();
  const padding = useListPadding();
  const colors = useThemeColors();
  const account = useAccount();
  const me = useApi(() => (account.signedIn ? sampled("getMyProfile", getMyProfile)() : Promise.resolve(null)), account.signedIn ? "in" : "out");
  const home = me.data?.countryCode || deviceCountry();
  // "" is the whole world.
  const [country, setCountry] = useState("");
  const [picking, setPicking] = useState(false);
  const [board, setBoard] = useState<Board>("wins");
  const { data, error, loading, reload } = useApi(
    () => sampled("getLeaderboard", getLeaderboard)({ board, ...(country ? { countryCode: country } : {}) }),
    `${board}:${country}:${account.signedIn}`,
  );
  const figure = (angler: { wins: number; bestWeightKg: number | null; catchCount: number }) =>
    board === "wins"
      ? String(angler.wins)
      : board === "catches"
        ? String(angler.catchCount)
        : angler.bestWeightKg
          ? formatWeight(angler.bestWeightKg)
          : "–";
  const choose = (code: string) => {
    setPicking(false);
    setCountry(code);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        className="flex-1 bg-background"
        data={data?.anglers ?? []}
        keyExtractor={(angler) => angler.userId}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={padding}
        ListHeaderComponent={
          <View>
            {header}
            <View className="gap-item pb-item">
              <SegmentedControl<Board> options={BOARDS.map((option) => ({ ...option, label: t(option.label) }))} value={board} onChange={setBoard} />
              <View className="flex-row flex-wrap gap-stack">
                <Chip label={t("World")} selected={!country && !picking} onPress={() => choose("")} />
                {home ? (
                  <Chip label={countryName(home)} selected={country === home && !picking} onPress={() => choose(home)} />
                ) : undefined}
                {country && country !== home ? (
                  <Chip label={countryName(country)} selected={!picking} onPress={() => choose(country)} />
                ) : undefined}
                <Chip label={t("Other country")} selected={picking} onPress={() => setPicking(!picking)} />
              </View>
              {picking ? <CountryField value="" onChange={(code) => code && choose(code)} /> : undefined}
            </View>
          </View>
        }
        ItemSeparatorComponent={() => <View className="ml-[84px] h-hairline bg-border" />}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t("Place {n}", { n: item.rank })}, ${item.userName}, ${figure(item)}`}
            onPress={() => router.push({ pathname: "/angler/[id]", params: { id: item.userId } })}
            className="min-h-[64px] flex-row items-center gap-item py-stack active:opacity-70"
          >
            <Heading size="md" className={item.rank <= 3 ? "w-[28px] text-primary" : "w-[28px] text-muted-foreground"}>
              {item.rank}
            </Heading>
            <Avatar name={item.userName} url={item.avatarUrl} />
            <View className="flex-1">
              <Text className="text-[17px] font-semibold" numberOfLines={1}>
                {item.userName}
                {item.mine ? ` ${t("(you)")}` : ""}
              </Text>
              <Text variant="caption" numberOfLines={1}>
                {countryName(item.countryCode)}
              </Text>
            </View>
            {board === "wins" ? <Icon name="trophy" size={18} color={colors.primary} /> : undefined}
            <Heading size="md">{figure(item)}</Heading>
          </Pressable>
        )}
        ListEmptyComponent={
          loading ? (
            <ListSkeleton />
          ) : error ? (
            <LoadError message={error} onRetry={() => void reload()} />
          ) : (
            <Text className="py-group text-center text-muted-foreground">
              {country ? t("No anglers from {country} are on the board yet.", { country: countryName(country) }) : t("No anglers are on the board yet.")}
            </Text>
          )
        }
      />
    </KeyboardAvoidingView>
  );
}

export default function EventsScreen() {
  useLanguage();
  const [mode, setMode] = useState<Mode>("events");
  const header = (
    <View className="gap-item pb-inset">
      <ScreenTitle title={mode === "events" ? t("Events") : t("Leaderboard")} />
      <SegmentedControl<Mode>
        options={[
          { value: "events", label: t("Events") },
          { value: "leaderboard", label: t("Leaderboard") },
        ]}
        value={mode}
        onChange={setMode}
      />
      <Text variant="caption">
        {mode === "events"
          ? t("Catch, photograph, release. Longest and heaviest fish win BaitBucks.")
          : t("Anglers everywhere, ranked by wins, heaviest catch or fish caught.")}
      </Text>
    </View>
  );
  return mode === "events" ? <EventList header={header} /> : <Leaderboard header={header} />;
}
