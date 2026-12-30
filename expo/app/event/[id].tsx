import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/Avatar";
import { Chip } from "@/components/Chip";
import { speciesLine } from "@/components/EventCard";
import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import { ListSkeleton, LoadError } from "@/components/States";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/account";
import { type GetEventOutput, getEvent, joinEvent, leaveEvent, reportCatch, reviewCatch } from "@/lib/api.gen";
import { Sticker, stickerForPlace } from "@/components/Sticker";
import { anglerCount, eventReach, eventStatus } from "@/lib/event-text";
import { formatLength, formatWeight } from "@/lib/format";
import { readable } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";
import { messageFor, useApi } from "@/lib/use-api";
import { t, useLanguage } from "@/lib/i18n";
import { sampled } from "@/lib/sample-data";

type Entry = GetEventOutput["longest"][number];

const medal = (index: number) => stickerForPlace(index + 1) ?? undefined;

function CatchPhotos({ entry }: { entry: Entry }) {
  if (!entry.photoUrl && !entry.proofUrl) return <Text variant="caption">{t("This example catch has no photos.")}</Text>;
  return (
    <View className="flex-row gap-item">
      {[
        { url: entry.photoUrl, label: "The catch" },
        { url: entry.proofUrl, label: "Weight proof" },
      ].map((photo) =>
        photo.url ? (
          <View key={photo.label} className="flex-1 gap-inline">
            <Image
              source={{ uri: photo.url }}
              accessibilityLabel={`${t(photo.label)}, ${t(entry.speciesName)}, ${entry.userName}`}
              style={{ width: "100%", aspectRatio: 1, borderRadius: 12 }}
              contentFit="cover"
            />
            <Text variant="caption">{t(photo.label)}</Text>
          </View>
        ) : null,
      )}
    </View>
  );
}

