"use client";

import { useState } from "react";
import {
  ExternalLink,
  Eye,
  Film,
  Flame,
  Heart,
  Image as ImageIcon,
  Layers,
  MessageCircle,
} from "lucide-react";
import { formatCompactNumber, formatShortDate } from "@/lib/analytics/format";
import type { AuditedPost } from "@/lib/analytics/types";

interface PostCardProps {
  post: AuditedPost;
  rank?: number;
}

export function PostCard({ post, rank }: PostCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const showImg = Boolean(post.thumbnailUrl) && !imgFailed;
  const proxiedSrc = post.thumbnailUrl
    ? `/api/image-proxy?url=${encodeURIComponent(post.thumbnailUrl)}`
    : "";

  const TypeIcon =
    post.type === "reel"
      ? Film
      : post.type === "carousel"
        ? Layers
        : ImageIcon;

  return (
    <article className="group rounded-2xl border border-slate-200/90 bg-white overflow-hidden flex flex-col hover:border-slate-300 hover:shadow-sm transition">
      {/* Visual Media Cover */}
      <div className="relative aspect-[4/3] w-full bg-gradient-to-br from-slate-100 via-indigo-50/60 to-rose-50/70 overflow-hidden">
        {showImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={proxiedSrc}
            alt={post.caption ? post.caption.slice(0, 80) : "Instagram post preview"}
            loading={typeof rank === "number" ? "eager" : "lazy"}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/90 text-slate-500 shadow-xs">
              <TypeIcon className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {post.type}
            </span>
          </div>
        )}

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {typeof rank === "number" ? (
              <span className="rounded-md bg-slate-900/85 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
                #{rank}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 rounded-md bg-white/92 px-2 py-0.5 text-[11px] font-semibold text-slate-800 capitalize shadow-xs backdrop-blur-xs">
              <TypeIcon className="h-3 w-3" aria-hidden="true" />
              {post.type}
            </span>
            {post.isViralOutlier ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/95 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs">
                <Flame className="h-3 w-3" aria-hidden="true" />
                Viral
              </span>
            ) : null}
            {post.isSponsored ? (
              <span className="rounded-md bg-rose-600/95 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs">
                Paid / Ad
              </span>
            ) : null}
          </div>

          {post.permalink ? (
            <a
              href={post.permalink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open post on Instagram"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/92 text-slate-700 hover:bg-white hover:text-rose-600 shadow-xs transition"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : null}
        </div>

        {/* Bottom ER Pill */}
        <div className="absolute bottom-2.5 right-2.5">
          <span className="rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-bold text-white tabular-nums backdrop-blur-xs">
            {post.likesHidden ? "Likes hidden" : `ER ${post.engagementRate}%`}
          </span>
        </div>
      </div>

      {/* Caption & Stats */}
      <div className="flex flex-1 flex-col justify-between p-3.5 gap-3">
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-slate-400">
            {formatShortDate(post.timestamp)}
          </div>
          <p className="text-xs text-slate-700 line-clamp-2 leading-relaxed">
            {post.caption || "Instagram post"}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs tabular-nums">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1 font-bold text-slate-900">
              <Heart className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
              {post.likesHidden ? "—" : formatCompactNumber(post.likesCount)}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-slate-900">
              <MessageCircle
                className="h-3.5 w-3.5 text-indigo-500"
                aria-hidden="true"
              />
              {formatCompactNumber(post.commentsCount)}
            </span>
          </div>
          {post.viewsCount ? (
            <span className="inline-flex items-center gap-1 font-medium text-slate-500">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              {formatCompactNumber(post.viewsCount)}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
