import { useRef, useEffect, useState } from "react";
import { useFetcher, useSearchParams } from "react-router";
import { toast } from "sonner";
import { z } from "zod";
import type { Route } from "./+types/settings";
import { getCurrentUserId } from "~/lib/session";
import { parseFormData } from "~/lib/validation";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { UserRole, RefundStatus, users } from "~/db/schema";
import {
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  ChevronRight,
  CircleHelp,
  ExternalLink,
  Laptop,
  LockKeyhole,
  MessageCircle,
  MonitorOff,
  Settings2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { data, isRouteErrorResponse, Link } from "react-router";
import { db } from "~/db";
import { eq } from "drizzle-orm";
import { cn, formatPrice } from "~/lib/utils";
import { listRefundRequestsForBuyer } from "~/lib/refunds.server";
import { PrototypeSwitcher } from "~/components/prototype-switcher";

const settingsSchema = z.object({
  name: z.string().trim().min(1, "Name cannot be empty."),
  bio: z.string().trim().optional(),
});

export function meta() {
  return [
    { title: "Settings — Cadence" },
    { name: "description", content: "Edit your profile details" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const currentUserId = await getCurrentUserId(request);

  if (!currentUserId) {
    throw data("Select a user from the DevUI panel to edit your details.", {
      status: 401,
    });
  }

  const currentUser = db
    .select()
    .from(users)
    .where(eq(users.id, currentUserId))
    .get();

  if (!currentUser) {
    throw data("User not found.", { status: 404 });
  }

  const refundRequests = listRefundRequestsForBuyer(db, currentUserId);

  return {
    user: {
      id: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
      bio: currentUser.bio,
      role: currentUser.role,
    },
    refundRequests,
  };
}

export async function action({ request }: Route.ActionArgs) {
  const currentUserId = await getCurrentUserId(request);

  if (!currentUserId) {
    throw data("You must be logged in.", { status: 401 });
  }

  const currentUser = db
    .select()
    .from(users)
    .where(eq(users.id, currentUserId))
    .get();
  if (!currentUser) {
    throw data("User not found.", { status: 404 });
  }

  const formData = await request.formData();
  const parsed = parseFormData(formData, settingsSchema);

  if (!parsed.success) {
    return data({ errors: parsed.errors }, { status: 400 });
  }

  const { name, bio } = parsed.data;

  db.update(users)
    .set({ name, email: currentUser.email, bio: bio || null })
    .where(eq(users.id, currentUser.id))
    .returning()
    .get();
  return { success: true };
}

export default function Settings({ loaderData }: Route.ComponentProps) {
  const { user, refundRequests } = loaderData;
  const openCount = refundRequests.filter(
    (refundRequest) => refundRequest.status === RefundStatus.Open
  ).length;
  const fetcher = useFetcher();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [searchParams] = useSearchParams();
  const requestedVariant = searchParams.get("variant")?.toUpperCase() ?? "A";
  const variant = ["A", "B", "C"].includes(requestedVariant)
    ? requestedVariant
    : "A";

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.success) {
      toast.success("Profile updated successfully.");
    }
    if (fetcher.state === "idle" && fetcher.data?.errors) {
      const firstError = Object.values(fetcher.data.errors)[0] as
        string | undefined;
      if (firstError) toast.error(firstError);
    }
  }, [fetcher.state, fetcher.data]);

  const profile = (
    <ProfileSettings
      user={user}
      fetcher={fetcher}
      nameInputRef={nameInputRef}
    />
  );
  const refunds =
    refundRequests.length > 0 ? (
      <RefundSettings refundRequests={refundRequests} openCount={openCount} />
    ) : null;
  const updateLink =
    refundRequests.length > 0
      ? `/courses/${refundRequests[0].courseSlug}`
      : "/courses";

  return (
    <>
      {variant === "A" && (
        <VariantA
          profile={profile}
          refunds={refunds}
          updateLink={updateLink}
          userName={user.name}
        />
      )}
      {variant === "B" && (
        <VariantB
          profile={profile}
          refunds={refunds}
          updateLink={updateLink}
          userName={user.name}
        />
      )}
      {variant === "C" && (
        <VariantC
          profile={profile}
          refunds={refunds}
          updateLink={updateLink}
          userName={user.name}
        />
      )}
      <PrototypeSwitcher
        current={variant}
        variants={[
          { key: "A", label: "Inline control" },
          { key: "B", label: "Guided consent" },
          { key: "C", label: "Utility workspace" },
        ]}
      />
    </>
  );
}

