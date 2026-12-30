import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { t, useLanguage } from "@/lib/i18n";
import { useStaffRole } from "@/lib/staff";
import { accent, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  useLanguage();
  const staff = useStaffRole();
  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarActiveTintColor: accent }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.title),
            ...("staffOnly" in tab && !staff ? { href: null } : {}),
            tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.md }} tintColor={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
