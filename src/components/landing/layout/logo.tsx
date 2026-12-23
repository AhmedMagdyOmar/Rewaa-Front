import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { LOGO_DARK_PATH, LOGO_LIGHT_PATH, LOGO_VIEWBOX } from "./logo-paths";

export interface LogoProps {
  /**
   * Alt text for the image logo.
   */
  alt?: string;
  /**
   * Optional image source for the logo.
   */
  logoImage?: string;
  /**
   * Optional SVG component or element for the logo.
   */
  logoSvg?: React.ReactNode;
  /**
   * Width of the logo (default: 30)
   */
  width?: number;
  /**
   * Height of the logo (default: 30)
   */
  height?: number;
  /**
   * Additional class names for the container.
   */
  className?: string;
}

/**
 * A flexible logo component that supports text, images, or SVGs.
 *
 * @param {LogoProps} props - The component props.
 * @param {string} [props.alt] - Alt text for the image logo.
 * @param {string} [props.logoImage] - Optional image URL for the logo.
 * @param {React.ReactNode} [props.logoSvg] - Optional SVG element or component for the logo.
 * @param {number} [props.width=30] - The width of the logo in pixels.
 * @param {number} [props.height=30] - The height of the logo in pixels.
 * @param {string} [props.className] - Additional CSS classes for the container.
 *
 * @example
 * ```tsx
 * <Logo logoImage="/logo.png" />
 * <Logo logoSvg={<MySvg />} />
 * ```
 */

export interface LogoIconProps {
  width?: number;
  height?: number;
  className?: string;
  variant?: "color" | "white" | "monochrome";
}

export function LogoIcon({ width = 32, height = 20, className, variant = "color" }: LogoIconProps) {
  // Brand colours come from --logo-light / --logo-dark, so the logo lightens in dark mode.
  const lightBlue =
    variant === "white"
      ? "#ffffff"
      : variant === "monochrome"
        ? "currentColor"
        : "var(--logo-light)";
  const darkBlue =
    variant === "white"
      ? "#ffffff"
      : variant === "monochrome"
        ? "currentColor"
        : "var(--logo-dark)";

  return (
    <svg
      width={width}
      height={height}
      viewBox={LOGO_VIEWBOX}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <g>
        <path style={{ fill: lightBlue }} d={LOGO_LIGHT_PATH} />
        <path style={{ fill: darkBlue }} d={LOGO_DARK_PATH} />
      </g>
    </svg>
  );
}

export function Logo({ alt, logoImage, logoSvg, width = 48, height = 48, className }: LogoProps) {
  const imageAlt = alt || "رواء";
  const renderedSvg = logoSvg ?? <LogoIcon width={width} height={height} />;

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {logoImage ? (
        <Image
          src={logoImage}
          alt={imageAlt}
          width={width}
          height={height}
          className="object-contain"
          priority
        />
      ) : renderedSvg ? (
        <div
          className="flex items-center justify-center shrink-0 [&>svg]:w-full [&>svg]:h-full"
          style={{ width, height }}
          {...(typeof renderedSvg === "string"
            ? { dangerouslySetInnerHTML: { __html: renderedSvg } }
            : { children: renderedSvg })}
        />
      ) : null}
    </div>
  );
}
