import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ClaimStatusBadge } from "@/components/claims/ClaimStatusBadge";

describe("claim payment status presentation", () => {
  it("shows claimants one Approved label for a paid claim", () => {
    const html = renderToStaticMarkup(
      createElement(ClaimStatusBadge, { status: "PAID" }),
    );
    expect(html).toContain("Approved");
    expect(html).not.toMatch(/Paid|Processed/);
  });
  it("shows every review stage as Submitted", () => {
    for (const status of [
      "SUBMITTED",
      "PENDING_MINISTRY_APPROVAL",
      "PENDING_FINANCE_REVIEW",
      "PENDING_FINAL_APPROVAL",
    ] as const) {
      const html = renderToStaticMarkup(
        createElement(ClaimStatusBadge, { status }),
      );
      expect(html).toContain("Submitted");
    }
  });
  it("shows Finance Paid once after confirmed payment", () => {
    const html = renderToStaticMarkup(
      createElement(ClaimStatusBadge, {
        status: "PAID",
        reimbursementStatus: "PAID",
      }),
    );
    expect(html.match(/Paid/g)).toHaveLength(1);
  });
  it("keeps exported claims Approved with a distinct file-export state", () => {
    const html = renderToStaticMarkup(
      createElement(ClaimStatusBadge, {
        status: "APPROVED_FOR_PAYMENT",
        reimbursementStatus: "EXPORTED_PENDING_CONFIRMATION",
      }),
    );
    expect(html).toContain("Approved");
    expect(html).toContain("File exported");
    expect(html).not.toContain("Paid");
  });
  it("uses failure wording applicable to Bank Transfer and JomPAY", () => {
    const html = renderToStaticMarkup(
      createElement(ClaimStatusBadge, {
        status: "APPROVED_FOR_PAYMENT",
        reimbursementStatus: "FAILED",
      }),
    );
    expect(html).toContain("Transfer failed");
    expect(html).not.toContain("Bank Transfer Failed");
  });
});
