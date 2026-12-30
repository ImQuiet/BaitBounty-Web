import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { speciesLine } from "@/components/EventCard";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Heading } from "@/components/Heading";
import { Icon } from "@/components/Icon";
import { LanguageButton } from "@/components/LanguageButton";
import { type MapViewState, SatelliteMap } from "@/components/SatelliteMap";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { joinEvent, listEvents } from "@/lib/api.gen";
import { anglerCount, eventStatus } from "@/lib/event-text";
import { tick } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";
import { messageFor, useApi } from "@/lib/use-api";

import logo from "../../assets/logo.png";
import { t, useLanguage } from "@/lib/i18n";
import { sampled } from "@/lib/sample-data";

export default function MapScreen() {
  useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const clearance = useTabBarClearance();
  const account = useAccount();
  const { data, error, loading, reload, setData } = useApi(sampled("listEvents", listEvents), account.signedIn ? "in" : "out");
  const events = useMemo(() => (data?.events ?? []).filter((e) => !e.ended), [data]);

  const [view, setView] = useState<MapViewState>({ lat: 30, lng: 0, zoom: 2 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const selected = events.find((e) => e.id === selectedId) ?? null;

  // The first time events arrive, open on one of them so the map starts somewhere real.
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const first = events.find((e) => e.joined) ?? events[0];
    if (opened || !first) return;
    setOpened(true);
    setSelectedId(first.id);
    setView({ lat: first.latitude, lng: first.longitude, zoom: 9 });
  }, [events, opened]);

  const select = (id: string) => {
    const event = events.find((e) => e.id === id);
    if (!event) return;
    setPlacing(false);
    setJoinError(null);
    setSelectedId(id);
    setView((v) => ({ lat: event.latitude, lng: event.longitude, zoom: Math.max(v.zoom, 7) }));
  };

  const join = async () => {
    if (!selected || !account.requireAccount("Sign in to join events")) return;
    setBusy(true);
    setJoinError(null);
    try {
      const updated = await joinEvent({ id: selected.id, ...(account.displayName ? { name: account.displayName } : {}) });
      if (data) setData({ events: data.events.map((e) => (e.id === updated.id ? updated : e)) });
    } catch (caught) {
      setJoinError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  };

  const startHosting = (at?: { lat: number; lng: number }) => {
    if (!account.requireAccount("Sign in to host an event")) return;
    setSelectedId(null);
    setPlacing(true);
    // Holding a place puts the pin right there; the Host button keeps the map where it is.
    if (at) {
      tick();
      setView((v) => ({ ...v, lat: at.lat, lng: at.lng }));
    }
  };

  const bottom = Platform.OS === "ios" ? insets.bottom + 64 : Platform.OS === "web" ? clearance + 8 : 12;

  return (
    <View className="flex-1 bg-panel">
      <SatelliteMap
        view={view}
        onViewChange={setView}
        markers={events.map((e) => ({ id: e.id, lat: e.latitude, lng: e.longitude, label: e.title }))}
        selectedId={selectedId}
        onSelect={select}
        crosshair={placing}
        {...(placing ? { onTap: (lat: number, lng: number) => setView((v) => ({ ...v, lat, lng })) } : {})}
        onHold={(lat, lng) => startHosting({ lat, lng })}
        controlsTop={insets.top + 68}
      />

      <View
        pointerEvents="box-none"
        className="absolute left-0 right-0 flex-row items-center justify-between px-inset"
        style={{ top: insets.top + 8 }}
      >
        <View className="flex-row items-center gap-stack">
          <View className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-background">
            <Image source={logo} accessibilityLabel="BaitBounty" style={{ width: 32, height: 32 }} resizeMode="contain" />
          </View>
          <View className="rounded-full bg-background">
            <LanguageButton />
          </View>
        </View>
        {placing ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={() => startHosting()}
            className="min-h-[44px] flex-row items-center gap-[4px] rounded-full bg-primary px-[12px] active:opacity-80"
          >
            <Icon name="plus" size={14} color={colors.primaryForeground} />
            <Text className="text-[13px] font-semibold text-primary-foreground">{t("Host event")}</Text>
          </Pressable>
        )}
      </View>

      <View className="absolute left-item right-item" style={{ bottom }}>
        {placing ? (
          <View className="gap-item rounded-card bg-panel p-inset">
            <Heading size="md" className="text-panel-foreground">
              {t("Pin your fishing spot")}
            </Heading>
            <Text className="text-panel-foreground/80">
              {t("Drag the map, or tap a place, until the pin points at the water. Pinch or use + and − to zoom in.")}
            </Text>
            <Text className="text-[13px] text-panel-foreground/70">
              {t("Pinned at {lat}, {lng}", { lat: view.lat.toFixed(4), lng: view.lng.toFixed(4) })}
            </Text>
            <View className="flex-row gap-item">
              <Pressable
                accessibilityRole="button"
                onPress={() => setPlacing(false)}
                className="min-h-[48px] flex-1 items-center justify-center rounded-control bg-white/10 active:opacity-80"
              >
                <Text className="font-semibold text-panel-foreground">{t("Cancel")}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setPlacing(false);
                  router.push({
                    pathname: "/event/new",
                    params: { lat: view.lat.toFixed(5), lng: view.lng.toFixed(5) },
                  });
                }}
                className="min-h-[48px] flex-[2] items-center justify-center rounded-control bg-primary active:opacity-80"
              >
                <Text className="font-semibold text-primary-foreground">{t("Pin this place")}</Text>
              </Pressable>
            </View>
          </View>
        ) : selected ? (
          <View className="gap-item rounded-card bg-panel p-inset">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Open {title}", { title: selected.title })}
              onPress={() => router.push({ pathname: "/event/[id]", params: { id: selected.id } })}
              className="gap-stack active:opacity-80"
            >
              <View className="flex-row items-center gap-stack">
                <Heading size="lg" className="flex-1 text-panel-foreground" numberOfLines={2}>
                  {selected.title}
                </Heading>
                <Icon name="chevron" size={22} color={colors.panelForeground} />
              </View>
              <Text className="text-[15px] text-panel-foreground/80">
                {t("Catch-Photo-Release")} · {speciesLine(selected)}
              </Text>
              <View className="flex-row items-center gap-inset">
                <View className="flex-row items-center gap-inline">
                  <Icon name="clock" size={16} color={colors.primary} />
                  <Text className="text-[15px] text-panel-foreground">{eventStatus(selected)}</Text>
                </View>
                <View className="flex-row items-center gap-inline">
                  <Icon name="people" size={16} color={colors.primary} />
                  <Text className="text-[15px] text-panel-foreground">
                    {anglerCount(selected.participantCount)}
                  </Text>
                </View>
                <View className="flex-row items-center gap-inline">
                  <Icon name="coin" size={16} color={colors.primary} />
                  <Text className="text-[15px] font-semibold text-panel-foreground">{selected.prizePool} BaitBucks</Text>
                </View>
              </View>
            </Pressable>
            {joinError ? <Text className="text-[15px] text-panel-foreground">{joinError}</Text> : null}
            {selected.joined ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: "/event/[id]", params: { id: selected.id } })}
                className="min-h-[48px] items-center justify-center rounded-control bg-white/10 active:opacity-80"
              >
                <Text className="font-semibold text-panel-foreground">{t("You're in · Open event")}</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={join}
                className="min-h-[48px] items-center justify-center rounded-control bg-primary active:opacity-80"
              >
                {busy ? (
                  <ActivityIndicator color={colors.primaryForeground} />
                ) : (
                  <Text className="font-semibold text-primary-foreground">{t("Join event")}</Text>
                )}
              </Pressable>
            )}
          </View>
        ) : (
          <View className="gap-stack rounded-card bg-panel p-inset">
            {loading ? (
              <Text className="text-panel-foreground">{t("Finding events…")}</Text>
            ) : error ? (
              <>
                <Text className="text-panel-foreground">{error}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void reload()}
                  className="min-h-[44px] items-center justify-center rounded-control bg-white/10 active:opacity-80"
                >
                  <Text className="font-semibold text-panel-foreground">{t("Try again")}</Text>
                </Pressable>
              </>
            ) : (
              <Text className="text-panel-foreground">
                {events.length === 0
                  ? t("No events are running yet. Press and hold a place on the map to host the first one.")
                  : t("Tap an orange mark to see its event, or press and hold a place to host one there.")}
              </Text>
            )}
          </View>
        )}
      </View>
    </View>
  );
}
