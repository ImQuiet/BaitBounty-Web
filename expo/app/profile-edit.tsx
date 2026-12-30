import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/Avatar";
import { CountryField } from "@/components/CountryField";
import { ListSkeleton, LoadError } from "@/components/States";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { getMyProfile, updateMyProfile } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { type PickedPhoto, photoPickerAvailable, pickPhoto } from "@/lib/photo";
import { messageFor, useApi } from "@/lib/use-api";
import { t, useLanguage } from "@/lib/i18n";

const FIELDS = [
  { key: "about", label: "About me", hint: "Who you are as an angler", max: 600 },
  { key: "favoriteSpots", label: "Favorite spots", hint: "Lakes, rivers, coasts", max: 300 },
  { key: "favoriteFish", label: "Favorite fish", hint: "The fish you chase", max: 300 },
  { key: "equipment", label: "Equipment used", hint: "Rods, reels, lures, line", max: 600 },
  { key: "sponsors", label: "Sponsors", hint: "Brands or shops that back you", max: 300 },
] as const;

type Form = { displayName: string; countryCode: string } & Record<(typeof FIELDS)[number]["key"], string>;

export default function ProfileEditScreen() {
  useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data, error, loading, reload } = useApi(() => getMyProfile(), "me");
  const [form, setForm] = useState<Form | null>(null);
  const [avatar, setAvatar] = useState<PickedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (data && !form) {
      setForm({
        displayName: data.displayName,
        countryCode: data.countryCode,
        about: data.about,
        favoriteSpots: data.favoriteSpots,
        favoriteFish: data.favoriteFish,
        equipment: data.equipment,
        sponsors: data.sponsors,
      });
    }
  }, [data, form]);

  if (!form || !data) {
    return (
      <View className="flex-1 bg-background">
        {loading ? <ListSkeleton /> : <LoadError message={error ?? t("Your profile could not be loaded.")} onRetry={() => void reload()} />}
      </View>
    );
  }

  const save = async () => {
    if (!form.displayName.trim()) return setSaveError(t("Enter the name other anglers will see."));
    setBusy(true);
    setSaveError(null);
    try {
      await updateMyProfile({ ...form, ...(avatar ? { avatarBase64: avatar.base64 } : {}) });
      router.back();
    } catch (caught) {
      setSaveError(messageFor(caught));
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
        <View className="flex-row items-center gap-inset">
          <Avatar name={form.displayName || t("Angler")} url={avatar?.uri ?? data.avatarUrl} size={84} />
          {photoPickerAvailable ? (
            <Button
              variant="tinted"
              className="flex-1"
              onPress={() =>
                void pickPhoto("library").then((picked) => {
                  if (picked && picked !== "denied") setAvatar(picked);
                })
              }
            >
              {t("Change picture")}
            </Button>
          ) : (
            <Text variant="caption" className="flex-1">
              {t("Changing your picture needs the latest version of the app.")}
            </Text>
          )}
        </View>

        <View className="gap-stack">
          <Text className="text-[15px] font-semibold">{t("Name")}</Text>
          <Input
            value={form.displayName}
            onChangeText={(displayName) => setForm({ ...form, displayName })}
            accessibilityLabel={t("Name")}
            placeholder={t("Your name")}
            maxLength={60}
            autoComplete="name"
          />
        </View>

        <View className="gap-stack">
          <Text className="text-[15px] font-semibold">{t("Country")}</Text>
          <CountryField value={form.countryCode} onChange={(countryCode) => setForm({ ...form, countryCode })} />
          <Text variant="caption">{t("Shown on your profile and used for your country's leaderboard.")}</Text>
        </View>

        {FIELDS.map((field) => (
          <View key={field.key} className="gap-stack">
            <Text className="text-[15px] font-semibold">{t(field.label)}</Text>
            <Input
              value={form[field.key]}
              onChangeText={(text) => setForm({ ...form, [field.key]: text })}
              accessibilityLabel={t(field.label)}
              placeholder={t(field.hint)}
              maxLength={field.max}
              multiline
              className="min-h-[72px]"
              textAlignVertical="top"
            />
          </View>
        ))}

        <View className="gap-item">
          {saveError ? <Text className="text-destructive">{saveError}</Text> : null}
          <Button disabled={busy} onPress={() => void save()}>
            {busy ? t("Saving…") : t("Save profile")}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
