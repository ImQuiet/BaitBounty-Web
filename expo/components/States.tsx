import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { t } from "@/lib/i18n";

/** Rows of blocks in the shape of a list, shown while it loads. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View className="gap-item px-margin pt-inset" accessibilityLabel={t("Loading")}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="h-[72px] rounded-card bg-muted" />
      ))}
    </View>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View className="items-center gap-item px-margin py-group">
      <Text className="text-center text-muted-foreground">{message}</Text>
      <Button variant="tinted" onPress={onRetry}>
        {t("Try again")}
      </Button>
    </View>
  );
}
