"use client";

import { useState } from "react";

interface AvatarBadgeProps {
  username: string;
  fullName?: string;
  avatarUrl?: string;
  avatarColor?: string;
  size?: "sm" | "md" | "lg";
}

const SIZE_MAP = {
  sm: "h-9 w-9 text-xs",
  md: "h-12 w-12 text-sm",
  lg: "h-16 w-16 text-xl",
};

export function AvatarBadge({
  username,
  fullName,
  avatarUrl,
  avatarColor = "#4F46E5",
  size = "md",
}: AvatarBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = (fullName || username || "IG")
    .replace(/^@/, "")
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "IG";

  const showImg = Boolean(avatarUrl) && !imgFailed;
  const proxiedSrc = avatarUrl
    ? `/api/image-proxy?url=${encodeURIComponent(avatarUrl)}`
    : "";

  return (
    <div
      className={`${SIZE_MAP[size]} relative shrink-0 overflow-hidden rounded-full font-bold text-white ring-2 ring-white shadow-sm flex items-center justify-center select-none`}
      style={{ backgroundColor: avatarColor }}
      aria-hidden="true"
    >
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={proxiedSrc}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
