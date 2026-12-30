import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProfileBody } from "@/components/ProfileBody";
import { ListSkeleton, LoadError } from "@/components/States";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/account";
import { blockUser, getProfile, unblockUser } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { messageFor, useApi } from "@/lib/use-api";
import { t, useLanguage } from "@/lib/i18n";

export default function AnglerScreen() {
  useLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const account = useAccount();
  const router = useRouter();
  const { data, error, loading, reload, setData } = useApi(
    () => (account.signedIn ? getProfile({ id }) : Promise.resolve(null)),
    `${id}:${account.signedIn}`,
  );
  const [busy, setBusy] = useState(false);

  if (!account.signedIn && !account.loading) {
    return (
      <View className="flex-1 items-center gap-item bg-background px-margin py-group">
        <Text className="text-center text-muted-foreground">{t("Sign in to see angler profiles.")}</Text>
        <Button onPress={() => router.navigate("/profile")}>{t("Sign in")}</Button>
      </View>
    );
  }

  if (!data) {
    return (
      <View className="flex-1 bg-background">
        {loading ? <ListSkeleton /> : <LoadError message={error ?? t("This angler could not be loaded.")} onRetry={() => void reload()} />}
      </View>
    );
  }

  const setBlocked = async (blocked: boolean) => {
    if (!account.requireAccount("Sign in to block anglers")) return;
    setBusy(true);
    // Shown at once; put back if the request fails.
    setData({ ...data, blocked });
    try {
      await (blocked ? blockUser({ userId: id }) : unblockUser({ userId: id }));
      if (blocked) {
        toast.show({
          message: t("{name} is blocked. Their catches are hidden from you.", { name: data.displayName }),
          action: { label: t("Undo"), onPress: () => void setBlocked(false) },
        });
      }
    } catch (caught) {
      setData({ ...data, blocked: !blocked });
      toast.show({ message: messageFor(caught) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32, gap: 32 }]}
    >
      <ProfileBody profile={data} />
      {data.isMe ? null : (
        <View className="gap-stack">
          <Button variant="ghost" disabled={busy} onPress={() => void setBlocked(!data.blocked)}>
            {data.blocked ? t("Unblock this angler") : t("Block this angler")}
          </Button>
          {data.blocked ? <Text variant="caption" className="text-center">{t("Their catches are hidden from you.")}</Text> : null}
        </View>
      )}
    </ScrollView>
  );
}
