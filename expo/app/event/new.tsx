import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chip } from "@/components/Chip";
import { CountryField } from "@/components/CountryField";
import { Heading } from "@/components/Heading";
import { Toggle } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { createEvent, listSpecies } from "@/lib/api.gen";
import { deviceCountry } from "@/lib/countries";
import { waterMatches } from "@/lib/event-text";
import { parseAmount } from "@/lib/format";
import { readable } from "@/lib/layout";
import { messageFor, useApi } from "@/lib/use-api";
import { t, useLanguage } from "@/lib/i18n";

const DURATIONS = [
  { label: "1 week", days: 7 },
  { label: "2 weeks", days: 14 },
  { label: "1 month", days: 30 },
  { label: "3 months", days: 90 },
];

type Scope = "spot" | "region" | "country" | "global";
type Water = "any" | "freshwater" | "saltwater";

const SCOPES: { value: Scope; label: string; detail: string }[] = [
  { value: "spot", label: "Fishing spot", detail: "For anglers fishing at the place you pinned." },
  { value: "region", label: "State or city", detail: "For anglers fishing anywhere in one state or city." },
  { value: "country", label: "Country", detail: "For anglers fishing anywhere in one country." },
  { value: "global", label: "Global", detail: "For anglers fishing anywhere in the world." },
];
const WATERS: { value: Water; label: string }[] = [
  { value: "any", label: "Any water" },
  { value: "freshwater", label: "Freshwater fish" },
  { value: "saltwater", label: "Saltwater fish" },
];

