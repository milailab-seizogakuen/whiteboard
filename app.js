const STORAGE_KEYS = {
  config: "whiteboard.supabase.config",
  localState: "whiteboard.local.state",
  activeBoard: "whiteboard.active.board",
  clientId: "whiteboard.client.id",
};

const WORLD = {
  width: 3200,
  height: 2200,
};

const DEFAULT_LOCAL_STATE = {
  boards: [
    {
      id: "local-board-welcome",
      name: "Welcome Board",
      slug: "welcome-board",
      background_color: "#F6F1E8",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ],
  items: {
    "local-board-welcome": [
      {
        id: "local-sticky-1",
        board_id: "local-board-welcome",
        kind: "sticky",
        payload: {
          x: 160,
          y: 180,
          width: 260,
          height: 180,
          color: "#FFF0B8",
          text: "ここに描画できます。\nSticky ツールでメモを追加してみてください。",
        },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: "local-sticky-2",
        board_id: "local-board-welcome",
        kind: "sticky",
        payload: {
          x: 520,
          y: 260,
          width: 260,
          height: 180,
          color: "#CFE8FF",
          text: "Space を押しながらドラッグするとパンできます。",
        },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: "local-stroke-1",
        board_id: "local-board-welcome",
        kind: "stroke",
        payload: {
          color: "#101418",
          size: 5,
          mode: "pen",
          points: [
            { x: 1100, y: 500 },
            { x: 1180, y: 470 },
            { x: 1265, y: 530 },
            { x: 1360, y: 470 },
            { x: 1450, y: 520 },
          ],
        },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
  },
};

const state = {
  mode: "local",
  supabaseUrl: "",
  supabaseAnonKey: "",
  clientId: loadOrCreateClientId(),
  client: null,
  boards: [],
  activeBoardId: null,
  activeBoard: null,
  items: [],
  tool: "pen",
  strokeSize: 5,
  inkColor: "#101418",
  stickyColor: "#fff0b8",
  panX: 120,
  panY: 90,
  zoom: 1,
  isDrawing: false,
  isPanning: false,
  isSpaceDown: false,
  currentStroke: null,
  drag: null,
  subscription: null,
  renderCanvasQueued: false,
  saveTimer: null,
};

const el = {
  connectionModeBadge: document.getElementById("connection-mode-badge"),
  connectionForm: document.getElementById("connection-form"),
  supabaseUrl: document.getElementById("supabase-url"),
  supabaseAnonKey: document.getElementById("supabase-anon-key"),
  useLocal: document.getElementById("use-local"),
  boardList: document.getElementById("board-list"),
  createBoard: document.getElementById("create-board"),
  exportSnapshot: document.getElementById("export-snapshot"),
  importSnapshot: document.getElementById("import-snapshot"),
  resetLocal: document.getElementById("reset-local"),
  snapshotFile: document.getElementById("snapshot-file"),
  toolGrid: document.getElementById("tool-grid"),
  floatingToolbar: document.getElementById("floating-toolbar"),
  strokeSize: document.getElementById("stroke-size"),
  inkColor: document.getElementById("ink-color"),
  stickyColor: document.getElementById("sticky-color"),
  boardTitle: document.getElementById("board-title"),
  boardMeta: document.getElementById("board-meta"),
  boardWorld: document.getElementById("board-world"),
  stickyLayer: document.getElementById("sticky-layer"),
  viewport: document.getElementById("viewport"),
  canvas: document.getElementById("board-canvas"),
  copyLink: document.getElementById("copy-link"),
  undo: document.getElementById("undo"),
  clearBoard: document.getElementById("clear-board"),
  zoomOut: document.getElementById("zoom-out"),
  zoomIn: document.getElementById("zoom-in"),
  zoomReset: document.getElementById("zoom-reset"),
  zoomReadout: document.getElementById("zoom-readout"),
};

const canvas = el.canvas;
const ctx = canvas.getContext("2d");
ctx.lineCap = "round";
ctx.lineJoin = "round";

function uuid() {
  if (crypto?.randomUUID) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function loadOrCreateClientId() {
  const existing = localStorage.getItem(STORAGE_KEYS.clientId);
  if (existing) return existing;
  const next = uuid();
  localStorage.setItem(STORAGE_KEYS.clientId, next);
  return next;
}

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-")
    .slice(0, 36) || "board";
}

function updateTransform() {
  el.boardWorld.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
  el.zoomReadout.textContent = `${Math.round(state.zoom * 100)}%`;
}

function screenToWorld(clientX, clientY) {
  const rect = el.viewport.getBoundingClientRect();
  return {
    x: (clientX - rect.left - state.panX) / state.zoom,
    y: (clientY - rect.top - state.panY) / state.zoom,
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function setStatus(mode) {
  state.mode = mode;
  el.connectionModeBadge.textContent = mode;
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  window.setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    window.setTimeout(() => toast.remove(), 240);
  }, 2200);
}

function saveLocalState() {
  saveJSON(STORAGE_KEYS.localState, {
    boards: state.boards,
    items: Object.fromEntries(
      state.boards.map((board) => [board.id, state.items.filter((item) => item.board_id === board.id)]),
    ),
  });
}

function buildSnapshot() {
  return {
    version: 1,
    exported_at: nowIso(),
    client_id: state.clientId,
    active_board_id: state.activeBoardId,
    boards: state.boards,
    items: state.items,
  };
}

function downloadSnapshot() {
  if (!state.boards.length) {
    showToast("保存する内容がありません");
    return;
  }
  const payload = buildSnapshot();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `whiteboard-snapshot-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    anchor.remove();
  }, 1000);
  showToast("コピーを書き出しました");
}

function normalizeSnapshot(input) {
  if (!input || typeof input !== "object") {
    throw new Error("Invalid snapshot");
  }
  const boards = Array.isArray(input.boards) ? input.boards : [];
  const items = Array.isArray(input.items) ? input.items : [];
  if (!boards.length) {
    throw new Error("Snapshot missing boards");
  }
  return {
    boards,
    items,
    activeBoardId: input.active_board_id || input.activeBoardId || boards[0].id,
  };
}

async function importSnapshotFromFile(file) {
  if (!file) return;
  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    showToast("JSON の読み込みに失敗しました");
    return;
  }

  try {
    const snapshot = normalizeSnapshot(parsed);
    const localState = {
      boards: snapshot.boards,
      items: Object.fromEntries(
        snapshot.boards.map((board) => [board.id, snapshot.items.filter((item) => item.board_id === board.id)]),
      ),
    };
    saveJSON(STORAGE_KEYS.localState, localState);
    localStorage.setItem(STORAGE_KEYS.activeBoard, snapshot.activeBoardId);
    state.supabaseUrl = "";
    state.supabaseAnonKey = "";
    el.supabaseUrl.value = "";
    el.supabaseAnonKey.value = "";
    useLocalMode();
    state.activeBoardId = snapshot.activeBoardId;
    state.activeBoard = state.boards.find((board) => board.id === snapshot.activeBoardId) || state.boards[0] || null;
    renderAll();
    showToast("コピーを読み込みました");
  } catch (error) {
    console.error(error);
    showToast("コピーの内容を読み込めませんでした");
  }
}

function resetLocalCopy() {
  if (!window.confirm("ローカルの保存データを初期状態に戻しますか？")) return;
  localStorage.removeItem(STORAGE_KEYS.localState);
  localStorage.removeItem(STORAGE_KEYS.activeBoard);
  useLocalMode();
  showToast("ローカル保存を初期化しました");
}

function readLocalState() {
  const saved = loadJSON(STORAGE_KEYS.localState, DEFAULT_LOCAL_STATE);
  const boards = Array.isArray(saved.boards) && saved.boards.length ? saved.boards : DEFAULT_LOCAL_STATE.boards;
  const itemsMap = saved.items || DEFAULT_LOCAL_STATE.items;
  return {
    boards,
    itemsMap,
  };
}

function activeItems() {
  return state.items.filter((item) => item.board_id === state.activeBoardId);
}

function queueRenderCanvas() {
  if (state.renderCanvasQueued) return;
  state.renderCanvasQueued = true;
  window.requestAnimationFrame(() => {
    state.renderCanvasQueued = false;
    renderCanvas();
  });
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = WORLD.width * dpr;
  canvas.height = WORLD.height * dpr;
  canvas.style.width = `${WORLD.width}px`;
  canvas.style.height = `${WORLD.height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  queueRenderCanvas();
}

function renderBoards() {
  el.boardList.innerHTML = "";
  for (const board of state.boards) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `board-card${board.id === state.activeBoardId ? " is-active" : ""}`;
    button.innerHTML = `
      <div class="board-card__name">${escapeHtml(board.name)}</div>
      <div class="board-card__meta">${escapeHtml(board.slug)} · ${countItems(board.id)} items</div>
    `;
    button.addEventListener("click", () => selectBoard(board.id));
    el.boardList.appendChild(button);
  }
}

function renderHeader() {
  if (!state.activeBoard) {
    el.boardTitle.textContent = "No board";
    el.boardMeta.textContent = "";
    document.documentElement.style.setProperty("--board-surface", "#F6F1E8");
    return;
  }

  el.boardTitle.textContent = state.activeBoard.name;
  el.boardMeta.textContent = `${state.activeBoard.slug} · ${activeItems().length} items · ${state.mode === "remote" ? "Realtime sync" : "Local demo"}`;
  document.documentElement.style.setProperty("--board-surface", state.activeBoard.background_color || "#F6F1E8");
}

function renderToolState() {
  el.toolGrid.querySelectorAll(".tool").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.tool === state.tool);
  });
  el.floatingToolbar.querySelectorAll(".ftool").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.tool === state.tool);
  });
  el.strokeSize.value = String(state.strokeSize);
  el.inkColor.value = state.inkColor;
  el.stickyColor.value = state.stickyColor;
}

