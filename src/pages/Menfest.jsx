import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import {
  filterAndSortActiveMenfest,
  formatMenfestDateTime,
} from "../utils/menfestDate";
import {
  getMenfestList,
  addMenfest,
  addMenfestReply,
  toggleLikeMenfest,
  isSupabaseConfigured,
} from "../lib/supabase";

const COLOR_OPTIONS = [
  { id: "violet", label: "Ungu / Violet", hex: "#8B5CF6", darkHex: "#C4B5FD", lightHex: "#6D28D9", bg: "bg-violet-500" },
  { id: "electric-blue", label: "Biru Elektrik", hex: "#3B82F6", darkHex: "#93C5FD", lightHex: "#1D4ED8", bg: "bg-blue-500" },
  { id: "cyan", label: "Sky Blue / Cyan", hex: "#06B6D4", darkHex: "#67E8F9", lightHex: "#0E7490", bg: "bg-cyan-500" },
  { id: "emerald", label: "Hijau Emerald", hex: "#10B981", darkHex: "#6EE7B7", lightHex: "#047857", bg: "bg-emerald-500" },
  { id: "lime", label: "Lime Neon", hex: "#84CC16", darkHex: "#BEF264", lightHex: "#3F6212", bg: "bg-lime-500" },
  { id: "amber", label: "Kuning Amber", hex: "#F59E0B", darkHex: "#FCD34D", lightHex: "#B45309", bg: "bg-amber-500" },
  { id: "orange", label: "Oranye Sunset", hex: "#F97316", darkHex: "#FDBA74", lightHex: "#C2410C", bg: "bg-orange-500" },
  { id: "rose", label: "Merah Rose", hex: "#F43F5E", darkHex: "#FDA4AF", lightHex: "#BE123C", bg: "bg-rose-500" },
  { id: "magenta", label: "Pink Magenta", hex: "#EC4899", darkHex: "#F9A8D4", lightHex: "#BE185D", bg: "bg-pink-500" },
  { id: "lavender", label: "Indigo Lavender", hex: "#6366F1", darkHex: "#A5B4FC", lightHex: "#4338CA", bg: "bg-indigo-500" },
  { id: "purple", label: "Ungu Klasik", hex: "#9333EA", darkHex: "#D8B4FE", lightHex: "#7E22CE", bg: "bg-purple-500" },
];

const getColorOption = (color) =>
  COLOR_OPTIONS.find((option) => option.id === color) || COLOR_OPTIONS[0];

