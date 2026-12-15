import { createClient } from "@supabase/supabase-js";
import {
  classInfo as defaultClassInfo,
  initialProdi,
  siswa as initialSiswa,
  jadwalPelajaran as dummyJadwal,
  initialTugas as dummyTugas,
} from "../data/dummy";
import { safeGet, safeSet, safeRemove } from "../utils/storage";
import {
  SEVEN_DAYS_MS,
  filterAndSortActiveMenfest,
  isMenfestActive,
} from "../utils/menfestDate";

const asTrimmedString = (value) =>
  typeof value === "string" ? value.trim() : "";
const sameId = (a, b) => String(a) === String(b);
const emitWindowEvent = (name) => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(name));
};
const RASTER_DATA_URL_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i;

export function sanitizeMediaUrl(value) {
  const raw = asTrimmedString(value);
  if (!raw) return "";
  if (RASTER_DATA_URL_RE.test(raw)) return raw;
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return raw;
    }
  } catch {
    return "";
  }
  return "";
}

export function sanitizeInstagramHandle(value) {
  const cleaned = asTrimmedString(value).replace(/^@+/, "").replace(/[^a-zA-Z0-9._]/g, "");
  return cleaned ? `@${cleaned}` : "";
}

// Mendapatkan konfigurasi Supabase (mendukung .env dan input lewat UI Super Admin)
export function getSupabaseConfig() {
  const envUrl = import.meta.env.VITE_SUPABASE_URL || "";
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
  const localUrl = safeGet("classhub_supabase_url", "");
  const localKey = safeGet("classhub_supabase_key", "");

  const url = asTrimmedString(localUrl) || asTrimmedString(envUrl);
  const key = asTrimmedString(localKey) || asTrimmedString(envKey);

  return { url, key };
}

export function isSupabaseConfigured() {
  const { url, key } = getSupabaseConfig();
  return Boolean(url && key && url.startsWith("http") && key.length > 20);
}

let supabaseInstance = null;
let lastUrl = "";
let lastKey = "";

export function getSupabaseClient() {
  const { url, key } = getSupabaseConfig();
  if (!url || !key || !url.startsWith("http") || key.length < 20) {
    return null;
  }

  if (!supabaseInstance || lastUrl !== url || lastKey !== key) {
    if (supabaseInstance) {
      try {
        supabaseInstance.removeAllChannels?.();
      } catch (err) {
        console.warn("Gagal menutup channel Supabase lama:", err);
      }
      visitorChannel = null;
      visitorChannelSubscribed = false;
      prodiChannel = null;
      prodiChannelSubscribed = false;
      classInfoChannel = null;
      classInfoChannelSubscribed = false;
      anggotaChannel = null;
      anggotaChannelSubscribed = false;
    }
    try {
      supabaseInstance = createClient(url, key);
      lastUrl = url;
      lastKey = key;
    } catch (err) {
      console.warn("Gagal menginisialisasi Supabase client:", err);
      return null;
    }
  }

  return supabaseInstance;
}

function unavailableAuthError() {
  return {
    message: "Supabase belum dikonfigurasi atau tidak dapat dihubungi.",
  };
}

// Autentikasi admin selalu dikembalikan sebagai hasil Supabase agar kegagalan
// konfigurasi maupun jaringan dapat ditampilkan oleh UI tanpa exception tak tertangani.
export async function signInAdmin(email, password) {
  const client = getSupabaseClient();
  if (!client) return { data: null, error: unavailableAuthError() };

  try {
    return await client.auth.signInWithPassword({ email, password });
  } catch (error) {
    console.warn("Gagal masuk ke Supabase Auth:", error);
    return {
      data: null,
      error: error instanceof Error ? error : unavailableAuthError(),
    };
  }
}

export async function signOutAdmin() {
  const client = getSupabaseClient();
  if (!client) return { error: unavailableAuthError() };

  try {
    return await client.auth.signOut();
  } catch (error) {
    console.warn("Gagal keluar dari Supabase Auth:", error);
    return { error: error instanceof Error ? error : unavailableAuthError() };
  }
}

export async function getAdminSession() {
  const client = getSupabaseClient();
  if (!client)
    return { data: { session: null }, error: unavailableAuthError() };

  try {
    return await client.auth.getSession();
  } catch (error) {
    console.warn("Gagal mengambil sesi Supabase Auth:", error);
    return {
      data: { session: null },
      error: error instanceof Error ? error : unavailableAuthError(),
    };
  }
}

export function onAuthStateChange(callback) {
  const client = getSupabaseClient();
  if (!client)
    return { data: { subscription: null }, error: unavailableAuthError() };

  try {
    return client.auth.onAuthStateChange(callback);
  } catch (error) {
    console.warn("Gagal memasang listener Supabase Auth:", error);
    return {
      data: { subscription: null },
      error: error instanceof Error ? error : unavailableAuthError(),
    };
  }
}

// Uji koneksi Supabase
export async function testSupabaseConnection(customUrl, customKey) {
  try {
    const url = asTrimmedString(customUrl || getSupabaseConfig().url);
    const key = asTrimmedString(customKey || getSupabaseConfig().key);
    if (!url || !key)
      return { success: false, error: "URL dan Anon Key wajib diisi" };
    if (!/^https?:\/\//i.test(url)) {
      return {
        success: false,
        error: "URL Supabase harus diawali https:// atau http://.",
      };
    }

    const client = createClient(url, key, { auth: { persistSession: false } });
    const { error } = await client.from("menfest").select("id").limit(1);

    if (error && error.code !== "PGRST116") {
      // Jika tabel belum dibuat, koneksi tetap valid
      if (
        error.message &&
        error.message.toLowerCase().includes("relation") &&
        error.message.toLowerCase().includes("does not exist")
      ) {
        return {
          success: true,
          warning:
            'Terkoneksi ke Supabase! Namun tabel "menfest" belum dibuat. Harap jalankan supabase_schema.sql di SQL Editor.',
        };
      }
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err.message || "Gagal menghubungi server Supabase",
    };
  }
}

// Simpan config dari Super Admin UI
export function saveSupabaseConfig(url, key) {
  const cleanUrl = asTrimmedString(url);
  const cleanKey = asTrimmedString(key);

  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
    throw new Error("URL Supabase harus diawali https:// atau http://.");
  }

  if (cleanUrl) safeSet("classhub_supabase_url", cleanUrl);
  else safeRemove("classhub_supabase_url");

  if (cleanKey) safeSet("classhub_supabase_key", cleanKey);
  else safeRemove("classhub_supabase_key");

  if (ephemeralVisitorTimer) {
    clearTimeout(ephemeralVisitorTimer);
    ephemeralVisitorTimer = null;
  }
  if (ephemeralProdiTimer) {
    clearTimeout(ephemeralProdiTimer);
    ephemeralProdiTimer = null;
  }
  if (ephemeralClassInfoTimer) {
    clearTimeout(ephemeralClassInfoTimer);
    ephemeralClassInfoTimer = null;
  }
  if (ephemeralAnggotaTimer) {
    clearTimeout(ephemeralAnggotaTimer);
    ephemeralAnggotaTimer = null;
  }

  pendingVisitorBroadcast = null;
  pendingProdiBroadcast = null;
  pendingClassInfoBroadcast = null;
  pendingAnggotaBroadcast = null;

  try {
    supabaseInstance?.removeAllChannels?.();
  } catch (err) {
    console.warn("Gagal menutup channel Supabase lama:", err);
  }

  supabaseInstance = null;
  lastUrl = "";
  lastKey = "";
  visitorChannel = null;
  visitorChannelSubscribed = false;
  prodiChannel = null;
  prodiChannelSubscribed = false;
  classInfoChannel = null;
  classInfoChannelSubscribed = false;
  anggotaChannel = null;
  anggotaChannelSubscribed = false;
  emitWindowEvent("classhub:supabase-config-updated");
}

// ==========================================
// MENFEST API
// ==========================================
const MENFEST_STORAGE_KEY = "classhub_menfest_live_v2";

export async function getMenfestList() {
  const nowMs = Date.now();
  const sevenDaysAgoISOString = new Date(nowMs - SEVEN_DAYS_MS).toISOString();
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from("menfest")
        .select("*")
        .gte("created_at", sevenDaysAgoISOString)
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data)) {
        const freshItems = filterAndSortActiveMenfest(data, nowMs);
        const freshIds = freshItems
          .map((item) => Number(item.id))
          .filter((num) => Number.isInteger(num) && num > 0);

        const repliesByMenfestId = new Map();
        let cloudRepliesLoaded = false;

        if (freshIds.length > 0) {
          try {
            const { data: repliesData, error: repliesError } = await client
              .from("menfest_replies")
              .select("*")
              .in("menfest_id", freshIds)
              .order("created_at", { ascending: true });

            if (!repliesError && Array.isArray(repliesData)) {
              cloudRepliesLoaded = true;
              repliesData.forEach((reply) => {
                const key = String(reply.menfest_id);
                const list = repliesByMenfestId.get(key) || [];
                list.push({
                  id: reply.id,
                  sender: reply.sender || "Anonim 🎭",
                  text: reply.text || "",
                  created_at: reply.created_at,
                });
                repliesByMenfestId.set(key, list);
              });
            } else if (repliesError) {
              console.warn(
                "Supabase menfest_replies fetch dilewati:",
                repliesError.message,
              );
            }
          } catch (replyFetchError) {
            console.warn(
              "Supabase menfest_replies fetch exception:",
              replyFetchError,
            );
          }
        }

        const saved = safeGet(MENFEST_STORAGE_KEY, []);
        const localSaved = Array.isArray(saved) ? saved : [];
        const merged = freshItems.map((item) => {
          const cloudReplies = repliesByMenfestId.get(String(item.id)) || [];
          const localItem = localSaved.find(
            (savedItem) => String(savedItem.id) === String(item.id),
          );
          const fallbackReplies = Array.isArray(item.replies)
            ? item.replies
            : Array.isArray(localItem?.replies)
              ? localItem.replies
              : [];

          return {
            ...item,
            replies: cloudRepliesLoaded ? cloudReplies : fallbackReplies,
          };
        });
        safeSet(MENFEST_STORAGE_KEY, merged);

        // Cleanup cloud lama hanya dijalankan jika ada sesi admin terautentikasi
        // agar browser pengunjung publik (anon) tidak mengirim DELETE yang ditolak RLS.
        try {
          const { data: sessionData } = await client.auth.getSession();
          if (sessionData?.session) {
            const { error: cleanupError } = await client
              .from("menfest")
              .delete()
              .lt("created_at", sevenDaysAgoISOString);
            if (cleanupError)
              console.warn("Menfest cleanup dilewati:", cleanupError.message);
          }
        } catch (cleanupException) {
          console.warn(
            "Menfest cleanup exception, feed tetap digunakan:",
            cleanupException,
          );
        }
        return { data: merged, isSupabase: true };
      }
      console.warn(
        "Supabase menfest fetch error, fallback ke local storage:",
        error?.message,
      );
    } catch (e) {
      console.warn("Supabase fetch exception, fallback ke local storage:", e);
    }
  }

  const saved = safeGet(MENFEST_STORAGE_KEY, []);
  const fresh = filterAndSortActiveMenfest(
    Array.isArray(saved) ? saved.filter((item) => isMenfestActive(item, nowMs)) : [],
    nowMs,
  );
  safeSet(MENFEST_STORAGE_KEY, fresh);
  return { data: fresh, isSupabase: false };
}

