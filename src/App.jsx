import {
  Component,
  useState,
  useEffect,
  useCallback,
  useRef,
  lazy,
  Suspense,
} from "react";
import { flushSync } from "react-dom";
import { safeGet } from "./utils/storage";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import PullToRefresh from "./components/PullToRefresh";
import Beranda from "./pages/Beranda";

// Code splitting per Section 6.3 agar bundle awal Beranda seringan mungkin
const Anggota = lazy(() => import("./pages/Anggota"));
const Jadwal = lazy(() => import("./pages/Jadwal"));
const Tugas = lazy(() => import("./pages/Tugas"));
const Menfest = lazy(() => import("./pages/Menfest"));
const Admin = lazy(() => import("./pages/Admin"));

function PageFallback() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 space-y-6 animate-pulse">
      <div className="h-8 w-48 rounded-xl bg-[var(--surface)]" />
      <div className="h-4 w-72 rounded-lg bg-[var(--surface)]" />
      <div className="h-14 w-full rounded-2xl bg-[var(--surface)]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
        <div className="h-44 rounded-2xl bg-[var(--surface)]" />
        <div className="h-44 rounded-2xl bg-[var(--surface)]" />
        <div className="h-44 rounded-2xl bg-[var(--surface)]" />
      </div>
    </div>
  );
}

class PageErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Terjadi kesalahan saat memuat halaman.",
    };
  }

  componentDidCatch(error) {
    console.error("PageErrorBoundary:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
          <div className="editorial-card max-w-md w-full p-6 text-center space-y-4">
            <h2 className="text-lg font-extrabold text-[var(--text)]">
              Halaman gagal dimuat
            </h2>
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              {this.state.errorMessage}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="editorial-btn-primary px-4 py-2 text-xs"
              >
                Muat Ulang Halaman
              </button>
              {this.props.onBackToHome && (
                <button
                  type="button"
                  onClick={() => {
                    this.setState({ hasError: false, errorMessage: "" });
                    this.props.onBackToHome();
                  }}
                  className="editorial-btn-secondary px-4 py-2 text-xs"
                >
                  Kembali ke Beranda
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider, useToast } from "./context/ToastContext";
import { initialProdi, classInfo as defaultClassInfo } from "./data/dummy";
import { filterAndSortActiveMenfest } from "./utils/menfestDate";
import {
  broadcastVisitorUpdate,
  clearLegacyClassInfoStorage,
  clearLegacyProdiStorage,
  getAdminSession,
  getAnggotaList,
  getClassInfo,
  getMenfestList,
  getProdiList,
  getTugasList,
  getJadwalList,
  getTotalVisitors,
  onAuthStateChange,
  recordDailyVisit,
  signOutAdmin,
  subscribeAnggotaUpdates,
  subscribeClassInfoUpdates,
  subscribeProdiUpdates,
} from "./lib/supabase";

function AppContent() {
  const toast = useToast();
  const [activePage, setActivePage] = useState("beranda");
  const [refreshKey, setRefreshKey] = useState(0);
  const navigateWithTransition = useCallback((nextPage) => {
    if (
      typeof document === "undefined" ||
      typeof document.startViewTransition !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setActivePage(nextPage);
      return;
    }

    document.startViewTransition(() => {
      flushSync(() => {
        setActivePage(nextPage);
      });
    });
  }, []);
  const [selectedProdi, setSelectedProdi] = useState("Semua");
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [visitorCount, setVisitorCount] = useState(null);
  const [visitorLoaded, setVisitorLoaded] = useState(false);
  const hasRecordedVisit = useRef(false);

  // Catat kunjungan situs sekali per page load / refresh ke daily_visitors
  useEffect(() => {
    if (hasRecordedVisit.current) return;
    hasRecordedVisit.current = true;
    recordDailyVisit()
      .then(() => getTotalVisitors())
      .then((total) => {
        if (typeof total === "number") {
          setVisitorCount((prev) =>
            typeof prev === "number" ? Math.max(prev, total) : total,
          );
          broadcastVisitorUpdate(total);
        }
      })
      .finally(() => setVisitorLoaded(true));
  }, []);

  useEffect(() => {
    let isMounted = true;
    let subscription = null;

    const bindAuthState = () => {
      subscription?.unsubscribe?.();
      subscription = null;

      getAdminSession().then(({ data }) => {
        if (isMounted) setIsAdminLoggedIn(Boolean(data?.session));
      });

      const { data } = onAuthStateChange((_event, session) => {
        if (isMounted) setIsAdminLoggedIn(Boolean(session));
      });
      subscription = data?.subscription || null;
    };

    bindAuthState();
    window.addEventListener("classhub:supabase-config-updated", bindAuthState);

    return () => {
      isMounted = false;
      subscription?.unsubscribe?.();
      window.removeEventListener(
        "classhub:supabase-config-updated",
        bindAuthState,
      );
    };
  }, []);

  const handleAdminLogin = () => {
    setIsAdminLoggedIn(true);
  };

  const handleAdminLogout = async () => {
    await signOutAdmin();
    setIsAdminLoggedIn(false);
    navigateWithTransition("beranda");
    toast.info("Berhasil keluar", "Sesi administrator telah diakhiri.");
  };

  const [prodiList, setProdiList] = useState(initialProdi);
  const [prodiMeta, setProdiMeta] = useState({
    isSupabase: false,
    tableMissing: false,
  });

  const [classInfo, setClassInfo] = useState(defaultClassInfo);
  const [classInfoMeta, setClassInfoMeta] = useState({
    isSupabase: false,
    tableMissing: false,
    registrationColumnMissing: false,
  });
  const handleUpdateProdi = useCallback((newProdiList) => {
    if (Array.isArray(newProdiList)) {
      setProdiList(newProdiList);
    }
  }, []);

  const handleUpdateClassInfo = useCallback((newInfo) => {
    if (newInfo && typeof newInfo === "object") {
      setClassInfo(newInfo);
    }
  }, []);

  // Hydrate from cache immediately so Beranda has data on its first render,
  // then refresh all lists from the active Supabase/storage helpers below.
  const [anggotaList, setAnggotaList] = useState(() => {
    const saved = safeGet("classhub_anggota_v1", []);
    return Array.isArray(saved) ? saved : [];
  });
  const [menfestList, setMenfestList] = useState(() => {
    const saved = safeGet("classhub_menfest_live_v2", []);
    return filterAndSortActiveMenfest(saved);
  });
  const [tugasList, setTugasList] = useState(() => {
    const saved = safeGet(
      "classhub_tugas_v2",
      safeGet("classhub_tugas_v1", []),
    );
    return Array.isArray(saved) ? saved : [];
  });
  const [tugasLoading, setTugasLoading] = useState(
    () => tugasList.length === 0,
  );
  const [jadwalList, setJadwalList] = useState(() => {
    const saved = safeGet("classhub_jadwal_v2", []);
    return Array.isArray(saved) ? saved : [];
  });

  const latestMutationAtRef = useRef({
    anggota: 0,
    prodi: 0,
    classInfo: 0,
  });

  // Instant eager parallel data hydration on mount - no refresh needed
  useEffect(() => {
    let isMounted = true;
    clearLegacyProdiStorage();
    clearLegacyClassInfoStorage();

    async function hydrateAllData() {
      const startedAt = Date.now();
      try {
        const results = await Promise.allSettled([
          getAnggotaList(),
          getMenfestList(),
          getTugasList(),
          getJadwalList(),
          getProdiList(),
          getClassInfo(),
        ]);

        if (!isMounted) return;

        const [angRes, menRes, tugasRes, jadwalRes, prodiRes, infoRes] =
          results;

        if (
          angRes.status === "fulfilled" &&
          latestMutationAtRef.current.anggota < startedAt
        ) {
          setAnggotaList(angRes.value?.data || []);
        }
        if (menRes.status === "fulfilled") {
          setMenfestList(filterAndSortActiveMenfest(menRes.value?.data || []));
        }
        if (tugasRes.status === "fulfilled") {
          setTugasList(tugasRes.value?.data || []);
        }
        if (jadwalRes.status === "fulfilled") {
          setJadwalList(jadwalRes.value?.data || []);
        }
        if (prodiRes.status === "fulfilled" && prodiRes.value) {
          if (
            Array.isArray(prodiRes.value.data) &&
            latestMutationAtRef.current.prodi < startedAt
          ) {
            setProdiList(prodiRes.value.data);
          }
          setProdiMeta({
            isSupabase: Boolean(prodiRes.value.isSupabase),
            tableMissing: Boolean(prodiRes.value.tableMissing),
          });
        }
        if (infoRes.status === "fulfilled" && infoRes.value) {
          if (
            infoRes.value.data &&
            latestMutationAtRef.current.classInfo < startedAt
          ) {
            setClassInfo(infoRes.value.data);
          }
          setClassInfoMeta({
            isSupabase: Boolean(infoRes.value.isSupabase),
            tableMissing: Boolean(infoRes.value.tableMissing),
            registrationColumnMissing: Boolean(
              infoRes.value.registrationColumnMissing,
            ),
          });
        }
      } catch (e) {
        console.warn("Data hydration exception:", e);
      } finally {
        if (isMounted) setTugasLoading(false);
      }
    }

    hydrateAllData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Sinkronisasi daftar Program Studi (+ tabel terkait saat rename/cascade) lintas perangkat
  useEffect(() => {
    let isMounted = true;

    const syncProdiFromCloud = async (payload = {}) => {
      try {
        const res = await getProdiList();
        if (!isMounted || !res) return;

        if (Array.isArray(res.data)) {
          latestMutationAtRef.current.prodi = Date.now();
          setProdiList(res.data);
          setSelectedProdi((prev) => {
            if (!prev || prev === "Semua") return prev;
            if (
              payload?.oldName &&
              payload?.newName &&
              prev.toLowerCase() ===
                String(payload.oldName).trim().toLowerCase()
            ) {
              return String(payload.newName).trim();
            }
            const exists = res.data.some(
              (p) => p.toLowerCase() === prev.toLowerCase(),
            );
            return exists ? prev : "Semua";
          });
        }

        setProdiMeta({
          isSupabase: Boolean(res.isSupabase),
          tableMissing: Boolean(res.tableMissing),
        });

        if (payload?.cascade) {
          const [angRes, tugasRes, jadwalRes] = await Promise.allSettled([
            getAnggotaList(),
            getTugasList(),
            getJadwalList(),
          ]);
          if (!isMounted) return;
          if (angRes.status === "fulfilled")
            setAnggotaList(angRes.value?.data || []);
          if (tugasRes.status === "fulfilled")
            setTugasList(tugasRes.value?.data || []);
          if (jadwalRes.status === "fulfilled")
            setJadwalList(jadwalRes.value?.data || []);
        }
      } catch (err) {
        console.warn("Gagal sinkronisasi prodi lintas perangkat:", err);
      }
    };

    let unsubscribeRealtime = subscribeProdiUpdates((payload) => {
      syncProdiFromCloud(payload);
    });

    const handleConfigUpdated = () => {
      unsubscribeRealtime();
      unsubscribeRealtime = subscribeProdiUpdates((payload) => {
        syncProdiFromCloud(payload);
      });
      syncProdiFromCloud({ cascade: true });
    };

    const handleLocalEvent = () => syncProdiFromCloud({ cascade: false });
    let lastFocusSyncAt = 0;
    const handleResumeSync = () => {
      if (
        typeof document === "undefined" ||
        document.visibilityState === "visible"
      ) {
        const now = Date.now();
        if (now - lastFocusSyncAt < 10000) return;
        lastFocusSyncAt = now;
        syncProdiFromCloud({ cascade: true });
      }
    };

    window.addEventListener(
      "classhub:supabase-config-updated",
      handleConfigUpdated,
    );
    window.addEventListener("classhub:prodi-updated", handleLocalEvent);
    document.addEventListener("visibilitychange", handleResumeSync);
    window.addEventListener("focus", handleResumeSync);
    window.addEventListener("online", handleResumeSync);

    return () => {
      isMounted = false;
      unsubscribeRealtime();
      window.removeEventListener(
        "classhub:supabase-config-updated",
        handleConfigUpdated,
      );
      window.removeEventListener("classhub:prodi-updated", handleLocalEvent);
      document.removeEventListener("visibilitychange", handleResumeSync);
      window.removeEventListener("focus", handleResumeSync);
      window.removeEventListener("online", handleResumeSync);
    };
  }, []);

  // Sinkronisasi pengaturan identitas website (site_settings) lintas perangkat
  useEffect(() => {
    let isMounted = true;

    const syncClassInfoFromCloud = async (incomingData = null) => {
      if (incomingData && typeof incomingData === "object") {
        if (isMounted) {
          latestMutationAtRef.current.classInfo = Date.now();
          setClassInfo(incomingData);
          setClassInfoMeta((prev) => ({
            ...prev,
            isSupabase: true,
            tableMissing: false,
          }));
        }
        return;
      }
      try {
        const res = await getClassInfo();
        if (!isMounted || !res) return;
        if (res.data) {
          latestMutationAtRef.current.classInfo = Date.now();
          setClassInfo(res.data);
        }
        setClassInfoMeta({
          isSupabase: Boolean(res.isSupabase),
          tableMissing: Boolean(res.tableMissing),
          registrationColumnMissing: Boolean(res.registrationColumnMissing),
        });
      } catch (err) {
        console.warn("Gagal sinkronisasi site_settings:", err);
      }
    };

    let unsubscribeRealtime = subscribeClassInfoUpdates((data) => {
      syncClassInfoFromCloud(data);
    });

    const handleConfigUpdated = () => {
      unsubscribeRealtime();
      unsubscribeRealtime = subscribeClassInfoUpdates((data) => {
        syncClassInfoFromCloud(data);
      });
      syncClassInfoFromCloud();
    };

    const handleLocalEvent = () => syncClassInfoFromCloud();
    let lastFocusSyncAt = 0;
    const handleResumeSync = () => {
      if (
        typeof document === "undefined" ||
        document.visibilityState === "visible"
      ) {
        const now = Date.now();
        if (now - lastFocusSyncAt < 10000) return;
        lastFocusSyncAt = now;
        syncClassInfoFromCloud();
      }
    };

    window.addEventListener(
      "classhub:supabase-config-updated",
      handleConfigUpdated,
    );
    window.addEventListener("classhub:class-info-updated", handleLocalEvent);
    document.addEventListener("visibilitychange", handleResumeSync);
    window.addEventListener("focus", handleResumeSync);
    window.addEventListener("online", handleResumeSync);

    return () => {
      isMounted = false;
      unsubscribeRealtime();
      window.removeEventListener(
        "classhub:supabase-config-updated",
        handleConfigUpdated,
      );
      window.removeEventListener(
        "classhub:class-info-updated",
        handleLocalEvent,
      );
      document.removeEventListener("visibilitychange", handleResumeSync);
      window.removeEventListener("focus", handleResumeSync);
      window.removeEventListener("online", handleResumeSync);
    };
  }, []);

  // Sinkronisasi daftar anggota real-time saat ada pendaftaran mandiri dari perangkat lain
  useEffect(() => {
    let isMounted = true;

    const syncAnggotaFromCloud = async (payload = {}) => {
      if (payload?.record?.id) {
        if (!isMounted) return;
        latestMutationAtRef.current.anggota = Date.now();
        setAnggotaList((prev) => [
          payload.record,
          ...prev.filter(
            (item) => String(item.id) !== String(payload.record.id),
          ),
        ]);
        return;
      }
      try {
        const res = await getAnggotaList();
        if (!isMounted) return;
        if (Array.isArray(res?.data)) {
          latestMutationAtRef.current.anggota = Date.now();
          setAnggotaList(res.data);
        }
      } catch (err) {
        console.warn("Gagal sinkronisasi anggota lintas perangkat:", err);
      }
    };

    let unsubscribeRealtime = subscribeAnggotaUpdates((payload) => {
      syncAnggotaFromCloud(payload);
    });

    const handleConfigUpdated = () => {
      unsubscribeRealtime();
      unsubscribeRealtime = subscribeAnggotaUpdates((payload) => {
        syncAnggotaFromCloud(payload);
      });
      syncAnggotaFromCloud();
    };

    const handleLocalEvent = () => syncAnggotaFromCloud();
    let lastFocusSyncAt = 0;
    const handleResumeSync = () => {
      if (
        typeof document === "undefined" ||
        document.visibilityState === "visible"
      ) {
        const now = Date.now();
        if (now - lastFocusSyncAt < 10000) return;
        lastFocusSyncAt = now;
        syncAnggotaFromCloud();
      }
    };

    window.addEventListener(
      "classhub:supabase-config-updated",
      handleConfigUpdated,
    );
    window.addEventListener("classhub:anggota-updated", handleLocalEvent);
    document.addEventListener("visibilitychange", handleResumeSync);
    window.addEventListener("focus", handleResumeSync);
    window.addEventListener("online", handleResumeSync);

    return () => {
      isMounted = false;
      unsubscribeRealtime();
      window.removeEventListener(
        "classhub:supabase-config-updated",
        handleConfigUpdated,
      );
      window.removeEventListener("classhub:anggota-updated", handleLocalEvent);
      document.removeEventListener("visibilitychange", handleResumeSync);
      window.removeEventListener("focus", handleResumeSync);
      window.removeEventListener("online", handleResumeSync);
    };
  }, []);

  // Reset posisi scroll ke atas saat berpindah halaman agar tidak tertinggal di posisi bawah.
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "auto" });
    });
    return () => cancelAnimationFrame(rafId);
  }, [activePage]);

  const handleAnggotaRegistered = useCallback((record) => {
    if (!record || !record.id) return;
    latestMutationAtRef.current.anggota = Date.now();
    setAnggotaList((prev) => [
      record,
      ...prev.filter((item) => String(item.id) !== String(record.id)),
    ]);
  }, []);

  const handleUpdateAnggota = useCallback((list) => {
    setAnggotaList(list);
  }, []);

  const handleUpdateMenfest = useCallback((list) => {
    setMenfestList(filterAndSortActiveMenfest(list));
  }, []);

  const pages = {
    beranda: (
      <Beranda
        setActivePage={navigateWithTransition}
        selectedProdi={selectedProdi}
        setSelectedProdi={setSelectedProdi}
        anggotaList={anggotaList}
        prodiList={prodiList}
        classInfo={classInfo}
        tugasList={tugasList}
        tugasLoading={tugasLoading}
        menfestList={menfestList}
        jadwalList={jadwalList}
      />
    ),
    prodi: (
      <Anggota
        anggotaList={anggotaList}
        prodiList={prodiList}
        selectedProdi={selectedProdi}
        setSelectedProdi={setSelectedProdi}
        allowSelfRegistration={classInfo?.allowMemberRegistration !== false}
        onAnggotaRegistered={handleAnggotaRegistered}
      />
    ),
    anggota: (
      <Anggota
        anggotaList={anggotaList}
        prodiList={prodiList}
        selectedProdi={selectedProdi}
        setSelectedProdi={setSelectedProdi}
        allowSelfRegistration={classInfo?.allowMemberRegistration !== false}
        onAnggotaRegistered={handleAnggotaRegistered}
      />
    ),
    jadwal: (
      <Jadwal
        prodiList={prodiList}
        jadwalList={jadwalList}
        onUpdateJadwal={setJadwalList}
      />
    ),
    tugas: (
      <Tugas
        prodiList={prodiList}
        tugasList={tugasList}
        tugasLoading={tugasLoading}
        onUpdateTugas={setTugasList}
      />
    ),
    menfest: (
      <Menfest onMenfestChange={setMenfestList} menfestList={menfestList} />
    ),
    admin: (
      <Admin
        isLoggedIn={isAdminLoggedIn}
        onLogin={handleAdminLogin}
        onLogout={handleAdminLogout}
        onBackToHome={() => navigateWithTransition("beranda")}
        anggotaList={anggotaList}
        onUpdateAnggota={handleUpdateAnggota}
        prodiList={prodiList}
        prodiMeta={prodiMeta}
        onUpdateProdi={handleUpdateProdi}
        menfestList={menfestList}
        onUpdateMenfest={handleUpdateMenfest}
        tugasList={tugasList}
        onUpdateTugas={setTugasList}
        jadwalList={jadwalList}
        onUpdateJadwal={setJadwalList}
        classInfo={classInfo}
        classInfoMeta={classInfoMeta}
        onUpdateClassInfo={handleUpdateClassInfo}
      />
    ),
  };

  // Daftar halaman publik mahasiswa yang menampilkan Navbar & Footer.
  // "admin" memiliki layout login / workspace mandiri tanpa navbar publik yang menutupi konten.
  const PUBLIC_PAGES = [
    "beranda",
    "prodi",
    "anggota",
    "jadwal",
    "tugas",
    "menfest",
  ];
  const isPublicPage = PUBLIC_PAGES.includes(activePage);

  return (
    <div className="min-h-screen w-full overflow-x-clip flex flex-col bg-[var(--bg)] text-[var(--text)] transition-colors duration-200 selection:bg-[var(--accent)]/20 selection:text-[var(--text)]">
      {isPublicPage && (
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-full focus:bg-[var(--btn-bg)] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[var(--btn-text)]"
        >
          Langsung ke isi
        </a>
      )}

      {isPublicPage && (
        <Navbar
          activePage={activePage}
          setActivePage={navigateWithTransition}
          selectedProdi={selectedProdi}
          setSelectedProdi={setSelectedProdi}
          prodiList={prodiList}
        />
      )}

      {isPublicPage && (
        <PullToRefresh onRefresh={() => setRefreshKey((k) => k + 1)} />
      )}

      <main
        id="main-content"
        style={{ viewTransitionName: "page-content" }}
        className={`flex-1 ${isPublicPage ? "pb-16" : ""}`}
      >
        <PageErrorBoundary
          key={activePage === "anggota" ? "prodi" : activePage}
          onBackToHome={() => navigateWithTransition("beranda")}
        >
          <Suspense fallback={<PageFallback />}>
            <div
              key={`${activePage === "anggota" ? "prodi" : activePage}-${refreshKey}`}
              className="animate-page-enter"
            >
              {pages[activePage] || pages.beranda}
            </div>
          </Suspense>
        </PageErrorBoundary>
      </main>

      {/* Footer hanya dirender di halaman publik mahasiswa. */}
      {isPublicPage && (
        <Footer
          setActivePage={navigateWithTransition}
          visitorCount={visitorCount}
          visitorLoaded={visitorLoaded}
          onVisitorCountChange={setVisitorCount}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </ThemeProvider>
  );
}
