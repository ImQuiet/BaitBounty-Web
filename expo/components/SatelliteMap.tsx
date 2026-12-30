import { Image } from "expo-image";
import { useMemo, useRef, useState } from "react";
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View, type ViewInstance } from "react-native";
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useLongPressGesture,
  useTapGesture,
} from "react-native-gesture-handler";

import { Icon } from "@/components/Icon";
import { useWheelZoom } from "@/lib/map-wheel";
import { useThemeColors } from "@/lib/theme";

const TILE = 256;
const MIN_ZOOM = 2;
const MAX_ZOOM = 17;

export type MapViewState = { lat: number; lng: number; zoom: number };
export type MapMarker = { id: string; lat: number; lng: number; label: string };

function project(lat: number, lng: number, zoom: number) {
  const scale = TILE * 2 ** zoom;
  const sin = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale };
}

function unproject(x: number, y: number, zoom: number) {
  const scale = TILE * 2 ** zoom;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lng = (((x / scale) * 360 - 180 + 540) % 360) - 180;
  return { lat: (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))), lng };
}

// The name layer is drawn up to this zoom; one level closer it is shown enlarged, and closer still it is hidden.
const NAMES_ZOOM = 14;

type MapTile = { key: string; uri: string; left: number; top: number; side: number };

/** The tiles of one Esri layer, taken at `tileZoom`, that cover the screen when the map is at `viewZoom`. */
function tileGrid(
  layer: string,
  tileZoom: number,
  viewZoom: number,
  left: number,
  top: number,
  size: { width: number; height: number },
): MapTile[] {
  if (size.width === 0) return [];
  const side = TILE * 2 ** (viewZoom - tileZoom);
  const count = 2 ** tileZoom;
  const out: MapTile[] = [];
  for (let ty = Math.max(0, Math.floor(top / side)); ty <= Math.min(count - 1, Math.floor((top + size.height) / side)); ty++) {
    for (let tx = Math.floor(left / side); tx <= Math.floor((left + size.width) / side); tx++) {
      const x = ((tx % count) + count) % count;
      out.push({
        key: `${layer}/${tileZoom}/${tx}/${ty}`,
        uri: `https://server.arcgisonline.com/ArcGIS/rest/services/${layer}/MapServer/tile/${tileZoom}/${ty}/${x}`,
        left: tx * side - left,
        top: ty * side - top,
        side,
      });
    }
  }
  return out;
}

const clampZoom = (zoom: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));