export async function addMenfest(item) {
  const payload = {
    to_who: item.to_who || "Semua",
    sender: item.sender || "Anonim",
    message: item.message,
    category: item.category || "Curhat",
    color: item.color || "purple",
    likes: 0,
    created_at: new Date().toISOString(),
  };

  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Supabase belum dikonfigurasi. Pesan tidak dapat dikirim ke server.");
  }

  const { data, error } = await client
    .from("menfest")
    .insert([payload])
    .select()
    .single();

  if (error || !data) {
    console.warn("Insert menfest Supabase gagal:", error?.message);
    throw new Error(error?.message || "Gagal mengirim menfest ke server Supabase.");
  }

  const saved = safeGet(MENFEST_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  safeSet(MENFEST_STORAGE_KEY, [data, ...current]);

  return data;
}

export async function addMenfestReply(id, reply) {
  const normalizedReply = {
    id:
      reply.id ||
      `reply_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    sender: reply.sender?.trim() || "Anonim 🎭",
    text: reply.text?.trim() || "",
    created_at: reply.created_at || new Date().toISOString(),
  };

  if (!normalizedReply.text) throw new Error("Balasan tidak boleh kosong");

  const client = getSupabaseClient();
  let savedReply = normalizedReply;

  if (client) {
    const numericId = Number(id);
    if (Number.isInteger(numericId) && numericId > 0) {
      const { data, error } = await client
        .from("menfest_replies")
        .insert([
          {
            id: normalizedReply.id,
            menfest_id: numericId,
            sender: normalizedReply.sender,
            text: normalizedReply.text,
            created_at: normalizedReply.created_at,
          },
        ])
        .select()
        .single();

      if (error) {
        console.warn(
          "Gagal simpan balasan menfest ke Supabase:",
          error.message,
        );
        throw new Error(error.message || "Gagal menyimpan balasan ke server.");
      }

      if (data) {
        savedReply = {
          id: data.id,
          sender: data.sender || normalizedReply.sender,
          text: data.text || normalizedReply.text,
          created_at: data.created_at || normalizedReply.created_at,
        };
      }
    }
  }

  const saved = safeGet(MENFEST_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  const updated = current.map((item) =>
    String(item.id) === String(id)
      ? {
          ...item,
          replies: [
            ...(Array.isArray(item.replies) ? item.replies : []),
            savedReply,
          ],
        }
      : item,
  );
  safeSet(MENFEST_STORAGE_KEY, updated);

  return savedReply;
}

export async function toggleLikeMenfest(id, currentLikes = 0) {
  const optimisticLikes = (Number(currentLikes) || 0) + 1;
  let finalLikes = optimisticLikes;
  let synced = false;
  const client = getSupabaseClient();

  if (!client) {
    throw new Error("Supabase belum dikonfigurasi.");
  }

  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new Error("ID menfest tidak valid untuk disinkronkan ke server.");
  }

  const { data: rpcLikes, error: rpcError } = await client.rpc(
    "increment_menfest_likes",
    { row_id: numericId },
  );

  if (!rpcError && typeof rpcLikes === "number") {
    finalLikes = rpcLikes;
    synced = true;
  } else {
    throw new Error(
      rpcError?.message ||
        "Gagal menyimpan like menfest ke server. Pastikan fungsi RPC increment_menfest_likes aktif.",
    );
  }

  // Update cache lokal setelah server sukses
  const saved = safeGet(MENFEST_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  const updated = current.map((m) =>
    String(m.id) === String(id) ? { ...m, likes: finalLikes } : m,
  );
  safeSet(MENFEST_STORAGE_KEY, updated);
  return { likes: finalLikes, synced };
}

export async function deleteMenfestItem(id) {
  const client = await requireAuthenticatedAdminClient();
  const { error } = await client.from("menfest").delete().eq("id", id);
  if (error) {
    console.warn("Gagal delete menfest di Supabase:", error.message);
    throw new Error(
      error.message || "Gagal menghapus pesan Menfest di server.",
    );
  }

  const saved = safeGet(MENFEST_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  safeSet(
    MENFEST_STORAGE_KEY,
    current.filter((m) => !sameId(m.id, id)),
  );
  emitWindowEvent("classhub:menfest-updated");
  return true;
}

// ==========================================
// ANGGOTA / MAHASISWA PER PRODI API
// ==========================================
const ANGGOTA_STORAGE_KEY = "classhub_anggota_v1";

export async function getAnggotaList() {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from("anggota")
        .select("*")
        .order("name", { ascending: true });

      if (!error && Array.isArray(data)) {
        const normalized = data.map((item) => ({
          ...item,
          nim: item.nim || "-",
          photo:
            sanitizeMediaUrl(item.photo) ||
            `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(item.name || "user")}`,
          instagram: sanitizeInstagramHandle(item.instagram),
        }));
        safeSet(ANGGOTA_STORAGE_KEY, normalized);
        return { data: normalized, isSupabase: true };
      }
    } catch (e) {
      console.warn("Supabase fetch anggota exception:", e);
    }
  }

  const saved = safeGet(ANGGOTA_STORAGE_KEY, null);
  if (Array.isArray(saved)) {
    const normalized = saved.map((item) => ({
      ...item,
      nim: item.nim || "-",
      photo:
        sanitizeMediaUrl(item.photo) ||
        `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(item.name || "user")}`,
      instagram: sanitizeInstagramHandle(item.instagram),
    }));
    return { data: normalized, isSupabase: false };
  }
  if (!client) {
    const seeded = Array.isArray(initialSiswa)
      ? initialSiswa.map((item) => ({
          ...item,
          nim: item.nim || "-",
        }))
      : [];
    return { data: seeded, isSupabase: false };
  }
  return { data: [], isSupabase: false };
}

export async function saveAnggota(item) {
  const client = await requireAuthenticatedAdminClient();
  const id = item.id || `mhs_${Date.now()}`;
  const cleanName = asTrimmedString(item.name);
  const safePhoto = sanitizeMediaUrl(item.photo);
  const record = {
    id: String(id),
    name: cleanName,
    nickname: asTrimmedString(item.nickname) || cleanName.split(" ")[0],
    prodi: asTrimmedString(item.prodi) || "Ilmu Komputer",
    nim: asTrimmedString(item.nim) || "-",
    birthday: asTrimmedString(item.birthday) || "",
    quote: asTrimmedString(item.quote) || "Semangat menuntut ilmu!",
    photo:
      safePhoto ||
      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(cleanName)}`,
    instagram: sanitizeInstagramHandle(item.instagram),
    created_at: item.created_at || new Date().toISOString(),
  };

  const { error } = await client.from("anggota").upsert([record]);
  if (error) {
    console.warn("Supabase save anggota error:", error.message);
    throw new Error(
      error.message || "Gagal menyimpan data anggota ke server.",
    );
  }

  const saved = safeGet(ANGGOTA_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  const updated = [
    record,
    ...current.filter((existing) => !sameId(existing.id, record.id)),
  ];
  safeSet(ANGGOTA_STORAGE_KEY, updated);
  broadcastAnggotaUpdate({ action: "save", id: record.id });
  emitWindowEvent("classhub:anggota-updated");

  return record;
}

export async function deleteAnggotaItem(id) {
  const client = await requireAuthenticatedAdminClient();
  const { error } = await client
    .from("anggota")
    .delete()
    .eq("id", String(id));
  if (error) {
    console.warn("Supabase delete anggota error:", error.message);
    throw new Error(
      error.message || "Gagal menghapus data anggota dari server.",
    );
  }

  const saved = safeGet(ANGGOTA_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  const updated = current.filter((item) => !sameId(item.id, id));
  safeSet(ANGGOTA_STORAGE_KEY, updated);
  broadcastAnggotaUpdate({ action: "delete", id: String(id) });
  emitWindowEvent("classhub:anggota-updated");
  return true;
}

// ==========================================
// JADWAL KULIAH API
// ==========================================
const JADWAL_STORAGE_KEY = "classhub_jadwal_v2";

/**
 * Mengambil daftar jadwal dari Supabase (fallback ke localStorage / dummy).
 * Mengembalikan flat array (bukan objek per-hari) agar konsisten dengan skema DB.
 * Format return: { data: [...], isSupabase: boolean }
 */
export async function getJadwalList() {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from("jadwal")
        .select("*")
        .order("hari", { ascending: true })
        .order("jam", { ascending: true });

      if (!error && Array.isArray(data)) {
        // Simpan ke localStorage sebagai backup
        safeSet(JADWAL_STORAGE_KEY, data);
        return { data, isSupabase: true };
      }
      console.warn(
        "Supabase jadwal fetch error, fallback ke local storage:",
        error?.message,
      );
    } catch (e) {
      console.warn(
        "Supabase jadwal fetch exception, fallback ke local storage:",
        e,
      );
    }
  }

  // Fallback Local Storage
  const saved = safeGet(JADWAL_STORAGE_KEY, null);
  if (saved) {
    try {
      const parsed = saved;
      // Handle baik format flat array maupun objek per-hari (migrasi data lama)
      if (Array.isArray(parsed)) {
        return { data: parsed, isSupabase: false };
      }
      // Konversi format lama {Senin: [...], Selasa: [...]} ke flat array
      const flat = [];
      for (const [hari, list] of Object.entries(parsed)) {
        for (const item of list) {
          flat.push({
            ...item,
            hari,
            id: item.id || Date.now() + Math.random(),
          });
        }
      }
      return { data: flat, isSupabase: false };
    } catch {
      // ignore
    }
  }

  // Seed dari dummy hanya jika Supabase belum dikonfigurasi sama sekali (tanpa menyimpan ke localStorage)
  if (!client) {
    const seeded = [];
    for (const [hari, list] of Object.entries(dummyJadwal)) {
      for (const item of list) {
        seeded.push({ ...item, hari, id: seeded.length + 1 });
      }
    }
    return { data: seeded, isSupabase: false };
  }
  return { data: [], isSupabase: false };
}

