import { test } from "node:test";
import assert from "node:assert/strict";
import { matchMetered } from "../toolMeters.js";
import { TOOL_KEYS } from "../../modules/payment/toolKeys.js";
import { OPERATIONS } from "../../modules/admin/aiFeatureCost.js";

test("palm AI narrative is registered as a billable tool and metered route", () => {
  assert.equal(TOOL_KEYS.PALM_NARRATIVE, "palm.narrative");
  assert.ok(OPERATIONS.some((o) => o.id === "palm.narrative"), "cost registry has the key for admin pricing + joins");
  assert.ok(matchMetered("palm-reading", "POST", "/api/palm-reading/ai-narrative"));
});
