import { Link } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chip } from "@/components/Chip";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Heading } from "@/components/Heading";
import { ScreenTitle } from "@/components/LanguageButton";
import { LoadError } from "@/components/States";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { changeAccount, findAccount, type GetAdminOverviewOutput, getAdminOverview } from "@/lib/api.gen";
import { countryName } from "@/lib/countries";
import { formatWeight } from "@/lib/format";
import { language, t, useLanguage } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { useStaffRole } from "@/lib/staff";
import { messageFor, useApi } from "@/lib/use-api";

type Account = GetAdminOverviewOutput["staff"][number];
type Duration = "24h" | "1w" | "1m" | "2m" | "1y" | "permanent";
type Role = "user" | "moderator" | "admin";

const DURATIONS: { value: Duration; label: string }[] = [
  { value: "24h", label: "24 hours" },
  { value: "1w", label: "1 week" },
  { value: "1m", label: "1 month" },
  { value: "2m", label: "2 months" },
  { value: "1y", label: "1 year" },
  { value: "permanent", label: "Permanent" },
];
const ROLE_LABEL: Record<Role, string> = { user: "No role", moderator: "Moderator", admin: "Admin" };

const roleName = (account: Account) =>
  account.isCreator ? t("Creator") : account.role === "admin" || account.role === "moderator" ? t(ROLE_LABEL[account.role]) : t("No role");