/**
 * Tambah satu jadwal kuliah baru.
 */
export async function addJadwal(item) {
  const payload = {
    hari: item.hari,
    prodi: item.prodi || "Semua",
    jam: item.jam,
    mapel: item.mapel,
    guru: item.guru || null,
    ruangan: item.ruangan || null,
    created_at: new Date().toISOString(),
  };

  const client = await requireAuthenticatedAdminClient();

  const { data, error } = await client
    .from("jadwal")
    .insert([payload])
    .select()
    .single();

  if (error || !data) {
    console.warn("Insert jadwal Supabase gagal:", error?.message);
    throw new Error(error?.message || "Gagal menambah jadwal ke server Supabase.");
  }

  const saved = safeGet(JADWAL_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  const updated = [data, ...current];
  safeSet(JADWAL_STORAGE_KEY, updated);
  emitWindowEvent("classhub:jadwal-updated");

  return data;
}

/**
 * Menambah beberapa jadwal sekaligus dan menyelaraskannya dengan cache lokal.
 */
export async function addJadwalBatch(items) {
  const payloads = items.map((item) => ({
    hari: item.hari,
    prodi: item.prodi || "Semua",
    jam: item.jam,
    mapel: item.mapel,
    guru: item.guru || null,
    ruangan: item.ruangan || null,
    created_at: new Date().toISOString(),
  }));
  const client = await requireAuthenticatedAdminClient();

  const { data, error } = await client
    .from("jadwal")
    .insert(payloads)
    .select();

  if (error || !Array.isArray(data)) {
    console.warn("Insert batch jadwal Supabase gagal:", error?.message);
    throw new Error(error?.message || "Gagal memuat batch jadwal ke server Supabase.");
  }

  const saved = safeGet(JADWAL_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  safeSet(JADWAL_STORAGE_KEY, [...data, ...current]);
  emitWindowEvent("classhub:jadwal-updated");
  return data;
}

/**
 * Hapus satu jadwal kuliah berdasarkan id.
 */
export async function deleteJadwalItem(id) {
  const client = await requireAuthenticatedAdminClient();
  const { error } = await client.from("jadwal").delete().eq("id", id);
  if (error) {
    console.warn("Gagal delete jadwal di Supabase:", error.message);
    throw new Error(error.message || "Gagal menghapus jadwal di server.");
  }

  const saved = safeGet(JADWAL_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  const updated = current.filter((j) => !sameId(j.id, id));
  safeSet(JADWAL_STORAGE_KEY, updated);
  emitWindowEvent("classhub:jadwal-updated");
  return true;
}

// ==========================================
// TUGAS API
// ==========================================
const TUGAS_STORAGE_KEY = "classhub_tugas_v2";

/**
 * Mengambil daftar tugas dari Supabase (fallback ke localStorage / dummy).
 * Format return: { data: [...], isSupabase: boolean }
 */
export async function getTugasList() {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from("tugas")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data)) {
        safeSet(TUGAS_STORAGE_KEY, data);
        return { data, isSupabase: true };
      }
      console.warn(
        "Supabase tugas fetch error, fallback ke local storage:",
        error?.message,
      );
    } catch (e) {
      console.warn(
        "Supabase tugas fetch exception, fallback ke local storage:",
        e,
      );
    }
  }

  // Fallback Local Storage
  const savedV2 = safeGet(TUGAS_STORAGE_KEY, null);
  const savedV1 = safeGet("classhub_tugas_v1", null);
  const parsed = Array.isArray(savedV2) ? savedV2 : savedV1;
  if (Array.isArray(parsed)) {
    const normalized = parsed.map((t) =>
      t.prodi === "Teknik Informatika" ? { ...t, prodi: "Ilmu Komputer" } : t,
    );
    return { data: normalized, isSupabase: false };
  }
  if (!client) {
    const seeded = Array.isArray(dummyTugas) ? dummyTugas : [];
    return { data: seeded, isSupabase: false };
  }
  return { data: [], isSupabase: false };
}

/**
 * Tambah tugas baru.
 */
export async function addTugas(item) {
  const payload = {
    prodi: item.prodi || "Semua",
    mapel: item.mapel,
    judul: item.judul,
    deskripsi: item.deskripsi || null,
    deadline: item.deadline,
    status: item.status || "Ada Tugas",
    guru: item.guru || null,
    created_at: new Date().toISOString(),
  };

  const client = await requireAuthenticatedAdminClient();

  const { data, error } = await client
    .from("tugas")
    .insert([payload])
    .select()
    .single();

  if (error || !data) {
    console.warn("Insert tugas Supabase gagal:", error?.message);
    throw new Error(error?.message || "Gagal menambahkan tugas ke server Supabase.");
  }

  const saved = safeGet(TUGAS_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  const updated = [data, ...current];
  safeSet(TUGAS_STORAGE_KEY, updated);
  emitWindowEvent("classhub:tugas-updated");

  return data;
}

/**
 * Update status tugas ('Ada Tugas' <-> 'Tugas Selesai').
 */
export async function updateTugasStatus(id, newStatus) {
  const client = await requireAuthenticatedAdminClient();

  const { error } = await client
    .from("tugas")
    .update({ status: newStatus })
    .eq("id", id);
  if (error) {
    console.warn("Gagal update status tugas di Supabase:", error.message);
    throw new Error(
      error.message || "Gagal memperbarui status tugas di server.",
    );
  }

  const saved = safeGet(TUGAS_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  const updated = current.map((t) =>
    sameId(t.id, id) ? { ...t, status: newStatus } : t,
  );
  safeSet(TUGAS_STORAGE_KEY, updated);
  emitWindowEvent("classhub:tugas-updated");
  return { id, status: newStatus };
}

/**
 * Hapus tugas berdasarkan id.
 */
export async function deleteTugasItem(id) {
  const client = await requireAuthenticatedAdminClient();
  const { error } = await client.from("tugas").delete().eq("id", id);
  if (error) {
    console.warn("Gagal delete tugas di Supabase:", error.message);
    throw new Error(error.message || "Gagal menghapus tugas di server.");
  }

  const saved = safeGet(TUGAS_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  const updated = current.filter((t) => !sameId(t.id, id));
  safeSet(TUGAS_STORAGE_KEY, updated);
  emitWindowEvent("classhub:tugas-updated");
  return true;
}

// ==========================================
// PENGUMUMAN API
// ==========================================
const PENGUMUMAN_STORAGE_KEY = "classhub_pengumuman_v1";
const PENGUMUMAN_TABLE = "pengumuman";

/**
 * Normalisasi record pengumuman agar UI selalu menerima bentuk yang sama
 * meskipun sumbernya Supabase, localStorage lama, atau hasil input form.
 */
function normalizePengumuman(item) {
  if (!item || typeof item !== "object") return null;
  const judul = String(item.judul ?? item.title ?? "").trim();
  if (!judul) return null;
  return {
    ...item,
    id:
      item.id ??
      `lokal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    judul,
    isi: String(item.isi ?? item.deskripsi ?? "").trim(),
    kategori: String(item.kategori ?? "").trim() || "Umum",
    penulis: String(item.penulis ?? "").trim() || "Admin Fakultas",
    created_at: item.created_at || new Date().toISOString(),
  };
}

/**
 * Mengambil pengumuman dari Supabase (fallback ke localStorage).
 * Format return: { data: [...], isSupabase: boolean }
 */
export async function getPengumumanList() {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from(PENGUMUMAN_TABLE)
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data)) {
        const normalized = data.map(normalizePengumuman).filter(Boolean);
        safeSet(PENGUMUMAN_STORAGE_KEY, normalized);
        return { data: normalized, isSupabase: true };
      }
      console.warn(
        "Supabase pengumuman fetch error, fallback ke local storage:",
        error?.message,
      );
    } catch (e) {
      console.warn(
        "Supabase pengumuman fetch exception, fallback ke local storage:",
        e,
      );
    }
  }

  const saved = safeGet(PENGUMUMAN_STORAGE_KEY, []);
  const list = Array.isArray(saved)
    ? saved.map(normalizePengumuman).filter(Boolean)
    : [];
  return { data: list, isSupabase: false };
}

/**
 * Menambah pengumuman baru. Sama seperti tugas: Supabase bersifat best-effort,
 * data selalu dicerminkan ke localStorage agar Beranda langsung menampilkannya.
 */
export async function addPengumuman(item) {
  const payload = {
    judul: String(item.judul || "").trim(),
    isi: String(item.isi || "").trim(),
    kategori: String(item.kategori || "").trim() || "Umum",
    penulis: String(item.penulis || "").trim() || "Admin Fakultas",
    created_at: new Date().toISOString(),
  };

  if (!payload.judul) {
    throw new Error("Judul pengumuman wajib diisi.");
  }

  const client = await requireAuthenticatedAdminClient();

  const { data, error } = await client
    .from(PENGUMUMAN_TABLE)
    .insert([payload])
    .select()
    .single();

  if (error || !data) {
    console.warn("Insert pengumuman Supabase gagal:", error?.message);
    throw new Error(error?.message || "Gagal menerbitkan pengumuman ke server Supabase.");
  }

  const saved = safeGet(PENGUMUMAN_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  const record = normalizePengumuman(data);
  if (record) {
    safeSet(PENGUMUMAN_STORAGE_KEY, [record, ...current]);
  }
  return record;
}

/**
 * Hapus pengumuman berdasarkan id.
 */
export async function deletePengumumanItem(id) {
  const client = await requireAuthenticatedAdminClient();
  const { error } = await client.from(PENGUMUMAN_TABLE).delete().eq("id", id);
  if (error) {
    console.warn("Gagal delete pengumuman di Supabase:", error.message);
    throw new Error(error.message || "Gagal menghapus pengumuman di server.");
  }

  const saved = safeGet(PENGUMUMAN_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  safeSet(
    PENGUMUMAN_STORAGE_KEY,
    current.filter((item) => !sameId(item.id, id)),
  );
  return true;
}

// ==========================================
// GALERI API
// ==========================================
const GALERI_STORAGE_KEY = "classhub_galeri_data";
const GALERI_TABLE = "galeri";

function normalizeGaleriItem(item) {
  if (!item || typeof item !== "object") return null;
  const url = sanitizeMediaUrl(item.url);
  const caption = String(item.caption || "").trim();
  if (!url || !caption) return null;
  return {
    id: String(
      item.id ??
        `galeri_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ),
    url,
    fileName: String(item.fileName ?? item.file_name ?? "").trim(),
    caption,
    date: String(item.date || "").trim(),
    created_at: item.created_at || new Date().toISOString(),
  };
}

/**
 * Mengambil daftar foto galeri dari Supabase (fallback ke localStorage).
 */
export async function getGaleriList() {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from(GALERI_TABLE)
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data)) {
        const normalized = data.map(normalizeGaleriItem).filter(Boolean);
        safeSet(GALERI_STORAGE_KEY, normalized);
        return { data: normalized, isSupabase: true };
      }
      console.warn(
        "Supabase galeri fetch error, fallback ke local storage:",
        error?.message,
      );
    } catch (e) {
      console.warn(
        "Supabase galeri fetch exception, fallback ke local storage:",
        e,
      );
    }
  }

  const saved = safeGet(GALERI_STORAGE_KEY, null);
  if (Array.isArray(saved)) {
    return {
      data: saved.map(normalizeGaleriItem).filter(Boolean),
      isSupabase: false,
    };
  }
  return { data: null, isSupabase: false };
}

