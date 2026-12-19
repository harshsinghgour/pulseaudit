"use client";

import { useId, useRef, useState } from "react";
import {
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  parseFollowerSampleText,
  SAMPLE_FOLLOWER_CSV,
} from "@/lib/analytics/csv-parser";
import type {
  CommentItem,
  FollowerAccount,
  InstagramPost,
  InstagramProfileInput,
  PostMediaType,
} from "@/lib/analytics/types";

interface PostDraft {
  id: string;
  type: PostMediaType;
  likes: string;
  comments: string;
  views: string;
}

interface ManualAuditViewProps {
  isSubmitting: boolean;
  onSubmitManual: (profile: InstagramProfileInput) => Promise<void>;
}

function createInitialPosts(): PostDraft[] {
  return [
    { id: "p1", type: "reel", likes: "1840", comments: "58", views: "24500" },
    { id: "p2", type: "carousel", likes: "1520", comments: "44", views: "" },
    { id: "p3", type: "reel", likes: "2210", comments: "71", views: "31200" },
    { id: "p4", type: "image", likes: "1390", comments: "36", views: "" },
    { id: "p5", type: "reel", likes: "1960", comments: "63", views: "26800" },
    { id: "p6", type: "carousel", likes: "1670", comments: "49", views: "" },
  ];
}

