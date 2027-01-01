"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireGroupAdmin } from "@pulse/lib/auth/group-access";
import { requireUser } from "@pulse/lib/auth/session";
import { getGroupMembership } from "@pulse/lib/db/queries";
import { createClient } from "@pulse/lib/supabase/server";

function getRequiredField(formData: FormData, field: string) {
  const value = (formData.get(field) as string | null) ?? "";
  if (!value) {
    throw new Error(`Missing ${field}.`);
  }
  return value;
}

export async function requestToJoinGroup(formData: FormData) {
  const user = await requireUser();
  const groupId = getRequiredField(formData, "groupId");

  const membership = await getGroupMembership(groupId, user.id);
  if (membership) {
    redirect(`/pulse/groups/${groupId}`);
  }

  const supabase = await createClient();
  const { data: group } = await supabase
    .from("groups")
    .select("id")
    .eq("id", groupId)
    .maybeSingle<{ id: string }>();

  if (!group) {
    throw new Error("Group not found.");
  }

  const { data: existingRequest } = await supabase
    .from("group_join_requests")
    .select("id")
    .eq("group_id", groupId)
    .eq("user_id", user.id)
    .eq("status", "pending")
    .maybeSingle<{ id: string }>();

  if (!existingRequest) {
    const { error } = await supabase.from("group_join_requests").insert({
      group_id: groupId,
      user_id: user.id,
      status: "pending",
    });

    // 23505: a second click already created the pending request.
    if (error && error.code !== "23505") {
      console.error("group_join_requests insert failed", error);
      throw new Error("Could not send your join request. Please try again.");
    }
  }

  revalidatePath(`/pulse/groups/${groupId}/request-access`);
  revalidatePath(`/pulse/groups/${groupId}/settings`);
  revalidatePath("/pulse/dashboard");
  redirect("/pulse/dashboard?reason=join-request-submitted");
}

async function reviewJoinRequest(formData: FormData, approve: boolean) {
  const user = await requireUser();
  const groupId = getRequiredField(formData, "groupId");
  const requestId = getRequiredField(formData, "requestId");

  await requireGroupAdmin(groupId, user.id);

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_group_join_request", {
    target_request_id: requestId,
    approve,
  });

  if (error) {
    console.error("review_group_join_request failed", error);
    throw new Error("Could not update this join request. Refresh the page and try again.");
  }

  revalidatePath(`/pulse/groups/${groupId}`);
  revalidatePath(`/pulse/groups/${groupId}/settings`);
  revalidatePath("/pulse/dashboard");
}

export async function approveJoinRequest(formData: FormData) {
  await reviewJoinRequest(formData, true);
}

export async function denyJoinRequest(formData: FormData) {
  await reviewJoinRequest(formData, false);
}
