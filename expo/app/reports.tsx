import { Image } from "expo-image";
import { useState } from "react";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chip } from "@/components/Chip";
import { Heading } from "@/components/Heading";
import { ListSkeleton, LoadError } from "@/components/States";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { decideReport, type ListReportsOutput, listReports } from "@/lib/api.gen";
import { formatLength, formatWeight } from "@/lib/format";
import { readable } from "@/lib/layout";
import { messageFor, useApi } from "@/lib/use-api";
import { t, useLanguage } from "@/lib/i18n";

type Report = ListReportsOutput["reports"][number];
type Target = "host" | "angler" | "both";
type Duration = "24h" | "1w" | "1m" | "2m" | "1y" | "permanent";

const DURATIONS: { value: Duration; label: string }[] = [
  { value: "24h", label: "24 hours" },
  { value: "1w", label: "1 week" },
  { value: "1m", label: "1 month" },
  { value: "2m", label: "2 months" },
  { value: "1y", label: "1 year" },
  { value: "permanent", label: "Permanent" },
];
const TARGETS: { value: Target; label: string }[] = [
  { value: "host", label: "Host" },
  { value: "angler", label: "Angler" },
  { value: "both", label: "Both" },
];

function ReportCard({ report, onDone }: { report: Report; onDone: (message: string) => void }) {
  const [target, setTarget] = useState<Target>("host");
  const [duration, setDuration] = useState<Duration | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const decide = async (ban: boolean) => {
    if (ban && !duration) return setError(t("Choose how long the ban lasts."));
    setBusy(true);
    setError(null);
    try {
      await decideReport(
        ban && duration ? { reportId: report.reportId, target, duration } : { reportId: report.reportId, target: "none" },
      );
      onDone(ban ? t("Ban applied and the catch no longer counts.") : t("Report dismissed."));
    } catch (caught) {
      setError(messageFor(caught));
      setBusy(false);
    }
  };

  return (
    <View className="gap-item rounded-card bg-card p-inset">
      <View className="gap-inline">
        <Heading size="md">{report.speciesName ? t(report.speciesName) : t("Catch removed by the angler")}</Heading>
        {report.lengthCm !== null && report.weightKg !== null ? (
          <Text className="text-[17px]">
            {formatLength(report.lengthCm)} · {formatWeight(report.weightKg)}
          </Text>
        ) : null}
        <Text variant="caption">{report.eventTitle || t("Event")}</Text>
      </View>
      {report.photoUrl || report.proofUrl ? (
        <View className="flex-row gap-item">
          {[
            { url: report.photoUrl, label: "The catch" },
            { url: report.proofUrl, label: "Weight proof" },
          ].map((photo) =>
            photo.url ? (
              <View key={photo.label} className="flex-1 gap-inline">
                <Image
                  source={{ uri: photo.url }}
                  accessibilityLabel={`${t(photo.label)}, ${t(report.speciesName)}, ${report.anglerName}`}
                  style={{ width: "100%", aspectRatio: 1, borderRadius: 12 }}
                  contentFit="cover"
                />
                <Text variant="caption">{t(photo.label)}</Text>
              </View>
            ) : null,
          )}
        </View>
      ) : null}
      <View className="gap-inline">
        <Text className="text-[15px]">{t("Posted by {name}", { name: report.anglerName })}</Text>
        <Text className="text-[15px]">{t("Approved by host {name}", { name: report.hostName || "?" })}</Text>
        <Text variant="caption">
          {t("Reports: {n}", { n: report.reportCount })}
        </Text>
      </View>

      <View className="gap-stack">
        <Heading size="sm" className="text-muted-foreground">
          {t("Who to ban")}
        </Heading>
        <View className="flex-row flex-wrap gap-stack">
          {TARGETS.map((option) => (
            <Chip key={option.value} label={t(option.label)} selected={target === option.value} onPress={() => setTarget(option.value)} />
          ))}
        </View>
      </View>
      <View className="gap-stack">
        <Heading size="sm" className="text-muted-foreground">
          {t("For how long")}
        </Heading>
        <View className="flex-row flex-wrap gap-stack">
          {DURATIONS.map((option) => (
            <Chip
              key={option.value}
              label={t(option.label)}
              selected={duration === option.value}
              onPress={() => setDuration(option.value)}
            />
          ))}
        </View>
      </View>
      {error ? <Text className="text-destructive">{error}</Text> : null}
      <View className="flex-row gap-stack">
        <Button className="flex-1" disabled={busy} onPress={() => void decide(true)}>
          {t("Apply ban")}
        </Button>
        <Button variant="ghost" disabled={busy} onPress={() => void decide(false)}>
          {t("Dismiss")}
        </Button>
      </View>
    </View>
  );
}

/** The owner's list of catches reported as fake, with the ban to give for each. */
export default function ReportsScreen() {
  useLanguage();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { data, error, loading, reload } = useApi(listReports, "reports");

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={data?.reports ?? []}
      keyExtractor={(report) => report.reportId}
      contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32, gap: 12 }]}
      renderItem={({ item }) => (
        <ReportCard
          report={item}
          onDone={(message) => {
            toast.show({ message });
            void reload();
          }}
        />
      )}
      ListEmptyComponent={
        loading ? (
          <ListSkeleton rows={2} />
        ) : error ? (
          <LoadError message={error} onRetry={() => void reload()} />
        ) : (
          <Text className="py-group text-center text-muted-foreground">
            {t("No reports are waiting. Catches reported as fake show up here.")}
          </Text>
        )
      }
    />
  );
}