function AccountCard({ account, onChanged }: { account: Account; onChanged: (account: Account) => void }) {
  const toast = useToast();
  const [duration, setDuration] = useState<Duration | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roles = account.canSetRoles.filter((r): r is Role => r === "user" || r === "moderator" || r === "admin");

  const run = async (input: Parameters<typeof changeAccount>[0]) => {
    setBusy(true);
    setError(null);
    try {
      const { account: updated } = await changeAccount(input);
      setDuration(null);
      setRole(null);
      onChanged(updated);
      toast.show({ message: t("Account updated.") });
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-item rounded-card bg-card p-inset">
      <View className="gap-inline">
        <Heading size="md">{account.displayName}</Heading>
        <Text className="text-[15px]" selectable>
          {t("ID: {id}", { id: account.userCode })} · {roleName(account)}
          {account.isMe ? ` ${t("(you)")}` : ""}
        </Text>
        <Text variant="caption">
          {[
            countryName(account.countryCode),
            `${t("Fish caught")}: ${account.stats.catches}`,
            formatWeight(account.stats.totalKg),
            `${t("Tournaments")}: ${account.stats.tournaments}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        <Text className="text-[15px] font-semibold">
          {account.suspension
            ? account.suspension.until
              ? t("Suspended until {date}", {
                  date: new Date(account.suspension.until).toLocaleDateString(language(), { day: "numeric", month: "long", year: "numeric" }),
                })
              : t("Suspended permanently")
            : t("Not suspended")}
        </Text>
      </View>

      {account.canSuspend ? (
        <View className="gap-stack">
          <Heading size="sm" className="text-muted-foreground">
            {t("Suspend for")}
          </Heading>
          <View className="flex-row flex-wrap gap-stack">
            {DURATIONS.map((option) => (
              <Chip key={option.value} label={t(option.label)} selected={duration === option.value} onPress={() => setDuration(option.value)} />
            ))}
          </View>
          <View className="flex-row gap-stack">
            <Button
              className="flex-1"
              disabled={busy}
              onPress={() =>
                duration
                  ? void run({ userId: account.userId, action: "suspend", duration })
                  : setError(t("Choose how long the suspension lasts."))
              }
            >
              {t("Suspend")}
            </Button>
            {account.suspension ? (
              <Button variant="ghost" disabled={busy} onPress={() => void run({ userId: account.userId, action: "lift" })}>
                {t("Lift suspension")}
              </Button>
            ) : null}
          </View>
        </View>
      ) : null}

      {roles.length > 0 ? (
        <View className="gap-stack">
          <Heading size="sm" className="text-muted-foreground">
            {t("Change role to")}
          </Heading>
          <View className="flex-row flex-wrap gap-stack">
            {roles.map((option) => (
              <Chip key={option} label={t(ROLE_LABEL[option])} selected={role === option} onPress={() => setRole(option)} />
            ))}
          </View>
          <Button
            variant="tinted"
            disabled={busy}
            onPress={() => (role ? void run({ userId: account.userId, action: "role", role }) : setError(t("Choose a role first.")))}
          >
            {t("Change role")}
          </Button>
        </View>
      ) : null}

      {!account.canSuspend && roles.length === 0 ? (
        <Text variant="caption">{t("You cannot change this account.")}</Text>
      ) : null}
      {error ? <Text className="text-destructive">{error}</Text> : null}
    </View>
  );
}

/** For admins and moderators only: reports, finding an account by its ID, suspensions and roles. */
export default function AdminScreen() {
  useLanguage();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const staff = useStaffRole();
  const overview = useApi(() => (staff ? getAdminOverview() : Promise.resolve(null)), `admin:${staff}`);
  const [code, setCode] = useState("");
  const [found, setFound] = useState<Account | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const search = async () => {
    if (!code.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const { account } = await findAccount({ code: code.trim() });
      setFound(account);
      if (!account) setSearchError(t("No account has this ID."));
    } catch (caught) {
      setSearchError(messageFor(caught));
    } finally {
      setSearching(false);
    }
  };

  const changed = (account: Account) => {
    setFound(account);
    void overview.reload();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { paddingTop: insets.top + 16, paddingBottom: clearance + 24, paddingHorizontal: 20, gap: 32 }]}
      >
        <ScreenTitle title={t("Admin")} />
        {!staff ? (
          <Text className="text-center text-muted-foreground">{t("This area is for admins and moderators.")}</Text>
        ) : (
          <>
            <View className="gap-item">
              <Heading size="sm" className="text-muted-foreground">
                {t("Reports")}
              </Heading>
              <Link href="/reports" asChild>
                <Button>{t("Reports to review: {n}", { n: overview.data?.openReports ?? 0 })}</Button>
              </Link>
            </View>

            <View className="gap-item">
              <Heading size="sm" className="text-muted-foreground">
                {t("Find an account")}
              </Heading>
              <Text variant="caption">{t("Each person sees their ID on their own profile. Ask them for it.")}</Text>
              <View className="flex-row gap-stack">
                <Input
                  className="flex-1"
                  value={code}
                  onChangeText={setCode}
                  placeholder={t("Account ID")}
                  accessibilityLabel={t("Account ID")}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={20}
                  returnKeyType="search"
                  onSubmitEditing={() => void search()}
                />
                <Button disabled={searching} onPress={() => void search()}>
                  {t("Find")}
                </Button>
              </View>
              {searchError ? <Text className="text-muted-foreground">{searchError}</Text> : null}
              {found ? <AccountCard key={found.userId} account={found} onChanged={changed} /> : null}
            </View>

            <View className="gap-item">
              <Heading size="sm" className="text-muted-foreground">
                {t("Admins and moderators")}
              </Heading>
              {overview.error && !overview.data ? (
                <LoadError message={overview.error} onRetry={() => void overview.reload()} />
              ) : (
                (overview.data?.staff ?? []).map((account) => (
                  <Pressable
                    key={account.userId}
                    accessibilityRole="button"
                    onPress={() => {
                      setCode(account.userCode);
                      setFound(account);
                      setSearchError(null);
                    }}
                    className="min-h-[56px] justify-center rounded-card bg-card px-inset py-stack active:opacity-80"
                  >
                    <Text className="text-[17px] font-semibold" numberOfLines={1}>
                      {account.displayName}
                      {account.isMe ? ` ${t("(you)")}` : ""}
                    </Text>
                    <Text variant="caption" numberOfLines={1}>
                      {roleName(account)} · {t("ID: {id}", { id: account.userCode })}
                    </Text>
                  </Pressable>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
