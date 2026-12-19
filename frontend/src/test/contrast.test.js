import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";

const frontendRoot = process.cwd();
const srcRoot = join(frontendRoot, "src");

const hexToRgb = (hex) => {
  const clean = hex.replace("#", "");

  return [0, 2, 4].map((offset) =>
    parseInt(clean.slice(offset, offset + 2), 16)
  );
};

const channelLuminance = (value) => {
  const channel = value / 255;

  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
};

const relativeLuminance = (hex) => {
  const [red, green, blue] = hexToRgb(hex).map(channelLuminance);

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrastRatio = (foreground, background) => {
  const lighter = Math.max(
    relativeLuminance(foreground),
    relativeLuminance(background)
  );
  const darker = Math.min(
    relativeLuminance(foreground),
    relativeLuminance(background)
  );

  return (lighter + 0.05) / (darker + 0.05);
};

const hslToHex = (hue, saturation, lightness) => {
  const s = saturation / 100;
  const l = lightness / 100;
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const section = hue / 60;
  const x = chroma * (1 - Math.abs((section % 2) - 1));
  let [red, green, blue] = [0, 0, 0];

  if (section < 1) {
    [red, green, blue] = [chroma, x, 0];
  } else if (section < 2) {
    [red, green, blue] = [x, chroma, 0];
  } else if (section < 3) {
    [red, green, blue] = [0, chroma, x];
  } else if (section < 4) {
    [red, green, blue] = [0, x, chroma];
  } else if (section < 5) {
    [red, green, blue] = [x, 0, chroma];
  } else {
    [red, green, blue] = [chroma, 0, x];
  }

  const match = l - chroma / 2;

  return `#${[red, green, blue]
    .map((value) =>
      Math.round((value + match) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
};

const readCssVariable = (css, name) => {
  const match = css.match(
    new RegExp(`${name}:\\s*([\\d.]+)\\s+([\\d.]+)%\\s+([\\d.]+)%`)
  );

  expect(match, `Missing CSS variable ${name}`).not.toBeNull();

  return hslToHex(Number(match[1]), Number(match[2]), Number(match[3]));
};

const readDarkBlock = (css) => {
  const match = css.match(/\.dark\s*\{([\s\S]*?)\n\s*\}/);

  expect(match, "Missing .dark token block").not.toBeNull();

  return match[1];
};

const sourceFiles = () => {
  const files = [];

  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const fullPath = join(directory, entry.name);

      if (entry.isDirectory()) {
        if (entry.name !== "test") {
          walk(fullPath);
        }
      } else if (
        /\.(js|jsx)$/.test(entry.name) &&
        !/\.test\.(js|jsx)$/.test(entry.name)
      ) {
        files.push(fullPath);
      }
    }
  };

  walk(srcRoot);

  return files;
};

describe("colour contrast", () => {
  it("keeps the brand token and its link shade readable", () => {
    const tailwindConfig = readFileSync(
      join(frontendRoot, "tailwind.config.js"),
      "utf8"
    );
    const brand = tailwindConfig.match(
      /"hello-red":\s*"(#[0-9A-Fa-f]{6})"/
    )?.[1];
    const brandLink = tailwindConfig.match(
      /"hello-red-700":\s*"(#[0-9A-Fa-f]{6})"/
    )?.[1];

    expect(brand, "Missing hello-red colour token").toBeDefined();
    expect(brandLink, "Missing hello-red-700 colour token").toBeDefined();
    expect(contrastRatio(brand, "#020617")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(brandLink, "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps CSS foreground tokens readable on their surfaces", () => {
    const css = readFileSync(join(srcRoot, "index.css"), "utf8");
    const primary = readCssVariable(css, "--primary");
    const primaryForeground = readCssVariable(css, "--primary-foreground");
    const destructive = readCssVariable(css, "--destructive");
    const destructiveForeground = readCssVariable(
      css,
      "--destructive-foreground"
    );
    const mutedForeground = readCssVariable(css, "--muted-foreground");

    expect(contrastRatio(primaryForeground, primary)).toBeGreaterThanOrEqual(
      4.5
    );
    expect(
      contrastRatio(destructiveForeground, destructive)
    ).toBeGreaterThanOrEqual(4.5);

    for (const surface of ["#ffffff", "#f1f5f9", "#e2e8f0"]) {
      expect(contrastRatio(mutedForeground, surface)).toBeGreaterThanOrEqual(
        4.5
      );
    }
  });

  it("keeps the dark theme tokens readable on their surfaces", () => {
    const css = readFileSync(join(srcRoot, "index.css"), "utf8");
    const dark = readDarkBlock(css);
    const variable = (name) => readCssVariable(dark, name);
    const background = variable("--background");
    const card = variable("--card");
    const popover = variable("--popover");
    const muted = variable("--muted");
    const secondary = variable("--secondary");

    const textPairs = [
      [variable("--foreground"), background],
      [variable("--card-foreground"), card],
      [variable("--popover-foreground"), popover],
      [variable("--muted-foreground"), background],
      [variable("--muted-foreground"), card],
      [variable("--muted-foreground"), muted],
      [variable("--muted-foreground"), secondary],
      [variable("--primary-foreground"), variable("--primary")],
      [variable("--destructive-foreground"), variable("--destructive")],
      [variable("--dark-danger-text"), variable("--dark-danger-surface")],
      [variable("--dark-success-text"), variable("--dark-success-surface")],
      [variable("--dark-success-text"), variable("--dark-success-bg")],
      [variable("--dark-warning-text"), variable("--dark-warning-surface")],
      [variable("--dark-warning-text"), variable("--dark-warning-bg")],
      [variable("--dark-info-text"), variable("--dark-info-surface")],
      [variable("--dark-purple-text"), variable("--dark-purple-surface")],
      [variable("--dark-teal-text"), card],
      [variable("--dark-brand-link"), background],
      [variable("--dark-brand-link"), card],
    ];

    for (const [foreground, surface] of textPairs) {
      expect(contrastRatio(foreground, surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("maps legacy light-surface utilities in dark mode", () => {
    const css = readFileSync(join(srcRoot, "index.css"), "utf8");

    for (const selector of [
      "html.dark .bg-white",
      "html.dark .bg-slate-100",
      "html.dark .bg-green-100",
      "html.dark .bg-amber-100",
      "html.dark .text-slate-600",
      "html.dark .text-red-700",
      "html.dark .text-hello-red-700",
      "html.dark .placeholder\\:text-slate-700::placeholder",
      "html.dark .border-slate-300",
      "html.dark .hover\\:text-black:hover",
    ]) {
      expect(css).toContain(selector);
    }
  });

  it("uses dark scrims behind white text over images", () => {
    const hero = readFileSync(
      join(srcRoot, "components/Layout/Hero.jsx"),
      "utf8"
    );
    const slider = readFileSync(
      join(srcRoot, "components/Common/Slider.jsx"),
      "utf8"
    );

    expect(hero).toContain("bg-black/60");
    expect(slider).toContain("bg-black/70");
  });

  it("does not use known low-contrast or invalid utility classes", () => {
    const forbidden = [
      [/\btext-red-500\b/, "red-500 text is below 4.5:1 on light surfaces"],
      [
        /\btext-slate-400\b/,
        "slate-400 text is below 4.5:1 on light surfaces",
      ],
      [
        /\btext-slate-300\b/,
        "slate-300 is too faint for text or meaningful indicators",
      ],
      [/\btext-amber-500\b/, "amber-500 fails contrast for stars/text"],
      [/\btext-blue-500\b/, "blue-500 links are below 4.5:1 on white"],
      [
        /text-hello-red(?!-700)/,
        "brand-coloured text needs the darker hello-red-700 shade",
      ],
      [
        /placeholder-text-/,
        "invalid placeholder utility; use Tailwind's placeholder:text-*",
      ],
      [
        /hover:text-gray-300/,
        "gray-300 hover text is unreadable on white and the brand red",
      ],
      [
        /\bbg-opacity-(?:5|50)\b/,
        "image overlays need a dark scrim for white text",
      ],
    ];
    const violations = [];

    for (const file of sourceFiles()) {
      const source = readFileSync(file, "utf8");
      const relativePath = relative(frontendRoot, file);

      for (const [pattern, reason] of forbidden) {
        if (pattern.test(source)) {
          violations.push(`${relativePath}: ${reason}`);
        }
      }

      source.split(/\r?\n/).forEach((line, index) => {
        if (line.includes("bg-hello-red") && line.includes("text-white")) {
          violations.push(
            `${relativePath}:${index + 1}: white text on #EA2E0E is 4.29:1; use text-slate-950`
          );
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