/**
 * Menyimpan seluruh daftar galeri ke Supabase dan localStorage agar perubahan Admin
 * langsung tersinkronisasi untuk seluruh pengunjung.
 */
export async function saveGaleriList(items) {
  const normalizedList = (Array.isArray(items) ? items : [])
    .map(normalizeGaleriItem)
    .filter(Boolean);

  const client = await requireAuthenticatedAdminClient();

  const payload = normalizedList.map((item, index) => ({
    id: String(item.id),
    url: item.url,
    file_name: item.fileName || "",
    caption: item.caption,
    date: item.date || "",
    created_at:
      item.created_at || new Date(Date.now() - index * 1000).toISOString(),
  }));

  if (payload.length > 0) {
    const { error } = await client
      .from(GALERI_TABLE)
      .upsert(payload, { onConflict: "id" });
    if (error) {
      console.warn("Gagal sync galeri ke Supabase:", error.message);
      throw new Error(error.message || "Gagal menyimpan galeri ke server Supabase.");
    }
  } else {
    const { error } = await client.from(GALERI_TABLE).delete().neq("id", "");
    if (error) {
      console.warn("Gagal mengosongkan galeri di Supabase:", error.message);
      throw new Error(error.message || "Gagal mengosongkan galeri di server Supabase.");
    }
  }

  safeSet(GALERI_STORAGE_KEY, normalizedList);
  emitWindowEvent("classhub:galeri-updated");
  return { data: normalizedList, synced: true, error: null };
}

/**
 * Menghapus 1 foto galeri dari Supabase lalu memperbarui cache lokal.
 */
export async function deleteGaleriItem(id, remainingItems = []) {
  const normalizedRemaining = (
    Array.isArray(remainingItems) ? remainingItems : []
  )
    .map(normalizeGaleriItem)
    .filter(Boolean);

  const client = await requireAuthenticatedAdminClient();

  const { error } = await client
    .from(GALERI_TABLE)
    .delete()
    .eq("id", String(id));

  if (error) {
    console.warn("Gagal menghapus galeri di Supabase:", error.message);
    throw new Error(error.message || "Gagal menghapus foto galeri di server Supabase.");
  }

  safeSet(GALERI_STORAGE_KEY, normalizedRemaining);
  emitWindowEvent("classhub:galeri-updated");
  return { data: normalizedRemaining, synced: true, error: null };
}

// ==========================================
// STRUKTUR PENGURUS API (SUPABASE + STORAGE)
// ==========================================
const STRUKTUR_STORAGE_KEY = "classhub_struktur_data";
const STRUKTUR_TABLE = "struktur_pengurus";
const STRUKTUR_BUCKET = "avatars";

function normalizeStrukturItem(item) {
  if (!item || typeof item !== "object") return null;
  const id = String(item.id || "").trim();
  const name = String(item.name || "").trim();
  const role = String(item.role || "").trim();
  if (!id || !name || !role) return null;
  return {
    id,
    name,
    role,
    level: Number(item.level) || 1,
    photo: sanitizeMediaUrl(item.photo),
  };
}

export async function getStrukturList() {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from(STRUKTUR_TABLE)
        .select("*")
        .order("level", { ascending: true });

      if (!error && Array.isArray(data)) {
        const normalized = data.map(normalizeStrukturItem).filter(Boolean);
        if (normalized.length > 0) {
          safeSet(STRUKTUR_STORAGE_KEY, normalized);
        }
        return { data: normalized, isSupabase: true, error: null };
      }
      return {
        data: [],
        isSupabase: false,
        error:
          error?.message || "Gagal mengambil Struktur Pengurus dari Supabase.",
      };
    } catch (err) {
      return {
        data: [],
        isSupabase: false,
        error: err?.message || "Gagal menghubungi Supabase.",
      };
    }
  }

  const saved = safeGet(STRUKTUR_STORAGE_KEY, []);
  const list = Array.isArray(saved)
    ? saved.map(normalizeStrukturItem).filter(Boolean)
    : [];
  return { data: list, isSupabase: false, error: null };
}

export async function saveStrukturList(items) {
  const client = await requireAuthenticatedAdminClient();

  const now = new Date().toISOString();
  const payloads = (Array.isArray(items) ? items : [])
    .map(normalizeStrukturItem)
    .filter(Boolean)
    .map((item) => ({
      id: item.id,
      name: item.name,
      role: item.role,
      level: item.level,
      photo: item.photo || null,
      updated_at: now,
    }));

  if (payloads.length === 0) {
    throw new Error("Data Struktur Pengurus tidak valid.");
  }

  const { data, error } = await client
    .from(STRUKTUR_TABLE)
    .upsert(payloads, { onConflict: "id" })
    .select();

  if (error) {
    throw new Error(
      error.message || "Gagal menyimpan Struktur Pengurus ke Supabase.",
    );
  }

  const normalized = (Array.isArray(data) ? data : payloads)
    .map(normalizeStrukturItem)
    .filter(Boolean);

  safeSet(STRUKTUR_STORAGE_KEY, normalized);
  emitWindowEvent("classhub:struktur-updated");
  return { data: normalized, isSupabase: true };
}

function compressImageToBlob(file, maxSize = 480, maxBytes = 150 * 1024) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(
        1,
        maxSize / Math.max(img.width || 1, img.height || 1),
      );
      const width = Math.max(1, Math.round((img.width || maxSize) * scale));
      const height = Math.max(1, Math.round((img.height || maxSize) * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas tidak tersedia untuk kompresi gambar."));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      const tryEncode = (mimeType, quality) =>
        new Promise((res) => {
          canvas.toBlob((blob) => res(blob), mimeType, quality);
        });

      (async () => {
        const qualities = [0.82, 0.68, 0.54, 0.4];
        for (const q of qualities) {
          const webpBlob = await tryEncode("image/webp", q);
          if (webpBlob && webpBlob.size <= maxBytes) {
            resolve({ blob: webpBlob, ext: "webp", mime: "image/webp" });
            return;
          }
        }
        for (const q of qualities) {
          const jpegBlob = await tryEncode("image/jpeg", q);
          if (jpegBlob && jpegBlob.size <= maxBytes) {
            resolve({ blob: jpegBlob, ext: "jpg", mime: "image/jpeg" });
            return;
          }
        }
        const fallbackBlob = await tryEncode("image/jpeg", 0.35);
        if (fallbackBlob) {
          resolve({ blob: fallbackBlob, ext: "jpg", mime: "image/jpeg" });
        } else {
          reject(new Error("Gagal mengompres gambar."));
        }
      })();
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("File gambar tidak dapat dibaca."));
    };

    img.src = objectUrl;
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Gagal mengonversi gambar."));
    reader.readAsDataURL(blob);
  });
}

async function uploadAvatarPhoto(file, folder = "avatars", prefix = "item") {
  if (
    !file ||
    !file.type?.startsWith("image/") ||
    file.type === "image/svg+xml"
  ) {
    throw new Error("File harus berupa gambar JPG, PNG, atau WebP.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Ukuran file gambar maksimal 5 MB.");
  }

  const { blob, ext, mime } = await compressImageToBlob(file, 480, 150 * 1024);
  const client = getSupabaseClient();

  if (client) {
    try {
      const safePrefix = String(prefix || "item").replace(/[^a-z0-9_-]/gi, "");
      const filePath = `${folder}/${safePrefix}-${Date.now()}.${ext}`;
      const { error: uploadError } = await client.storage
        .from(STRUKTUR_BUCKET)
        .upload(filePath, blob, {
          contentType: mime,
          upsert: true,
        });

      if (!uploadError) {
        const { data: publicData } = client.storage
          .from(STRUKTUR_BUCKET)
          .getPublicUrl(filePath);
        if (publicData?.publicUrl) {
          return { url: publicData.publicUrl, mode: "storage" };
        }
      }
    } catch (err) {
      console.warn(
        "Supabase Storage upload gagal, gunakan kompresi Base64 untuk DB:",
        err,
      );
    }
  }

  const dataUrl = await blobToDataUrl(blob);
  return { url: dataUrl, mode: "compressed_base64" };
}

