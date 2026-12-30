import { createFileRoute } from "@tanstack/react-router";

import { ANDROID_INSTALL_URL, IOS_INSTALL_URL } from "@/lib/invite";

const DESCRIPTION = "You are invited to BaitBounty: fishing tournaments where you catch, photograph and release.";

export const Route = createFileRoute("/invite")({
  head: () => ({
    meta: [
      { title: "Get BaitBounty" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Get BaitBounty" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Invite,
});

const linkClass =
  "bg-primary text-primary-foreground hover:bg-primary/90 inline-flex min-h-11 items-center justify-center rounded-md px-5 py-3 text-base font-semibold";

// The page the in-app invite QR code opens.
function Invite() {
  const hasLink = Boolean(ANDROID_INSTALL_URL || IOS_INSTALL_URL);
  return (
    <main className="bg-background flex min-h-screen items-center justify-center px-5 py-12">
      <div className="flex max-w-md flex-col items-center gap-6 text-center">
        <img src="/baitbounty-logo.png" alt="BaitBounty" width={176} height={176} fetchPriority="high" />
        <div className="flex flex-col gap-2">
          <h1 className="text-foreground text-3xl font-bold">You are invited to BaitBounty</h1>
          <p className="text-muted-foreground text-base">
            Fishing tournaments on a world map. Catch, photograph, release, and win BaitBucks and stickers.
          </p>
        </div>
        {hasLink ? (
          <div className="flex w-full flex-col gap-3">
            {ANDROID_INSTALL_URL ? (
              <a className={linkClass} href={ANDROID_INSTALL_URL}>
                Get it for Android
              </a>
            ) : null}
            {IOS_INSTALL_URL ? (
              <a className={linkClass} href={IOS_INSTALL_URL}>
                Get it for iPhone
              </a>
            ) : null}
          </div>
        ) : (
          <p className="text-foreground text-base">
            BaitBounty is being tested before it reaches the app stores. Ask the angler who invited you to send you the
            install link.
          </p>
        )}
      </div>
    </main>
  );
}