type UserSettings = {
  id: number;
  name: string;
  email: string;
  bio: string | null;
  role: UserRole;
};

type RefundRequest =
  Route.ComponentProps["loaderData"]["refundRequests"][number];

function Breadcrumb() {
  return (
    <nav className="text-sm text-muted-foreground">
      <Link to="/" className="hover:text-foreground">
        Home
      </Link>
      <span className="mx-2">/</span>
      <span className="text-foreground">Settings</span>
    </nav>
  );
}

function ProfileSettings({
  user,
  fetcher,
  nameInputRef,
}: {
  user: UserSettings;
  fetcher: ReturnType<typeof useFetcher>;
  nameInputRef: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="grid size-8 place-items-center rounded-lg bg-muted">
            <Settings2 className="size-4" />
          </div>
          <div>
            <h2 className="font-semibold">Profile</h2>
            <p className="text-sm text-muted-foreground">
              The details visible to other Cadence members.
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <fetcher.Form method="post" className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              ref={nameInputRef}
              id="name"
              name="name"
              type="text"
              defaultValue={user.name}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={user.email}
              disabled
              className="text-muted-foreground"
            />
            <p className="text-xs text-muted-foreground">
              Email cannot be changed.
            </p>
          </div>
          {user.role === UserRole.Instructor && (
            <div className="space-y-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                name="bio"
                rows={4}
                defaultValue={user.bio ?? ""}
                placeholder="Tell students about yourself..."
              />
              <p className="text-xs text-muted-foreground">
                Your bio is shown on your course pages.
              </p>
            </div>
          )}
          <Button type="submit" disabled={fetcher.state !== "idle"}>
            {fetcher.state !== "idle" ? "Saving..." : "Save changes"}
          </Button>
        </fetcher.Form>
      </CardContent>
    </Card>
  );
}