export async function uploadStrukturPhoto(file, positionId = "pengurus") {
  return uploadAvatarPhoto(file, "struktur", positionId);
}

export async function uploadAnggotaPhoto(file, memberName = "mahasiswa") {
  return uploadAvatarPhoto(file, "anggota", memberName || "mahasiswa");
}

// ==========================================
// DAILY VISITORS ANALYTICS API (PAGE VIEWS)
// ==========================================
const DAILY_VISITORS_TABLE = "daily_visitors";

function getWibDateKey(offsetDays = 0) {
  const target = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
    target,
  );
}

function formatShortDayLabel(dateKey) {
  const days = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  const [y, m, d] = String(dateKey).split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return {
    dayShort: days[dt.getUTCDay()] || "Sen",
    dateLabel: `${d || 1} ${months[(m || 1) - 1] || ""}`.trim(),
  };
}

function buildFallbackWeeklyVisitors() {
  const result = [];
  for (let i = -6; i <= 0; i += 1) {
    const visit_date = getWibDateKey(i);
    const { dayShort, dateLabel } = formatShortDayLabel(visit_date);
    result.push({
      visit_date,
      label: dayShort,
      dateLabel,
      count: 0,
    });
  }
  return result;
}

export async function recordDailyVisit() {
  const todayKey = getWibDateKey(0);
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data: rpcCount, error: rpcError } = await client.rpc(
      "increment_daily_visitor",
    );
    if (!rpcError && typeof rpcCount === "number") {
      return rpcCount;
    }

    // Fallback aman jika RPC SQL belum dijalankan: cek readError agar tidak mereset hitungan menjadi 1.
    const { data: existing, error: selectError } = await client
      .from(DAILY_VISITORS_TABLE)
      .select("count")
      .eq("visit_date", todayKey)
      .maybeSingle();

    if (selectError) {
      console.warn("Gagal membaca daily_visitors:", selectError.message);
      return null;
    }

    const nextCount = (Number(existing?.count) || 0) + 1;
    const { data, error } = await client
      .from(DAILY_VISITORS_TABLE)
      .upsert(
        {
          visit_date: todayKey,
          count: nextCount,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "visit_date" },
      )
      .select("count")
      .single();

    if (!error) {
      return data?.count ?? nextCount;
    }
    return null;
  } catch (err) {
    console.warn("Exception recordDailyVisit (fallback aman):", err);
    return null;
  }
}

export async function getTotalVisitors() {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from(DAILY_VISITORS_TABLE)
      .select('count');

    if (error || !Array.isArray(data)) {
      return null;
    }

    return data.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
  } catch (err) {
    console.warn('Exception getTotalVisitors (fallback aman):', err);
    return null;
  }
}

const VISITOR_REALTIME_TOPIC = 'daily-visitors-live';
const VISITOR_BROADCAST_EVENT = 'visitor-update';
const visitorListeners = new Set();
let visitorChannel = null;
let visitorChannelSubscribed = false;
let pendingVisitorBroadcast = null;
let ephemeralVisitorTimer = null;

function notifyVisitorListeners(total) {
  const parsed = Number(total);
  if (!Number.isFinite(parsed) || parsed < 0) return;
  visitorListeners.forEach((cb) => {
    try {
      cb(parsed);
    } catch (err) {
      console.warn('Visitor listener callback error:', err);
    }
  });
}

function sendVisitorBroadcastPayload(channel, total) {
  if (!channel || typeof total !== 'number' || !Number.isFinite(total)) return;
  channel
    .send({
      type: 'broadcast',
      event: VISITOR_BROADCAST_EVENT,
      payload: { total },
    })
    .catch((err) => {
      console.warn('Gagal broadcast visitor update:', err);
    });
}

function ensureVisitorRealtimeChannel() {
  const client = getSupabaseClient();
  if (!client) return null;

  if (ephemeralVisitorTimer) {
    clearTimeout(ephemeralVisitorTimer);
    ephemeralVisitorTimer = null;
  }

  if (!visitorChannel) {
    visitorChannelSubscribed = false;
    visitorChannel = client
      .channel(VISITOR_REALTIME_TOPIC)
      .on('broadcast', { event: VISITOR_BROADCAST_EVENT }, (msg) => {
        const nextTotal = msg?.payload?.total;
        if (nextTotal !== undefined && nextTotal !== null) {
          notifyVisitorListeners(nextTotal);
        }
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: DAILY_VISITORS_TABLE,
        },
        () => {
          getTotalVisitors().then((total) => {
            if (typeof total === 'number') notifyVisitorListeners(total);
          });
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          visitorChannelSubscribed = true;
          if (pendingVisitorBroadcast !== null) {
            const totalToSend = pendingVisitorBroadcast;
            pendingVisitorBroadcast = null;
            sendVisitorBroadcastPayload(visitorChannel, totalToSend);
          }
          getTotalVisitors().then((total) => {
            if (typeof total === 'number') notifyVisitorListeners(total);
          });
        } else if (
          status === 'CLOSED' ||
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT'
        ) {
          visitorChannelSubscribed = false;
        }
      });
  }

  return visitorChannel;
}

export function subscribeVisitorUpdates(listener) {
  if (typeof listener !== 'function') return () => {};
  visitorListeners.add(listener);
  ensureVisitorRealtimeChannel();

  return () => {
    visitorListeners.delete(listener);
    if (visitorListeners.size === 0 && visitorChannel) {
      const client = getSupabaseClient();
      const ch = visitorChannel;
      visitorChannel = null;
      visitorChannelSubscribed = false;
      if (client && ch) {
        client.removeChannel(ch);
      }
    }
  };
}

export function broadcastVisitorUpdate(total) {
  const parsed = Number(total);
  if (!Number.isFinite(parsed) || parsed < 0) return;

  const client = getSupabaseClient();
  if (!client) return;

  if (visitorChannel && visitorChannelSubscribed) {
    sendVisitorBroadcastPayload(visitorChannel, parsed);
    return;
  }

  pendingVisitorBroadcast = parsed;
  ensureVisitorRealtimeChannel();

  if (visitorListeners.size === 0) {
    ephemeralVisitorTimer = setTimeout(() => {
      ephemeralVisitorTimer = null;
      pendingVisitorBroadcast = null;
      if (visitorListeners.size === 0 && visitorChannel) {
        const ch = visitorChannel;
        visitorChannel = null;
        visitorChannelSubscribed = false;
        client.removeChannel(ch);
      }
    }, 5000);
  }
}

export async function getWeeklyVisitors() {
  const baseDays = buildFallbackWeeklyVisitors();
  const startKey = baseDays[0]?.visit_date || getWibDateKey(-6);
  const client = getSupabaseClient();
  if (!client) return baseDays;

  try {
    const { data, error } = await client
      .from(DAILY_VISITORS_TABLE)
      .select("visit_date, count")
      .gte("visit_date", startKey)
      .order("visit_date", { ascending: true });

    if (error || !Array.isArray(data)) {
      return baseDays;
    }

    const byDate = new Map(
      data.map((row) => [
        String(row.visit_date).slice(0, 10),
        Number(row.count) || 0,
      ]),
    );

    return baseDays.map((day) => ({
      ...day,
      count: byDate.get(day.visit_date) ?? 0,
    }));
  } catch (err) {
    console.warn("Exception getWeeklyVisitors (fallback aman):", err);
    return baseDays;
  }
}

// ==========================================
// PROGRAM STUDI API (SINGLE SOURCE OF TRUTH + CASCADE)
// ==========================================
const PRODI_TABLE = "program_studi";
const PRODI_REALTIME_TOPIC = "program-studi-live";
const PRODI_BROADCAST_EVENT = "prodi-updated";
const LEGACY_PRODI_KEYS = [
  "classhub_prodi_list",
  "classhub_prodi_list_v2",
  "classhub_prodi_list_v1",
];

const prodiListeners = new Set();
let prodiChannel = null;
let prodiChannelSubscribed = false;
let pendingProdiBroadcast = null;
let ephemeralProdiTimer = null;

export function clearLegacyProdiStorage() {
  LEGACY_PRODI_KEYS.forEach((key) => safeRemove(key));
}

function isMissingTableError(error, tableName) {
  if (!error) return false;
  const code = String(error.code || "").toUpperCase();
  const msg = String(error.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("schema cache") ||
    (msg.includes("relation") && msg.includes("does not exist")) ||
    (tableName && msg.includes(tableName.toLowerCase()) && msg.includes("not found"))
  );
}

function normalizeProdiNames(list) {
  const seen = new Set();
  const result = [];
  (Array.isArray(list) ? list : []).forEach((item) => {
    const raw = typeof item === "string" ? item : item?.name;
    const clean = asTrimmedString(raw);
    if (!clean || clean.toLowerCase() === "semua") return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  });
  return result;
}

function notifyProdiListeners(payload = {}) {
  prodiListeners.forEach((cb) => {
    try {
      cb(payload);
    } catch (err) {
      console.warn("Prodi listener callback error:", err);
    }
  });
}

function sendProdiBroadcastPayload(channel, payload) {
  if (!channel) return;
  channel
    .send({
      type: "broadcast",
      event: PRODI_BROADCAST_EVENT,
      payload: payload || { updatedAt: Date.now() },
    })
    .catch((err) => {
      console.warn("Gagal broadcast prodi update:", err);
    });
}

