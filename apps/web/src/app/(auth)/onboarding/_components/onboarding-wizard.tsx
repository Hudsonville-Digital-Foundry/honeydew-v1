"use client";

import { useState } from "react";
import { HomeStep } from "./home-step";
import { InviteStep } from "./invite-step";
import { ProfileStep } from "./profile-step";

type Step = "profile" | "home" | "invite";

const COPY: Record<Step, { eyebrow: string; title: string; subtitle: string }> = {
  profile: {
    eyebrow: "First, you",
    title: "Tell us about you.",
    subtitle:
      "Honeydew uses your name and avatar when you invite people to your household. Both can be changed later.",
  },
  home: {
    eyebrow: "Now, your home",
    title: "Name your home.",
    subtitle:
      "Honeydew organizes everything around the home itself — not the people in it. Give yours a name and we'll start a quiet maintenance schedule for you.",
  },
  invite: {
    eyebrow: "Last step",
    title: "Invite your household.",
    subtitle:
      "Add anyone who shares this home — partners, family, roommates. They'll see the same maintenance items and tasks.",
  },
};

export function OnboardingWizard({
  needsProfile,
  initialName,
  initialImage,
}: {
  needsProfile: boolean;
  initialName: string;
  initialImage: string | null;
}) {
  const [step, setStep] = useState<Step>(needsProfile ? "profile" : "home");
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const copy = COPY[step];

  return (
    <div className="w-full max-w-md rounded-2xl bg-card p-10 shadow-sm">
      <div className="mb-8">
        <div className="mb-6 flex items-center gap-2">
          <span className="text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">
            {copy.eyebrow}
          </span>
        </div>
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          {copy.title}
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">{copy.subtitle}</p>
      </div>

      {step === "profile" && (
        <ProfileStep
          initialName={initialName}
          initialImage={initialImage}
          onSuccess={() => setStep("home")}
        />
      )}
      {step === "home" && (
        <HomeStep
          onSuccess={(home) => {
            setOrganizationId(home.organizationId);
            setStep("invite");
          }}
        />
      )}
      {step === "invite" && organizationId && <InviteStep organizationId={organizationId} />}

      {step === "home" && (
        <p className="mt-6 text-xs font-light text-muted-foreground">
          We'll add starter items — filter changes, gutter cleaning, and more. You can edit or
          remove any of them later.
        </p>
      )}
    </div>
  );
}