function RefundSettings({
  refundRequests,
  openCount,
}: {
  refundRequests: RefundRequest[];
  openCount: number;
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <h2 className="text-lg font-semibold">Refund requests</h2>
        {openCount > 0 && (
          <p className="text-sm text-muted-foreground">
            {openCount === 1
              ? "One refund request is waiting on us."
              : `${openCount} refund requests are waiting on us.`}
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {refundRequests.map((refundRequest) => (
          <div key={refundRequest.id} className="rounded-md border p-3">
            <div className="flex items-start justify-between gap-3">
              <Link
                to={`/courses/${refundRequest.courseSlug}`}
                className="font-medium hover:underline"
              >
                {refundRequest.courseTitle}
              </Link>
              <RefundStatusBadge status={refundRequest.status} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatPrice(refundRequest.amountPaid)} · raised{" "}
              {new Date(refundRequest.requestedAt).toLocaleDateString()}
              {refundRequest.resolvedAt && (
                <>
                  {" "}
                  · decided{" "}
                  {new Date(refundRequest.resolvedAt).toLocaleDateString()}
                </>
              )}
            </p>
            <p className="mt-2 text-sm">{refundRequest.reason}</p>
            {refundRequest.decisionNote && (
              <p className="mt-2 rounded-md bg-muted p-2 text-sm">
                <span className="font-medium">Our note: </span>
                {refundRequest.decisionNote}
              </p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

type PermissionState =
  "off" | "explaining" | "browser" | "allowed" | "blocked" | "unsupported";

function usePermissionState() {
  const [state, setState] = useState<PermissionState>("off");

  return {
    state,
    start: () => setState("explaining"),
    askBrowser: () => setState("browser"),
    allow: () => setState("allowed"),
    block: () => setState("blocked"),
    disable: () => setState("off"),
    unsupported: () => setState("unsupported"),
  };
}

function PrototypeNotice() {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-100">
      <CircleHelp className="mt-0.5 size-3.5 shrink-0" />
      <p>
        Throwaway prototype. These controls simulate browser permission; they do
        not subscribe this device or persist a choice.
      </p>
    </div>
  );
}

function PushPreview({ updateLink }: { updateLink: string }) {
  return (
    <div className="rounded-xl border bg-zinc-950 p-3 text-zinc-50 shadow-lg">
      <div className="flex items-start gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-zinc-950">
          <Sparkles className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">Cadence</span>
            <span className="text-[10px] text-zinc-500">now</span>
          </div>
          <p className="mt-1 text-sm font-semibold">A new lesson is ready</p>
          <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-zinc-300">
            Continue Learning · Deployment has a new lesson.
          </p>
        </div>
      </div>
      <Link
        to={updateLink}
        className="mt-3 flex items-center justify-between rounded-lg bg-zinc-800 px-3 py-2 text-xs font-medium hover:bg-zinc-700"
      >
        Open the lesson
        <ExternalLink className="size-3.5" />
      </Link>
    </div>
  );
}

function PermissionSimulation({
  state,
  onAllow,
  onBlock,
}: {
  state: PermissionState;
  onAllow: () => void;
  onBlock: () => void;
}) {
  if (state !== "browser") return null;

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/30 p-6 backdrop-blur-[2px]">
      <div className="w-full max-w-sm rounded-2xl border bg-background p-5 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="grid size-9 place-items-center rounded-full bg-muted">
            <LockKeyhole className="size-4" />
          </div>
          <div>
            <p className="font-semibold">
              Allow Cadence to send notifications?
            </p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              This is a prototype of the browser dialog. It is not a real
              permission request.
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onBlock}>
            Block
          </Button>
          <Button type="button" onClick={onAllow}>
            Allow
          </Button>
        </div>
      </div>
    </div>
  );
}

function VariantA({
  profile,
  refunds,
  updateLink,
  userName,
}: {
  profile: React.ReactNode;
  refunds: React.ReactNode;
  updateLink: string;
  userName: string;
}) {
  const permission = usePermissionState();

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 pb-24 lg:px-8">
      <div className="space-y-1">
        <Breadcrumb />
        <h1 className="pt-5 text-3xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Profile and communication</p>
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <Card className="overflow-hidden">
          <CardHeader className="border-b bg-muted/30">
            <div className="flex items-start justify-between gap-6">
              <div>
                <div className="flex items-center gap-2">
                  <Bell className="size-5" />
                  <h2 className="text-lg font-semibold">Push notifications</h2>
                </div>
                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                  Get a direct alert when an Instructor replies or course
                  material you can access changes.
                </p>
              </div>
              <StatusPill state={permission.state} />
            </div>
          </CardHeader>
          <CardContent className="grid gap-8 p-6 md:grid-cols-[minmax(0,1fr)_17rem]">
            <div>
              <h3 className="font-medium">You decide from here</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Cadence explains why it wants permission, then the browser asks.
                No extra inbox or notification feed appears in the app.
              </p>
              <PermissionActions permission={permission} />
              <div className="mt-6">
                <PrototypeNotice />
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                What {userName} will see
              </p>
              <PushPreview updateLink={updateLink} />
            </div>
          </CardContent>
        </Card>
        <div className="space-y-6">
          {profile}
          {refunds}
        </div>
      </div>
      <PermissionSimulation
        state={permission.state}
        onAllow={permission.allow}
        onBlock={permission.block}
      />
    </div>
  );
}

function VariantB({
  profile,
  refunds,
  updateLink,
}: {
  profile: React.ReactNode;
  refunds: React.ReactNode;
  updateLink: string;
  userName: string;
}) {
  const permission = usePermissionState();

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-muted/25 pb-24">
      <div className="mx-auto max-w-6xl px-6 py-8 lg:px-8">
        <Breadcrumb />
        <div className="mt-7 grid overflow-hidden rounded-3xl border bg-background shadow-sm lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
          <section className="flex min-h-[32rem] flex-col justify-between p-8 lg:p-12">
            <div>
              <div className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                <Bell className="size-5" />
              </div>
              <p className="mt-8 text-sm font-medium text-muted-foreground">
                Stay close to the work
              </p>
              <h1 className="mt-3 max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight">
                A timely nudge. A direct route back.
              </h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground">
                Cadence will notify this browser when someone replies to your
                question or a course you are enrolled in changes. Select a
                notification and land on the exact resource.
              </p>
            </div>
            <div className="mt-10 max-w-xl">
              <PermissionActions permission={permission} spacious />
              <p className="mt-4 text-xs leading-5 text-muted-foreground">
                You can turn all notifications off again in Settings. Cadence
                does not add an in-app notification feed.
              </p>
            </div>
          </section>

          <aside className="flex flex-col justify-between bg-zinc-950 p-8 text-zinc-50 lg:p-12">
            <div>
              <div className="mb-8 flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  Notification preview
                </span>
                <Laptop className="size-4 text-zinc-500" />
              </div>
              <PushPreview updateLink={updateLink} />
              <div className="mt-5 flex items-center justify-center gap-2 text-xs text-zinc-500">
                <div className="h-px w-12 bg-zinc-800" />
                opens the right page
                <div className="h-px w-12 bg-zinc-800" />
              </div>
              <div className="mx-auto mt-8 max-w-xs rounded-xl border border-zinc-800 bg-zinc-900 p-5">
                <p className="text-xs text-zinc-500">Destination</p>
                <p className="mt-2 text-sm font-medium">
                  Deployment · Lesson 04
                </p>
                <p className="mt-1 text-xs leading-5 text-zinc-400">
                  The relevant lesson, already signed in and ready to continue.
                </p>
              </div>
            </div>
            <div className="mt-10">
              <PrototypeNotice />
            </div>
          </aside>
        </div>

        <div className="mt-8 grid items-start gap-6 md:grid-cols-2">
          {profile}
          {refunds}
        </div>
      </div>
      <PermissionSimulation
        state={permission.state}
        onAllow={permission.allow}
        onBlock={permission.block}
      />
    </div>
  );
}

function VariantC({
  profile,
  refunds,
  updateLink,
  userName,
}: {
  profile: React.ReactNode;
  refunds: React.ReactNode;
  updateLink: string;
  userName: string;
}) {
  const permission = usePermissionState();
  const [section, setSection] = useState("notifications");

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 pb-24 lg:px-8">
      <Breadcrumb />
      <div className="mt-6 flex items-end justify-between border-b pb-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Account and device controls for {userName}
          </p>
        </div>
        <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
          <ShieldCheck className="size-3.5" />
          Private by default
        </div>
      </div>

      <div className="grid items-start gap-8 pt-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav className="space-y-1" aria-label="Settings sections">
          <SettingsSection
            active={section === "notifications"}
            onClick={() => setSection("notifications")}
            icon={<Bell className="size-4" />}
            label="Notifications"
          />
          <SettingsSection
            active={section === "profile"}
            onClick={() => setSection("profile")}
            icon={<Settings2 className="size-4" />}
            label="Profile"
          />
          {refunds && (
            <SettingsSection
              active={section === "refunds"}
              onClick={() => setSection("refunds")}
              icon={<ExternalLink className="size-4" />}
              label="Refunds"
            />
          )}
        </nav>

        {section === "notifications" && (
          <section>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold">Browser delivery</h2>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
                  One global choice covers all relevant Cadence updates on this
                  device.
                </p>
              </div>
              <StatusPill state={permission.state} />
            </div>

            <div className="mt-7 divide-y rounded-xl border">
              <div className="grid gap-6 p-5 md:grid-cols-[1fr_auto] md:items-center">
                <div className="flex items-start gap-3">
                  <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted">
                    <Laptop className="size-4" />
                  </div>
                  <div>
                    <p className="font-medium">This browser</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Mac · current browser
                    </p>
                  </div>
                </div>
                <PermissionActions permission={permission} compact />
              </div>
              <div className="grid gap-8 p-5 md:grid-cols-2">
                <div>
                  <h3 className="font-medium">Directly to what matters</h3>
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex gap-3">
                      <MessageCircle className="mt-0.5 size-4 text-muted-foreground" />
                      <p>
                        Replies return to the exact conversation, without a
                        general activity screen.
                      </p>
                    </div>
                    <div className="flex gap-3">
                      <Sparkles className="mt-0.5 size-4 text-muted-foreground" />
                      <p>
                        Course changes open the affected lesson or course page.
                      </p>
                    </div>
                  </div>
                </div>
                <PushPreview updateLink={updateLink} />
              </div>
            </div>
            <div className="mt-5">
              <PrototypeNotice />
            </div>
          </section>
        )}
        {section === "profile" && profile}
        {section === "refunds" && refunds}
      </div>
      <PermissionSimulation
        state={permission.state}
        onAllow={permission.allow}
        onBlock={permission.block}
      />
    </div>
  );
}

function SettingsSection({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium",
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      <span className="flex items-center gap-2">
        {icon}
        {label}
      </span>
      <ChevronRight className="size-3.5" />
    </button>
  );
}

function StatusPill({ state }: { state: PermissionState }) {
  const labels: Record<PermissionState, string> = {
    off: "Not enabled",
    explaining: "Ready to ask",
    browser: "Waiting for browser",
    allowed: "Enabled",
    blocked: "Blocked",
    unsupported: "Unavailable here",
  };

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        state === "allowed"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          : state === "blocked" || state === "unsupported"
            ? "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200"
            : "bg-muted text-muted-foreground"
      )}
    >
      {state === "allowed" ? (
        <Check className="size-3" />
      ) : state === "blocked" ? (
        <BellOff className="size-3" />
      ) : state === "unsupported" ? (
        <MonitorOff className="size-3" />
      ) : (
        <span className="size-1.5 rounded-full bg-current" />
      )}
      {labels[state]}
    </span>
  );
}

