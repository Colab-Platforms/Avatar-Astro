import { authRequest } from "@/lib/authClient";
import type { AstrologerProfileSelf, OwnPayout } from "../types";

const BASE = "/astrologer/profile";

export const astrologerWorkspaceApi = {
  getProfile() {
    return authRequest<AstrologerProfileSelf>(BASE);
  },

  updateProfile(patch: Record<string, unknown>) {
    return authRequest<AstrologerProfileSelf>(BASE, { method: "PATCH", body: patch });
  },

  setPublication(isPublished: boolean) {
    return authRequest<AstrologerProfileSelf>(`${BASE}/publish`, { method: "PATCH", body: { isPublished } });
  },

  getPayout() {
    return authRequest<OwnPayout>("/astrologer/payout");
  },

  /** Multipart: the form fields plus `panCard` and `bankProof` files, in one request. */
  submitPayout(form: FormData) {
    return authRequest<{ id: string; status: "PENDING"; kind: "BECOMES_CURRENT" | "PENDING_CHANGE" }>("/astrologer/payout", { method: "POST", body: form });
  },

  uploadPhoto(file: File) {
    const form = new FormData();
    form.append("image", file);
    return authRequest<AstrologerProfileSelf>(`${BASE}/photo`, { method: "POST", body: form });
  },
};
