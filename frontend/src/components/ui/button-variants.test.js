import { describe, expect, it } from "vitest";
import { buttonVariants } from "./button-variants";

describe("button color variants", () => {
  it("uses the #EA2E0E brand token with accessible dark foreground", () => {
    for (const variant of ["default", "destructive"]) {
      const classes = buttonVariants({ variant });

      expect(classes).toContain("bg-hello-red");
      expect(classes).toContain("text-slate-950");
      expect(classes).not.toContain("text-white");
      expect(classes).not.toContain("bg-primary");
      expect(classes).not.toContain("bg-destructive");
    }
  });

  it("keeps white button variants white", () => {
    for (const variant of ["outline", "secondary"]) {
      const classes = buttonVariants({ variant });

      expect(classes).toContain("bg-white");
      expect(classes).not.toContain("bg-hello-red");
    }
  });

  it("uses the darker brand shade for accessible link buttons", () => {
    expect(buttonVariants({ variant: "link" })).toContain("text-hello-red-700");
  });
});