export function ManualAuditView({
  isSubmitting,
  onSubmitManual,
}: ManualAuditViewProps) {
  const uid = useId();
  const handleRef = useRef<HTMLInputElement>(null);
  const followersRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [category, setCategory] = useState("Lifestyle & Creator");
  const [bio, setBio] = useState("");
  const [followersCount, setFollowersCount] = useState("");
  const [followingCount, setFollowingCount] = useState("");
  const [postsCount, setPostsCount] = useState("");
  const [isVerified, setIsVerified] = useState(false);

  const [postDrafts, setPostDrafts] = useState<PostDraft[]>(createInitialPosts);
  const [commentsPaste, setCommentsPaste] = useState("");
  const [uploadedFollowers, setUploadedFollowers] = useState<FollowerAccount[]>([]);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    followersCount?: string;
  }>({});

  const loadSuspiciousTemplate = () => {
    setUsername("fashion.boost.daily");
    setFullName("Fashion Boost Daily");
    setCategory("Fashion & Luxury");
    setBio("Daily luxury inspo · DM for promos");
    setFollowersCount("185000");
    setFollowingCount("4300");
    setPostsCount("42");
    setIsVerified(false);
    setPostDrafts([
      { id: "s1", type: "image", likes: "620", comments: "2", views: "" },
      { id: "s2", type: "reel", likes: "615", comments: "1", views: "1800" },
      { id: "s3", type: "image", likes: "630", comments: "2", views: "" },
      { id: "s4", type: "reel", likes: "610", comments: "3", views: "1650" },
      { id: "s5", type: "carousel", likes: "625", comments: "1", views: "" },
      { id: "s6", type: "image", likes: "618", comments: "2", views: "" },
    ]);
    setCommentsPaste(
      "bot_9281: 🔥🔥🔥\npromo_hub: DM us to promote this!\nuser_4412: Nice!\nuser_4412: Awesome!"
    );
    setFieldErrors({});
  };

  const loadHealthyTemplate = () => {
    setUsername("sara.ceramics");
    setFullName("Sara Kim Ceramics");
    setCategory("Art & Craft");
    setBio("Wheel-thrown stoneware in Seattle · Shop restock Fridays");
    setFollowersCount("36500");
    setFollowingCount("480");
    setPostsCount("215");
    setIsVerified(false);
    setPostDrafts(createInitialPosts());
    setCommentsPaste(
      "claire_home: Do you ship the speckled matcha bowls to Canada?\nnoah.bakes: That cobalt glaze turned out gorgeous!\nmeera_n: Setting my alarm for Friday's restock!"
    );
    setFieldErrors({});
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseFollowerSampleText(text);
    if (parsed.error || parsed.followers.length === 0) {
      setUploadError(parsed.error || "Could not parse uploaded file.");
      setUploadedFollowers([]);
      setUploadedFileName(null);
      return;
    }
    setUploadedFollowers(parsed.followers);
    setUploadedFileName(file.name);
    e.target.value = "";
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_FOLLOWER_CSV], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "instagram-followers-sample-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const addPostRow = () => {
    setPostDrafts((prev) => [
      ...prev,
      {
        id: `p-${Date.now()}`,
        type: "reel",
        likes: "",
        comments: "",
        views: "",
      },
    ]);
  };

  const updatePostRow = (
    id: string,
    key: keyof PostDraft,
    value: string
  ) => {
    setPostDrafts((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [key]: value } : row))
    );
  };

  const removePostRow = (id: string) => {
    setPostDrafts((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const validateUsername = (val: string) => {
    const cleaned = val.trim().replace(/^@+/, "");
    if (!cleaned) return "Enter an Instagram handle (e.g. maya.minimal).";
    return undefined;
  };

  const validateFollowers = (val: string) => {
    const n = Number(val.replace(/[,\s]/g, ""));
    if (!Number.isFinite(n) || n < 1) {
      return "Enter a valid follower count greater than 0.";
    }
    return undefined;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const uErr = validateUsername(username);
    const fErr = validateFollowers(followersCount);
    if (uErr || fErr) {
      setFieldErrors({ username: uErr, followersCount: fErr });
      if (uErr) handleRef.current?.focus();
      else if (fErr) followersRef.current?.focus();
      return;
    }

    const now = Date.now();
    const posts: InstagramPost[] = postDrafts
      .map((row, idx): InstagramPost | null => {
        const likes = Number(row.likes.replace(/[,\s]/g, ""));
        const comments = Number(row.comments.replace(/[,\s]/g, "")) || 0;
        const views = Number(row.views.replace(/[,\s]/g, "")) || 0;
        if (!Number.isFinite(likes) || likes < 0 || row.likes.trim() === "") {
          return null;
        }
        return {
          id: `manual-${idx + 1}`,
          type: row.type,
          likesCount: Math.round(likes),
          commentsCount: Math.max(0, Math.round(comments)),
          viewsCount: views > 0 ? Math.round(views) : undefined,
          timestamp: new Date(now - (idx + 1) * 4 * 86_400_000).toISOString(),
          caption: `Audited ${row.type} #${idx + 1}`,
        };
      })
      .filter((p): p is InstagramPost => p !== null);

    const parsedComments: CommentItem[] = commentsPaste
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const sep = line.indexOf(":");
        if (sep > 0 && sep < 32) {
          return {
            id: `mc-${idx}`,
            username: line.slice(0, sep).replace(/^@/, "").trim() || `user_${idx}`,
            text: line.slice(sep + 1).trim(),
          };
        }
        return {
          id: `mc-${idx}`,
          username: `commenter_${idx + 1}`,
          text: line,
        };
      });

    const profile: InstagramProfileInput = {
      username,
      fullName: fullName.trim() || `@${username.replace(/^@/, "")}`,
      bio: bio.trim(),
      category: category.trim() || "Creator",
      isVerified,
      followersCount: Math.round(Number(followersCount.replace(/[,\s]/g, ""))),
      followingCount: Math.max(
        0,
        Math.round(Number(followingCount.replace(/[,\s]/g, "")) || 0)
      ),
      postsCount: Math.max(
        posts.length,
        Math.round(Number(postsCount.replace(/[,\s]/g, "")) || posts.length)
      ),
      posts,
      followerSample: uploadedFollowers.length > 0 ? uploadedFollowers : undefined,
      commentSample: parsedComments.length > 0 ? parsedComments : undefined,
      dataSource: uploadedFollowers.length > 0 ? "csv_upload" : "manual",
      fetchedAt: new Date().toISOString(),
    };

    await onSubmitManual(profile);
  };

  return (
    <section aria-labelledby={`${uid}-manual-title`} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id={`${uid}-manual-title`}
            className="text-2xl font-extrabold tracking-tight text-slate-900"
          >
            Manual &amp; CSV Audit Studio
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Audit any real Instagram profile 100% free with zero API keys. Enter public
            metrics and recent posts, or upload a follower sample CSV/JSON for deep bot
            classification.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadHealthyTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 min-h-10 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Fill Healthy Example
          </button>
          <button
            type="button"
            onClick={loadSuspiciousTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 min-h-10 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Fill Bot-Inflated Example
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        aria-labelledby={`${uid}-manual-title`}
        noValidate
        className="space-y-6"
      >
        {/* Profile Core Metrics */}
        <fieldset className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
          <legend className="text-base font-bold text-slate-900 px-1">
            1. Instagram Profile Overview
          </legend>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <label
                htmlFor={`${uid}-username`}
                className="block text-sm font-semibold text-slate-800"
              >
                Instagram Handle <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                ref={handleRef}
                id={`${uid}-username`}
                name="username"
                type="text"
                required
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (fieldErrors.username) {
                    setFieldErrors((prev) => ({ ...prev, username: undefined }));
                  }
                }}
                onBlur={() =>
                  setFieldErrors((prev) => ({
                    ...prev,
                    username: validateUsername(username),
                  }))
                }
                aria-invalid={Boolean(fieldErrors.username)}
                aria-describedby={fieldErrors.username ? `${uid}-username-err` : undefined}
                placeholder="e.g. creator.handle"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900 placeholder:text-slate-400"
              />
              {fieldErrors.username ? (
                <p id={`${uid}-username-err`} role="alert" className="text-xs font-medium text-rose-600">
                  {fieldErrors.username}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${uid}-followers`}
                className="block text-sm font-semibold text-slate-800"
              >
                Total Followers <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                ref={followersRef}
                id={`${uid}-followers`}
                name="followers"
                type="text"
                inputMode="numeric"
                required
                value={followersCount}
                onChange={(e) => {
                  setFollowersCount(e.target.value);
                  if (fieldErrors.followersCount) {
                    setFieldErrors((prev) => ({ ...prev, followersCount: undefined }));
                  }
                }}
                onBlur={() =>
                  setFieldErrors((prev) => ({
                    ...prev,
                    followersCount: validateFollowers(followersCount),
                  }))
                }
                aria-invalid={Boolean(fieldErrors.followersCount)}
                aria-describedby={
                  fieldErrors.followersCount ? `${uid}-followers-err` : undefined
                }
                placeholder="e.g. 42800"
                className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900 tabular-nums placeholder:text-slate-400"
              />
              {fieldErrors.followersCount ? (
                <p id={`${uid}-followers-err`} role="alert" className="text-xs font-medium text-rose-600">
                  {fieldErrors.followersCount}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${uid}-following`}
                className="block text-sm font-semibold text-slate-800"
              >
                Following Count
              </label>
              <input
                id={`${uid}-following`}
                name="following"
                type="text"
                inputMode="numeric"
                value={followingCount}
                onChange={(e) => setFollowingCount(e.target.value)}
                placeholder="e.g. 540"
                className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900 tabular-nums placeholder:text-slate-400"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${uid}-posts-count`}
                className="block text-sm font-semibold text-slate-800"
              >
                Total Posts
              </label>
              <input
                id={`${uid}-posts-count`}
                name="postsCount"
                type="text"
                inputMode="numeric"
                value={postsCount}
                onChange={(e) => setPostsCount(e.target.value)}
                placeholder="e.g. 210"
                className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900 tabular-nums placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor={`${uid}-fullname`}
                className="block text-sm font-semibold text-slate-800"
              >
                Display Name (optional)
              </label>
              <input
                id={`${uid}-fullname`}
                name="fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Creator full name"
                className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${uid}-category`}
                className="block text-sm font-semibold text-slate-800"
              >
                Niche / Category
              </label>
              <input
                id={`${uid}-category`}
                name="category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Beauty, Tech, Fitness"
                className="audit-input w-full rounded-xl border border-slate-300 bg-white px-3.5 text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-end pb-2">
              <div className="flex items-center gap-2.5">
                <input
                  id={`${uid}-verified`}
                  name="isVerified"
                  type="checkbox"
                  checked={isVerified}
                  onChange={(e) => setIsVerified(e.target.checked)}
                  className="h-5 w-5 rounded border-slate-300 accent-indigo-600 cursor-pointer"
                />
                <label
                  htmlFor={`${uid}-verified`}
                  className="text-sm font-semibold text-slate-800 cursor-pointer"
                >
                  Instagram Verified Badge
                </label>
              </div>
            </div>
          </div>
        </fieldset>

        {/* Recent Posts Performance */}
        <fieldset className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <legend className="text-base font-bold text-slate-900">
                2. Recent Posts (Recommended: 6–12 posts for accurate Median ER &amp;
                Auto-Liker Variance)
              </legend>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter likes, comments, and optional Reel views from the profile&apos;s latest
                posts.
              </p>
            </div>
            <button
              type="button"
              onClick={addPostRow}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-10 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Post Row
            </button>
          </div>

          <div className="space-y-2.5">
            {postDrafts.map((row, idx) => (
              <div
                key={row.id}
                className="grid grid-cols-12 gap-2.5 items-center rounded-xl border border-slate-100 bg-slate-50/70 p-2.5"
              >
                <div className="col-span-12 sm:col-span-2 text-xs font-bold text-slate-500 pl-1">
                  Post #{idx + 1}
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label htmlFor={`${uid}-type-${row.id}`} className="visually-hidden">
                    Post {idx + 1} format
                  </label>
                  <select
                    id={`${uid}-type-${row.id}`}
                    value={row.type}
                    onChange={(e) =>
                      updatePostRow(row.id, "type", e.target.value as PostMediaType)
                    }
                    className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
                  >
                    <option value="reel">Reel</option>
                    <option value="carousel">Carousel</option>
                    <option value="image">Image</option>
                  </select>
                </div>
                <div className="col-span-4 sm:col-span-3">
                  <label htmlFor={`${uid}-likes-${row.id}`} className="visually-hidden">
                    Post {idx + 1} likes
                  </label>
                  <input
                    id={`${uid}-likes-${row.id}`}
                    type="text"
                    inputMode="numeric"
                    value={row.likes}
                    onChange={(e) => updatePostRow(row.id, "likes", e.target.value)}
                    placeholder="Likes"
                    className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label htmlFor={`${uid}-comments-${row.id}`} className="visually-hidden">
                    Post {idx + 1} comments
                  </label>
                  <input
                    id={`${uid}-comments-${row.id}`}
                    type="text"
                    inputMode="numeric"
                    value={row.comments}
                    onChange={(e) => updatePostRow(row.id, "comments", e.target.value)}
                    placeholder="Comments"
                    className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <div className="col-span-10 sm:col-span-2">
                  <label htmlFor={`${uid}-views-${row.id}`} className="visually-hidden">
                    Post {idx + 1} reel views (optional)
                  </label>
                  <input
                    id={`${uid}-views-${row.id}`}
                    type="text"
                    inputMode="numeric"
                    value={row.views}
                    onChange={(e) => updatePostRow(row.id, "views", e.target.value)}
                    placeholder="Views (opt)"
                    className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removePostRow(row.id)}
                    aria-label={`Remove post row ${idx + 1}`}
                    disabled={postDrafts.length <= 1}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </fieldset>

        {/* Optional Deep Follower CSV/JSON + Comments */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <fieldset className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <legend className="text-base font-bold text-slate-900 px-1">
              3. Optional: Follower Sample CSV / JSON (Direct Bot Audit)
            </legend>
            <p className="text-xs text-slate-500">
              Upload an exported follower sample (CSV or JSON) to classify individual accounts
              into Real People, Influencers, Mass Followers, and Suspicious/Bots.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer min-h-12">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Choose CSV or JSON File</span>
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleCsvUpload}
                  className="visually-hidden"
                />
              </label>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-12 cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download Sample Template
              </button>
            </div>

            {uploadedFileName ? (
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Loaded {uploadedFollowers.length} followers from {uploadedFileName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUploadedFollowers([]);
                    setUploadedFileName(null);
                  }}
                  className="font-bold underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <FileSpreadsheet className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>
                  Supported columns: username, full_name, has_profile_pic, bio,
                  followers_count, following_count, posts_count
                </span>
              </div>
            )}

            {uploadError ? (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {uploadError}
              </p>
            ) : null}
          </fieldset>

          <fieldset className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-3">
            <legend className="text-base font-bold text-slate-900 px-1">
              4. Optional: Paste Recent Comments (Pod &amp; Spam Check)
            </legend>
            <label htmlFor={`${uid}-comments-paste`} className="block text-xs text-slate-500">
              One comment per line (format: <code>username: comment text</code> or just the
              comment text).
            </label>
            <textarea
              id={`${uid}-comments-paste`}
              name="commentsPaste"
              rows={5}
              value={commentsPaste}
              onChange={(e) => setCommentsPaste(e.target.value)}
              placeholder={"claire_home: Where did you get that lamp?\nbot_9912: 🔥🔥🔥\npromo_dm: DM us to promote your page!"}
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </fieldset>
        </div>

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 min-h-12 cursor-pointer"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            {isSubmitting ? "Running Forensic Audit..." : "Run Full Fake Follower & ER Audit"}
          </button>
        </div>
      </form>
    </section>
  );
}