function renderStickyLayer() {
  el.stickyLayer.innerHTML = "";
  for (const item of activeItems().filter((entry) => entry.kind === "sticky")) {
    const payload = item.payload || {};
    const sticky = document.createElement("article");
    sticky.className = "sticky";
    sticky.dataset.id = item.id;
    sticky.style.left = `${payload.x || 0}px`;
    sticky.style.top = `${payload.y || 0}px`;
    sticky.style.width = `${payload.width || 260}px`;
    sticky.style.height = `${payload.height || 180}px`;
    sticky.style.background = payload.color || "#fff0b8";
    sticky.innerHTML = `
      <div class="sticky__handle">
        <span>Sticky</span>
        <span>Drag</span>
      </div>
      <div
        class="sticky__body"
        contenteditable="true"
        spellcheck="false"
        data-placeholder="ダブルクリックで編集"
      ></div>
    `;
    const body = sticky.querySelector(".sticky__body");
    const handle = sticky.querySelector(".sticky__handle");
    body.textContent = payload.text || "";
    body.addEventListener("input", () => {
      const next = {
        ...payload,
        text: body.innerText.replace(/\n$/, ""),
      };
      persistItemChange(item.id, next);
    });
    body.addEventListener("focus", () => {
      body.dataset.focused = "true";
    });
    body.addEventListener("blur", () => {
      body.dataset.focused = "false";
    });
    handle.addEventListener("pointerdown", (event) => beginStickyDrag(event, item));
    el.stickyLayer.appendChild(sticky);
  }
}