function ensureProdiRealtimeChannel() {
  const client = getSupabaseClient();
  if (!client) return null;

  if (ephemeralProdiTimer) {
    clearTimeout(ephemeralProdiTimer);
    ephemeralProdiTimer = null;
  }

  if (!prodiChannel) {
    prodiChannelSubscribed = false;
    prodiChannel = client
      .channel(PRODI_REALTIME_TOPIC)
      .on("broadcast", { event: PRODI_BROADCAST_EVENT }, (msg) => {
        notifyProdiListeners(msg?.payload || { cascade: true });
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: PRODI_TABLE,
        },
        () => {
          notifyProdiListeners({ cascade: true });
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          prodiChannelSubscribed = true;
          if (pendingProdiBroadcast !== null) {
            const payloadToSend = pendingProdiBroadcast;
            pendingProdiBroadcast = null;
            sendProdiBroadcastPayload(prodiChannel, payloadToSend);
          }
        } else if (
          status === "CLOSED" ||
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT"
        ) {
          prodiChannelSubscribed = false;
        }
      });
  }

  return prodiChannel;
}

export function subscribeProdiUpdates(listener) {
  if (typeof listener !== "function") return () => {};
  prodiListeners.add(listener);
  ensureProdiRealtimeChannel();

  return () => {
    prodiListeners.delete(listener);
    if (prodiListeners.size === 0 && prodiChannel) {
      const client = getSupabaseClient();
      const ch = prodiChannel;
      prodiChannel = null;
      prodiChannelSubscribed = false;
      if (client && ch) {
        client.removeChannel(ch);
      }
    }
  };
}

export function broadcastProdiUpdate(payload = { cascade: false }) {
  const client = getSupabaseClient();
  if (!client) return;

  const eventPayload = { ...payload, updatedAt: Date.now() };

  if (prodiChannel && prodiChannelSubscribed) {
    sendProdiBroadcastPayload(prodiChannel, eventPayload);
    return;
  }

  pendingProdiBroadcast = eventPayload;
  ensureProdiRealtimeChannel();

  if (prodiListeners.size === 0) {
    ephemeralProdiTimer = setTimeout(() => {
      ephemeralProdiTimer = null;
      pendingProdiBroadcast = null;
      if (prodiListeners.size === 0 && prodiChannel) {
        const ch = prodiChannel;
        prodiChannel = null;
        prodiChannelSubscribed = false;
        client.removeChannel(ch);
      }
    }, 5000);
  }
}

async function deriveProdiFromSupabaseFallback(client) {
  try {
    const { data, error } = await client.from("anggota").select("prodi");
    if (!error && Array.isArray(data) && data.length > 0) {
      const fromAnggota = normalizeProdiNames(data.map((r) => r?.prodi));
      if (fromAnggota.length > 0) return fromAnggota;
    }
  } catch (err) {
    console.warn("Fallback prodi dari anggota gagal:", err);
  }
  return initialProdi;
}

export async function getProdiList() {
  clearLegacyProdiStorage();
  const client = getSupabaseClient();
  if (!client) {
    return { data: initialProdi, items: [], isSupabase: false, tableMissing: false };
  }

  try {
    const { data, error } = await client
      .from(PRODI_TABLE)
      .select("id, name, sort_order")
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true });

    if (!error && Array.isArray(data)) {
      const names = normalizeProdiNames(data.map((row) => row?.name));
      return {
        data: names,
        items: data,
        isSupabase: true,
        tableMissing: false,
      };
    }

    if (isMissingTableError(error, PRODI_TABLE)) {
      const derived = await deriveProdiFromSupabaseFallback(client);
      return {
        data: derived,
        items: [],
        isSupabase: false,
        tableMissing: true,
      };
    }

    console.warn("Supabase fetch program_studi error:", error?.message);
  } catch (err) {
    console.warn("Supabase fetch program_studi exception:", err);
  }

  const derived = await deriveProdiFromSupabaseFallback(client);
  return {
    data: derived,
    items: [],
    isSupabase: false,
    tableMissing: false,
  };
}

async function requireAuthenticatedAdminClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Supabase belum dikonfigurasi.");
  }
  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData?.session) {
    throw new Error("Sesi admin belum aktif di Supabase. Silakan login ulang.");
  }
  return client;
}

export async function addProdiItem(name) {
  const cleanName = asTrimmedString(name);
  if (!cleanName) {
    throw new Error("Nama program studi wajib diisi.");
  }
  if (cleanName.toLowerCase() === "semua") {
    throw new Error('"Semua" adalah kata kunci filter dan tidak dapat dijadikan nama prodi.');
  }

  const client = await requireAuthenticatedAdminClient();

  const { data: existingRows, error: fetchError } = await client
    .from(PRODI_TABLE)
    .select("id, name, sort_order")
    .order("sort_order", { ascending: true });

  if (fetchError) {
    if (isMissingTableError(fetchError, PRODI_TABLE)) {
      throw new Error(
        'Tabel "program_studi" belum ada di Supabase. Jalankan query SQL terbaru di Supabase SQL Editor.',
      );
    }
    throw new Error(fetchError.message || "Gagal memeriksa daftar prodi.");
  }

  const rows = Array.isArray(existingRows) ? existingRows : [];
  if (rows.some((row) => asTrimmedString(row.name).toLowerCase() === cleanName.toLowerCase())) {
    throw new Error("Program studi tersebut sudah ada.");
  }

  const maxOrder = rows.reduce((max, row) => Math.max(max, Number(row.sort_order) || 0), 0);
  const { error: insertError } = await client
    .from(PRODI_TABLE)
    .insert([{ name: cleanName, sort_order: maxOrder + 1 }]);

  if (insertError) {
    throw new Error(insertError.message || "Gagal menambah program studi ke Supabase.");
  }

  const updated = await getProdiList();
  broadcastProdiUpdate({ action: "add", name: cleanName, cascade: false });
  emitWindowEvent("classhub:prodi-updated");
  emitWindowEvent("classhub:jadwal-updated");
  emitWindowEvent("classhub:tugas-updated");
  emitWindowEvent("classhub:anggota-updated");
  return updated;
}

function matchesProdiSegmentAlias(segmentLower, oldLower) {
  if (!segmentLower || !oldLower) return false;
  if (segmentLower === oldLower) return true;
  if (oldLower === "ilmu komputer" && segmentLower === "ilkom") return true;
  if (oldLower === "aktuaria" && segmentLower === "ilmu aktuaria") return true;
  if (
    oldLower === "sistem teknologi informasi" &&
    (segmentLower === "sti" || segmentLower === "sistem informasi")
  ) {
    return true;
  }
  return false;
}

function replaceProdiSegment(currentProdi, oldName, newName) {
  const raw = asTrimmedString(currentProdi);
  const oldClean = asTrimmedString(oldName);
  const newClean = asTrimmedString(newName);
  if (!raw || !oldClean || !newClean) return raw;

  const rawLower = raw.toLowerCase();
  const oldLower = oldClean.toLowerCase();

  if (matchesProdiSegmentAlias(rawLower, oldLower)) return newClean;

  // Tangani nama gabungan dari preset jadwal (mis. "Ilmu Komputer & STI", "Ilmu Aktuaria & STI").
  if (raw.includes("&")) {
    const parts = raw.split("&").map((part) => part.trim());
    let changed = false;
    const nextParts = parts.map((part) => {
      if (matchesProdiSegmentAlias(part.toLowerCase(), oldLower)) {
        changed = true;
        return newClean;
      }
      return part;
    });
    if (changed) return nextParts.join(" & ");
  }

  return raw;
}

async function cascadeRenameProdiInTable(client, tableName, oldName, newName) {
  const { data: rows, error: selectError } = await client
    .from(tableName)
    .select("id, prodi");

  if (selectError || !Array.isArray(rows)) {
    throw new Error(
      `Gagal membaca tabel ${tableName} untuk sinkronisasi cascade: ${selectError?.message || "Unknown error"}`,
    );
  }

  const updates = rows
    .map((row) => {
      const nextProdi = replaceProdiSegment(row?.prodi, oldName, newName);
      if (!nextProdi || nextProdi === asTrimmedString(row?.prodi)) return null;
      return { id: row.id, prodi: nextProdi };
    })
    .filter((entry) => entry && entry.id !== undefined && entry.id !== null);

  if (updates.length === 0) return 0;

  // Kelompokkan berdasarkan target `prodi` agar hemat HTTP request.
  const idsByTarget = new Map();
  updates.forEach(({ id, prodi }) => {
    const list = idsByTarget.get(prodi) || [];
    list.push(id);
    idsByTarget.set(prodi, list);
  });

  for (const [targetProdi, ids] of idsByTarget.entries()) {
    const { error: updateError } = await client
      .from(tableName)
      .update({ prodi: targetProdi })
      .in("id", ids);

    if (updateError) {
      throw new Error(
        `Gagal memperbarui prodi pada tabel ${tableName}: ${updateError.message}`,
      );
    }
  }

  return updates.length;
}

