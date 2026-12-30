import { Image } from "expo-image";
import { View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import { Sticker, type StickerKind } from "@/components/Sticker";
import { Text } from "@/components/ui/Text";
import type { GetProfileOutput } from "@/lib/api.gen";
import { countryName } from "@/lib/countries";
import { formatLength, formatWeight } from "@/lib/format";
import { useThemeColors } from "@/lib/theme";
import { language, t } from "@/lib/i18n";

function Section({ title, body, own, hint }: { title: string; body: string; own: boolean; hint: string }) {
  if (!body && !own) return null;
  return (
    <View className="gap-inline">
      <Heading size="sm" className="text-muted-foreground">
        {title}
      </Heading>
      <Text className={body ? "text-[17px] leading-[22px]" : "text-[17px] leading-[22px] text-muted-foreground"}>
        {body || hint}
      </Text>
    </View>
  );
}

const STICKER_ORDER: StickerKind[] = ["diamond", "gold", "silver", "bronze", "saltwater", "freshwater"];
const STICKER_LABEL: Record<StickerKind, string> = {
  diamond: "Diamond",
  gold: "Gold",
  silver: "Silver",
  bronze: "Bronze",
  saltwater: "Saltwater",
  freshwater: "Freshwater",
};

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View className="flex-1 gap-inline">
      <Heading size="lg" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Heading>
      <Text variant="caption">{label}</Text>
    </View>
  );
}

/** An angler's profile: picture, statistics, stickers, best catch and what they wrote about themselves. */
export function ProfileBody({ profile }: { profile: GetProfileOutput }) {
  const colors = useThemeColors();
  const own = profile.isMe;
  const best = profile.bestCatch;
  const earned = STICKER_ORDER.filter((kind) => profile.stickers[kind] > 0);
  return (
    <View className="gap-group">
      <View className="flex-row items-center gap-inset">
        <Avatar name={profile.displayName} url={profile.avatarUrl} size={84} />
        <View className="flex-1 gap-inline">
          <Heading size="lg">{profile.displayName}</Heading>
          {countryName(profile.countryCode) ? <Text variant="caption">{countryName(profile.countryCode)}</Text> : null}
          {profile.userCode ? (
            <Text variant="caption" selectable>
              {t("Your ID: {id}", { id: profile.userCode })}
            </Text>
          ) : null}
        </View>
      </View>

      {profile.suspension ? (
        <View className="gap-inline rounded-card bg-destructive/10 p-inset">
          <Text className="text-[17px] font-semibold">{t("Your account is suspended")}</Text>
          <Text className="text-[15px] leading-[20px]">
            {profile.suspension.until
              ? t("Suspended until {date} for a fake catch.", {
                  date: new Date(profile.suspension.until).toLocaleDateString(language(), { day: "numeric", month: "long", year: "numeric" }),
                })
              : t("Suspended permanently for a fake catch.")}{" "}
            {t("You cannot host, join or post catches meanwhile.")}
          </Text>
        </View>
      ) : null}

      <View className="flex-row gap-item">
        <Stat value={String(profile.stats.catches)} label={t("Fish caught")} />
        <Stat value={formatWeight(profile.stats.totalKg)} label={t("Total weight")} />
        <Stat value={String(profile.stats.tournaments)} label={t("Tournaments")} />
      </View>

      {earned.length > 0 || own ? (
        <View className="gap-item">
          <Heading size="sm" className="text-muted-foreground">
            {t("Stickers")}
          </Heading>
          {earned.length > 0 ? (
            <View className="flex-row flex-wrap gap-inset">
              {earned.map((kind) => (
                <View key={kind} className="items-center gap-inline">
                  <Sticker kind={kind} size={72} />
                  <Text className="text-[13px] font-semibold">
                    {t(STICKER_LABEL[kind])} × {profile.stickers[kind]}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text className="text-[17px] leading-[22px] text-muted-foreground">
              {t("Finish in the top three of an event to win a gold, silver or bronze fish sticker; five 1st places earn a diamond one. Ten saltwater or ten freshwater tournaments earn a fisherman sticker, win or lose.")}
            </Text>
          )}
        </View>
      ) : null}

      <View className="gap-stack rounded-card bg-panel p-inset">
        <Heading size="sm" className="text-panel-foreground/70">
          {t("Best catch")}
        </Heading>
        {best ? (
          <View className="flex-row items-center gap-inset">
            {best.photoUrl ? (
              <Image
                source={{ uri: best.photoUrl }}
                accessibilityLabel={t(best.speciesName)}
                style={{ width: 84, height: 84, borderRadius: 12 }}
                contentFit="cover"
              />
            ) : (
              <View className="h-[84px] w-[84px] items-center justify-center rounded-control bg-white/10">
                <Icon name="fish" size={36} color={colors.panelForeground} />
              </View>
            )}
            <View className="flex-1 gap-inline">
              <Heading size="md" className="text-panel-foreground">
                {t(best.speciesName)}
              </Heading>
              <Text className="text-[17px] text-panel-foreground">
                {formatWeight(best.weightKg)} · {formatLength(best.lengthCm)}
              </Text>
              {best.eventTitle ? <Text className="text-[13px] text-panel-foreground/70">{best.eventTitle}</Text> : null}
            </View>
          </View>
        ) : (
          <Text className="text-[17px] text-panel-foreground">
            {own ? t("Post a catch in an event and your best one shows here.") : t("No catches yet.")}
          </Text>
        )}
      </View>

      <View className="gap-group">
        <Section title={t("About me")} body={profile.about} own={own} hint={t("Tell other anglers who you are.")} />
        <Section title={t("Favorite spots")} body={profile.favoriteSpots} own={own} hint={t("Where do you like to fish?")} />
        <Section title={t("Favorite fish")} body={profile.favoriteFish} own={own} hint={t("Which fish do you chase?")} />
        <Section title={t("Equipment used")} body={profile.equipment} own={own} hint={t("Rods, reels, lures and line.")} />
        <Section title={t("Sponsors")} body={profile.sponsors} own={own} hint={t("Brands or shops that back you.")} />
      </View>
    </View>
  );
}
