import axe from "axe-core";
import { expect } from "vitest";

/**
 * jsdom has no layout engine, so axe cannot compute colour contrast. Every
 * other rule runs; serious/critical findings must be clean.
 */
export const seriousViolations = async (container = document.body) => {
  const results = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
  });

  return results.violations.filter((violation) =>
    ["serious", "critical"].includes(violation.impact)
  );
};

export const expectAccessible = async (container = document.body) => {
  // Guard against a false pass when nothing was rendered into the body.
  expect(container.childElementCount).toBeGreaterThan(0);

  const violations = await seriousViolations(container);
  const summary = violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => node.target.join(" ")),
  }));

  expect(summary).toEqual([]);
};