export async function renameProdiItem(oldName, newName) {
  const cleanOld = asTrimmedString(oldName);
  const cleanNew = asTrimmedString(newName);

  if (!cleanOld || !cleanNew) {
    throw new Error("Nama program studi lama dan baru wajib diisi.");
  }
  if (cleanNew.toLowerCase() === "semua") {
    throw new Error('"Semua" adalah kata kunci filter dan tidak dapat dijadikan nama prodi.');
  }
  if (cleanOld === cleanNew) {
    return null;
  }

  const client = await requireAuthenticatedAdminClient();

  const { data: existingRows, error: fetchError } = await client
    .from(PRODI_TABLE)
    .select("id, name");

  if (fetchError) {
    if (isMissingTableError(fetchError, PRODI_TABLE)) {
      throw new Error(
        'Tabel "program_studi" belum ada di Supabase. Jalankan query SQL terbaru di Supabase SQL Editor.',
      );
    }
    throw new Error(fetchError.message || "Gagal memuat data program studi.");
  }

  const rows = Array.isArray(existingRows) ? existingRows : [];
  const targetRow = rows.find(
    (row) => asTrimmedString(row.name).toLowerCase() === cleanOld.toLowerCase(),
  );
  if (!targetRow) {
    throw new Error(`Program studi "${cleanOld}" tidak ditemukan di database.`);
  }

  const duplicateRow = rows.find(
    (row) =>
      row.id !== targetRow.id &&
      asTrimmedString(row.name).toLowerCase() === cleanNew.toLowerCase(),
  );
  if (duplicateRow) {
    throw new Error(`Program studi "${cleanNew}" sudah terdaftar.`);
  }

  const { error: updateProdiError } = await client
    .from(PRODI_TABLE)
    .update({ name: cleanNew })
    .eq("id", targetRow.id);

  if (updateProdiError) {
    throw new Error(updateProdiError.message || "Gagal mengubah nama program studi.");
  }

  // Cascade update pada seluruh tabel terkait di Supabase (dengan rollback jika gagal)
  let anggotaUpdated = 0;
  let jadwalUpdated = 0;
  let tugasUpdated = 0;
  try {
    [anggotaUpdated, jadwalUpdated, tugasUpdated] = await Promise.all([
      cascadeRenameProdiInTable(client, "anggota", cleanOld, cleanNew),
      cascadeRenameProdiInTable(client, "jadwal", cleanOld, cleanNew),
      cascadeRenameProdiInTable(client, "tugas", cleanOld, cleanNew),
    ]);
  } catch (cascadeError) {
    try {
      await client
        .from(PRODI_TABLE)
        .update({ name: targetRow.name })
        .eq("id", targetRow.id);
    } catch (rollbackError) {
      console.warn("Gagal rollback nama prodi:", rollbackError);
    }
    throw cascadeError;
  }

  const [prodiRes, anggotaRes, jadwalRes, tugasRes] = await Promise.all([
    getProdiList(),
    getAnggotaList(),
    getJadwalList(),
    getTugasList(),
  ]);

  broadcastProdiUpdate({
    action: "rename",
    oldName: cleanOld,
    newName: cleanNew,
    cascade: true,
  });
  emitWindowEvent("classhub:prodi-updated");
  emitWindowEvent("classhub:jadwal-updated");
  emitWindowEvent("classhub:tugas-updated");
  emitWindowEvent("classhub:anggota-updated");

  return {
    prodi: prodiRes,
    anggota: anggotaRes?.data || [],
    jadwal: jadwalRes?.data || [],
    tugas: tugasRes?.data || [],
    counts: {
      anggota: anggotaUpdated,
      jadwal: jadwalUpdated,
      tugas: tugasUpdated,
    },
  };
}

export async function deleteProdiItem(name) {
  const cleanName = asTrimmedString(name);
  if (!cleanName) {
    throw new Error("Nama program studi tidak valid.");
  }

  const client = await requireAuthenticatedAdminClient();

  const { data: existingRows, error: fetchError } = await client
    .from(PRODI_TABLE)
    .select("id, name");

  if (fetchError) {
    if (isMissingTableError(fetchError, PRODI_TABLE)) {
      throw new Error(
        'Tabel "program_studi" belum ada di Supabase. Jalankan query SQL terbaru di Supabase SQL Editor.',
      );
    }
    throw new Error(fetchError.message || "Gagal memeriksa program studi.");
  }

  const targetRow = (Array.isArray(existingRows) ? existingRows : []).find(
    (row) => asTrimmedString(row.name).toLowerCase() === cleanName.toLowerCase(),
  );
  if (!targetRow) {
    throw new Error(`Program studi "${cleanName}" tidak ditemukan di database.`);
  }

  const refResults = await Promise.all([
    client.from("anggota").select("prodi"),
    client.from("jadwal").select("prodi"),
    client.from("tugas").select("prodi"),
  ]);
  const refCounts = refResults.map((res) => {
    if (res.error || !Array.isArray(res.data)) return 0;
    const cleanLower = cleanName.toLowerCase();
    return res.data.filter((row) => {
      const val = asTrimmedString(row?.prodi);
      if (!val) return false;
      if (matchesProdiSegmentAlias(val.toLowerCase(), cleanLower)) return true;
      return (
        val.includes("&") &&
        val
          .split("&")
          .some((part) => matchesProdiSegmentAlias(part.trim().toLowerCase(), cleanLower))
      );
    }).length;
  });
  const totalRefs = refCounts.reduce((acc, n) => acc + n, 0);
  if (totalRefs > 0) {
    throw new Error(
      `Program studi "${cleanName}" masih digunakan oleh ${refCounts[0]} anggota, ${refCounts[1]} jadwal, dan ${refCounts[2]} tugas. Pindahkan atau hapus data terkait terlebih dahulu.`,
    );
  }

  const { error: deleteError } = await client
    .from(PRODI_TABLE)
    .delete()
    .eq("id", targetRow.id);

  if (deleteError) {
    throw new Error(deleteError.message || "Gagal menghapus program studi dari Supabase.");
  }

  const updated = await getProdiList();
  broadcastProdiUpdate({ action: "delete", name: cleanName, cascade: false });
  emitWindowEvent("classhub:prodi-updated");
  emitWindowEvent("classhub:jadwal-updated");
  emitWindowEvent("classhub:tugas-updated");
  emitWindowEvent("classhub:anggota-updated");
  return updated;
}

// ==========================================
// SITE SETTINGS / IDENTITAS WEBSITE API (SINGLE SOURCE OF TRUTH)
// ==========================================
const SITE_SETTINGS_TABLE = "site_settings";
const SITE_SETTINGS_TOPIC = "site-settings-live";
const SITE_SETTINGS_EVENT = "class-info-updated";
const LEGACY_CLASS_INFO_KEY = "classhub_class_info_v1";

const classInfoListeners = new Set();
let classInfoChannel = null;
let classInfoChannelSubscribed = false;
let pendingClassInfoBroadcast = null;
let ephemeralClassInfoTimer = null;

export function clearLegacyClassInfoStorage() {
  safeRemove(LEGACY_CLASS_INFO_KEY);
}

function normalizeClassInfo(row) {
  const src = row && typeof row === "object" ? row : {};
  const allowReg =
    src.allowMemberRegistration !== undefined
      ? Boolean(src.allowMemberRegistration)
      : src.allow_member_registration !== undefined
        ? Boolean(src.allow_member_registration)
        : true;
  return {
    name: asTrimmedString(src.name) || defaultClassInfo.name,
    school: asTrimmedString(src.school) || defaultClassInfo.school,
    motto: asTrimmedString(src.motto) || defaultClassInfo.motto,
    academicYear:
      asTrimmedString(src.academicYear || src.academic_year) ||
      defaultClassInfo.academicYear,
    allowMemberRegistration: allowReg,
    heroImage: defaultClassInfo.heroImage,
  };
}

function notifyClassInfoListeners(data) {
  classInfoListeners.forEach((cb) => {
    try {
      cb(data);
    } catch (err) {
      console.warn("ClassInfo listener callback error:", err);
    }
  });
}

function sendClassInfoBroadcast(channel, data) {
  if (!channel) return;
  channel
    .send({
      type: "broadcast",
      event: SITE_SETTINGS_EVENT,
      payload: { data },
    })
    .catch((err) => {
      console.warn("Gagal broadcast site settings:", err);
    });
}

function ensureClassInfoRealtimeChannel() {
  const client = getSupabaseClient();
  if (!client) return null;

  if (ephemeralClassInfoTimer) {
    clearTimeout(ephemeralClassInfoTimer);
    ephemeralClassInfoTimer = null;
  }

  if (!classInfoChannel) {
    classInfoChannelSubscribed = false;
    classInfoChannel = client
      .channel(SITE_SETTINGS_TOPIC)
      .on("broadcast", { event: SITE_SETTINGS_EVENT }, (msg) => {
        if (msg?.payload?.data) {
          notifyClassInfoListeners(normalizeClassInfo(msg.payload.data));
        }
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: SITE_SETTINGS_TABLE,
        },
        (payload) => {
          if (payload?.new) {
            notifyClassInfoListeners(normalizeClassInfo(payload.new));
          } else {
            notifyClassInfoListeners(null);
          }
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          classInfoChannelSubscribed = true;
          if (pendingClassInfoBroadcast) {
            const payloadToSend = pendingClassInfoBroadcast;
            pendingClassInfoBroadcast = null;
            sendClassInfoBroadcast(classInfoChannel, payloadToSend);
          }
        } else if (
          status === "CLOSED" ||
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT"
        ) {
          classInfoChannelSubscribed = false;
        }
      });
  }

  return classInfoChannel;
}

export function subscribeClassInfoUpdates(listener) {
  if (typeof listener !== "function") return () => {};
  classInfoListeners.add(listener);
  ensureClassInfoRealtimeChannel();

  return () => {
    classInfoListeners.delete(listener);
    if (classInfoListeners.size === 0 && classInfoChannel) {
      const client = getSupabaseClient();
      const ch = classInfoChannel;
      classInfoChannel = null;
      classInfoChannelSubscribed = false;
      if (client && ch) {
        client.removeChannel(ch);
      }
    }
  };
}

export function broadcastClassInfoUpdate(info) {
  const client = getSupabaseClient();
  if (!client) return;

  const normalized = normalizeClassInfo(info);
  if (classInfoChannel && classInfoChannelSubscribed) {
    sendClassInfoBroadcast(classInfoChannel, normalized);
    return;
  }

  pendingClassInfoBroadcast = normalized;
  ensureClassInfoRealtimeChannel();

  if (classInfoListeners.size === 0) {
    ephemeralClassInfoTimer = setTimeout(() => {
      ephemeralClassInfoTimer = null;
      pendingClassInfoBroadcast = null;
      if (classInfoListeners.size === 0 && classInfoChannel) {
        const ch = classInfoChannel;
        classInfoChannel = null;
        classInfoChannelSubscribed = false;
        client.removeChannel(ch);
      }
    }, 5000);
  }
}

function isMissingColumnError(error, columnName) {
  if (!error) return false;
  const code = String(error.code || "").toUpperCase();
  const msg = String(error.message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    (msg.includes("column") && msg.includes(String(columnName || "").toLowerCase())) ||
    (msg.includes("schema cache") && msg.includes(String(columnName || "").toLowerCase()))
  );
}

