import { Link } from "expo-router";
import { Pressable, View } from "react-native";

import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import { Text } from "@/components/ui/Text";
import type { ListEventsOutput } from "@/lib/api.gen";
import { eventReach, eventStatus } from "@/lib/event-text";
import { useThemeColors } from "@/lib/theme";
import { t } from "@/lib/i18n";

export type EventSummary = ListEventsOutput["events"][number];

export function speciesLine(event: EventSummary): string {
  return event.anySpecies || event.species.length === 0
    ? event.water === "freshwater"
      ? t("Any freshwater fish")
      : event.water === "saltwater"
        ? t("Any saltwater fish")
        : t("Any fish")
    : event.species.map((s) => t(s.name)).join(", ");
}

/** One event in a list: its name, place, time left, anglers and BaitBucks prize. */
export function EventCard({ event }: { event: EventSummary }) {
  const colors = useThemeColors();
  return (
    <Link href={{ pathname: "/event/[id]", params: { id: event.id } }} asChild>
      <Pressable accessibilityRole="button" className="gap-stack rounded-card bg-card p-inset active:opacity-80">
        <View className="flex-row items-start gap-item">
          <View className="flex-1 gap-inline">
            <Heading size="md">{event.title}</Heading>
            <Text variant="caption">{event.locationName || t("On the map")}</Text>
            <Text variant="caption">{eventReach(event)}</Text>
          </View>
          {event.joined ? (
            <View className="rounded-full bg-primary/15 px-item py-inline">
              <Text className="text-[13px] font-semibold text-primary">{t("Joined")}</Text>
            </View>
          ) : null}
        </View>
        <Text variant="caption">{speciesLine(event)}</Text>
        <View className="flex-row items-center gap-inset">
          <View className="flex-row items-center gap-inline">
            <Icon name="clock" size={16} color={colors.mutedForeground} />
            <Text className="text-[15px]">{eventStatus(event)}</Text>
          </View>
          <View className="flex-row items-center gap-inline">
            <Icon name="people" size={16} color={colors.mutedForeground} />
            <Text className="text-[15px]">{event.participantCount}</Text>
          </View>
          <View className="flex-1 flex-row items-center justify-end gap-inline">
            <Icon name="coin" size={16} color={colors.primary} />
            <Text className="text-[15px] font-semibold">{event.prizePool} BaitBucks</Text>
          </View>
        </View>
      </Pressable>
    </Link>
  );
}
