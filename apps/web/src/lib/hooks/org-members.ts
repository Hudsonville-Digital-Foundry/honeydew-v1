"use client";

import { useQuery } from "@tanstack/react-query";
import { organization } from "@/lib/auth-client";
import { useHomeContext } from "@/lib/providers/home-provider";

export type OrgMember = {
  id: string;
  userId: string;
  role: string;
  user?: { id: string; email?: string | null; name?: string | null } | null;
};

type FullOrg = { members?: OrgMember[] } | null;

/**
 * Lists every member of the active organization. Reads through Better Auth's
 * org plugin (the `member`/`user` join is canonical), with the same query
 * key as the household members section so React Query dedupes both call
 * sites onto a single network round-trip.
 */
export function useOrgMembers() {
  const { organizationId } = useHomeContext();

  return useQuery<FullOrg, Error, OrgMember[]>({
    queryKey: ["org", "full", organizationId],
    enabled: Boolean(organizationId),
    select: (data) => data?.members ?? [],
    queryFn: async () => {
      const res = await organization.getFullOrganization({
        query: { organizationId },
      });
      if (res.error) throw new Error(res.error.message ?? "Could not load household members");
      return res.data as unknown as FullOrg;
    },
  });
}

/** Display label for an org member — preferred name, falling back to email then "Member". */
export function memberLabel(m: OrgMember): string {
  return m.user?.name?.trim() || m.user?.email?.trim() || "Member";
}
