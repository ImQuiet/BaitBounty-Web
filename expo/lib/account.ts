import { useRouter } from "expo-router";
import { useCallback } from "react";

import { useToast } from "@/components/ui/Toast";

import { t } from "./i18n";
import { useLovableSession } from "./lovable-auth-phone";
import { sampleUser, useSampleData } from "./sample-data";

/** Returns the signed-in user, and a check that points signed-out people to the Profile tab. */
export function useAccount() {
  const session = useLovableSession();
  const router = useRouter();
  const toast = useToast();
  // In sample-data mode (store screenshots) a made-up angler stands in for the signed-in person.
  const sample = useSampleData();
  const user = sample ? sampleUser : session.status === "signedIn" ? session.user : null;
  const displayName = user?.name ?? user?.email?.split("@")[0];

  const requireAccount = useCallback(
    (what: string): boolean => {
      if (user) return true;
      toast.show({
        message: t(what),
        action: { label: t("Sign in"), onPress: () => router.navigate("/profile") },
      });
      return false;
    },
    [user, toast, router],
  );

  return { user, displayName, signedIn: !!user, loading: !sample && session.status === "loading", requireAccount };
}
