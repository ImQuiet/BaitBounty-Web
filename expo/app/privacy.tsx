import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Heading } from "@/components/Heading";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { t, useLanguage } from "@/lib/i18n";

const SECTIONS = [
  {
    title: "What we keep",
    body: "Your sign-in details (email and name), the profile you write and the country you choose, the events you host or join, the BaitBucks and stickers you win, the catches you post with their photos, lengths and weights, and any suspension of your account.",
  },
  {
    title: "Who can see it",
    body: "Your profile, country, statistics, stickers and approved catches with their photos are visible to signed-in anglers. Catches waiting for approval are seen by you and the event host. Your BaitBucks is private: only you can see it. Your email address is never shown.",
  },
  {
    title: "Photos and camera",
    body: "The camera and photo library are opened only when you choose to add a photo. Only the photos you pick are uploaded.",
  },
  {
    title: "Reports and blocks",
    body: "You can report an approved catch or block an angler. A report, with the catch, its photos and the names of the angler and the host who approved it, is sent to the BaitBounty team, who can suspend an account for 24 hours, 1 week, 1 month, 2 months, 1 year or permanently. Blocks are private to you.",
  },
  {
    title: "Deleting your account",
    body: "Open Profile, then Manage account, to delete your account. Ask us if you also want your profile and catches removed.",
  },
];

export default function PrivacyScreen() {
  useLanguage();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32, gap: 32 }]}
    >
      {SECTIONS.map((section) => (
        <View key={t(section.title)} className="gap-inline">
          <Heading size="sm" className="text-muted-foreground">
            {t(section.title)}
          </Heading>
          <Text className="text-[17px] leading-[22px]">{t(section.body)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