/** A satellite map of the world: drag to move; pinch, scroll or use the buttons to zoom; tap a marker to select it. */
export function SatelliteMap({
  view,
  onViewChange,
  markers,
  selectedId,
  onSelect,
  crosshair,
  controlsTop,
  onTap,
  onHold,
}: {
  view: MapViewState;
  onViewChange: (view: MapViewState) => void;
  markers: MapMarker[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  crosshair: boolean;
  controlsTop: number;
  /** Called with the place that was tapped; leave out to ignore single taps. */
  onTap?: (lat: number, lng: number) => void;
  /** Called with the place that was pressed and held; leave out to ignore long presses. */
  onHold?: (lat: number, lng: number) => void;
}) {
  const colors = useThemeColors();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [pinch, setPinch] = useState(1);
  const surface = useRef<ViewInstance>(null);
  const center = project(view.lat, view.lng, view.zoom);
  const left = center.x - size.width / 2;
  const top = center.y - size.height / 2;

  const tiles = useMemo(
    () => tileGrid("World_Imagery", view.zoom, view.zoom, left, top, size),
    [left, top, size, view.zoom],
  );

  // Names of oceans, lakes, rivers and ponds (with towns and borders), drawn over the satellite picture.
  const names = useMemo(
    () =>
      view.zoom > NAMES_ZOOM + 1
        ? []
        : tileGrid("Reference/World_Boundaries_and_Places", Math.min(view.zoom, NAMES_ZOOM), view.zoom, left, top, size),
    [left, top, size, view.zoom],
  );

  const zoomBy = (delta: number) => {
    const zoom = clampZoom(view.zoom + delta);
    if (zoom !== view.zoom) onViewChange({ ...view, zoom });
  };

  // Zooms one level in or out while keeping the place under (x, y) where it is.
  const zoomAt = (delta: number, x: number, y: number) => {
    const zoom = clampZoom(view.zoom + delta);
    if (zoom === view.zoom || size.width === 0) return;
    const place = unproject(left + x, top + y, view.zoom);
    const point = project(place.lat, place.lng, zoom);
    const next = unproject(point.x - (x - size.width / 2), point.y - (y - size.height / 2), zoom);
    onViewChange({ zoom, lat: Math.max(-85, Math.min(85, next.lat)), lng: next.lng });
  };
  useWheelZoom(surface, zoomAt);

  const pan = usePanGesture({
    runOnJS: true,
    maxPointers: 1,
    minDistance: 4,
    onUpdate: (event) => {
      const next = unproject(center.x - event.changeX, center.y - event.changeY, view.zoom);
      onViewChange({ ...view, lat: Math.max(-85, Math.min(85, next.lat)), lng: next.lng });
    },
  });
  const pinching = usePinchGesture({
    runOnJS: true,
    onUpdate: (event) => setPinch(event.scale),
    onDeactivate: (event) => {
      setPinch(1);
      zoomBy(Math.round(Math.log2(Math.max(0.01, event.scale))));
    },
    onFinalize: () => setPinch(1),
  });
  const doubleTap = useTapGesture({
    runOnJS: true,
    numberOfTaps: 2,
    onDeactivate: (event) => {
      if (!event.canceled) zoomAt(1, event.x, event.y);
    },
  });
  const singleTap = useTapGesture({
    runOnJS: true,
    enabled: !!onTap,
    onDeactivate: (event) => {
      if (event.canceled) return;
      const place = unproject(left + event.x, top + event.y, view.zoom);
      onTap?.(Math.max(-85, Math.min(85, place.lat)), place.lng);
    },
  });
  const hold = useLongPressGesture({
    runOnJS: true,
    enabled: !!onHold,
    minDuration: 500,
    maxDistance: 10,
    onActivate: (event) => {
      const place = unproject(left + event.x, top + event.y, view.zoom);
      onHold?.(Math.max(-85, Math.min(85, place.lat)), place.lng);
    },
  });
  const taps = useExclusiveGestures(doubleTap, singleTap);
  const gesture = useSimultaneousGestures(pan, pinching, taps, hold);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width, height });
  };

  return (
    <View className="flex-1 overflow-hidden bg-panel" onLayout={onLayout}>
      <GestureDetector gesture={gesture}>
        <View ref={surface} style={{ flex: 1, transform: [{ scale: pinch }] }} accessibilityLabel="Satellite map">
          {/* Tiles take no touches or mouse drags of their own, so a drag always moves the map. */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {[...tiles, ...names].map((tile) => (
            <Image
              key={tile.key}
              source={{ uri: tile.uri }}
              cachePolicy="disk"
              style={{ position: "absolute", left: tile.left, top: tile.top, width: tile.side, height: tile.side }}
            />
          ))}
          </View>
          {markers.map((marker) => {
            const point = project(marker.lat, marker.lng, view.zoom);
            const selected = marker.id === selectedId;
            const dot = selected ? 34 : 26;
            return (
              <Pressable
                key={marker.id}
                accessibilityRole="button"
                accessibilityLabel={`Event: ${marker.label}`}
                accessibilityState={{ selected }}
                onPress={() => onSelect(marker.id)}
                className="absolute h-[48px] w-[48px] items-center justify-center"
                style={{ left: point.x - left - 24, top: point.y - top - 24, zIndex: selected ? 2 : 1 }}
              >
                <View
                  className="items-center justify-center border-[3px] border-white bg-primary"
                  style={{ width: dot, height: dot, borderRadius: dot / 2 }}
                >
                  <View className="h-[8px] w-[8px] rounded-full bg-white" />
                </View>
              </Pressable>
            );
          })}
        </View>
      </GestureDetector>

      {crosshair ? (
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          {/* The pin's tip rests on the exact centre of the map: that is the place being picked. */}
          <View className="items-center" style={{ marginBottom: 74 }}>
            <View className="h-[52px] w-[52px] items-center justify-center rounded-full border-[3px] border-white bg-primary">
              <Icon name="pin" size={28} color={colors.primaryForeground} />
            </View>
            <View className="h-[14px] w-[4px] bg-white" />
            <View className="h-[8px] w-[8px] rounded-full bg-white" />
          </View>
        </View>
      ) : null}

      <View className="absolute right-inset gap-stack" style={{ top: controlsTop }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Zoom in"
          onPress={() => zoomBy(1)}
          className="h-[44px] w-[44px] items-center justify-center rounded-control bg-panel active:opacity-80"
        >
          <Icon name="plus" size={22} color={colors.panelForeground} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Zoom out"
          onPress={() => zoomBy(-1)}
          className="h-[44px] w-[44px] items-center justify-center rounded-control bg-panel active:opacity-80"
        >
          <Icon name="minus" size={22} color={colors.panelForeground} />
        </Pressable>
      </View>

      <Text className="absolute bottom-inline left-stack text-[11px] text-white/80">
        © Esri, HERE, Garmin, OpenStreetMap contributors
      </Text>
    </View>
  );
}