function drawStroke(stroke, isPreview = false) {
  const payload = stroke.payload || {};
  const points = payload.points || [];
  if (points.length < 2) return;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (payload.mode === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "rgba(0,0,0,1)";
    ctx.lineWidth = (payload.size || 18) * 1.6;
  } else {
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = payload.color || "#101418";
    ctx.lineWidth = payload.size || 5;
    ctx.globalAlpha = payload.mode === "highlighter" ? 0.26 : isPreview ? 0.9 : 1;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    const current = points[i];
    const previous = points[i - 1];
    const midX = (previous.x + current.x) / 2;
    const midY = (previous.y + current.y) / 2;
    ctx.quadraticCurveTo(previous.x, previous.y, midX, midY);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

function renderCanvas() {
  const dpr = window.devicePixelRatio || 1;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, WORLD.width, WORLD.height);

  const strokes = activeItems().filter((item) => item.kind === "stroke");
  for (const stroke of strokes) {
    drawStroke(stroke);
  }

  if (state.currentStroke) {
    drawStroke(state.currentStroke, true);
  }

  ctx.restore();
}

function renderAll() {
  updateTransform();
  renderBoards();
  renderHeader();
  renderToolState();
  renderStickyLayer();
  queueRenderCanvas();
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function countItems(boardId) {
  return state.items.filter((item) => item.board_id === boardId).length;
}

function upsertItem(item) {
  const index = state.items.findIndex((entry) => entry.id === item.id);
  if (index >= 0) {
    state.items[index] = item;
  } else {
    state.items.push(item);
  }
  state.items.sort((a, b) => {
    const aTime = new Date(a.created_at || 0).getTime();
    const bTime = new Date(b.created_at || 0).getTime();
    return aTime - bTime;
  });
}

function removeItem(itemId) {
  state.items = state.items.filter((item) => item.id !== itemId);
}

function scheduleSave() {
  if (state.mode !== "local") return;
  window.clearTimeout(state.saveTimer);
  state.saveTimer = window.setTimeout(() => {
    saveLocalState();
  }, 120);
}

async function connectSupabase() {
  const url = el.supabaseUrl.value.trim();
  const anonKey = el.supabaseAnonKey.value.trim();
  if (!url || !anonKey) {
    useLocalMode();
    return;
  }

  try {
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm");
    state.client = createClient(url, anonKey, {
      realtime: { params: { eventsPerSecond: 15 } },
      auth: { persistSession: false },
    });
    state.supabaseUrl = url;
    state.supabaseAnonKey = anonKey;
    saveJSON(STORAGE_KEYS.config, { url, anonKey });
    setStatus("remote");
    await loadRemoteBoards();
    showToast("Supabase に接続しました");
  } catch (error) {
    console.error(error);
    showToast("Supabase 接続に失敗したためローカルモードに戻しました");
    useLocalMode();
  }
}

function useLocalMode() {
  state.client = null;
  state.supabaseUrl = "";
  state.supabaseAnonKey = "";
  setStatus("local");
  const { boards, itemsMap } = readLocalState();
  state.boards = boards;
  state.items = Object.values(itemsMap).flat();
  const savedActive = localStorage.getItem(STORAGE_KEYS.activeBoard);
  state.activeBoardId = savedActive && state.boards.some((board) => board.id === savedActive) ? savedActive : state.boards[0]?.id || null;
  state.activeBoard = state.boards.find((board) => board.id === state.activeBoardId) || null;
  unsubscribeRemote();
  renderAll();
}

async function loadRemoteBoards() {
  if (!state.client) return;
  unsubscribeRemote();
  const { data: boards, error } = await state.client
    .from("boards")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) {
    throw error;
  }

  state.boards = boards || [];
  if (!state.boards.length) {
    await createBoard("Welcome Board");
    return;
  }

  const savedActive = localStorage.getItem(STORAGE_KEYS.activeBoard);
  const fallbackBoard = state.boards[0];
  state.activeBoardId = savedActive && state.boards.some((board) => board.id === savedActive) ? savedActive : fallbackBoard.id;
  await loadRemoteBoard(state.activeBoardId);
}

async function loadRemoteBoard(boardId) {
  if (!state.client || !boardId) return;
  const [{ data: items, error: itemsError }, { data: board, error: boardError }] = await Promise.all([
    state.client.from("board_items").select("*").eq("board_id", boardId).order("created_at", { ascending: true }),
    state.client.from("boards").select("*").eq("id", boardId).single(),
  ]);
  if (itemsError) throw itemsError;
  if (boardError) throw boardError;
  state.items = items || [];
  state.activeBoard = board;
  subscribeRemote(boardId);
  renderAll();
}

function subscribeRemote(boardId) {
  unsubscribeRemote();
  if (!state.client || !boardId) return;
  const channel = state.client
    .channel(`whiteboard-board-${boardId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "board_items", filter: `board_id=eq.${boardId}` },
      (payload) => {
        const item = payload.new || payload.old;
        if (!item || item.board_id !== boardId) return;
        if (payload.eventType !== "DELETE" && item.client_id === state.clientId) return;
        if (payload.eventType === "DELETE") {
          removeItem(item.id);
        } else {
          upsertItem(item);
        }
        renderAll();
      },
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "boards", filter: `id=eq.${boardId}` },
      (payload) => {
        const board = payload.new || payload.old;
        if (!board) return;
        state.activeBoard = board;
        state.boards = state.boards.map((entry) => (entry.id === board.id ? board : entry));
        renderAll();
      },
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        showToast("Realtime 同期を開始しました");
      }
    });
  state.subscription = channel;
}

function unsubscribeRemote() {
  if (state.subscription && state.client) {
    state.client.removeChannel(state.subscription);
  }
  state.subscription = null;
}

async function persistItem(item) {
  const nextItem = {
    ...item,
    client_id: state.clientId,
  };
  upsertItem(nextItem);
  renderAll();
  if (state.mode === "local") {
    scheduleSave();
    return nextItem;
  }
  const { error } = await state.client.from("board_items").upsert(nextItem, { onConflict: "id" });
  if (error) throw error;
  return nextItem;
}

async function persistItemChange(itemId, payload) {
  const item = state.items.find((entry) => entry.id === itemId);
  if (!item) return;
  const next = {
    ...item,
    payload,
    client_id: state.clientId,
    updated_at: nowIso(),
  };
  upsertItem(next);
  if (state.mode === "local") {
    scheduleSave();
    return;
  }
  const { error } = await state.client
    .from("board_items")
    .update({ payload, updated_at: next.updated_at, client_id: state.clientId })
    .eq("id", itemId);
  if (error) throw error;
}

async function deleteItem(itemId) {
  removeItem(itemId);
  renderAll();
  if (state.mode === "local") {
    scheduleSave();
    return;
  }
  const { error } = await state.client.from("board_items").delete().eq("id", itemId);
  if (error) throw error;
}

async function clearBoard() {
  const items = activeItems();
  if (!items.length) return;
  if (!window.confirm("このボードの要素をすべて削除しますか？")) return;

  if (state.mode === "local") {
    state.items = state.items.filter((item) => item.board_id !== state.activeBoardId);
    renderAll();
    scheduleSave();
    return;
  }

  const ids = items.map((item) => item.id);
  const { error } = await state.client.from("board_items").delete().in("id", ids);
  if (error) throw error;
}

async function createBoard(name = "New Board") {
  const boardName = name.trim() || "New Board";
  if (state.mode === "local") {
    const board = {
      id: uuid(),
      name: boardName,
      slug: `${slugify(boardName)}-${Math.random().toString(16).slice(2, 6)}`,
      background_color: "#F6F1E8",
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    state.boards = [board, ...state.boards];
    state.items = [...state.items];
    state.activeBoardId = board.id;
    state.activeBoard = board;
    localStorage.setItem(STORAGE_KEYS.activeBoard, board.id);
    renderAll();
    scheduleSave();
    return;
  }

  const slug = `${slugify(boardName)}-${Math.random().toString(16).slice(2, 6)}`;
  const board = {
    id: uuid(),
    name: boardName,
    slug,
    background_color: "#F6F1E8",
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  const { error } = await state.client.from("boards").insert(board);
  if (error) throw error;
  state.boards = [board, ...state.boards];
  await selectBoard(board.id);
  if (boardName === "Welcome Board" && activeItems().length === 0) {
    await persistItem({
      id: uuid(),
      board_id: board.id,
      kind: "sticky",
      payload: {
        x: 180,
        y: 180,
        width: 280,
        height: 180,
        color: "#FFF0B8",
        text: "Supabase に接続したら、ここから共同編集を始められます。",
      },
      client_id: state.clientId,
      created_at: nowIso(),
      updated_at: nowIso(),
    });
  }
}

async function selectBoard(boardId) {
  state.activeBoardId = boardId;
  localStorage.setItem(STORAGE_KEYS.activeBoard, boardId);

  if (state.mode === "local") {
    state.activeBoard = state.boards.find((board) => board.id === boardId) || null;
    renderAll();
    return;
  }

  await loadRemoteBoard(boardId);
}

function beginStickyDrag(event, item) {
  event.preventDefault();
  event.stopPropagation();
  const payload = item.payload || {};
  state.drag = {
    type: "sticky",
    itemId: item.id,
    originX: payload.x || 0,
    originY: payload.y || 0,
    startX: event.clientX,
    startY: event.clientY,
  };
  window.addEventListener("pointermove", handleGlobalPointerMove);
  window.addEventListener("pointerup", handleGlobalPointerUp, { once: true });
}

function handleGlobalPointerMove(event) {
  if (!state.drag || state.drag.type !== "sticky") return;
  const dx = (event.clientX - state.drag.startX) / state.zoom;
  const dy = (event.clientY - state.drag.startY) / state.zoom;
  const item = state.items.find((entry) => entry.id === state.drag.itemId);
  if (!item) return;
  const nextPayload = {
    ...(item.payload || {}),
    x: state.drag.originX + dx,
    y: state.drag.originY + dy,
  };
  upsertItem({
    ...item,
    payload: nextPayload,
    updated_at: nowIso(),
  });
  renderStickyLayer();
}

async function handleGlobalPointerUp() {
  if (!state.drag) return;
  const drag = state.drag;
  state.drag = null;
  window.removeEventListener("pointermove", handleGlobalPointerMove);
  if (drag.type === "sticky") {
    const item = state.items.find((entry) => entry.id === drag.itemId);
    if (item) {
      await persistItemChange(item.id, item.payload);
    }
  }
}

function beginStroke(event) {
  if (event.button !== 0) return;
  const isPanning = state.tool === "hand" || state.isSpaceDown || event.button === 1;
  const point = screenToWorld(event.clientX, event.clientY);

  if (isPanning) {
    state.isPanning = true;
    state.drag = {
      type: "pan",
      startX: event.clientX,
      startY: event.clientY,
      originX: state.panX,
      originY: state.panY,
    };
    window.addEventListener("pointermove", handlePanMove);
    window.addEventListener("pointerup", handlePanUp, { once: true });
    return;
  }

  if (state.tool === "sticky") {
    createSticky(point.x, point.y);
    return;
  }

  state.isDrawing = true;
  canvas.setPointerCapture(event.pointerId);
  state.currentStroke = {
    id: uuid(),
    board_id: state.activeBoardId,
    kind: "stroke",
    payload: {
      mode: state.tool === "eraser" ? "eraser" : state.tool === "highlighter" ? "highlighter" : "pen",
      color: state.inkColor,
      size: state.strokeSize,
      points: [point],
    },
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  queueRenderCanvas();
}

function appendStrokePoint(event) {
  if (!state.isDrawing || !state.currentStroke) return;
  const point = screenToWorld(event.clientX, event.clientY);
  const points = state.currentStroke.payload.points;
  const last = points[points.length - 1];
  if (last && Math.hypot(last.x - point.x, last.y - point.y) < 1.5) return;
  points.push(point);
  queueRenderCanvas();
}

async function finishStroke(event) {
  if (!state.isDrawing || !state.currentStroke) return;
  state.isDrawing = false;
  const stroke = state.currentStroke;
  state.currentStroke = null;
  queueRenderCanvas();
  if (stroke.payload.points.length < 2) return;
  await persistItem(stroke);
}

function handlePanMove(event) {
  if (!state.drag || state.drag.type !== "pan") return;
  state.panX = state.drag.originX + (event.clientX - state.drag.startX);
  state.panY = state.drag.originY + (event.clientY - state.drag.startY);
  updateTransform();
}

function handlePanUp() {
  state.isPanning = false;
  state.drag = null;
  window.removeEventListener("pointermove", handlePanMove);
}

async function createSticky(x, y) {
  const item = {
    id: uuid(),
    board_id: state.activeBoardId,
    kind: "sticky",
    payload: {
      x,
      y,
      width: 260,
      height: 180,
      color: state.stickyColor,
      text: "新しいメモ",
    },
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  await persistItem(item);
  renderStickyLayer();
}

function zoomAt(clientX, clientY, nextZoom) {
  const rect = el.viewport.getBoundingClientRect();
  const worldPoint = screenToWorld(clientX, clientY);
  state.zoom = clamp(nextZoom, 0.35, 2.5);
  state.panX = clientX - rect.left - worldPoint.x * state.zoom;
  state.panY = clientY - rect.top - worldPoint.y * state.zoom;
  updateTransform();
}

function zoomBy(factor) {
  const rect = el.viewport.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  zoomAt(centerX, centerY, state.zoom * factor);
}

function copyBoardLink() {
  const board = state.activeBoard;
  if (!board) return;
  const url = new URL(window.location.href);
  url.searchParams.set("board", board.slug);
  navigator.clipboard
    .writeText(url.toString())
    .then(() => showToast("リンクをコピーしました"))
    .catch(() => {
      showToast("コピーに失敗しました");
    });
}

function undoLastItem() {
  const items = activeItems().slice().sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  const last = items[items.length - 1];
  if (!last) return;
  deleteItem(last.id);
}

function wireEvents() {
  el.connectionForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await connectSupabase();
  });

  el.useLocal.addEventListener("click", useLocalMode);

  el.createBoard.addEventListener("click", async () => {
    const name = window.prompt("ボード名を入力してください", "New Board");
    if (!name) return;
    await createBoard(name);
  });
  el.exportSnapshot.addEventListener("click", downloadSnapshot);
  el.importSnapshot.addEventListener("click", () => {
    el.snapshotFile.value = "";
    el.snapshotFile.click();
  });
  el.snapshotFile.addEventListener("change", async () => {
    const file = el.snapshotFile.files?.[0];
    if (!file) return;
    await importSnapshotFromFile(file);
  });
  el.resetLocal.addEventListener("click", resetLocalCopy);

  el.toolGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tool]");
    if (!button) return;
    state.tool = button.dataset.tool;
    renderToolState();
  });

  el.floatingToolbar.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tool]");
    if (!button) return;
    state.tool = button.dataset.tool;
    renderToolState();
  });

  el.strokeSize.addEventListener("input", () => {
    state.strokeSize = Number(el.strokeSize.value);
  });
  el.inkColor.addEventListener("input", () => {
    state.inkColor = el.inkColor.value;
  });
  el.stickyColor.addEventListener("input", () => {
    state.stickyColor = el.stickyColor.value;
  });

  el.canvas.addEventListener("pointerdown", beginStroke);
  el.canvas.addEventListener("pointermove", appendStrokePoint);
  el.canvas.addEventListener("pointerup", finishStroke);
  el.canvas.addEventListener("pointercancel", finishStroke);
  el.canvas.addEventListener("pointerleave", finishStroke);

  el.viewport.addEventListener("wheel", (event) => {
    event.preventDefault();
    const delta = Math.sign(event.deltaY);
    const nextZoom = state.zoom * (delta > 0 ? 0.92 : 1.08);
    zoomAt(event.clientX, event.clientY, nextZoom);
  }, { passive: false });

  el.copyLink.addEventListener("click", copyBoardLink);
  el.undo.addEventListener("click", undoLastItem);
  el.clearBoard.addEventListener("click", clearBoard);
  el.zoomIn.addEventListener("click", () => zoomBy(1.12));
  el.zoomOut.addEventListener("click", () => zoomBy(0.88));
  el.zoomReset.addEventListener("click", () => {
    state.zoom = 1;
    state.panX = 120;
    state.panY = 90;
    updateTransform();
  });

  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", (event) => {
    if (event.code === "Space") {
      state.isSpaceDown = true;
    }

    const target = event.target;
    const isTyping = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;

    if (!isTyping) {
      if (event.key === "1") state.tool = "pen";
      if (event.key === "2") state.tool = "highlighter";
      if (event.key === "3") state.tool = "sticky";
      if (event.key === "4") state.tool = "hand";
      if (event.key === "5") state.tool = "eraser";
    }

    if (event.key === "z" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      undoLastItem();
    }
    renderToolState();
  });
  window.addEventListener("keyup", (event) => {
    if (event.code === "Space") {
      state.isSpaceDown = false;
    }
  });
}

function hydrateConnectionForm() {
  const saved = loadJSON(STORAGE_KEYS.config, null);
  if (saved?.url) el.supabaseUrl.value = saved.url;
  if (saved?.anonKey) el.supabaseAnonKey.value = saved.anonKey;
}

function seedActiveBoardFromQuery() {
  const url = new URL(window.location.href);
  return url.searchParams.get("board");
}

async function boot() {
  hydrateConnectionForm();
  resizeCanvas();
  wireEvents();
  updateTransform();

  const queryBoard = seedActiveBoardFromQuery();
  const savedConfig = loadJSON(STORAGE_KEYS.config, null);
  if (savedConfig?.url && savedConfig?.anonKey) {
    el.supabaseUrl.value = savedConfig.url;
    el.supabaseAnonKey.value = savedConfig.anonKey;
    try {
      await connectSupabase();
      if (queryBoard) {
        const match = state.boards.find((board) => board.slug === queryBoard);
        if (match) {
          await selectBoard(match.id);
        }
      }
      return;
    } catch (error) {
      console.error(error);
    }
  }

  useLocalMode();
  if (queryBoard) {
    const match = state.boards.find((board) => board.slug === queryBoard);
    if (match) {
      await selectBoard(match.id);
    }
  }
}

boot();
