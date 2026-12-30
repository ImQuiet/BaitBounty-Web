import { type AndroidSymbol, type SFSymbol, SymbolView } from "expo-symbols";
import type { ColorValue } from "react-native";

// SF Symbol on iPhone, Material Symbol on Android and in Quick view.
const names = {
  fish: ["fish", "phishing"],
  pin: ["mappin", "location_on"],
  plus: ["plus", "add"],
  minus: ["minus", "remove"],
  trophy: ["trophy", "emoji_events"],
  clock: ["clock", "schedule"],
  people: ["person.2", "group"],
  coin: ["dollarsign.circle", "paid"],
  camera: ["camera", "photo_camera"],
  photo: ["photo", "image"],
  flag: ["flag", "flag"],
  chevron: ["chevron.right", "chevron_right"],
  down: ["chevron.down", "expand_more"],
  ruler: ["ruler", "straighten"],
  scale: ["scalemass", "scale"],
  check: ["checkmark", "check"],
  search: ["magnifyingglass", "search"],
  person: ["person", "person"],
  wallet: ["creditcard", "account_balance_wallet"],
  globe: ["globe", "public"],
  water: ["drop", "water_drop"],
} as const satisfies Record<string, readonly [string, string]>;

export type IconName = keyof typeof names;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: ColorValue }) {
  const [sf, md] = names[name];
  return (
    <SymbolView
      name={{ ios: sf as SFSymbol, android: md as AndroidSymbol, web: md as AndroidSymbol }}
      size={size}
      tintColor={color}
    />
  );
}
