import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chip } from "@/components/Chip";
import { Heading } from "@/components/Heading";
import { Icon, type IconName } from "@/components/Icon";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getEvent, listSpecies, submitCatch } from "@/lib/api.gen";
import { waterMatches } from "@/lib/event-text";
import { parseAmount } from "@/lib/format";
import { readable } from "@/lib/layout";
import { type PickedPhoto, photoPickerAvailable, pickPhoto } from "@/lib/photo";
import { useThemeColors } from "@/lib/theme";
import { messageFor, useApi } from "@/lib/use-api";
import { t, useLanguage } from "@/lib/i18n";

function PhotoSlot({
  title,
  hint,
  icon,
  photo,
  onPick,
}: {
  title: string;
  hint: string;
  icon: IconName;
  photo: PickedPhoto | null;
  onPick: (photo: PickedPhoto) => void;
}) {
  const colors = useThemeColors();
  const toast = useToast();
  const pick = async (source: "camera" | "library") => {
    const result = await pickPhoto(source);
    if (result === "denied") toast.show({ message: t("Allow camera access in Settings, or choose a photo instead.") });
    else if (result) onPick(result);
  };
  return (
    <View className="gap-stack">
      <Text className="text-[17px] font-semibold">{title}</Text>
      {photo ? (
        <Image
          source={{ uri: photo.uri }}
          accessibilityLabel={title}
          style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 12 }}
          contentFit="cover"
        />
      ) : (
        <View className="min-h-[120px] items-center justify-center gap-stack rounded-control bg-secondary p-inset">
          <Icon name={icon} size={32} color={colors.mutedForeground} />
          <Text variant="caption" className="text-center">
            {hint}
          </Text>
        </View>
      )}
      {photoPickerAvailable ? (
        <View className="flex-row gap-stack">
          {Platform.OS === "web" ? null : (
            <Button variant="tinted" className="flex-1" onPress={() => void pick("camera")}>
              {t("Take photo")}
            </Button>
          )}
          <Button variant="tinted" className="flex-1" onPress={() => void pick("library")}>
            {photo ? t("Choose another") : t("Choose photo")}
          </Button>
        </View>
      ) : (
        <Text variant="caption">{t("Photos need the latest version of the app. Install it, then try again.")}</Text>
      )}
    </View>
  );
}

export default function NewCatchScreen() {
  useLanguage();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const toast = useToast();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const event = useApi(() => getEvent({ id: eventId }), eventId);
  const allSpecies = useApi(listSpecies, "species");

  const [speciesId, setSpeciesId] = useState<string | null>(null);
  const [otherName, setOtherName] = useState("");
  const [length, setLength] = useState("");
  const [weight, setWeight] = useState("");
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [proof, setProof] = useState<PickedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const restricted = event.data ? !event.data.event.anySpecies : false;
  const choices = restricted
    ? (event.data?.event.species ?? [])
    : (allSpecies.data?.species ?? [])
        .filter((s) => waterMatches(event.data?.event.water ?? "any", s.water))
        .map((s) => ({ id: s.id, name: s.name }));

  const submit = async () => {
    const lengthCm = parseAmount(length);
    const weightKg = parseAmount(weight);
    const chosen = choices.find((s) => s.id === speciesId);
    const speciesName = chosen?.name ?? otherName.trim();
    if (!speciesName) return setError(restricted ? t("Choose which fish you caught.") : t("Choose a fish, or type its name."));
    if (!lengthCm || lengthCm <= 0) return setError(t("Enter the length in centimetres, like 48.5."));
    if (!weightKg || weightKg <= 0) return setError(t("Enter the weight in kilograms, like 2.3."));
    if (!photo) return setError(t("Add a photo of the catch."));
    if (!proof) return setError(t("Add a photo that proves the weight, such as the scale reading."));
    setBusy(true);
    setError(null);
    try {
      await submitCatch({
        id: eventId,
        speciesId: chosen?.id ?? null,
        speciesName,
        lengthCm,
        weightKg,
        photoBase64: photo.base64,
        proofBase64: proof.base64,
      });
      toast.show({ message: t("Posted. It counts once the host approves it.") });
      router.back();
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
            {t("Which fish")}
          </Heading>
          <View className="flex-row flex-wrap gap-stack">
            {choices.map((s) => (
              <Chip
                key={s.id}
                label={t(s.name)}
                selected={speciesId === s.id}
                onPress={() => {
                  setSpeciesId(speciesId === s.id ? null : s.id);
                  setOtherName("");
                }}
              />
            ))}
          </View>
          {restricted ? null : (
            <Input
              value={otherName}
              onChangeText={(text) => {
                setOtherName(text);
                if (text) setSpeciesId(null);
              }}
              placeholder={t("Or type another fish")}
              accessibilityLabel={t("Another fish")}
              maxLength={80}
            />
          )}
        </View>

        <View className="gap-item">
          <Heading size="sm" className="text-muted-foreground">
            {t("Size")}
          </Heading>
          <View className="flex-row gap-item">
            <Input
              className="flex-1"
              value={length}
              onChangeText={setLength}
              placeholder={t("Length in cm")}
              accessibilityLabel={t("Length in centimetres")}
              keyboardType="decimal-pad"
            />
            <Input
              className="flex-1"
              value={weight}
              onChangeText={setWeight}
              placeholder={t("Weight in kg")}
              accessibilityLabel={t("Weight in kilograms")}
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <PhotoSlot
          title={t("Photo of the catch")}
          hint={t("Show the whole fish, ideally on a measuring board.")}
          icon="camera"
          photo={photo}
          onPick={setPhoto}
        />
        <PhotoSlot
          title={t("Proof of weight")}
          hint={t("A photo of the scale showing the weight.")}
          icon="scale"
          photo={proof}
          onPick={setProof}
        />

        <View className="gap-item">
          {error ? <Text className="text-destructive">{error}</Text> : null}
          <Button disabled={busy} onPress={() => void submit()}>
            {busy ? t("Posting…") : t("Post catch")}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
