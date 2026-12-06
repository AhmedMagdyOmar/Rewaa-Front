"use client";

import { useTranslations, useLocale } from "next-intl";
import {
  useRef,
  useState,
  useMemo,
  type ForwardedRef,
  useEffect,
  useImperativeHandle,
} from "react";
import {
  MDXEditor,
  toolbarPlugin,
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  thematicBreakPlugin,
  UndoRedo,
  BoldItalicUnderlineToggles,
  BlockTypeSelect,
  ListsToggle,
  CreateLink,
  type MDXEditorMethods,
  type MDXEditorProps,
} from "@mdxeditor/editor";
import { cn } from "@/lib/utils";
import { htmlToMarkdown, isHtml } from "@/lib/rich-content";
import "@mdxeditor/editor/style.css";

export default function InitializedMDXEditor({
  className,
  contentEditableClassName,
  editorRef,
  markdown: rawMarkdown,
  onError,
  ...props
}: { editorRef?: ForwardedRef<MDXEditorMethods> } & MDXEditorProps) {
  // 1. Fetch the Editor namespace translations and current locale
  const t = useTranslations("editor");
  const locale = useLocale();
  const isRtl = locale === "ar";
  const internalRef = useRef<MDXEditorMethods>(null);
  const [parseError, setParseError] = useState(false);

  // Admin (Filament) values are HTML; convert so MDXEditor can parse them. This is
  // derived only (no onChange on mount), so the form stays clean until the teacher edits.
  const markdown = useMemo(
    () => (isHtml(rawMarkdown) ? htmlToMarkdown(rawMarkdown) : rawMarkdown),
    [rawMarkdown],
  );

  useImperativeHandle(editorRef, () => internalRef.current!, []);

  // Sync editor markdown when value changes externally (e.g. initial course load)
  useEffect(() => {
    if (internalRef.current) {
      const currentVal = internalRef.current.getMarkdown();
      if (currentVal !== markdown) {
        internalRef.current.setMarkdown(markdown || "");
      }
    }
  }, [markdown]);

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="w-full min-h-32 border rounded-md overflow-hidden bg-background"
    >
      {parseError && (
        <p role="alert" className="bg-destructive/10 text-destructive px-3 py-1 text-xs">
          {t.has("parseError")
            ? t("parseError")
            : "Some content could not be displayed in the editor. Saving may overwrite it."}
        </p>
      )}
      <MDXEditor
        markdown={markdown}
        onError={(payload) => {
          console.error("MDXEditor parse error", payload);
          setParseError(true);
          onError?.(payload);
        }}
        className={cn("w-full h-full", className)}
        contentEditableClassName={cn(
          "prose max-w-none p-3 font-[inherit]!",
          // 2. Force text alignment for RTL languages if Tailwind's typography plugin interferes
          isRtl && "text-right",
          contentEditableClassName,
        )}
        // 4. Hook up next-intl
        translation={(key, defaultValue, interpolations) => {
          if (t.has(key)) {
            return t(key, interpolations);
          }
          return defaultValue;
        }}
        plugins={[
          headingsPlugin(),
          listsPlugin(),
          quotePlugin(),
          thematicBreakPlugin(),
          toolbarPlugin({
            toolbarContents: () => (
              <>
                <UndoRedo />
                <BoldItalicUnderlineToggles />
                <BlockTypeSelect />
                <ListsToggle />
                <CreateLink />
              </>
            ),
          }),
        ]}
        {...props}
        ref={internalRef}
      />
    </div>
  );
}
