import { useState } from "react";
import { View } from "react-native";

import { Chip } from "@/components/Chip";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { countries, countryName, deviceCountry } from "@/lib/countries";
import { t } from "@/lib/i18n";

/** Picks one country: type a few letters, then tap a match. */
export function CountryField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const local = deviceCountry();
  const matches = needle
    ? countries.filter((c) => c.name.toLowerCase().includes(needle)).slice(0, 6)
    : countries.filter((c) => c.code === local);

  if (value) {
    return (
      <View className="min-h-[44px] flex-row items-center gap-item rounded-control bg-input pl-4">
        <Text className="flex-1 text-[17px]">{countryName(value) || value}</Text>
        <Button variant="ghost" accessibilityLabel={t("Change country")} onPress={() => onChange("")}>
          {t("Change")}
        </Button>
      </View>
    );
  }
  return (
    <View className="gap-stack">
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder={t("Search country")}
        accessibilityLabel={t("Search country")}
        autoCorrect={false}
        autoCapitalize="words"
      />
      {matches.length > 0 ? (
        <View className="flex-row flex-wrap gap-stack">
          {matches.map((c) => (
            <Chip
              key={c.code}
              label={c.name}
              selected={false}
              onPress={() => {
                setQuery("");
                onChange(c.code);
              }}
            />
          ))}
        </View>
      ) : needle ? (
        <Text variant="caption">{t("No country matches “{query}”.", { query: query.trim() })}</Text>
      ) : null}
    </View>
  );
}