export default function Menfest({ onMenfestChange, menfestList: initialMenfestList = [] }) {
  const { isDark } = useTheme();
  const toast = useToast();
  const [menfestList, setMenfestList] = useState(() =>
    filterAndSortActiveMenfest(initialMenfestList),
  );
  const [loading, setLoading] = useState(() => menfestList.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [isSupabase, setIsSupabase] = useState(() => isSupabaseConfigured());
  const [search, setSearch] = useState("");
  const likingIdsRef = useRef(new Set());
  const timersRef = useRef([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
    };
  }, []);

  const commitMenfestList = useCallback(
    (updater) => {
      setMenfestList((prev) => {
        const nextList =
          typeof updater === "function" ? updater(prev) : updater;
        return filterAndSortActiveMenfest(nextList);
      });
    },
    [],
  );

  // Sinkronkan perubahan daftar ke parent di luar render/updater fase child.
  useEffect(() => {
    onMenfestChange?.(menfestList);
  }, [menfestList, onMenfestChange]);

  // Form input
  const [toWho, setToWho] = useState("");
  const [sender, setSender] = useState("");
  const [isAnon, setIsAnon] = useState(true);
  const [message, setMessage] = useState("");
  const [selectedColor, setSelectedColor] = useState("violet");
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [expandedReplies, setExpandedReplies] = useState({});
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [likedPopId, setLikedPopId] = useState(null);

  const getReplyDraft = (itemId) => replyDrafts[itemId] || { sender: "", text: "" };
  const updateReplyDraft = (itemId, field, value) => {
    setReplyDrafts((prev) => ({
      ...prev,
      [itemId]: { ...(prev[itemId] || { sender: "", text: "" }), [field]: value },
    }));
  };

  // Load menfest
  const fetchMenfestData = useCallback(async ({ showFeedback = false } = {}) => {
    if (showFeedback) setRefreshing(true);
    try {
      const res = await getMenfestList();
      const nextList = filterAndSortActiveMenfest(res.data || []);
      commitMenfestList(nextList);
      setIsSupabase(res.isSupabase || isSupabaseConfigured());
    } catch (err) {
      console.warn("Gagal memuat menfest:", err);
      if (showFeedback) {
        toast.error("Gagal menyegarkan feed", err?.message || "Silakan coba lagi.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [commitMenfestList, toast]);

  useEffect(() => {
    let isMounted = true;
    getMenfestList()
      .then((res) => {
        if (!isMounted) return;
        commitMenfestList(filterAndSortActiveMenfest(res.data || []));
        setIsSupabase(res.isSupabase || isSupabaseConfigured());
      })
      .catch((err) => {
        console.warn("Gagal memuat menfest:", err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    const handleUpdated = () => fetchMenfestData();
    window.addEventListener("classhub:menfest-updated", handleUpdated);
    return () => {
      isMounted = false;
      window.removeEventListener("classhub:menfest-updated", handleUpdated);
    };
  }, [commitMenfestList, fetchMenfestData]);

  const handleKirim = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;

    try {
      setSubmitting(true);
      const payload = {
        to_who: toWho.trim() || "Semua Orang",
        sender: isAnon ? "Anonim 🎭" : sender.trim() || "Anonim 🎭",
        message: message.trim(),
        color: selectedColor,
      };

      const res = await addMenfest(payload);
      commitMenfestList((prev) => [res, ...prev]);

      // Reset form
      setMessage("");
      setToWho("");
      setSender("");
      setIsAnon(true);
      setSubmitSuccess(true);
      const successTimer = setTimeout(() => setSubmitSuccess(false), 3000);
      timersRef.current.push(successTimer);
      toast.success("Menfest terkirim!", "Pesanmu sudah tampil di dinding Menfest.");
    } catch (err) {
      toast.error("Gagal mengirim Menfest", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (id, currentLikes = 0) => {
    const key = String(id);
    if (likingIdsRef.current.has(key)) return;
    likingIdsRef.current.add(key);

    setLikedPopId(id);
    const popTimer = setTimeout(() => {
      setLikedPopId((current) => (current === id ? null : current));
    }, 300);
    timersRef.current.push(popTimer);

    const optimisticLikes = (Number(currentLikes) || 0) + 1;
    // Optimistic UI update + sinkronisasi ke Beranda (Menfest of the Week)
    commitMenfestList((prev) =>
      prev.map((m) =>
        String(m.id) === key ? { ...m, likes: optimisticLikes } : m,
      ),
    );

    try {
      const result = await toggleLikeMenfest(id, currentLikes);
      if (result && typeof result.likes === "number" && result.likes !== optimisticLikes) {
        commitMenfestList((prev) =>
          prev.map((m) =>
            String(m.id) === key ? { ...m, likes: result.likes } : m,
          ),
        );
      }
    } catch (error) {
      // Kembalikan hitungan like jika penyimpanan ke Supabase gagal
      commitMenfestList((prev) =>
        prev.map((m) =>
          String(m.id) === key ? { ...m, likes: currentLikes } : m,
        ),
      );
      toast.error("Gagal menyukai Menfest", error?.message || "Silakan coba lagi.");
    } finally {
      likingIdsRef.current.delete(key);
    }
  };

  const handleReplySubmit = async (event, itemId) => {
    event.preventDefault();
    const draft = getReplyDraft(itemId);
    if (!draft.text.trim()) return;

    try {
      setReplySubmitting(true);
      const reply = await addMenfestReply(itemId, {
        sender: draft.sender,
        text: draft.text,
      });
      commitMenfestList((prev) =>
        prev.map((item) =>
          String(item.id) === String(itemId)
            ? {
              ...item,
              replies: [
                ...(Array.isArray(item.replies) ? item.replies : []),
                reply,
              ],
            }
            : item,
        ),
      );
      setReplyDrafts((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
      setReplyingTo(null);
      toast.success("Balasan terkirim!", "Balasanmu berhasil ditambahkan.");
    } catch (error) {
      toast.error("Gagal mengirim balasan", error.message);
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleCopy = async (text) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand("copy");
        textarea.remove();
        if (!copied) throw new Error("Clipboard unavailable");
      }
      toast.success("Disalin!", "Pesan menfest berhasil disalin ke clipboard.");
    } catch {
      toast.error("Gagal menyalin pesan", "Silakan salin teks secara manual.");
    }
  };

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return menfestList;
    return menfestList.filter(
      (item) =>
        item.message?.toLowerCase().includes(query) ||
        item.to_who?.toLowerCase().includes(query) ||
        item.sender?.toLowerCase().includes(query),
    );
  }, [menfestList, search]);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header & Status Banner */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              MENFEST CAMPUS FEED
            </span>
            <span className="font-mono-tech text-xs text-[var(--muted)]">·</span>
            {isSupabase ? (
              <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent)]">
                <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
                Supabase Connected
              </span>
            ) : (
              <span className="font-mono-tech inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--muted)]">
                ⚡ Read-Only Lokal
              </span>
            )}
            <span className="sticker-note text-base">sampaikan dengan baik!</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)] sm:text-4xl">
            Menfest & Aspirasi<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
            Kirim pesan anonim, curahan hati, salam apresiasi, atau semangat untuk teman sekelas dan satu fakultas secara aman dan jujur.
          </p>

          {/* 7-Day Auto-Reset Banner */}
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--text)]">
            <span className="shrink-0 text-base">⏳</span>
            <p className="font-medium text-[var(--muted)]">
              Setiap pesan Menfest aktif selama{" "}
              <strong className="text-[var(--text)]">7 hari</strong> sejak
              dikirim agar feed selalu segar &amp; relevan bagi civitas
              akademika FTIA.
            </p>
          </div>
        </div>

        {/* Refresh Feed Button */}
        <button
          type="button"
          onClick={() => fetchMenfestData({ showFeedback: true })}
          disabled={loading || refreshing}
          className="editorial-btn-secondary flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 text-xs disabled:opacity-50"
        >
          <span>🔄</span>
          <span>{loading || refreshing ? "Memuat..." : "Refresh Feed"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* KOLOM KIRI: FORM KIRIM MENFEST */}
        <div className="lg:col-span-1">
          <div className="editorial-card space-y-4 p-5 sm:p-6 lg:sticky lg:top-24">
            <div className="flex items-center gap-3 border-b border-[var(--border)] pb-3.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xl">
                ✍️
              </span>
              <div>
                <h2 className="text-base font-extrabold text-[var(--text)]">Kirim Pesan Menfest</h2>
                <p className="text-xs text-[var(--muted)]">Identitasmu bisa dibuat anonim</p>
              </div>
            </div>

            {submitSuccess && (
              <div className="animate-dropdown-enter rounded-2xl border border-[var(--accent)] bg-[var(--surface)] p-3 text-center text-xs font-bold text-[var(--accent)]">
                🎉 Menfest kamu berhasil dikirim & diposting ke feed!
              </div>
            )}

            <form onSubmit={handleKirim} className="space-y-4 text-xs">
              {/* Kepada */}
              <div>
                <label htmlFor="menfest-to-who" className="mb-1.5 block font-bold text-[var(--text)]">Kepada (To):</label>
                <input
                  id="menfest-to-who"
                  type="text"
                  placeholder="Contoh: Teman-teman IF 2026 / Si dia di lab 3"
                  value={toWho}
                  onChange={(e) => setToWho(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-[var(--text)] placeholder-[var(--muted)] outline-none transition-colors focus:border-[var(--muted)]"
                />
              </div>

              {/* Dari / Anonim Toggle */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="menfest-sender" className="font-bold text-[var(--text)]">Dari (From):</label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] text-[var(--text)] transition-colors hover:border-[var(--muted)]">
                    <input
                      type="checkbox"
                      checked={isAnon}
                      onChange={(e) => setIsAnon(e.target.checked)}
                      className="rounded accent-[var(--accent)]"
                    />
                    <span className="font-semibold">Kirim Anonim 🎭</span>
                  </label>
                </div>

                {!isAnon && (
                  <input
                    id="menfest-sender"
                    type="text"
                    placeholder="Nama pena / inisial kamu..."
                    value={sender}
                    onChange={(e) => setSender(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-[var(--text)] placeholder-[var(--muted)] outline-none transition-colors focus:border-[var(--muted)]"
                  />
                )}
              </div>

              {/* Pilihan Warna Kartu */}
              <div>
                <span className="mb-2 block font-bold text-[var(--text)]">
                  Warna Aksen Kartu:
                </span>
                <div className="mx-auto grid max-w-xs grid-cols-5 gap-2.5 sm:flex sm:max-w-none sm:flex-wrap sm:justify-center sm:gap-2">
                  {COLOR_OPTIONS.map((color) => (
                    <button
                      key={color.id}
                      type="button"
                      title={color.label}
                      aria-label={`Pilih ${color.label}`}
                      aria-pressed={selectedColor === color.id}
                      onClick={() => setSelectedColor(color.id)}
                      className={`h-7 w-7 rounded-full ${color.bg} transition-transform duration-150 hover:scale-110 ${selectedColor === color.id
                          ? "scale-110 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--card)]"
                          : "opacity-65 hover:opacity-100"
                        }`}
                    />
                  ))}
                </div>
              </div>

              {/* Pesan */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="menfest-message" className="font-bold text-[var(--text)]">Isi Pesan Menfest *</label>
                  <span className="font-mono-tech text-[10px] text-[var(--muted)]">
                    {message.length}/500
                  </span>
                </div>
                <textarea
                  id="menfest-message"
                  required
                  rows={4}
                  maxLength={500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ketik pesan yang ingin kamu sampaikan... Bersikaplah sopan dan saling mendukung sesama mahasiswa!"
                  className="w-full resize-none rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs leading-relaxed text-[var(--text)] placeholder-[var(--muted)] outline-none transition-colors focus:border-[var(--muted)]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !message.trim()}
                className="editorial-btn-primary flex w-full items-center justify-center gap-2 py-3 text-xs disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>🚀</span>
                <span>
                  {submitting ? "Mengirim ke Supabase..." : "Kirim Menfest Sekarang"}
                </span>
              </button>
            </form>
          </div>
        </div>

        {/* KOLOM KANAN: FEED MENFEST */}
        <div className="space-y-4 lg:col-span-2">
          {/* Search Filter Bar */}
          <div className="editorial-card flex items-center justify-between gap-3 p-3.5">
            <div className="flex w-full items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs transition-colors focus-within:border-[var(--muted)] sm:w-auto">
              <span className="text-[var(--muted)]">🔍</span>
              <input
                type="text"
                aria-label="Cari pesan Menfest"
                placeholder="Cari pesan, penerima, pengirim..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent text-[var(--text)] placeholder-[var(--muted)] outline-none sm:w-60"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Hapus pencarian Menfest"
                  onClick={() => setSearch("")}
                  className="text-xs text-[var(--muted)] hover:text-[var(--text)]"
                >
                  ✕
                </button>
              )}
            </div>
            <span className="font-mono-tech hidden shrink-0 pr-2 text-xs font-semibold text-[var(--muted)] sm:inline">
              {filtered.length} Menfest
            </span>
          </div>

          {/* Menfest Feed Cards (Solid Editorial Card + Accent Strip) */}
          {loading ? (
            <div className="editorial-card space-y-3 py-16 text-center text-[var(--muted)]">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]" />
              <p className="text-xs font-semibold text-[var(--text)]">Memuat pesan Menfest...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="editorial-card p-12 text-center text-[var(--muted)]">
              <span className="mb-3 block text-5xl">💌</span>
              <p className="text-base font-bold text-[var(--text)]">Belum ada pesan Menfest</p>
              <p className="mt-1 text-xs">
                Jadilah yang pertama mengirim pesan di formulir sebelah kiri!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((item, index) => {
                const accentColor = getColorOption(item.color);
                return (
                  <article
                    key={item.id}
                    style={{
                      borderLeft: `4px solid ${accentColor.hex}`,
                      '--stagger-index': Math.min(index, 6),
                    }}
                    className="animate-card-stagger editorial-card editorial-card-hover relative p-5 sm:p-6"
                  >
                    {/* Header Info */}
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-full border px-3 py-1 text-xs font-bold"
                          style={{
                            borderColor: `${accentColor.hex}55`,
                            backgroundColor: `${accentColor.hex}14`,
                            color: isDark ? accentColor.darkHex : accentColor.lightHex,
                          }}
                        >
                          Kepada: {item.to_who}
                        </span>
                        <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--muted)]">
                          Dari: {item.sender}
                        </span>
                      </div>
                      <time
                        dateTime={item.created_at || undefined}
                        className="font-mono-tech shrink-0 text-[11px] font-medium text-[var(--muted)]"
                      >
                        {formatMenfestDateTime(
                          item.created_at,
                          "Waktu tidak tersedia",
                        )}
                      </time>
                    </div>

                    {/* Pesan Menfest */}
                    <p className="my-3 break-words text-sm font-semibold leading-relaxed text-[var(--text)] sm:text-base">
                      &ldquo;{item.message}&rdquo;
                    </p>

                    {/* Thread Balasan / Replies */}
                    {(() => {
                      const replies = Array.isArray(item.replies)
                        ? item.replies
                        : [];
                      const isExpanded = Boolean(expandedReplies[item.id]);
                      const visibleReplies =
                        isExpanded || replies.length <= 2
                          ? replies
                          : replies.slice(-2);

                      return (
                        <div className="mt-4 space-y-2 border-l-2 border-[var(--border)] pl-3 sm:pl-4">
                          {visibleReplies.map((reply) => (
                            <div
                              key={reply.id}
                              className="rounded-2xl rounded-tl-sm border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5"
                            >
                              <div className="flex min-w-0 items-center justify-between gap-2">
                                <span className="truncate text-xs font-bold text-[var(--text)]">
                                  {reply.sender || "Anonim 🎭"}
                                </span>
                                <time
                                  dateTime={reply.created_at || undefined}
                                  className="font-mono-tech shrink-0 text-[10px] text-[var(--muted)]"
                                >
                                  {formatMenfestDateTime(
                                    reply.created_at,
                                    "Waktu tidak tersedia",
                                  )}
                                </time>
                              </div>
                              <p className="mt-1 break-words text-xs leading-relaxed text-[var(--text)]">
                                {reply.text}
                              </p>
                            </div>
                          ))}

                          {replies.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedReplies((prev) => ({
                                  ...prev,
                                  [item.id]: !isExpanded,
                                }))
                              }
                              className="font-mono-tech px-2 text-xs font-bold text-[var(--accent)] hover:underline"
                            >
                              {isExpanded
                                ? "Sembunyikan balasan ☝️"
                                : `Lihat ${replies.length - 2} balasan lainnya 👇`}
                            </button>
                          )}
                        </div>
                      );
                    })()}

                    {/* Form Balasan */}
                    {replyingTo === item.id && (() => {
                      const draft = getReplyDraft(item.id);
                      return (
                      <form
                        onSubmit={(event) => handleReplySubmit(event, item.id)}
                        className="animate-dropdown-enter mt-3.5 space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5"
                      >
                        <input
                          type="text"
                          aria-label="Nama pengirim balasan"
                          value={draft.sender}
                          onChange={(event) => updateReplyDraft(item.id, "sender", event.target.value)}
                          placeholder="Nama pengirim (opsional / Anonim)"
                          className="w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs text-[var(--text)] placeholder-[var(--muted)] outline-none focus:border-[var(--muted)]"
                        />
                        <textarea
                          required
                          aria-label="Isi balasan Menfest"
                          rows={2}
                          maxLength={500}
                          value={draft.text}
                          onChange={(event) => updateReplyDraft(item.id, "text", event.target.value)}
                          placeholder="Tulis balasan..."
                          className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs text-[var(--text)] placeholder-[var(--muted)] outline-none focus:border-[var(--muted)]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReplyingTo(null)}
                            className="rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)]"
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            disabled={replySubmitting || !draft.text.trim()}
                            className="editorial-btn-primary px-4 py-1.5 text-xs disabled:opacity-50"
                          >
                            {replySubmitting ? "Mengirim..." : "Kirim Balasan"}
                          </button>
                        </div>
                      </form>
                      );
                    })()}

                    {/* Bottom Actions: Like, Reply & Copy */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Like Button */}
                        <button
                          type="button"
                          aria-label={`Sukai menfest (${item.likes || 0} suka)`}
                          onClick={() => handleLike(item.id, item.likes)}
                          className="spring-press font-mono-tech flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--accent)] transition-colors hover:border-[var(--accent)]"
                        >
                          <span className={likedPopId === item.id ? "animate-heart-pop" : ""}>❤️</span>
                          <span>{item.likes || 0}</span>
                        </button>

                        {/* Reply Button */}
                        <button
                          type="button"
                          onClick={() =>
                            setReplyingTo(replyingTo === item.id ? null : item.id)
                          }
                          className="spring-press flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--text)] transition-colors hover:border-[var(--muted)]"
                        >
                          <span>💬</span>
                          <span>
                            Balas{" "}
                            {Array.isArray(item.replies) && item.replies.length > 0
                              ? `(${item.replies.length})`
                              : ""}
                          </span>
                        </button>
                      </div>

                      {/* Copy Button */}
                      <button
                        type="button"
                        aria-label="Salin isi pesan Menfest"
                        onClick={() => handleCopy(item.message)}
                        className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--muted)] transition-colors hover:border-[var(--muted)] hover:text-[var(--text)]"
                        title="Salin isi pesan"
                      >
                        <span>📋</span>
                        <span className="hidden sm:inline">Salin</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
