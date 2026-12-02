(() => {
  const API_BASE = "https://api.alquran.cloud/v1";
  const STORAGE_KEYS = {
    SETTINGS: "vq_settings_v1",
    BOOKMARKS: "vq_bookmarks_v1",
    LAST_READ: "vq_last_read_v1",
  };

  const DEFAULT_SETTINGS = {
    theme: "light",
    translation: "en.sahih",
    reciter: "ar.alafasy",
    showArabic: true,
    showTranslit: false,
    autoScroll: true,
    enFontSize: 19,
    arFontSize: 30,
  };

  const PRIORITY_TRANSLATIONS = [
    "en.sahih",
    "en.itani",
    "en.asad",
    "en.yusufali",
    "en.pickthall",
    "en.wahiduddin",
  ];

  const PRIORITY_RECITERS = [
    "ar.alafasy",
    "ar.abdulbasitmurattal",
    "ar.abdurrahmaansudais",
    "ar.husary",
    "ar.minshawi",
    "ar.shaatree",
  ];

  const BISMILLAH_PREFIX = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

  const state = {
    surahs: [],
    editions: [],
    reciters: [],
    currentSurah: 1,
    currentSurahData: null,
    revelationFilter: "all",
    surahSearch: "",
    settings: loadJSON(STORAGE_KEYS.SETTINGS, { ...DEFAULT_SETTINGS }),
    bookmarks: loadJSON(STORAGE_KEYS.BOOKMARKS, []),
    lastRead: loadJSON(STORAGE_KEYS.LAST_READ, null),
    cache: new Map(),
    audio: {
      el: new Audio(),
      playing: false,
      surahNumber: null,
      ayahIndex: -1,
      ayahs: [],
      speeds: [0.75, 1, 1.25, 1.5],
      speedIdx: 1,
    },
  };

  // DOM References
  const dom = {
    sidebar: document.getElementById("sidebar"),
    sidebarToggle: document.getElementById("sidebarToggle"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    surahFilterInput: document.getElementById("surahFilterInput"),
    revTabs: document.querySelectorAll(".rev-tab"),
    surahList: document.getElementById("surahList"),

    searchForm: document.getElementById("searchForm"),
    searchInput: document.getElementById("searchInput"),
    searchResultsView: document.getElementById("searchResultsView"),
    searchResultsTitle: document.getElementById("searchResultsTitle"),
    searchResultsMeta: document.getElementById("searchResultsMeta"),
    searchResultsList: document.getElementById("searchResultsList"),
    closeSearchBtn: document.getElementById("closeSearchBtn"),

    readerView: document.getElementById("readerView"),
    continueReadingWrap: document.getElementById("continueReadingWrap"),
    continueReadingBtn: document.getElementById("continueReadingBtn"),

    surahNumberBadge: document.getElementById("surahNumberBadge"),
    surahRevBadge: document.getElementById("surahRevBadge"),
    surahAyahsBadge: document.getElementById("surahAyahsBadge"),
    surahEnglishName: document.getElementById("surahEnglishName"),
    surahEnglishMeaning: document.getElementById("surahEnglishMeaning"),
    surahArabicName: document.getElementById("surahArabicName"),
    translationSelect: document.getElementById("translationSelect"),
    toggleArabicBtn: document.getElementById("toggleArabicBtn"),
    toggleTranslitBtn: document.getElementById("toggleTranslitBtn"),
    playSurahBtn: document.getElementById("playSurahBtn"),
    bismillahBanner: document.getElementById("bismillahBanner"),
    versesContainer: document.getElementById("versesContainer"),
    prevSurahBtn: document.getElementById("prevSurahBtn"),
    nextSurahBtn: document.getElementById("nextSurahBtn"),
    scrollTopBtn: document.getElementById("scrollTopBtn"),

    settingsToggle: document.getElementById("settingsToggle"),
    settingsDrawer: document.getElementById("settingsDrawer"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    themeChips: document.querySelectorAll(".theme-chip"),
    reciterSelect: document.getElementById("reciterSelect"),
    enFontSlider: document.getElementById("enFontSlider"),
    arFontSlider: document.getElementById("arFontSlider"),
    enSizeVal: document.getElementById("enSizeVal"),
    arSizeVal: document.getElementById("arSizeVal"),
    chkShowArabic: document.getElementById("chkShowArabic"),
    chkShowTranslit: document.getElementById("chkShowTranslit"),
    chkAutoScroll: document.getElementById("chkAutoScroll"),

    bookmarksToggle: document.getElementById("bookmarksToggle"),
    bookmarksDrawer: document.getElementById("bookmarksDrawer"),
    closeBookmarksBtn: document.getElementById("closeBookmarksBtn"),
    bookmarksList: document.getElementById("bookmarksList"),
    bookmarkCount: document.getElementById("bookmarkCount"),

    audioBar: document.getElementById("audioBar"),
    audioTitle: document.getElementById("audioTitle"),
    audioReciter: document.getElementById("audioReciter"),
    audioPrevBtn: document.getElementById("audioPrevBtn"),
    audioPlayPauseBtn: document.getElementById("audioPlayPauseBtn"),
    audioNextBtn: document.getElementById("audioNextBtn"),
    audioSeek: document.getElementById("audioSeek"),
    audioCurrentTime: document.getElementById("audioCurrentTime"),
    audioDuration: document.getElementById("audioDuration"),
    audioSpeedBtn: document.getElementById("audioSpeedBtn"),
    audioCloseBtn: document.getElementById("audioCloseBtn"),

    toast: document.getElementById("toast"),
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.add("hidden");
    }, 2400);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  function cleanArabic(text, surahNumber, ayahNumInSurah) {
    let cleaned = (text || "").replace(/^\uFEFF/, "").trim();
    if (surahNumber !== 1 && surahNumber !== 9 && ayahNumInSurah === 1) {
      if (cleaned.startsWith(BISMILLAH_PREFIX)) {
        cleaned = cleaned.slice(BISMILLAH_PREFIX.length).trim();
      }
    }
    return cleaned;
  }

  function applySettings() {
    const s = state.settings;
    document.documentElement.setAttribute("data-theme", s.theme);
    document.documentElement.style.setProperty("--en-font-size", `${s.enFontSize}px`);
    document.documentElement.style.setProperty("--ar-font-size", `${s.arFontSize}px`);

    dom.enFontSlider.value = s.enFontSize;
    dom.arFontSlider.value = s.arFontSize;
    dom.enSizeVal.textContent = s.enFontSize;
    dom.arSizeVal.textContent = s.arFontSize;

    dom.chkShowArabic.checked = s.showArabic;
    dom.chkShowTranslit.checked = s.showTranslit;
    dom.chkAutoScroll.checked = s.autoScroll;

    dom.toggleArabicBtn.classList.toggle("active", s.showArabic);
    dom.toggleTranslitBtn.classList.toggle("active", s.showTranslit);

    dom.themeChips.forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.themeChoice === s.theme);
    });

    saveJSON(STORAGE_KEYS.SETTINGS, s);
  }

  async function fetchJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (json.code && json.code !== 200) {
      throw new Error(json.status || "API error");
    }
    return json.data;
  }

  async function initMetadata() {
    const [surahs, enEditions, audioEditions] = await Promise.all([
      fetchJSON(`${API_BASE}/surah`),
      fetchJSON(`${API_BASE}/edition?language=en&type=translation`),
      fetchJSON(`${API_BASE}/edition?format=audio&language=ar`),
    ]);

    state.surahs = surahs;
    state.editions = sortWithPriority(enEditions, PRIORITY_TRANSLATIONS);
    state.reciters = sortWithPriority(audioEditions, PRIORITY_RECITERS);

    populateSelect(dom.translationSelect, state.editions, state.settings.translation);
    populateSelect(dom.reciterSelect, state.reciters, state.settings.reciter);
    renderSurahList();
  }

  function sortWithPriority(list, priorityIds) {
    const priorityMap = new Map(priorityIds.map((id, i) => [id, i]));
    return [...list].sort((a, b) => {
      const pa = priorityMap.has(a.identifier) ? priorityMap.get(a.identifier) : 999;
      const pb = priorityMap.has(b.identifier) ? priorityMap.get(b.identifier) : 999;
      if (pa !== pb) return pa - pb;
      return a.englishName.localeCompare(b.englishName);
    });
  }

  function populateSelect(selectEl, items, selectedId) {
    selectEl.innerHTML = "";
    items.forEach((item) => {
      const opt = document.createElement("option");
      opt.value = item.identifier;
      opt.textContent = item.englishName || item.name;
      if (item.identifier === selectedId) opt.selected = true;
      selectEl.appendChild(opt);
    });
  }

  function renderSurahList() {
    const q = state.surahSearch.trim().toLowerCase();
    const rev = state.revelationFilter;

    const filtered = state.surahs.filter((s) => {
      if (rev !== "all" && s.revelationType !== rev) return false;
      if (!q) return true;
      return (
        String(s.number) === q ||
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        s.name.includes(q)
      );
    });

    if (filtered.length === 0) {
      dom.surahList.innerHTML = `<div class="sidebar-loading">No Surahs match "${escapeHtml(q)}"</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    filtered.forEach((s) => {
      const btn = document.createElement("button");
      btn.className = `surah-item${s.number === state.currentSurah ? " active" : ""}`;
      btn.dataset.surah = s.number;
      btn.innerHTML = `
        <div class="surah-item-left">
          <span class="surah-num-badge">${s.number}</span>
          <div class="surah-item-names">
            <div class="surah-item-en">${escapeHtml(s.englishName)}</div>
            <div class="surah-item-sub">${escapeHtml(s.englishNameTranslation)}</div>
          </div>
        </div>
        <div class="surah-item-right">
          <div class="surah-item-ar" dir="rtl" lang="ar">${escapeHtml(s.name)}</div>
          <div class="surah-item-count">${s.numberOfAyahs} v.</div>
        </div>
      `;
      btn.addEventListener("click", () => {
        loadSurah(s.number);
        if (window.innerWidth <= 900) closeMobileSidebar();
      });
      frag.appendChild(btn);
    });

    dom.surahList.innerHTML = "";
    dom.surahList.appendChild(frag);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderLoadingSkeletons() {
    dom.versesContainer.innerHTML = Array.from({ length: 5 })
      .map(() => `<div class="skeleton-card"></div>`)
      .join("");
  }

  async function loadSurah(surahNumber, targetAyah = null) {
    const num = Math.max(1, Math.min(114, Number(surahNumber) || 1));
    state.currentSurah = num;
    hideSearchResults();
    renderSurahList();

    const meta = state.surahs.find((s) => s.number === num);
    if (meta) {
      dom.surahNumberBadge.textContent = `Surah ${meta.number}`;
      dom.surahRevBadge.textContent = meta.revelationType;
      dom.surahAyahsBadge.textContent = `${meta.numberOfAyahs} Verses`;
      dom.surahEnglishName.textContent = meta.englishName;
      dom.surahEnglishMeaning.textContent = meta.englishNameTranslation;
      dom.surahArabicName.textContent = meta.name;
    }

    dom.bismillahBanner.classList.toggle("hidden", num === 1 || num === 9);
    dom.prevSurahBtn.disabled = num <= 1;
    dom.nextSurahBtn.disabled = num >= 114;

    const hashTarget = targetAyah ? `#surah/${num}/${targetAyah}` : `#surah/${num}`;
    if (window.location.hash !== hashTarget) {
      history.replaceState(null, "", hashTarget);
    }

    const cacheKey = `${num}|${state.settings.translation}|${state.settings.reciter}`;
    renderLoadingSkeletons();

    try {
      let editionsData = state.cache.get(cacheKey);
      if (!editionsData) {
        const editionsParam = [
          "quran-uthmani",
          state.settings.translation,
          "en.transliteration",
          state.settings.reciter,
        ].join(",");
        editionsData = await fetchJSON(`${API_BASE}/surah/${num}/editions/${editionsParam}`);
        state.cache.set(cacheKey, editionsData);
      }

      const [arabicEd, englishEd, translitEd, audioEd] = editionsData;
      const mergedAyahs = arabicEd.ayahs.map((arAyah, idx) => ({
        number: arAyah.number,
        numberInSurah: arAyah.numberInSurah,
        juz: arAyah.juz,
        page: arAyah.page,
        sajda: Boolean(arAyah.sajda),
        arabic: cleanArabic(arAyah.text, num, arAyah.numberInSurah),
        english: englishEd.ayahs[idx]?.text || "",
        translit: translitEd.ayahs[idx]?.text || "",
        audio: audioEd.ayahs[idx]?.audio || "",
      }));

      state.currentSurahData = {
        number: num,
        englishName: arabicEd.englishName,
        englishNameTranslation: arabicEd.englishNameTranslation,
        name: arabicEd.name,
        ayahs: mergedAyahs,
      };

      renderVerses();
      updateLastRead(num, targetAyah || 1, arabicEd.englishName);

      if (targetAyah) {
        scrollToAyah(targetAyah, true);
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err) {
      dom.versesContainer.innerHTML = `
        <div class="ayah-card">
          <p>Unable to load Surah ${num}. Please check your internet connection.</p>
          <button class="primary-btn" onclick="location.reload()">Retry</button>
        </div>
      `;
      console.error(err);
    }
  }

  function renderVerses() {
    const data = state.currentSurahData;
    if (!data) return;

    const { showArabic, showTranslit } = state.settings;
    const frag = document.createDocumentFragment();

    data.ayahs.forEach((ayah, idx) => {
      const isBookmarked = state.bookmarks.some(
        (b) => b.surah === data.number && b.ayah === ayah.numberInSurah
      );
      const isPlaying =
        state.audio.playing &&
        state.audio.surahNumber === data.number &&
        state.audio.ayahIndex === idx;

      const card = document.createElement("section");
      card.className = `ayah-card${isPlaying ? " playing" : ""}`;
      card.id = `ayah-${data.number}-${ayah.numberInSurah}`;

      card.innerHTML = `
        <div class="ayah-top">
          <div class="ayah-ref-group">
            <span class="ayah-key">${data.number}:${ayah.numberInSurah}</span>
            <span class="ayah-meta-tiny">Juz ${ayah.juz} · Page ${ayah.page}${ayah.sajda ? " · Sajda" : ""}</span>
          </div>
          <div class="ayah-actions">
            <button class="ayah-action-btn play-ayah-btn" title="Play Ayah audio" aria-label="Play Ayah ${ayah.numberInSurah}">▶</button>
            <button class="ayah-action-btn bookmark-ayah-btn${isBookmarked ? " bookmarked" : ""}" title="Bookmark Ayah" aria-label="Bookmark Ayah ${ayah.numberInSurah}">
              ${isBookmarked ? "★" : "☆"}
            </button>
            <button class="ayah-action-btn copy-ayah-btn" title="Copy English & Arabic" aria-label="Copy Ayah ${ayah.numberInSurah}">⧉</button>
          </div>
        </div>
        ${showArabic && ayah.arabic ? `<div class="ayah-arabic" dir="rtl" lang="ar">${escapeHtml(ayah.arabic)}</div>` : ""}
        ${showTranslit && ayah.translit ? `<div class="ayah-translit">${escapeHtml(ayah.translit)}</div>` : ""}
        <div class="ayah-english">${escapeHtml(ayah.english)}</div>
      `;

      card.querySelector(".play-ayah-btn").addEventListener("click", () => {
        playSurahFromIndex(idx);
      });

      card.querySelector(".bookmark-ayah-btn").addEventListener("click", () => {
        toggleBookmark(data.number, data.englishName, ayah.numberInSurah, ayah.english);
      });

      card.querySelector(".copy-ayah-btn").addEventListener("click", () => {
        copyAyah(data, ayah);
      });

      frag.appendChild(card);
    });

    dom.versesContainer.innerHTML = "";
    dom.versesContainer.appendChild(frag);
  }

  function scrollToAyah(ayahNumber, highlight = false) {
    const el = document.getElementById(`ayah-${state.currentSurah}-${ayahNumber}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (highlight) {
      el.classList.add("highlighted");
      setTimeout(() => el.classList.remove("highlighted"), 2600);
    }
  }

  async function copyAyah(surahData, ayah) {
    const edObj = state.editions.find((e) => e.identifier === state.settings.translation);
    const edName = edObj ? edObj.englishName : state.settings.translation;
    const text = `${ayah.english}\n\n${ayah.arabic}\n— Quran ${surahData.number}:${ayah.numberInSurah} (${edName})`;
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${surahData.number}:${ayah.numberInSurah} to clipboard`);
    } catch {
      showToast("Unable to copy to clipboard");
    }
  }

  // Bookmarks
  function toggleBookmark(surah, surahName, ayah, snippet) {
    const idx = state.bookmarks.findIndex((b) => b.surah === surah && b.ayah === ayah);
    if (idx >= 0) {
      state.bookmarks.splice(idx, 1);
      showToast(`Removed bookmark ${surah}:${ayah}`);
    } else {
      state.bookmarks.unshift({ surah, surahName, ayah, snippet });
      showToast(`Bookmarked ${surah}:${ayah}`);
    }
    saveJSON(STORAGE_KEYS.BOOKMARKS, state.bookmarks);
    renderBookmarks();
    renderVerses();
  }

  function renderBookmarks() {
    dom.bookmarkCount.textContent = state.bookmarks.length;
    if (state.bookmarks.length === 0) {
      dom.bookmarksList.innerHTML =
        `<p class="muted">No bookmarks yet. Click ☆ on any verse to save it here.</p>`;
      return;
    }

    dom.bookmarksList.innerHTML = "";
    state.bookmarks.forEach((b) => {
      const item = document.createElement("div");
      item.className = "bookmark-item";
      item.innerHTML = `
        <div class="bookmark-item-top">
          <button class="bookmark-jump">Surah ${escapeHtml(b.surahName)} (${b.surah}:${b.ayah})</button>
          <button class="icon-btn remove-bm" title="Remove bookmark" aria-label="Remove bookmark">✕</button>
        </div>
        <div class="bookmark-snippet">${escapeHtml(b.snippet)}</div>
      `;
      item.querySelector(".bookmark-jump").addEventListener("click", () => {
        closeDrawers();
        loadSurah(b.surah, b.ayah);
      });
      item.querySelector(".remove-bm").addEventListener("click", () => {
        toggleBookmark(b.surah, b.surahName, b.ayah, b.snippet);
      });
      dom.bookmarksList.appendChild(item);
    });
  }

  function updateLastRead(surah, ayah, englishName) {
    state.lastRead = { surah, ayah, englishName };
    saveJSON(STORAGE_KEYS.LAST_READ, state.lastRead);
    renderContinueReading();
  }

  function renderContinueReading() {
    if (!state.lastRead) {
      dom.continueReadingWrap.classList.add("hidden");
      return;
    }
    dom.continueReadingWrap.classList.remove("hidden");
    dom.continueReadingBtn.textContent = `${state.lastRead.englishName} (${state.lastRead.surah}:${state.lastRead.ayah})`;
  }

  // English Search
  async function runEnglishSearch(query) {
    const q = query.trim();
    if (!q) return;

    dom.readerView.classList.add("hidden");
    dom.searchResultsView.classList.remove("hidden");
    dom.searchResultsTitle.textContent = `Search: "${q}"`;
    dom.searchResultsMeta.textContent = "Searching English translation...";
    dom.searchResultsList.innerHTML = `<div class="skeleton-card"></div>`;

    try {
      const data = await fetchJSON(
        `${API_BASE}/search/${encodeURIComponent(q)}/all/${state.settings.translation}`
      );
      const matches = data.matches || [];
      dom.searchResultsMeta.textContent = `${data.count || matches.length} matching verses found`;

      if (matches.length === 0) {
        dom.searchResultsList.innerHTML = `<p class="muted">No verses matched "${escapeHtml(q)}". Try another English keyword.</p>`;
        return;
      }

      const regex = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
      const frag = document.createDocumentFragment();
      matches.slice(0, 60).forEach((m) => {
        const card = document.createElement("div");
        card.className = "search-result-card";
        const highlightedText = escapeHtml(m.text).replace(regex, "<mark>$1</mark>");
        card.innerHTML = `
          <div class="search-result-ref">Surah ${escapeHtml(m.surah.englishName)} (${m.surah.number}:${m.numberInSurah})</div>
          <div class="search-result-text">${highlightedText}</div>
        `;
        card.addEventListener("click", () => {
          loadSurah(m.surah.number, m.numberInSurah);
        });
        frag.appendChild(card);
      });

      dom.searchResultsList.innerHTML = "";
      dom.searchResultsList.appendChild(frag);
    } catch {
      dom.searchResultsMeta.textContent = "Search failed or returned no results.";
      dom.searchResultsList.innerHTML = "";
    }
  }

  function hideSearchResults() {
    dom.searchResultsView.classList.add("hidden");
    dom.readerView.classList.remove("hidden");
  }

  // Audio Player
  function playSurahFromIndex(idx) {
    if (!state.currentSurahData) return;
    state.audio.surahNumber = state.currentSurahData.number;
    state.audio.ayahs = state.currentSurahData.ayahs;
    playAyahAtIndex(idx);
  }

  function playAyahAtIndex(idx) {
    if (idx < 0 || idx >= state.audio.ayahs.length) {
      stopAudio();
      return;
    }

    const ayah = state.audio.ayahs[idx];
    if (!ayah.audio) {
      showToast("Audio unavailable for this verse");
      return;
    }

    state.audio.ayahIndex = idx;
    state.audio.playing = true;
    state.audio.el.src = ayah.audio;
    state.audio.el.playbackRate = state.audio.speeds[state.audio.speedIdx];
    state.audio.el.play().catch(() => {});

    const recObj = state.reciters.find((r) => r.identifier === state.settings.reciter);
    dom.audioTitle.textContent = `${state.currentSurahData?.englishName || "Surah"} — Ayah ${ayah.numberInSurah}`;
    dom.audioReciter.textContent = recObj ? recObj.englishName : state.settings.reciter;
    dom.audioPlayPauseBtn.textContent = "❚❚";
    dom.audioBar.classList.remove("hidden");

    updatePlayingCardHighlight(ayah.numberInSurah);
  }

  function updatePlayingCardHighlight(ayahNum) {
    document.querySelectorAll(".ayah-card.playing").forEach((el) => el.classList.remove("playing"));
    const activeEl = document.getElementById(`ayah-${state.audio.surahNumber}-${ayahNum}`);
    if (activeEl) {
      activeEl.classList.add("playing");
      if (state.settings.autoScroll) {
        activeEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }

  function togglePlayPause() {
    if (!state.audio.el.src) return;
    if (state.audio.el.paused) {
      state.audio.el.play();
      state.audio.playing = true;
      dom.audioPlayPauseBtn.textContent = "❚❚";
    } else {
      state.audio.el.pause();
      state.audio.playing = false;
      dom.audioPlayPauseBtn.textContent = "▶";
    }
  }

  function stopAudio() {
    state.audio.el.pause();
    state.audio.playing = false;
    state.audio.ayahIndex = -1;
    dom.audioBar.classList.add("hidden");
    document.querySelectorAll(".ayah-card.playing").forEach((el) => el.classList.remove("playing"));
  }

  function closeDrawers() {
    dom.settingsDrawer.classList.add("hidden");
    dom.bookmarksDrawer.classList.add("hidden");
  }

  function closeMobileSidebar() {
    dom.sidebar.classList.add("collapsed");
    dom.sidebarBackdrop.classList.add("hidden");
  }

  function bindEvents() {
    dom.sidebarToggle.addEventListener("click", () => {
      const willCollapse = !dom.sidebar.classList.contains("collapsed");
      dom.sidebar.classList.toggle("collapsed", willCollapse);
      if (window.innerWidth <= 900) {
        dom.sidebarBackdrop.classList.toggle("hidden", willCollapse);
      }
    });

    dom.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    dom.surahFilterInput.addEventListener("input", (e) => {
      state.surahSearch = e.target.value;
      renderSurahList();
    });

    dom.revTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        dom.revTabs.forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.revelationFilter = tab.dataset.rev;
        renderSurahList();
      });
    });

    dom.searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      runEnglishSearch(dom.searchInput.value);
    });

    dom.closeSearchBtn.addEventListener("click", hideSearchResults);

    document.querySelectorAll(".quick-surahs .chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        loadSurah(btn.dataset.surah, btn.dataset.ayah ? Number(btn.dataset.ayah) : null);
      });
    });

    dom.continueReadingBtn.addEventListener("click", () => {
      if (state.lastRead) {
        loadSurah(state.lastRead.surah, state.lastRead.ayah);
      }
    });

    dom.translationSelect.addEventListener("change", (e) => {
      state.settings.translation = e.target.value;
      applySettings();
      loadSurah(state.currentSurah);
    });

    dom.reciterSelect.addEventListener("change", (e) => {
      state.settings.reciter = e.target.value;
      applySettings();
      loadSurah(state.currentSurah);
    });

    dom.toggleArabicBtn.addEventListener("click", () => {
      state.settings.showArabic = !state.settings.showArabic;
      applySettings();
      renderVerses();
    });

    dom.toggleTranslitBtn.addEventListener("click", () => {
      state.settings.showTranslit = !state.settings.showTranslit;
      applySettings();
      renderVerses();
    });

    dom.chkShowArabic.addEventListener("change", (e) => {
      state.settings.showArabic = e.target.checked;
      applySettings();
      renderVerses();
    });

    dom.chkShowTranslit.addEventListener("change", (e) => {
      state.settings.showTranslit = e.target.checked;
      applySettings();
      renderVerses();
    });

    dom.chkAutoScroll.addEventListener("change", (e) => {
      state.settings.autoScroll = e.target.checked;
      applySettings();
    });

    dom.enFontSlider.addEventListener("input", (e) => {
      state.settings.enFontSize = Number(e.target.value);
      applySettings();
    });

    dom.arFontSlider.addEventListener("input", (e) => {
      state.settings.arFontSize = Number(e.target.value);
      applySettings();
    });

    dom.themeChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        state.settings.theme = chip.dataset.themeChoice;
        applySettings();
      });
    });

    dom.settingsToggle.addEventListener("click", () => {
      const open = dom.settingsDrawer.classList.contains("hidden");
      closeDrawers();
      if (open) dom.settingsDrawer.classList.remove("hidden");
    });

    dom.closeSettingsBtn.addEventListener("click", closeDrawers);

    dom.bookmarksToggle.addEventListener("click", () => {
      const open = dom.bookmarksDrawer.classList.contains("hidden");
      closeDrawers();
      if (open) dom.bookmarksDrawer.classList.remove("hidden");
    });

    dom.closeBookmarksBtn.addEventListener("click", closeDrawers);

    dom.prevSurahBtn.addEventListener("click", () => loadSurah(state.currentSurah - 1));
    dom.nextSurahBtn.addEventListener("click", () => loadSurah(state.currentSurah + 1));
    dom.scrollTopBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    dom.playSurahBtn.addEventListener("click", () => playSurahFromIndex(0));
    dom.audioPlayPauseBtn.addEventListener("click", togglePlayPause);
    dom.audioPrevBtn.addEventListener("click", () => playAyahAtIndex(state.audio.ayahIndex - 1));
    dom.audioNextBtn.addEventListener("click", () => playAyahAtIndex(state.audio.ayahIndex + 1));
    dom.audioCloseBtn.addEventListener("click", stopAudio);

    dom.audioSpeedBtn.addEventListener("click", () => {
      state.audio.speedIdx = (state.audio.speedIdx + 1) % state.audio.speeds.length;
      const spd = state.audio.speeds[state.audio.speedIdx];
      state.audio.el.playbackRate = spd;
      dom.audioSpeedBtn.textContent = `${spd}x`;
    });

    dom.audioSeek.addEventListener("input", (e) => {
      if (state.audio.el.duration) {
        state.audio.el.currentTime = (Number(e.target.value) / 100) * state.audio.el.duration;
      }
    });

    state.audio.el.addEventListener("timeupdate", () => {
      const { currentTime, duration } = state.audio.el;
      dom.audioCurrentTime.textContent = formatTime(currentTime);
      dom.audioDuration.textContent = formatTime(duration);
      if (duration) {
        dom.audioSeek.value = Math.round((currentTime / duration) * 100);
      }
    });

    state.audio.el.addEventListener("ended", () => {
      playAyahAtIndex(state.audio.ayahIndex + 1);
    });
  }

  function parseInitialRoute() {
    const match = window.location.hash.match(/^#surah\/(\d+)(?:\/(\d+))?/);
    if (match) {
      return { surah: Number(match[1]), ayah: match[2] ? Number(match[2]) : null };
    }
    if (state.lastRead) {
      return { surah: state.lastRead.surah, ayah: state.lastRead.ayah };
    }
    return { surah: 1, ayah: null };
  }

  async function bootstrap() {
    if (window.innerWidth <= 900) {
      dom.sidebar.classList.add("collapsed");
    }
    applySettings();
    renderBookmarks();
    renderContinueReading();
    bindEvents();

    try {
      await initMetadata();
      const route = parseInitialRoute();
      await loadSurah(route.surah, route.ayah);
    } catch (err) {
      dom.surahList.innerHTML = `<div class="sidebar-loading">Failed to load Surahs.</div>`;
      console.error(err);
    }
  }

  bootstrap();
})();
