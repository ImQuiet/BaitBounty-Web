import { useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";

import { Icon } from "@/components/Icon";
import { Text } from "@/components/ui/Text";
import { LANGUAGES, setLanguage, t, useLanguage } from "@/lib/i18n";
import { useThemeColors } from "@/lib/theme";

/** The small globe at the top of a screen: shows the language in use and opens the list to change it. */
export function LanguageButton() {
  const current = useLanguage();
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("Language")}
        onPress={() => setOpen(true)}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-70"
      >
        <View className="flex-row items-center gap-inline rounded-full bg-secondary px-stack py-inline">
          <Icon name="globe" size={14} color={colors.foreground} />
          <Text className="text-[13px] font-semibold uppercase">{current}</Text>
        </View>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          accessibilityLabel={t("Close")}
          onPress={() => setOpen(false)}
          className="flex-1 items-center justify-center bg-black/50 p-margin"
        >
          <View className="max-h-[80%] w-full max-w-[320px] overflow-hidden rounded-card bg-card">
            <ScrollView>
              {LANGUAGES.map((option) => (
                <Pressable
                  key={option.code}
                  accessibilityRole="button"
                  accessibilityState={{ selected: option.code === current }}
                  onPress={() => {
                    setLanguage(option.code);
                    setOpen(false);
                  }}
                  className="min-h-[48px] flex-row items-center gap-item px-inset active:bg-secondary"
                >
                  <Text className="flex-1 text-[17px]">{option.name}</Text>
                  {option.code === current ? <Icon name="check" size={18} color={colors.primary} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

/** A tab screen's title with the language button at its end. */
export function ScreenTitle({ title }: { title: string }) {
  return (
    <View className="flex-row items-center gap-item">
      <View className="flex-1">
        <Text accessibilityRole="header" className="text-[34px] uppercase leading-[40px]" style={{ fontFamily: "BarlowCondensed_700Bold", letterSpacing: 0.5 }}>
          {title}
        </Text>
      </View>
      <LanguageButton />
    </View>
  );
}
