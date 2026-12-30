import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native";
import { t, useLanguage } from "@/lib/i18n";
import { useStaffRole } from "@/lib/staff";
import { accent, accentTint, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  useLanguage();
  const platform = usePlatformTabsOptions();
  const staff = useStaffRole();
  return (
    <NativeTabs {...platform} tintColor={accent} indicatorColor={accentTint} labelVisibilityMode="labeled">
      {tabs
        .filter((tab) => !("staffOnly" in tab) || staff)
        .map((tab) => (
          <NativeTabs.Trigger key={tab.name} name={tab.name}>
            <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
            <NativeTabs.Trigger.Label>{t(tab.title)}</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
        ))}
    </NativeTabs>
  );
}