export async function getClassInfo() {
  clearLegacyClassInfoStorage();
  const client = getSupabaseClient();
  if (!client) {
    return {
      data: normalizeClassInfo(defaultClassInfo),
      isSupabase: false,
      tableMissing: false,
      registrationColumnMissing: false,
    };
  }

  try {
    const { data, error } = await client
      .from(SITE_SETTINGS_TABLE)
      .select("id, name, school, motto, academic_year, allow_member_registration")
      .eq("id", "main")
      .maybeSingle();

    if (!error && data) {
      return {
        data: normalizeClassInfo(data),
        isSupabase: true,
        tableMissing: false,
        registrationColumnMissing: false,
      };
    }

    if (!error && !data) {
      return {
        data: normalizeClassInfo(defaultClassInfo),
        isSupabase: true,
        tableMissing: false,
        registrationColumnMissing: false,
      };
    }

    if (isMissingColumnError(error, "allow_member_registration")) {
      const legacyRes = await client
        .from(SITE_SETTINGS_TABLE)
        .select("id, name, school, motto, academic_year")
        .eq("id", "main")
        .maybeSingle();

      if (!legacyRes.error) {
        return {
          data: normalizeClassInfo(legacyRes.data || defaultClassInfo),
          isSupabase: true,
          tableMissing: false,
          registrationColumnMissing: true,
        };
      }
    }

    if (isMissingTableError(error, SITE_SETTINGS_TABLE)) {
      return {
        data: normalizeClassInfo(defaultClassInfo),
        isSupabase: false,
        tableMissing: true,
        registrationColumnMissing: false,
      };
    }

    console.warn("Supabase fetch site_settings error:", error?.message);
  } catch (err) {
    console.warn("Supabase fetch site_settings exception:", err);
  }

  return {
    data: normalizeClassInfo(defaultClassInfo),
    isSupabase: false,
    tableMissing: false,
    registrationColumnMissing: false,
  };
}

export async function saveClassInfo(info) {
  const client = await requireAuthenticatedAdminClient();
  const normalized = normalizeClassInfo(info);

  const { data, error } = await client
    .from(SITE_SETTINGS_TABLE)
    .upsert(
      [
        {
          id: "main",
          name: normalized.name,
          school: normalized.school,
          motto: normalized.motto,
          academic_year: normalized.academicYear,
          allow_member_registration: normalized.allowMemberRegistration,
          updated_at: new Date().toISOString(),
        },
      ],
      { onConflict: "id" },
    )
    .select("id, name, school, motto, academic_year, allow_member_registration")
    .single();

  if (error) {
    if (isMissingTableError(error, SITE_SETTINGS_TABLE)) {
      throw new Error(
        'Tabel "site_settings" belum ada di Supabase. Jalankan query SQL terbaru di Supabase SQL Editor.',
      );
    }
    if (isMissingColumnError(error, "allow_member_registration")) {
      throw new Error(
        'Kolom "allow_member_registration" belum ada di tabel site_settings. Jalankan query ALTER TABLE di Supabase SQL Editor.',
      );
    }
    throw new Error(error.message || "Gagal menyimpan pengaturan website ke Supabase.");
  }

  const savedData = normalizeClassInfo(data || normalized);
  broadcastClassInfoUpdate(savedData);
  emitWindowEvent("classhub:class-info-updated");
  return {
    data: savedData,
    isSupabase: true,
    tableMissing: false,
    registrationColumnMissing: false,
  };
}

// ==========================================
// PENDAFTARAN MANDIRI ANGGOTA (SEMENTARA + REALTIME)
// ==========================================
const ANGGOTA_REALTIME_TOPIC = "anggota-live";
const ANGGOTA_BROADCAST_EVENT = "anggota-updated";
const anggotaListeners = new Set();
let anggotaChannel = null;
let anggotaChannelSubscribed = false;
let pendingAnggotaBroadcast = null;
let ephemeralAnggotaTimer = null;

function notifyAnggotaListeners(payload) {
  anggotaListeners.forEach((cb) => {
    try {
      cb(payload);
    } catch (err) {
      console.warn("Anggota listener callback error:", err);
    }
  });
}

function sendAnggotaBroadcast(channel, payload) {
  if (!channel) return;
  channel
    .send({
      type: "broadcast",
      event: ANGGOTA_BROADCAST_EVENT,
      payload: payload || { updatedAt: Date.now() },
    })
    .catch((err) => {
      console.warn("Gagal broadcast anggota update:", err);
    });
}

function ensureAnggotaRealtimeChannel() {
  const client = getSupabaseClient();
  if (!client) return null;

  if (ephemeralAnggotaTimer) {
    clearTimeout(ephemeralAnggotaTimer);
    ephemeralAnggotaTimer = null;
  }

  if (!anggotaChannel) {
    anggotaChannelSubscribed = false;
    anggotaChannel = client
      .channel(ANGGOTA_REALTIME_TOPIC)
      .on("broadcast", { event: ANGGOTA_BROADCAST_EVENT }, (msg) => {
        notifyAnggotaListeners(msg?.payload || { updatedAt: Date.now() });
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "anggota",
        },
        () => {
          notifyAnggotaListeners({ updatedAt: Date.now() });
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          anggotaChannelSubscribed = true;
          if (pendingAnggotaBroadcast) {
            const payloadToSend = pendingAnggotaBroadcast;
            pendingAnggotaBroadcast = null;
            sendAnggotaBroadcast(anggotaChannel, payloadToSend);
          }
        } else if (
          status === "CLOSED" ||
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT"
        ) {
          anggotaChannelSubscribed = false;
        }
      });
  }

  return anggotaChannel;
}

export function subscribeAnggotaUpdates(listener) {
  if (typeof listener !== "function") return () => {};
  anggotaListeners.add(listener);
  ensureAnggotaRealtimeChannel();

  return () => {
    anggotaListeners.delete(listener);
    if (anggotaListeners.size === 0 && anggotaChannel) {
      const client = getSupabaseClient();
      const ch = anggotaChannel;
      anggotaChannel = null;
      anggotaChannelSubscribed = false;
      if (client && ch) {
        client.removeChannel(ch);
      }
    }
  };
}

export function broadcastAnggotaUpdate(payload = { updatedAt: Date.now() }) {
  const client = getSupabaseClient();
  if (!client) return;

  if (anggotaChannel && anggotaChannelSubscribed) {
    sendAnggotaBroadcast(anggotaChannel, payload);
    return;
  }

  pendingAnggotaBroadcast = payload;
  ensureAnggotaRealtimeChannel();

  if (anggotaListeners.size === 0) {
    ephemeralAnggotaTimer = setTimeout(() => {
      ephemeralAnggotaTimer = null;
      pendingAnggotaBroadcast = null;
      if (anggotaListeners.size === 0 && anggotaChannel) {
        const ch = anggotaChannel;
        anggotaChannel = null;
        anggotaChannelSubscribed = false;
        client.removeChannel(ch);
      }
    }, 5000);
  }
}

export async function registerAnggotaMandiri(item) {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Supabase belum dikonfigurasi. Pendaftaran tidak dapat diproses.");
  }

  const name = asTrimmedString(item?.name);
  const prodi = asTrimmedString(item?.prodi);
  const nim = asTrimmedString(item?.nim);
  const nickname = asTrimmedString(item?.nickname) || name.split(" ")[0];
  const birthday = asTrimmedString(item?.birthday) || "";
  const quote = asTrimmedString(item?.quote) || "Semangat menuntut ilmu!";
  const instagram = sanitizeInstagramHandle(item?.instagram);

  if (!name || !prodi) {
    throw new Error("Nama lengkap dan Program Studi wajib diisi.");
  }

  // Cek status buka/tutup pendaftaran di cloud terlebih dahulu jika tersedia
  const settingsRes = await getClassInfo();
  if (settingsRes?.data?.allowMemberRegistration === false) {
    throw new Error("Pendaftaran mandiri sedang ditutup oleh Admin.");
  }

  // Cek duplikasi NIM atau Nama + Prodi di Supabase sebelum INSERT
  const { data: existingRows, error: checkError } = await client
    .from("anggota")
    .select("id, name, prodi, nim");

  if (!checkError && Array.isArray(existingRows)) {
    if (nim && nim !== "-") {
      const normalizedNim = nim.toLowerCase();
      if (
        existingRows.some(
          (row) => asTrimmedString(row.nim).toLowerCase() === normalizedNim,
        )
      ) {
        throw new Error(`NIM "${nim}" sudah terdaftar di direktori anggota.`);
      }
    }

    const nameLower = name.toLowerCase();
    const prodiLower = prodi.toLowerCase();
    if (
      existingRows.some(
        (row) =>
          asTrimmedString(row.name).toLowerCase() === nameLower &&
          asTrimmedString(row.prodi).toLowerCase() === prodiLower,
      )
    ) {
      throw new Error(`Nama "${name}" di prodi ${prodi} sudah terdaftar.`);
    }
  }

  const record = {
    id: `mhs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    nickname,
    prodi,
    nim: nim || "-",
    birthday,
    quote,
    photo:
      sanitizeMediaUrl(item?.photo) ||
      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
    instagram,
    created_at: new Date().toISOString(),
  };

  const { data, error } = await client
    .from("anggota")
    .insert([record])
    .select()
    .single();

  if (error || !data) {
    console.warn("Insert pendaftaran mandiri anggota gagal:", error?.message);
    throw new Error(error?.message || "Gagal mendaftarkan profil ke server Supabase.");
  }

  const normalized = { ...data, nim: data.nim || "-" };
  const saved = safeGet(ANGGOTA_STORAGE_KEY, []);
  const current = Array.isArray(saved) ? saved : [];
  safeSet(ANGGOTA_STORAGE_KEY, [
    normalized,
    ...current.filter((existing) => !sameId(existing.id, normalized.id)),
  ]);

  broadcastAnggotaUpdate({ action: "register", record: normalized });
  emitWindowEvent("classhub:anggota-updated");
  return normalized;
}