export default function NewEventScreen() {
  useLanguage();
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const account = useAccount();
  const species = useApi(listSpecies, "species");

  const [title, setTitle] = useState("");
  const [place, setPlace] = useState("");
  const [description, setDescription] = useState("");
  const [days, setDays] = useState(30);
  const [customDays, setCustomDays] = useState("");
  const [anySpecies, setAnySpecies] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [scope, setScope] = useState<Scope>("spot");
  const [countryCode, setCountryCode] = useState(deviceCountry);
  const [regionName, setRegionName] = useState("");
  const [water, setWater] = useState<Water>("any");
  const fishChoices = (species.data?.species ?? []).filter((s) => waterMatches(water, s.water));
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const latitude = Number(params.lat);
  const longitude = Number(params.lng);
  const hasSpot = Number.isFinite(latitude) && Number.isFinite(longitude) && !!params.lat;

  const submit = async () => {
    const custom = customDays.trim() ? parseAmount(customDays) : null;
    const durationDays = custom === null ? days : Math.round(custom);
    if (title.trim().length < 3) return setError(t("Give the event a name of at least 3 letters."));
    if (!hasSpot) return setError(t("Pick a fishing spot on the map first."));
    if (durationDays < 1 || durationDays > 365) return setError(t("An event runs between 1 and 365 days."));
    const speciesIds = picked.filter((id) => fishChoices.some((s) => s.id === id));
    if (!anySpecies && speciesIds.length === 0) return setError(t("Choose at least one fish, or let any fish count."));
    if ((scope === "country" || scope === "region") && !countryCode) return setError(t("Choose the country for this event."));
    if (scope === "region" && !regionName.trim()) return setError(t("Name the state or city for this event."));
    if (!accepted) return setError(t("Accept the host rules to create the event."));
    if (!account.requireAccount("Sign in to host an event")) return;
    setBusy(true);
    setError(null);
    try {
      const event = await createEvent({
        title,
        description,
        locationName: place,
        latitude,
        longitude,
        durationDays,
        anySpecies,
        speciesIds: anySpecies ? [] : speciesIds,
        scope,
        water,
        acceptedHostRules: true,
        countryCode: scope === "global" ? "" : countryCode,
        regionName: scope === "region" ? regionName : "",
        ...(account.displayName ? { hostName: account.displayName } : {}),
      });
      router.replace({ pathname: "/event/[id]", params: { id: event.id } });
    } catch (caught) {
      setError(messageFor(caught));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32, gap: 32 }]}
      >
        <View className="gap-item">
          <Heading size="sm" className="text-muted-foreground">
            {t("The event")}
          </Heading>
          <Input value={title} onChangeText={setTitle} placeholder={t("Event name")} accessibilityLabel={t("Event name")} maxLength={80} />
          <Input
            value={place}
            onChangeText={setPlace}
            placeholder={t("Place, e.g. Lake Tahoe")}
            accessibilityLabel={t("Place name")}
            maxLength={80}
          />
          <Input
            value={description}
            onChangeText={setDescription}
            placeholder={t("Rules and details (optional)")}
            accessibilityLabel={t("Rules and details")}
            multiline
            maxLength={1000}
            className="min-h-[96px]"
            textAlignVertical="top"
          />
          <Text variant="caption">
            {hasSpot ? t("Pinned on the map at {lat}, {lng}", { lat: latitude.toFixed(3), lng: longitude.toFixed(3) }) : t("No place pinned yet.")}
          </Text>
        </View>

        <View className="gap-item">
          <Heading size="sm" className="text-muted-foreground">
            {t("Who it is for")}
          </Heading>
          <View className="flex-row flex-wrap gap-stack">
            {SCOPES.map((option) => (
              <Chip key={option.value} label={t(option.label)} selected={scope === option.value} onPress={() => setScope(option.value)} />
            ))}
          </View>
          <Text variant="caption">{t(SCOPES.find((option) => option.value === scope)?.detail ?? "")}</Text>
          {scope === "region" ? (
            <Input
              value={regionName}
              onChangeText={setRegionName}
              placeholder={t("State or city, e.g. California")}
              accessibilityLabel={t("State or city")}
              maxLength={80}
            />
          ) : null}
          {scope === "country" || scope === "region" ? <CountryField value={countryCode} onChange={setCountryCode} /> : null}
        </View>

        <View className="gap-item">
          <Heading size="sm" className="text-muted-foreground">
            {t("How long it runs")}
          </Heading>
          <View className="flex-row flex-wrap gap-stack">
            {DURATIONS.map((option) => (
              <Chip
                key={option.days}
                label={t(option.label)}
                selected={!customDays.trim() && days === option.days}
                onPress={() => {
                  setDays(option.days);
                  setCustomDays("");
                }}
              />
            ))}
          </View>
          <Input
            value={customDays}
            onChangeText={setCustomDays}
            placeholder={t("Or type a number of days")}
            accessibilityLabel={t("Number of days")}
            keyboardType="number-pad"
          />
        </View>

        <View className="gap-item">
          <Heading size="sm" className="text-muted-foreground">
            {t("Which fish count")}
          </Heading>
          <View className="flex-row flex-wrap gap-stack">
            {WATERS.map((option) => (
              <Chip key={option.value} label={t(option.label)} selected={water === option.value} onPress={() => setWater(option.value)} />
            ))}
          </View>
          <Toggle
            label={water === "freshwater" ? t("Any freshwater fish") : water === "saltwater" ? t("Any saltwater fish") : t("Any fish")}
            detail={t("Turn off to pick the species yourself")}
            value={anySpecies}
            onChange={setAnySpecies}
          />
          {anySpecies ? null : (
            <View className="flex-row flex-wrap gap-stack">
              {fishChoices.map((s) => (
                <Chip
                  key={s.id}
                  label={t(s.name)}
                  selected={picked.includes(s.id)}
                  onPress={() => setPicked((ids) => (ids.includes(s.id) ? ids.filter((x) => x !== s.id) : [...ids, s.id]))}
                />
              ))}
              {species.error ? <Text variant="caption">{species.error}</Text> : null}
            </View>
          )}
        </View>

        <View className="gap-item">
          <Heading size="sm" className="text-muted-foreground">
            {t("Host rules")}
          </Heading>
          <Text className="text-[15px] leading-[20px]">
            {t("As the host you approve every catch before it counts. Check the fish photo and the proof of weight, and turn down anything that looks fake.")}
          </Text>
          <Text className="text-[15px] leading-[20px]">
            {t("If you approve a fake catch, anglers can report it. The report, with the photos and your name, goes to the BaitBounty team, who can suspend the host, the angler or both for 24 hours, 1 week, 1 month, 2 months, 1 year or permanently.")}
          </Text>
          <Toggle label={t("I accept the host rules")} value={accepted} onChange={setAccepted} />
        </View>

        <View className="gap-item">
          <Text variant="caption">
            {t("The event starts as soon as 4 anglers have joined, and runs for the time you chose from then. It pays 5 BaitBucks per angler.")}
          </Text>
          {error ? <Text className="text-destructive">{error}</Text> : null}
          <Button disabled={busy} onPress={() => void submit()}>
            {busy ? t("Creating…") : t("Create event")}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
