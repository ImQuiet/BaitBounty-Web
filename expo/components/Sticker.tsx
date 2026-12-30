import { LinearGradient } from "expo-linear-gradient";
import { useEffect } from "react";
import { Image, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import bronze from "../assets/stickers/bronze.png";
import diamond from "../assets/stickers/diamond.png";
import freshwater from "../assets/stickers/freshwater.png";
import gold from "../assets/stickers/gold.png";
import saltwater from "../assets/stickers/saltwater.png";
import silver from "../assets/stickers/silver.png";
import { useReduceMotion } from "@/lib/motion";
import { t } from "@/lib/i18n";

export type StickerKind = "gold" | "silver" | "bronze" | "diamond" | "saltwater" | "freshwater";

const art = { gold, silver, bronze, diamond, saltwater, freshwater };
const names: Record<StickerKind, string> = {
  gold: "Gold fish sticker, 1st place",
  silver: "Silver fish sticker, 2nd place",
  bronze: "Bronze fish sticker, 3rd place",
  diamond: "Diamond fish sticker, five 1st places",
  saltwater: "Saltwater fisherman sticker, ten saltwater tournaments",
  freshwater: "Freshwater fisherman sticker, ten freshwater tournaments",
};

export const stickerForPlace = (place: number): StickerKind | null =>
  place === 1 ? "gold" : place === 2 ? "silver" : place === 3 ? "bronze" : null;

/** A winner's fish sticker. A band of light sweeps across it every few seconds. */
export function Sticker({ kind, size = 64, shine = true }: { kind: StickerKind; size?: number; shine?: boolean }) {
  const reduce = useReduceMotion();
  const sweep = useSharedValue(0);
  const animate = shine && !reduce;

  useEffect(() => {
    if (!animate) return;
    sweep.value = 0;
    sweep.value = withRepeat(
      withSequence(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) }), withDelay(2200, withTiming(1, { duration: 0 }))),
      -1,
      false,
    );
    return () => cancelAnimation(sweep);
  }, [animate, sweep]);

  const band = useAnimatedStyle(() => ({
    transform: [{ translateX: -size + sweep.value * size * 2 }, { rotate: "20deg" }],
  }));

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={t(names[kind])}
      style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden" }}
    >
      <Image source={art[kind]} style={{ width: size, height: size }} resizeMode="cover" />
      {animate ? (
        <Animated.View pointerEvents="none" style={[{ position: "absolute", top: -size * 0.25, left: 0, width: size, height: size * 1.5 }, band]}>
          <LinearGradient
            colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.75)", "rgba(255,255,255,0)"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ flex: 1, marginHorizontal: size * 0.3 }}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}
