import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const EXPECTED_VERSION = "3.4.0";
const PACKAGE_NAME = "@daveyplate/better-auth-ui";
const DIST_FILES = ["dist/index.js", "dist/index.cjs"];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageDir = path.join(root, "node_modules", "@daveyplate", "better-auth-ui");
const manifestPath = path.join(packageDir, "package.json");

if (!fs.existsSync(manifestPath)) {
  throw new Error(
    `${PACKAGE_NAME} is not installed. Run npm install before applying compatibility patches.`,
  );
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
if (manifest.version !== EXPECTED_VERSION) {
  throw new Error(
    `Expected ${PACKAGE_NAME}@${EXPECTED_VERSION}, found ${manifest.version}. Update scripts/patch-better-auth-ui.mjs for the installed version.`,
  );
}

function replaceOnce(source, { label, from, to }) {
  if (source.includes(to)) return source;

  const occurrences = source.split(from).length - 1;
  if (occurrences !== 1) {
    throw new Error(
      `${label}: expected exactly one match, found ${occurrences} occurrences.`,
    );
  }

  return source.replace(from, to);
}

function applyFocusRing(source, fileLabel) {
  return replaceOnce(source, {
    label: `${fileLabel} button focus ring`,
    from: "focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20",
    to: "focus-visible:ring-ring focus-visible:ring-[3px] aria-invalid:ring-destructive/20",
  });
}

function applyPasswordToggle(source, fileLabel) {
  let result = replaceOnce(source, {
    label: `${fileLabel} password input padding`,
    from: 'enableToggle && "pr-10"',
    to: 'enableToggle && "pr-12"',
  });

  result = replaceOnce(result, {
    label: `${fileLabel} password toggle size`,
    from: 'className: "!bg-transparent absolute top-0 right-0"',
    to: 'className: "!bg-transparent absolute top-0 right-0 size-11"',
  });

  const finalBlock = [
    '          variant: "ghost",',
    '          "aria-label": isVisible ? "Hide password" : "Show password",',
    '          "aria-pressed": isVisible,',
    "          onClick: () => setIsVisible(!isVisible),",
  ].join("\n");

  if (result.includes(finalBlock)) return result;

  const oldPatchBlock = [
    '          variant: "ghost",',
    '          "aria-label": isVisible ? "Hide password" : "Show password",',
    "          onClick: () => setIsVisible(!isVisible),",
  ].join("\n");

  const cleanBlock = [
    '          variant: "ghost",',
    "          onClick: () => setIsVisible(!isVisible),",
  ].join("\n");

  if (result.includes(oldPatchBlock)) {
    const occurrences = result.split(oldPatchBlock).length - 1;
    if (occurrences !== 1) {
      throw new Error(
        `${fileLabel} password toggle accessibility: expected one partially patched block, found ${occurrences}.`,
      );
    }
    return result.replace(oldPatchBlock, finalBlock);
  }

  const cleanOccurrences = result.split(cleanBlock).length - 1;
  if (cleanOccurrences !== 1) {
    throw new Error(
      `${fileLabel} password toggle accessibility: expected one clean block, found ${cleanOccurrences}.`,
    );
  }
  return result.replace(cleanBlock, finalBlock);
}

function applyEmailValidation(source, fileLabel) {
  let result = replaceOnce(source, {
    label: `${fileLabel} sign-in email validation`,
    from: [
      "    email: usernameEnabled ? z14.string().min(1, {",
      "      message: `${localization.USERNAME} ${localization.IS_REQUIRED}`",
      "    }) : z14.string().email({",
      "      message: `${localization.EMAIL} ${localization.IS_INVALID}`",
      "    }),",
    ].join("\n"),
    to: [
      "    email: usernameEnabled ? z14.string().min(1, {",
      "      message: `${localization.USERNAME} ${localization.IS_REQUIRED}`",
      "    }) : z14.string().min(1, {",
      "      message: `${localization.EMAIL} ${localization.IS_REQUIRED}`",
      "    }).email({",
      "      message: localization.EMAIL_INSTRUCTIONS",
      "    }),",
    ].join("\n"),
  });

  result = replaceOnce(result, {
    label: `${fileLabel} sign-up email validation`,
    from: [
      "    email: z15.string().email({",
      "      message: `${localization.EMAIL} ${localization.IS_INVALID}`",
      "    }),",
    ].join("\n"),
    to: [
      "    email: z15.string().min(1, {",
      "      message: `${localization.EMAIL} ${localization.IS_REQUIRED}`",
      "    }).email({",
      "      message: localization.EMAIL_INSTRUCTIONS",
      "    }),",
    ].join("\n"),
  });

  return result;
}

const requiredSections = [
  {
    label: "sign-in",
    start: "// src/components/auth/forms/sign-in-form.tsx",
    end: "// src/components/auth/forms/sign-up-form.tsx",
    requiredValues: ["true", "true"],
  },
  {
    label: "sign-up",
    start: "// src/components/auth/forms/sign-up-form.tsx",
    end: "// src/components/auth/forms/two-factor-form.tsx",
    requiredValues: ["nameRequired", "usernameRequired", "true", "true", "true"],
  },
];

function applyRequiredAttributes(source, fileLabel) {
  let result = source;

  for (const section of requiredSections) {
    const start = result.indexOf(section.start);
    const end = result.indexOf(section.end, start + section.start.length);
    if (start < 0 || end < 0) {
      throw new Error(
        `${fileLabel} required attributes: could not locate ${section.label} form section.`,
      );
    }

    const sectionSource = result.slice(start, end);
    const lines = sectionSource.split("\n");
    const fieldLineIndexes = [];

    lines.forEach((line, index) => {
      if (/^[ \t]*\.\.\.field,?$/.test(line)) fieldLineIndexes.push(index);
    });

    if (fieldLineIndexes.length !== section.requiredValues.length) {
      throw new Error(
        `${fileLabel} required attributes: expected ${section.requiredValues.length} fields in ${section.label}, found ${fieldLineIndexes.length}.`,
      );
    }

    for (let i = fieldLineIndexes.length - 1; i >= 0; i -= 1) {
      const lineIndex = fieldLineIndexes[i];
      const indent = lines[lineIndex].match(/^([ \t]*)/)[1];
      const expectedLine = `${indent}required: ${section.requiredValues[i]},`;
      const previousLine = lines[lineIndex - 1];

      if (previousLine?.trimStart().startsWith("required:")) {
        if (previousLine !== expectedLine) {
          throw new Error(
            `${fileLabel} required attributes: unexpected existing line "${previousLine.trim()}" in ${section.label} field ${i + 1}.`,
          );
        }
        continue;
      }

      lines.splice(lineIndex, 0, expectedLine);
    }

    const updatedSection = lines.join("\n");
    result =
      result.slice(0, start) + updatedSection + result.slice(end);
  }

  return result;
}

function applyComponentAccessibility(source, fileLabel) {
  const cjs = fileLabel.endsWith(".cjs");
  const useRef = cjs ? "_react.useRef" : "useRef";

  // Keep matches local to each component: the bundle repeats focus handlers.
  function patchComponent(name, from, to) {
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf("\n}\n", start);
    if (start < 0 || end < 0) throw new Error(`${fileLabel}: missing ${name}`);
    const updated = replaceOnce(source.slice(start, end), {
      label: `${fileLabel} ${name}`,
      from,
      to,
    });
    source = source.slice(0, start) + updated + source.slice(end);
  }

  // Let Radix focus this menu's own trigger on Escape. Keep Better Auth UI's
  // focus suppression for selections that navigate and for outside clicks.
  const sessionLine = 'const { data: sessionData, isPending: sessionPending } = useSession();';
  patchComponent(
    'UserButton',
    sessionLine,
    `${sessionLine}
  const returnFocusOnEscape = ${useRef}(false);`,
  );
  patchComponent(
    'UserButton',
    'onCloseAutoFocus: (e) => e.preventDefault(),',
    `onEscapeKeyDown: (event) => {
          returnFocusOnEscape.current = !event.defaultPrevented;
        },
        onCloseAutoFocus: (event) => {
          if (!returnFocusOnEscape.current) event.preventDefault();
          returnFocusOnEscape.current = false;
        },`,
  );

  patchComponent("SettingsCardHeader", "children: title", `role: "heading",
        "aria-level": 2,
        children: title`);

  // A controlled dialog without a Radix DialogTrigger needs an explicit return target.
  const state = "const [showPasswordDialog, setShowPasswordDialog]";
  patchComponent("TwoFactorCard", state, `const triggerRef = ${useRef}(null);
  ${state}`);
  patchComponent("TwoFactorCard", "action: () => setShowPasswordDialog(true)",
    `action: (event) => {
          triggerRef.current = event.currentTarget;
          setShowPasswordDialog(true);
        }`);
  patchComponent("TwoFactorCard", "open: showPasswordDialog,",
    `triggerRef,
        open: showPasswordDialog,`);
  patchComponent("TwoFactorPasswordDialog", "  ...props\n})", "  triggerRef,\n  ...props\n})");
  const dialog = "DialogContent,\n      {";
  patchComponent("TwoFactorPasswordDialog", dialog, `${dialog}
        onCloseAutoFocus: (event) => {
          if (triggerRef.current?.isConnected) {
            event.preventDefault();
            triggerRef.current.focus();
          }
        },`);
  return source;
}

function patchFile(relativePath) {
  const filePath = path.join(packageDir, relativePath);
  const original = fs.readFileSync(filePath, "utf8");

  let patched = applyFocusRing(original, relativePath);
  patched = applyPasswordToggle(patched, relativePath);
  patched = applyEmailValidation(patched, relativePath);
  patched = applyRequiredAttributes(patched, relativePath);
  patched = applyComponentAccessibility(patched, relativePath);

  if (patched !== original) {
    fs.writeFileSync(filePath, patched);
    return true;
  }
  return false;
}

const changedFiles = DIST_FILES.filter(patchFile);

// The upstream client entry also exports every account, sign-in and security
// form. Build a narrow entry from the patched package for the workspace shell.
// Leave the provider's original chunks external: all routes must share the
// exact same React context, including routes that still use the full entry.
const workspaceExports = "AuthUIProvider, RedirectToSignIn, UserButton";
const dist = path.join(packageDir, "dist");
await build({
  stdin: {
    contents: `export { ${workspaceExports} } from "./index.js";`,
    resolveDir: dist,
  },
  banner: { js: '"use client";' },
  bundle: true,
  format: "esm",
  outfile: path.join(dist, "workspace.js"),
  plugins: [{
    name: "share-auth-ui-dependencies",
    setup(builder) {
      builder.onResolve({ filter: /^(?:[^.]|\.\/chunk-)/ }, ({ path }) => ({
        path,
        external: true,
        sideEffects: false,
      }));
    },
  }],
});
fs.writeFileSync(
  path.join(dist, "workspace.d.ts"),
  `export { ${workspaceExports} } from "./index.js";\n`,
);
manifest.exports["./workspace"] = {
  types: "./dist/workspace.d.ts",
  import: "./dist/workspace.js",
  require: "./dist/index.cjs",
};
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 4)}\n`);

if (changedFiles.length > 0) {
  console.log(
    `Patched ${PACKAGE_NAME}@${EXPECTED_VERSION}: ${changedFiles.join(", ")}`,
  );
} else {
  console.log(
    `${PACKAGE_NAME}@${EXPECTED_VERSION} compatibility patches already applied.`,
  );
}