function PermissionActions({
  permission,
  compact = false,
  spacious = false,
}: {
  permission: ReturnType<typeof usePermissionState>;
  compact?: boolean;
  spacious?: boolean;
}) {
  if (permission.state === "allowed") {
    return (
      <div
        className={cn("flex flex-wrap items-center gap-2", !compact && "mt-5")}
      >
        <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
          <Check className="size-4" />
          Browser notifications are on
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={permission.disable}
        >
          Turn off
        </Button>
      </div>
    );
  }

  if (permission.state === "blocked") {
    return (
      <div className={cn("space-y-3", !compact && "mt-5")}>
        <p className="max-w-md text-sm leading-6 text-muted-foreground">
          Browser permission is blocked. Open the site controls beside the
          address bar to allow notifications.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size={spacious ? "lg" : "sm"}
            onClick={permission.start}
          >
            Show me the steps
          </Button>
          <Button
            type="button"
            variant="ghost"
            size={spacious ? "lg" : "sm"}
            onClick={permission.unsupported}
          >
            Simulate unsupported
          </Button>
        </div>
      </div>
    );
  }

  if (permission.state === "unsupported") {
    return (
      <div className={cn("space-y-3", !compact && "mt-5")}>
        <p className="max-w-md text-sm leading-6 text-muted-foreground">
          This browser cannot receive push notifications. Cadence should keep
          the control discoverable without repeatedly prompting.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={permission.disable}
        >
          Back to default
        </Button>
      </div>
    );
  }

  if (permission.state === "explaining") {
    return (
      <div className={cn("space-y-4", !compact && "mt-5")}>
        <div className="flex max-w-lg items-start gap-3 rounded-lg bg-muted p-3">
          <Bell className="mt-0.5 size-4 shrink-0" />
          <p className="text-sm leading-6">
            Cadence will send only updates tied to your account: replies and
            relevant published course changes. The browser will now ask for
            permission.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size={spacious ? "lg" : "sm"}
            onClick={permission.askBrowser}
          >
            Continue to browser
          </Button>
          <Button
            type="button"
            variant="ghost"
            size={spacious ? "lg" : "sm"}
            onClick={permission.disable}
          >
            Not now
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-wrap gap-2", !compact && "mt-5")}>
      <Button
        type="button"
        size={spacious ? "lg" : "sm"}
        onClick={permission.start}
      >
        Turn on notifications
      </Button>
      <Button
        type="button"
        variant="ghost"
        size={spacious ? "lg" : "sm"}
        onClick={permission.unsupported}
        aria-label="Simulate unsupported browser"
      >
        Unsupported browser
      </Button>
    </div>
  );
}

const REFUND_STATUS_BADGES: Record<
  RefundStatus,
  { label: string; className: string }
> = {
  [RefundStatus.Open]: {
    label: "Open",
    className:
      "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  },
  [RefundStatus.Approved]: {
    label: "Approved",
    className:
      "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  },
  [RefundStatus.Declined]: {
    label: "Declined",
    className: "bg-muted text-muted-foreground",
  },
};

function RefundStatusBadge({ status }: { status: RefundStatus }) {
  const badge = REFUND_STATUS_BADGES[status];
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
    >
      {badge.label}
    </span>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "Something went wrong";
  let message = "An unexpected error occurred.";

  if (isRouteErrorResponse(error)) {
    if (error.status === 401) {
      title = "Sign in required";
      message =
        typeof error.data === "string"
          ? error.data
          : "Please select a user from the DevUI panel.";
    } else if (error.status === 404) {
      title = "User not found";
      message = typeof error.data === "string" ? error.data : "User not found.";
    } else {
      title = `Error ${error.status}`;
      message = typeof error.data === "string" ? error.data : error.statusText;
    }
  }

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-6">
      <div className="text-center">
        <AlertTriangle className="mx-auto mb-4 size-12 text-muted-foreground" />
        <h1 className="mb-2 text-2xl font-bold">{title}</h1>
        <p className="mb-6 text-muted-foreground">{message}</p>
        <div className="flex items-center justify-center gap-3">
          <Link to="/">
            <Button>Go Home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
