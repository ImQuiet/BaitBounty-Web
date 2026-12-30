import { ScrollView, Share, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { t, useLanguage } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { isBackendAvailable, apiBaseUrl } from "@/lib/lovable-api";

/** A QR code and a share button that lead to the BaitBounty invite page. */
export default function InviteScreen() {
  useLanguage();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const link = isBackendAvailable() ? `${apiBaseUrl()}/invite` : null;

  const share = () => {
    if (!link) return;
    Share.share({ message: `${t("Join me on BaitBounty, the fishing tournament app:")} ${link}` }).catch(() =>
      toast.show({ message: t("The link could not be shared. Scan the code instead.") }),
    );
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32, gap: 32, alignItems: "center" }]}
    >
      {link ? (
        <>
          {/* A QR code is read reliably only as dark squares on white, in light and dark mode alike. */}
          <View accessible accessibilityLabel={t("Invite anglers")} className="rounded-card bg-white p-inset">
            <QRCode value={link} size={232} color="black" backgroundColor="white" />
          </View>
          <Text className="text-center text-[17px] leading-[22px]">
            {t("Scan this code with a phone camera to get BaitBounty.")}
          </Text>
          <Button className="self-stretch" onPress={share}>
            {t("Share the link")}
          </Button>
        </>
      ) : (
        <Text className="text-center text-muted-foreground">
          {t("The invite link is not available in this version of the app.")}
        </Text>
      )}
    </ScrollView>
  );
}
