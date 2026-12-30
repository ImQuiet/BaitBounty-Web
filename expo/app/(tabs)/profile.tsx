import { Link } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Heading } from "@/components/Heading";
import { ScreenTitle } from "@/components/LanguageButton";
import { ProfileBody } from "@/components/ProfileBody";
import { LoadError } from "@/components/States";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { getMyProfile } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { LovableAuthError, signIn, signOut, signUp, useLovableSession } from "@/lib/lovable-auth-phone";
import { useThemeColors } from "@/lib/theme";
import { useApi } from "@/lib/use-api";
import { t, useLanguage } from "@/lib/i18n";
import { sampled } from "@/lib/sample-data";

const ISSUER = (process.env.EXPO_PUBLIC_LOVABLE_AUTH_ISSUER ?? "").replace(/\/+$/, "");

function authMessage(error: unknown): string {
  if (!(error instanceof LovableAuthError)) return t("Something went wrong. Try again.");
  switch (error.code) {
    case "web_preview":
      return t("Your browser blocked the sign-in window. Allow pop-ups, then try again.");
    case "native_module_missing":
      return t("This version of the app is older than sign-in. Install the latest version, then try again.");
    case "not_configured":
      return t("Sign-in is not set up in this version of the app.");
    case "network":
      return t("Could not reach the sign-in service. Check your connection, then try again.");
    default:
      return t("Sign-in did not complete. Try again.");
  }
}

function SignedIn({ name }: { name: string | undefined }) {
  const { data, error, loading, reload } = useApi(() => sampled("getMyProfile", getMyProfile)(name ? { fallbackName: name } : {}), "me");
  const [accountURL, setAccountURL] = useState<string | null>(null);
  useEffect(() => {
    if (!ISSUER) return;
    fetch(`${ISSUER}/.well-known/openid-configuration`)
      .then((response) => response.json())
      .then((discovery: { account_endpoint?: unknown }) =>
        setAccountURL(typeof discovery.account_endpoint === "string" ? discovery.account_endpoint : null),
      )
      .catch(() => setAccountURL(null));
  }, []);

  return (
    <View className="gap-group">
      {data ? (
        <ProfileBody profile={data} />
      ) : loading ? (
        <View className="gap-item">
          <View className="h-[84px] rounded-card bg-muted" />
          <View className="h-[120px] rounded-card bg-muted" />
        </View>
      ) : (
        <LoadError message={error ?? t("Your profile could not be loaded.")} onRetry={() => void reload()} />
      )}
      <View className="gap-item">
        {data ? (
          <Link href="/profile-edit" asChild>
            <Button>{t("Edit profile")}</Button>
          </Link>
        ) : null}
        {accountURL ? (
          <Button variant="tinted" onPress={() => void WebBrowser.openBrowserAsync(accountURL)}>
            {t("Manage account")}
          </Button>
        ) : null}
        <Button variant="ghost" onPress={() => void signOut()}>
          {t("Sign out")}
        </Button>
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  useLanguage();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const colors = useThemeColors();
  const session = useLovableSession();
  const account = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const shownError = error ?? (session.status === "loading" ? null : session.error);

  const run = (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    action()
      .catch((caught: unknown) => setError(caught))
      .finally(() => setBusy(false));
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[readable, { paddingTop: insets.top + 16, paddingBottom: clearance + 24, paddingHorizontal: 20, gap: 32 }]}
    >
      <ScreenTitle title={t("Profile")} />
      {session.status === "loading" && !account.signedIn ? (
        <ActivityIndicator color={colors.primary} />
      ) : account.signedIn ? (
        <SignedIn name={account.displayName} />
      ) : (
        <View className="gap-group">
          <View className="gap-stack rounded-card bg-panel p-inset">
            <Heading size="lg" className="text-panel-foreground">
              {t("Fish. Photograph. Release. Win BaitBucks.")}
            </Heading>
            <Text className="text-panel-foreground/80">
              {t("Sign in to join events, post your catches and build your angler profile. You can look around without an account.")}
            </Text>
          </View>
          <View className="gap-item">
            <Button disabled={busy} onPress={() => run(signIn)}>
              {t("Sign in")}
            </Button>
            <Button variant="tinted" disabled={busy} onPress={() => run(signUp)}>
              {t("Create account")}
            </Button>
          </View>
        </View>
      )}
      {shownError ? <Text className="text-center text-destructive">{authMessage(shownError)}</Text> : null}
      <Link href="/invite" asChild>
        <Button variant="tinted">{t("Invite anglers")}</Button>
      </Link>
      <Link href="/privacy" asChild>
        <Pressable accessibilityRole="link" className="min-h-[44px] items-center justify-center active:opacity-70">
          <Text variant="caption">{t("Privacy policy")}</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}