export default function EventScreen() {
  useLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const account = useAccount();
  const { data, error, loading, reload, setData } = useApi(() => sampled("getEvent", getEvent)({ id }), `${id}:${account.signedIn}`);
  const [board, setBoard] = useState<"longest" | "heaviest">("longest");
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!data) {
    return (
      <View className="flex-1 bg-background">
        {loading ? <ListSkeleton /> : <LoadError message={error ?? t("This event could not be loaded.")} onRetry={() => void reload()} />}
      </View>
    );
  }

  const { event } = data;
  const entries = board === "longest" ? data.longest : data.heaviest;

  const change = async (action: typeof joinEvent | typeof leaveEvent, what: string) => {
    if (!account.requireAccount(what)) return;
    setBusy(true);
    setActionError(null);
    try {
      const updated = await action({ id: event.id, ...(account.displayName ? { name: account.displayName } : {}) });
      setData({ ...data, event: updated });
      void reload();
    } catch (caught) {
      setActionError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  };

  const review = async (entry: Entry, approve: boolean) => {
    setBusy(true);
    setActionError(null);
    try {
      await reviewCatch({ id: entry.catchId, approve });
      // Shown at once; the reload brings the new ranking.
      setData({ ...data, reviewQueue: data.reviewQueue.filter((c) => c.catchId !== entry.catchId) });
      toast.show({ message: approve ? t("Approved. It now counts in the ranking.") : t("Turned down. It will not count.") });
      void reload();
    } catch (caught) {
      setActionError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  };

  const report = async (entry: Entry) => {
    if (!account.requireAccount("Sign in to report a catch")) return;
    try {
      await reportCatch({ catchId: entry.catchId, reason: "Reported from the leaderboard" });
      toast.show({ message: t("Reported. The BaitBounty team will review it.") });
    } catch (caught) {
      toast.show({ message: messageFor(caught) });
    }
  };

  const header = (
    <View className="gap-group pb-inset">
      <View className="gap-stack">
        <Heading size="xl">{event.title}</Heading>
        <Text variant="caption">
          {event.locationName ? `${event.locationName} · ` : ""}
          {t("Hosted by {name}", { name: event.hostName })}
        </Text>
        {event.description ? <Text className="text-[17px] leading-[22px]">{event.description}</Text> : null}
      </View>

      <View className="gap-item rounded-card bg-panel p-inset">
        <View className="flex-row items-center gap-stack">
          <Icon name="coin" size={28} color={colors.primary} />
          <Heading size="lg" className="text-panel-foreground">
            {event.prizePool} BaitBucks
          </Heading>
        </View>
        <Text className="text-[15px] text-panel-foreground/80">
          {t("5 BaitBucks per angler. Half is shared by the top three longest fish, half by the top three heaviest, and each of them wins a gold, silver or bronze sticker.")}
        </Text>
        <View className="flex-row flex-wrap gap-x-inset gap-y-stack">
          <View className="flex-row items-center gap-inline">
            <Icon name="clock" size={16} color={colors.primary} />
            <Text className="text-[15px] text-panel-foreground">{eventStatus(event)}</Text>
          </View>
          <View className="flex-row items-center gap-inline">
            <Icon name="people" size={16} color={colors.primary} />
            <Text className="text-[15px] text-panel-foreground">
              {anglerCount(event.participantCount)}
            </Text>
          </View>
          <View className="flex-row items-center gap-inline">
            <Icon name="fish" size={16} color={colors.primary} />
            <Text className="text-[15px] text-panel-foreground">{speciesLine(event)}</Text>
          </View>
          <View className="flex-row items-center gap-inline">
            <Icon name="globe" size={16} color={colors.primary} />
            <Text className="text-[15px] text-panel-foreground">{eventReach(event)}</Text>
          </View>
        </View>
        <Text className="text-[15px] text-panel-foreground/80">
          {t("Catch-Photo-Release: post a photo of the fish and a photo proving its weight.")}
        </Text>
      </View>

      {actionError ? <Text className="text-destructive">{actionError}</Text> : null}
      {event.ended ? (
        <Text className="text-center text-muted-foreground">
          {event.started && !event.settled
            ? t("This event has ended. BaitBucks and stickers are handed out once the host has reviewed every catch.")
            : event.started
              ? t("This event has ended. BaitBucks and stickers have been handed out.")
            : t("This event did not reach 4 anglers, so it was cancelled and no BaitBucks was paid.")}
        </Text>
      ) : event.joined && !event.started ? (
        <View className="gap-stack">
          <Text className="text-center text-[17px] font-semibold">
            {t("You're in. The event starts when 4 anglers have joined.")} {eventStatus(event)}.
          </Text>
          <Button variant="ghost" disabled={busy} onPress={() => void change(leaveEvent, "Sign in to leave events")}>
            {t("Leave event")}
          </Button>
        </View>
      ) : event.joined ? (
        <View className="gap-stack">
          <Button onPress={() => router.push({ pathname: "/catch/new", params: { eventId: event.id } })}>
            {t("Post a catch")}
          </Button>
          <Button variant="ghost" disabled={busy} onPress={() => void change(leaveEvent, "Sign in to leave events")}>
            {t("Leave event")}
          </Button>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void change(joinEvent, "Sign in to join events")}
          className="min-h-[48px] items-center justify-center rounded-control bg-primary active:opacity-80"
        >
          {busy ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text className="font-semibold text-primary-foreground">{t("Join event")}</Text>
          )}
        </Pressable>
      )}
      {!event.ended && !event.started && !event.joined ? (
        <Text className="text-center text-muted-foreground">{t("Starts when 4 anglers have joined.")}</Text>
      ) : null}

      {data.myWaiting > 0 || data.myRejected > 0 ? (
        <Text className="text-center text-muted-foreground">
          {[
            data.myWaiting > 0
              ? t("Your catches waiting for the host's approval: {n}.", { n: data.myWaiting })
              : "",
            data.myRejected > 0 ? t("Your catches the host turned down: {n}.", { n: data.myRejected }) : "",
          ]
            .filter(Boolean)
            .join(" ")}
        </Text>
      ) : null}

      {data.isHost ? (
        <View className="gap-item">
          <Heading size="md">{t("Catches to approve")}</Heading>
          {data.reviewQueue.length === 0 ? (
            <Text className="text-muted-foreground">{t("No catches are waiting. New ones show up here for you to check.")}</Text>
          ) : (
            data.reviewQueue.map((entry) => (
              <View key={entry.catchId} className="gap-item rounded-card bg-card p-inset">
                <View className="flex-row items-center gap-item">
                  <Avatar name={entry.userName} url={entry.avatarUrl} />
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold" numberOfLines={1}>
                      {entry.userName}
                      {entry.mine ? ` ${t("(you)")}` : ""}
                    </Text>
                    <Text variant="caption" numberOfLines={1}>
                      {t(entry.speciesName)} · {formatLength(entry.lengthCm)} · {formatWeight(entry.weightKg)}
                    </Text>
                  </View>
                </View>
                <CatchPhotos entry={entry} />
                <View className="flex-row gap-stack">
                  <Button className="flex-1" disabled={busy} onPress={() => void review(entry, true)}>
                    {t("Approve")}
                  </Button>
                  <Button variant="ghost" disabled={busy} onPress={() => void review(entry, false)}>
                    {t("Turn down")}
                  </Button>
                </View>
              </View>
            ))
          )}
        </View>
      ) : null}

      <View className="gap-item">
        <Heading size="md">{t("Leaderboard")}</Heading>
        <View className="flex-row gap-stack">
          <Chip label={t("Longest fish")} selected={board === "longest"} onPress={() => setBoard("longest")} />
          <Chip label={t("Heaviest fish")} selected={board === "heaviest"} onPress={() => setBoard("heaviest")} />
        </View>
      </View>
    </View>
  );

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={entries}
      keyExtractor={(entry) => entry.catchId}
      contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}
      ListHeaderComponent={header}
      ItemSeparatorComponent={() => <View className="ml-[84px] h-hairline bg-border" />}
      ListEmptyComponent={
        <Text className="py-group text-center text-muted-foreground">
          {!account.signedIn && data.catchCount > 0
            ? t("Sign in to see the catches.")
            : event.ended
              ? t("No approved catches yet.")
              : t("No approved catches yet. Be the first on the board.")}
        </Text>
      }
      renderItem={({ item, index }) => {
        const open = openId === item.catchId;
        return (
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${t("Place {n}", { n: index + 1 })}, ${item.userName}, ${t(item.speciesName)}`}
              onPress={() => setOpenId(open ? null : item.catchId)}
              className="min-h-[64px] flex-row items-center gap-item py-stack active:opacity-70"
            >
              {event.ended && event.started && medal(index) ? (
                <Sticker kind={medal(index) ?? "gold"} size={32} shine={false} />
              ) : (
                <Heading size="md" className={index < 3 ? "w-[28px] text-primary" : "w-[28px] text-muted-foreground"}>
                  {index + 1}
                </Heading>
              )}
              <Avatar name={item.userName} url={item.avatarUrl} />
              <View className="flex-1">
                <Text className="text-[17px] font-semibold" numberOfLines={1}>
                  {item.userName}
                  {item.mine ? ` ${t("(you)")}` : ""}
                </Text>
                <Text variant="caption" numberOfLines={1}>
                  {t(item.speciesName)}
                  {item.prize > 0 ? ` · ${item.prize} BaitBucks` : ""}
                </Text>
              </View>
              <Heading size="md">{board === "longest" ? formatLength(item.lengthCm) : formatWeight(item.weightKg)}</Heading>
            </Pressable>
            {open ? (
              <View className="gap-item pb-inset">
                <Text variant="caption">
                  {formatLength(item.lengthCm)} · {formatWeight(item.weightKg)}
                </Text>
                <CatchPhotos entry={item} />
                <View className="flex-row gap-stack">
                  <Button
                    variant="tinted"
                    className="flex-1"
                    onPress={() => router.push({ pathname: "/angler/[id]", params: { id: item.userId } })}
                  >
                    {t("View angler")}
                  </Button>
                  {item.mine ? null : (
                    <Button variant="ghost" onPress={() => void report(item)}>
                      {t("Report")}
                    </Button>
                  )}
                </View>
              </View>
            ) : null}
          </View>
        );
      }}
    />
  );
}
